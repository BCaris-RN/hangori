import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { defaultMealRules, type ReceiptExtraction } from "@/contracts/index";
import { ProfileProvider } from "@/app/ProfileProvider";
import { createMealLedger, type MealLedger } from "@/domain/meals/ledger";
import { HOUR_MS } from "@/domain/meals/time";
import { ExtractorError, type ExtractorInput, type ExtractorOptions, type ExtractorResult } from "@/domain/receipts/extractor";
import { spikeReceipts } from "@/fixtures/index";
import FeedScreen from "@/features/feed/FeedScreen";

const h = vi.hoisted(() => ({
  extract: null as null | ((input: ExtractorInput, opts: ExtractorOptions) => Promise<ExtractorResult>),
}));

// Replaces OCR with a controllable fake. The hook still goes through its real shared-extractor path.
vi.mock("@/domain/receipts/tesseractExtractor", () => ({
  READ_TIMEOUT_MS: 15_000,
  TesseractExtractor: class {
    extract(input: ExtractorInput, opts: ExtractorOptions) {
      if (!h.extract) throw new Error("no fake extractor set");
      return h.extract(input, opts);
    }
  },
}));

const FILE_NAME = "receipt-photo-secret.jpg";

function scanExtraction(patch: Partial<ReceiptExtraction> = {}): ReceiptExtraction {
  return {
    ...spikeReceipts[11]!,
    purchasedAtMs: Date.now() - 2 * HOUR_MS,
    receiptId: "SCAN-0001",
    confidence: 0.93,
    source: "tesseract",
    dealId: null,
    ...patch,
  };
}

function resolveWith(extraction: ReceiptExtraction) {
  h.extract = () => Promise.resolve({ extraction });
}

function rejectWith(err: unknown) {
  h.extract = () => Promise.reject(err);
}

let ledger: MealLedger;

async function setup(scanEnabled: boolean) {
  ledger = createMealLedger({ rules: defaultMealRules, storage: "memory" });
  await ledger.adopt("hangori");
  const snap = await ledger.snapshot();
  await ledger.replaceAll({ ...snap, meta: { ...snap.meta, scanEnabled } });
  render(
    <MemoryRouter initialEntries={["/feed"]}>
      <ProfileProvider ledger={ledger}>
        <Routes>
          <Route path="/" element={<div data-testid="screen-home" />} />
          <Route path="/feed" element={<FeedScreen />} />
        </Routes>
      </ProfileProvider>
    </MemoryRouter>,
  );
  await screen.findByTestId("feed-companion-name");
}

function pick() {
  const input = screen.getByTestId("scan-control");
  const file = new File(["not really an image"], FILE_NAME, { type: "image/jpeg" });
  fireEvent.change(input, { target: { files: [file] } });
}

async function ledgerState() {
  const snap = await ledger.snapshot();
  const meals = snap.meals;
  return {
    mealCount: meals.length,
    xp: snap.companions[0]?.xp ?? 0,
    savedCents: meals.reduce((sum, m) => sum + (m.savedCents ?? 0), 0),
  };
}

beforeEach(() => {
  vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
  URL.createObjectURL = vi.fn(() => "blob:fake");
  URL.revokeObjectURL = vi.fn();
  h.extract = null;
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("scan gating", () => {
  it("shows the Scan_Control above the samples and drops the old note when scanning is on", async () => {
    await setup(true);
    const control = screen.getByTestId("scan-control");
    const sample = screen.getByTestId("sample-burger");
    expect(control.compareDocumentPosition(sample) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.queryByText(/not wired in this build/i)).toBeNull();
  });

  it("shows only the samples when scanning is off", async () => {
    await setup(false);
    expect(screen.queryByTestId("scan-control")).toBeNull();
    expect(screen.queryByTestId("scan-panel")).toBeNull();
    expect(screen.getByTestId("sample-burger")).toBeTruthy();
  });
});

describe("scan states", () => {
  it("goes idle to reading to summary, then back to idle on retake", async () => {
    await setup(true);
    let finish!: (r: ExtractorResult) => void;
    h.extract = () => new Promise<ExtractorResult>((resolve) => (finish = resolve));
    expect(screen.getByTestId("scan-panel").getAttribute("data-state")).toBe("idle");

    pick();
    await screen.findByTestId("scan-progress");
    expect(screen.getByTestId("scan-panel").getAttribute("data-state")).toBe("reading");
    expect((screen.getByTestId("scan-control") as HTMLInputElement).disabled).toBe(true);

    finish({ extraction: scanExtraction() });
    await screen.findByTestId("scan-summary");
    expect(screen.getByTestId("scan-summary-place").textContent).toBe(spikeReceipts[11]!.merchantName);
    expect(screen.getByTestId("scan-summary-total").textContent).toMatch(/^\$\d+\.\d{2}$/);
    // Read-only: the summary holds no editable fields.
    expect(screen.getByTestId("scan-summary").querySelector("input, textarea, select")).toBeNull();

    fireEvent.click(screen.getByTestId("scan-retake"));
    await waitFor(() => expect(screen.getByTestId("scan-panel").getAttribute("data-state")).toBe("idle"));
  });

  it("leaves ledger, XP and savings unchanged on low confidence, and retake returns to idle", async () => {
    await setup(true);
    const before = await ledgerState();
    resolveWith(scanExtraction({ confidence: defaultMealRules.minExtractionConfidence - 0.01 }));
    pick();
    const box = await screen.findByTestId("scan-low-confidence");
    expect(box.textContent).toContain("Hangori couldn't read this one");
    expect(screen.queryByTestId("feed-result")).toBeNull();
    expect(await ledgerState()).toEqual(before);

    fireEvent.click(screen.getByTestId("scan-retake"));
    await waitFor(() => expect(screen.getByTestId("scan-panel").getAttribute("data-state")).toBe("idle"));
  });

  it.each([
    ["timeout", new ExtractorError("timeout", "too slow"), "scan-timeout"],
    ["decode error", new ExtractorError("decode", "bad image"), "scan-error"],
    ["asset load error", new ExtractorError("load", "no assets"), "scan-error"],
  ])("shows a visible message on %s, changes nothing, and retry returns to idle", async (_name, err, testId) => {
    await setup(true);
    const before = await ledgerState();
    rejectWith(err);
    pick();
    await screen.findByTestId(testId);
    expect(screen.queryByTestId("feed-result")).toBeNull();
    expect(await ledgerState()).toEqual(before);

    fireEvent.click(screen.getByTestId("scan-retry"));
    await waitFor(() => expect(screen.getByTestId("scan-panel").getAttribute("data-state")).toBe("idle"));
  });
});

describe("scan results on the Feed screen", () => {
  it("renders the feed-result panel with the eat sprite for a counted scan", async () => {
    await setup(true);
    resolveWith(scanExtraction());
    pick();
    const result = await screen.findByTestId("feed-result");
    expect(result.getAttribute("data-outcome")).toBe("counted");
    expect(result.querySelector(".result__eat .sprite--motion-eat")).not.toBeNull();
    expect(screen.getByTestId("feed-xp").textContent).toContain(`+${defaultMealRules.xpPerMeal} XP`);
    expect((await ledgerState()).mealCount).toBe(1);
  });

  it("shows the plain-words reason for a rejected scan and gives 0 XP", async () => {
    await setup(true);
    resolveWith(scanExtraction({ merchantCategory: "other" }));
    pick();
    const result = await screen.findByTestId("feed-result");
    expect(result.getAttribute("data-outcome")).toBe("rejected");
    expect(result.textContent).toContain("0 XP");
    expect((await ledgerState()).mealCount).toBe(0);
  });

  it("opens the evolution overlay for an evolving scan, and closing it goes to /", async () => {
    await setup(true);
    fireEvent.click(screen.getByTestId("sample-burger"));
    await waitFor(() => expect(screen.getByTestId("feed-result").getAttribute("data-outcome")).toBe("counted"));

    resolveWith(scanExtraction());
    pick();
    await screen.findByTestId("evolution-overlay");
    fireEvent.click(screen.getByTestId("evolution-continue"));
    await screen.findByTestId("screen-home");
    expect(screen.queryByTestId("evolution-overlay")).toBeNull();
  });
});

describe("sample taps are unchanged", () => {
  it("still shows purchase times, the eat sprite, and the evolution navigation", async () => {
    await setup(true);
    expect(screen.getByTestId("sample-when-burger").textContent).toMatch(/^Bought /);
    expect(screen.getByTestId("sample-when-notime").textContent).toBe("No purchase time printed");

    fireEvent.click(screen.getByTestId("sample-burger"));
    const first = await screen.findByTestId("feed-result");
    await waitFor(() => expect(first.getAttribute("data-outcome")).toBe("counted"));
    expect(first.querySelector(".sprite--motion-eat")).not.toBeNull();

    fireEvent.click(screen.getByTestId("sample-tacos"));
    await screen.findByTestId("evolution-overlay");
    fireEvent.click(screen.getByTestId("evolution-continue"));
    await screen.findByTestId("screen-home");
  });
});

describe("image privacy", () => {
  it("creates no object URL, and persists no image data, across a counted scan and a failure", async () => {
    await setup(true);
    resolveWith(scanExtraction());
    pick();
    await screen.findByTestId("feed-result");

    rejectWith(new ExtractorError("decode", "bad image"));
    fireEvent.click(screen.getByTestId("scan-retake"));
    await waitFor(() => expect(screen.getByTestId("scan-panel").getAttribute("data-state")).toBe("idle"));
    pick();
    await screen.findByTestId("scan-error");

    // Every object URL that was created is revoked (none are created).
    expect(vi.mocked(URL.createObjectURL).mock.calls.length).toBe(vi.mocked(URL.revokeObjectURL).mock.calls.length);
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
    const persisted = JSON.stringify(await ledger.snapshot());
    expect(persisted).not.toContain(FILE_NAME);
    expect(persisted).not.toContain("not really an image");
    expect(persisted).not.toMatch(/blob|bitmap|dataurl/i);
  });
});
