import "fake-indexeddb/auto";
import type { ReactNode } from "react";
import { describe, it, expect, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { openDB } from "idb";
import { defaultMealRules } from "@/contracts/index";
import { createMealLedger } from "@/domain/meals/ledger";
import { createIdbStore, createMemoryStore, defaultMeta, DEFAULT_SCAN_ENABLED } from "@/domain/meals/store";
import { ProfileProvider, useProfile } from "./ProfileProvider";
import { findSample } from "./demo/samples";

let n = 0;

async function setup() {
  const ledger = createMealLedger({ rules: defaultMealRules, storage: "memory" });
  await ledger.adopt("hangori");
  const submit = vi.spyOn(ledger, "submit");
  const wrapper = ({ children }: { children: ReactNode }) => (
    <ProfileProvider ledger={ledger}>{children}</ProfileProvider>
  );
  const hook = renderHook(() => useProfile(), { wrapper });
  await waitFor(() => {
    expect(hook.result.current.ready).toBe(true);
    expect(hook.result.current.deals).not.toBeNull();
  });
  return { ledger, submit, hook };
}

describe("ProfileProvider.feedExtraction", () => {
  it("submits to the ledger with the active companion and the deal savings, then refreshes", async () => {
    const { submit, hook } = await setup();
    const extraction = findSample("burger")!.build(Date.now());
    const deal = hook.result.current.deals!.deals.find((d) => d.id === extraction.dealId)!;

    let outcome!: Awaited<ReturnType<typeof hook.result.current.feedExtraction>>;
    await act(async () => {
      outcome = await hook.result.current.feedExtraction(extraction);
    });

    expect(submit).toHaveBeenCalledTimes(1);
    const [arg, nowMs, options] = submit.mock.calls[0]!;
    expect(arg).toEqual(extraction);
    expect(Math.abs(nowMs - Date.now())).toBeLessThan(10_000);
    expect(options).toEqual({ companionId: "hangori", savedCents: deal.estimatedSavingsCents });

    expect(outcome.decision.outcome).toBe("counted");
    expect(outcome.sampleId).toBeNull();
    expect(outcome.nearest).toBeNull();
    // refresh ran: the provider state shows the new meal and XP.
    expect(hook.result.current.meals).toHaveLength(1);
    expect(hook.result.current.totalXp).toBe(defaultMealRules.xpPerMeal);
    expect(hook.result.current.totalSavedCents).toBe(deal.estimatedSavingsCents);
  });

  it("passes null savings when the extraction has no deal", async () => {
    const { submit, hook } = await setup();
    const extraction = { ...findSample("burger")!.build(Date.now()), dealId: null };
    await act(async () => {
      await hook.result.current.feedExtraction(extraction);
    });
    expect(submit.mock.calls[0]![2]).toEqual({ companionId: "hangori", savedCents: null });
  });

  it("rejects a repeated extraction as a duplicate and leaves XP unchanged", async () => {
    const { hook } = await setup();
    const extraction = findSample("burger")!.build(Date.now());
    await act(async () => {
      await hook.result.current.feedExtraction(extraction);
    });
    let second!: Awaited<ReturnType<typeof hook.result.current.feedExtraction>>;
    await act(async () => {
      second = await hook.result.current.feedExtraction(extraction);
    });
    expect(second.decision.outcome).toBe("rejected");
    expect(hook.result.current.totalXp).toBe(defaultMealRules.xpPerMeal);
  });

  it("throws when no companion has been picked", async () => {
    const ledger = createMealLedger({ rules: defaultMealRules, storage: "memory" });
    const hook = renderHook(() => useProfile(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <ProfileProvider ledger={ledger}>{children}</ProfileProvider>
      ),
    });
    await waitFor(() => expect(hook.result.current.ready).toBe(true));
    await expect(hook.result.current.feedExtraction(findSample("burger")!.build(Date.now()))).rejects.toThrow(
      "Pick a companion first",
    );
  });
});

describe("ProfileProvider.feed(sampleId)", () => {
  it("gives the same outcomes as feeding the sample's extraction directly, and tags the sample id", async () => {
    const { ledger, hook } = await setup();
    const epoch = hook.result.current.sampleEpochMs!;

    const reference = createMealLedger({ rules: defaultMealRules, storage: "memory" });
    await reference.adopt("hangori");

    for (const id of ["burger", "again", "tacos", "family", "hardware", "notime", "blurry"]) {
      const sample = findSample(id)!;
      const expected = await reference.submit(sample.build(epoch), Date.now(), { companionId: "hangori" });
      let actual!: Awaited<ReturnType<typeof hook.result.current.feed>>;
      await act(async () => {
        actual = await hook.result.current.feed(id);
      });
      expect(actual.sampleId).toBe(id);
      expect(actual.decision.outcome).toBe(expected.decision.outcome);
      expect(actual.decision.xpAwarded).toBe(expected.decision.xpAwarded);
      expect(actual.leveledUp).toBe(expected.leveledUp);
      expect(actual.evolved).toBe(expected.evolved);
      expect(actual.toStage).toBe(expected.toStage);
    }
    expect((await ledger.snapshot()).meals).toHaveLength((await reference.snapshot()).meals.length);
  });

  it("throws for an unknown sample id", async () => {
    const { hook } = await setup();
    await expect(hook.result.current.feed("nope")).rejects.toThrow('Unknown sample receipt "nope"');
  });
});

describe("scanEnabled setting", () => {
  it("defaults to the shared default for a new memory store", async () => {
    expect((await createMemoryStore().snapshot()).meta.scanEnabled).toBe(DEFAULT_SCAN_ENABLED);
  });

  it("round-trips through the memory store", async () => {
    const store = createMemoryStore();
    const snap = await store.snapshot();
    await store.replaceAll({ ...snap, meta: { ...snap.meta, scanEnabled: !DEFAULT_SCAN_ENABLED } });
    expect((await store.snapshot()).meta.scanEnabled).toBe(!DEFAULT_SCAN_ENABLED);
  });

  it("round-trips through the IndexedDB store", async () => {
    const store = createIdbStore(`scan-roundtrip-${++n}`);
    const snap = await store.snapshot();
    await store.replaceAll({ ...snap, meta: { ...snap.meta, scanEnabled: true } });
    expect((await store.snapshot()).meta.scanEnabled).toBe(true);
    await store.replaceAll({ ...snap, meta: { ...snap.meta, scanEnabled: false } });
    expect((await store.snapshot()).meta.scanEnabled).toBe(false);
  });

  it("defaults safely when a stored profile row lacks the field", async () => {
    const name = `scan-legacy-${++n}`;
    const db = await openDB(name, 1, {
      upgrade(database) {
        const meals = database.createObjectStore("meals", { keyPath: "id" });
        meals.createIndex("fingerprint", "fingerprint", { unique: true });
        database.createObjectStore("companions", { keyPath: "id" });
        database.createObjectStore("meta", { keyPath: "key" });
      },
    });
    const { scanEnabled: _omit, ...legacy } = defaultMeta();
    await db.put("meta", { key: "profile", ...legacy, halloween: false });
    db.close();

    const meta = (await createIdbStore(name).snapshot()).meta;
    expect(meta.scanEnabled).toBe(DEFAULT_SCAN_ENABLED);
    expect(meta.halloween).toBe(false);
  });

  it("is set through the provider and survives a refresh", async () => {
    const { hook } = await setup();
    expect(hook.result.current.scanEnabled).toBe(DEFAULT_SCAN_ENABLED);
    await act(async () => {
      await hook.result.current.setScanEnabled(true);
    });
    expect(hook.result.current.scanEnabled).toBe(true);
    // Other profile data is kept when the one field changes.
    expect(hook.result.current.activeId).toBe("hangori");
  });
});
