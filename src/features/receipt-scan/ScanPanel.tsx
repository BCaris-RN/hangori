import { useRef, type ChangeEvent } from "react";
import type { FeedOutcome } from "@/app/ProfileProvider";
import { useReceiptScan, type ReadSummary } from "./useReceiptScan";
import "./ScanPanel.css";

interface ScanPanelProps {
  /** Receives the FeedOutcome of a submitted scan (FeedScreen's `present`). */
  onOutcome: (outcome: FeedOutcome) => void;
  /** True while FeedScreen is busy. Disables the Scan_Control. */
  disabled: boolean;
}

function formatTotal(cents: number | null): string {
  return cents === null ? "Not found" : `$${(cents / 100).toFixed(2)}`;
}

function formatWhen(ms: number | null): string {
  if (ms === null) return "Not found";
  return new Date(ms).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

/** Read-only: what Hangori read from the receipt. No editable fields. */
function SummaryView({ summary }: { summary: ReadSummary }) {
  return (
    <dl className="scan__summary" data-testid="scan-summary">
      <div>
        <dt>Place</dt>
        <dd data-testid="scan-summary-place">{summary.merchantName ?? "Not found"}</dd>
      </div>
      <div>
        <dt>Date and time</dt>
        <dd data-testid="scan-summary-when">{formatWhen(summary.purchasedAtMs)}</dd>
      </div>
      <div>
        <dt>Total</dt>
        <dd data-testid="scan-summary-total">{formatTotal(summary.totalCents)}</dd>
      </div>
    </dl>
  );
}

export default function ScanPanel({ onOutcome, disabled }: ScanPanelProps) {
  const { state, summary, scan, reset } = useReceiptScan({ onOutcome });
  const inputRef = useRef<HTMLInputElement>(null);
  const reading = state === "reading";

  function onPick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    // Clear the input so picking the same file again still fires a change.
    e.target.value = "";
    if (file) void scan(file);
  }

  /** Back to idle, then re-open the picker. */
  function again() {
    reset();
    inputRef.current?.click();
  }

  return (
    <section className="scan panel" aria-labelledby="scan-title" data-testid="scan-panel" data-state={state}>
      <h2 id="scan-title" className="section-title">
        Scan a receipt
      </h2>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="scan__input"
        data-testid="scan-control"
        disabled={disabled || reading}
        onChange={onPick}
        aria-label="Take or choose a receipt photo"
      />

      {state === "idle" && (
        <>
          <p className="lede">Take a photo of a receipt. It is read on this device and the photo is not kept.</p>
          <button
            type="button"
            className="btn btn--primary"
            disabled={disabled}
            onClick={() => inputRef.current?.click()}
            data-testid="scan-choose"
          >
            Scan a receipt
          </button>
        </>
      )}

      {reading && (
        <p className="scan__progress" role="status" aria-live="polite" data-testid="scan-progress">
          <span className="scan__spinner" aria-hidden="true" />
          Reading your receipt...
        </p>
      )}

      {state === "summary" && summary && (
        <>
          <SummaryView summary={summary} />
          <button
            type="button"
            className="btn btn--small"
            disabled={disabled}
            onClick={again}
            data-testid="scan-retake"
          >
            Retake
          </button>
        </>
      )}

      {state === "low_confidence" && (
        <div role="alert" data-testid="scan-low-confidence">
          <p className="scan__message">Hangori couldn&apos;t read this one</p>
          <p className="lede">Try again in good light with the whole receipt in view.</p>
          <button
            type="button"
            className="btn btn--primary"
            disabled={disabled}
            onClick={again}
            data-testid="scan-retake"
          >
            Retake
          </button>
        </div>
      )}

      {state === "timeout" && (
        <div role="alert" data-testid="scan-timeout">
          <p className="scan__message">Reading took too long.</p>
          <p className="lede">Nothing was counted. Please try again.</p>
          <button type="button" className="btn btn--primary" disabled={disabled} onClick={again} data-testid="scan-retry">
            Try again
          </button>
        </div>
      )}

      {state === "error" && (
        <div role="alert" data-testid="scan-error">
          <p className="scan__message">Something went wrong reading that photo.</p>
          <p className="lede">Nothing was counted. Check your connection and try again.</p>
          <button type="button" className="btn btn--primary" disabled={disabled} onClick={again} data-testid="scan-retry">
            Try again
          </button>
        </div>
      )}
    </section>
  );
}
