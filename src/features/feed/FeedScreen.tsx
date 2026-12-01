import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { defaultMealRules } from "@/contracts/index";
import { COMPANIONS } from "@/domain/companions/roster";
import { levelForXp } from "@/domain/companions/stages";
import { formatAgo, formatGap, formatWait } from "@/domain/meals/time";
import { SAMPLE_RECEIPTS, type SampleReceipt } from "@/app/demo/samples";
import { useProfile, type FeedOutcome } from "@/app/ProfileProvider";
import { useDeviceSettings } from "@/app/deviceSettings";
import { playSfx } from "@/juice/sfx";
import { vibrate } from "@/juice/haptics";
import { useCallout } from "@/juice/useCallout";
import ScanPanel from "@/features/receipt-scan/ScanPanel";
import EvolutionOverlay from "@/ui/EvolutionOverlay";
import Sprite from "@/ui/Sprite";
import XpBar from "@/ui/XpBar";
import "./FeedScreen.css";

interface Shown {
  outcome: FeedOutcome;
  at: number;
}

/** Re-reads the clock every so often, so "50 min ago" does not go stale on a screen left open. */
function useNow(everyMs: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(id);
  }, [everyMs]);
  return now;
}

/** The "too soon" rule in plain words, with this receipt's own numbers in it. */
function tooSoonRule(nearest: FeedOutcome["nearest"]): string | null {
  if (!nearest) return null;
  const hours = defaultMealRules.minHoursBetweenMeals;
  const where = nearest.receiptIsAfter ? "after your last meal" : "before a meal you already logged";
  return `This receipt is only ${formatGap(nearest.gapMs)} ${where}, and meals need ${hours} ${
    hours === 1 ? "hour" : "hours"
  } between them.`;
}

/** Plain-words headline and lines for a decision. */
function describe(shown: Shown, name: string): { title: string; lines: string[] } {
  const { decision } = shown.outcome;
  switch (decision.reasonCode) {
    case "counted":
      return {
        title: "Meal counted!",
        lines: [`${name} ate and gained ${decision.xpAwarded} XP.`],
      };
    case "too_soon":
    case "daily_limit": {
      const wait = formatWait((decision.nextEligibleAtMs ?? shown.at) - shown.at);
      const rule = decision.reasonCode === "too_soon" ? tooSoonRule(shown.outcome.nearest) : null;
      return {
        title: `${name} is full.`,
        lines: rule ? [rule, `Next meal in ${wait}.`] : [`Next meal in ${wait}.`],
      };
    }
    default:
      return {
        title: decision.outcome === "needs_review" ? "Needs a quick look" : "Not counted",
        lines: [decision.reason],
      };
  }
}

/** When a sample receipt says it was bought, for its card. */
function whenLabel(sample: SampleReceipt, epochMs: number | null, nowMs: number): string | null {
  if (epochMs === null) return null;
  const purchasedAtMs = sample.build(epochMs).purchasedAtMs;
  if (purchasedAtMs === null) return sample.noTimeLabel ?? "No purchase time";
  const age = nowMs - purchasedAtMs;
  return age < 0 ? `Dated ${formatAgo(age)}` : `Bought ${formatAgo(age)}`;
}

function SampleButton({
  sample,
  when,
  busy,
  onTap,
}: {
  sample: SampleReceipt;
  when: string | null;
  busy: boolean;
  onTap: (id: string) => void;
}) {
  return (
    <li>
      <button
        type="button"
        className="sample panel"
        disabled={busy}
        onClick={() => onTap(sample.id)}
        data-testid={`sample-${sample.id}`}
      >
        <span className="sample__emoji" aria-hidden="true">
          {sample.emoji}
        </span>
        <span className="sample__text">
          <span className="sample__title">{sample.title}</span>
          <span className="sample__detail">{sample.detail}</span>
          {when && (
            <span className="sample__when" data-testid={`sample-when-${sample.id}`}>
              {when}
            </span>
          )}
          <span className="sample__expect">{sample.expect}</span>
        </span>
      </button>
    </li>
  );
}

export default function FeedScreen() {
  const profile = useProfile();
  const navigate = useNavigate();
  const now = useNow(30_000);
  const [device] = useDeviceSettings();
  const callout = useCallout();
  const [shown, setShown] = useState<Shown | null>(null);
  const [evolution, setEvolution] = useState<FeedOutcome | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const active = profile.active;
  const name = active ? COMPANIONS[active.id].name : "Your companion";

  // The sample buttons sit below the result. Bring the result and the XP bar back
  // into view, or on a phone the verdict would be off-screen.
  useEffect(() => {
    if (shown) window.scrollTo({ top: 0, behavior: "auto" });
  }, [shown]);

  /** Shows a finished feed outcome. Shared by sample taps and scans. */
  function present(outcome: FeedOutcome) {
    setShown({ outcome, at: Date.now() });
    if (outcome.evolved) setEvolution(outcome);
    if (outcome.decision.outcome === "counted") {
      playSfx("chomp", device);
      // Evolve is the bigger fanfare, so it replaces levelup when both apply.
      const follow = outcome.evolved ? "evolve" : outcome.leveledUp ? "levelup" : null;
      if (follow) setTimeout(() => playSfx(follow, device), 250);
      vibrate("eat", device);
      if (outcome.evolved || outcome.leveledUp) setTimeout(() => vibrate("levelup", device), 250);
      // The host shows one bubble and one burst, so the bigger event replaces "meal".
      callout.fire("meal");
      const followEvent = outcome.evolved ? "evolve" : outcome.leveledUp ? "levelup" : null;
      if (followEvent) setTimeout(() => callout.fire(followEvent), 250);
    } else {
      // too_soon, daily_limit, duplicate, other rejections and review all buzz.
      playSfx("buzz", device);
      const code = outcome.decision.reasonCode;
      if (code === "too_soon" || code === "daily_limit") {
        vibrate("cantEat", device);
        callout.fire("cantEat");
      } else if (code === "duplicate") {
        callout.fire("duplicate");
      }
      // Other rejections and review have no Companion_Event, so no callout (Req 8.1, 8.2).
    }
  }

  async function tap(sampleId: string) {
    setBusy(true);
    setError(null);
    try {
      present(await profile.feed(sampleId));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  const described = shown ? describe(shown, name) : null;
  const counted = shown?.outcome.decision.outcome === "counted";
  const card = (s: SampleReceipt) => (
    <SampleButton key={s.id} sample={s} when={whenLabel(s, profile.sampleEpochMs, now)} busy={busy} onTap={tap} />
  );

  return (
    <div className="screen" data-testid="screen-feed">
      <h1>Feed</h1>

      {!profile.ready && <p className="lede">Loading...</p>}

      {profile.ready && !active && (
        <div className="panel" data-testid="feed-needs-companion">
          <p>Pick a companion first. Only a companion can eat a meal.</p>
          <Link to="/" className="btn btn--primary">
            Pick a companion
          </Link>
        </div>
      )}

      {profile.ready && active && (
        <>
          <section className="feed-head panel" aria-label="Your companion">
            <Sprite
              id={active.id}
              stage={active.stage}
              halloween={active.halloween}
              size={72}
              motion={counted ? "eat" : "idle"}
            />
            <div className="feed-head__info">
              <p className="feed-head__name" data-testid="feed-companion-name">
                {name} · Level {levelForXp(active.xp)}
              </p>
              <XpBar xp={active.xp} stage={active.stage} />
            </div>
          </section>

          {error && (
            <p className="panel panel--warn" role="alert">
              {error}
            </p>
          )}

          {shown && described && (
            <section
              className={`result panel result--${shown.outcome.decision.outcome}`}
              data-testid="feed-result"
              data-code={shown.outcome.decision.reasonCode}
              data-outcome={shown.outcome.decision.outcome}
              aria-live="polite"
            >
              <h2 className="result__title">{described.title}</h2>
              {described.lines.map((line) => (
                <p key={line} className="result__body">
                  {line}
                </p>
              ))}
              {counted && (
                <div className="result__eat">
                  {/* Remounted for every result, so the chomp plays again on each counted meal. */}
                  <Sprite
                    key={shown.at}
                    id={shown.outcome.companion.id}
                    stage={shown.outcome.companion.stage}
                    halloween={shown.outcome.companion.halloween}
                    size={72}
                    motion="eat"
                  />
                  <p className="result__xp" data-testid="feed-xp">
                    +{shown.outcome.decision.xpAwarded} XP
                    {shown.outcome.leveledUp && (
                      <span className="chip chip--orange" data-testid="feed-levelup">
                        Level up! {shown.outcome.fromLevel} → {shown.outcome.toLevel}
                      </span>
                    )}
                  </p>
                </div>
              )}
              {!counted && (
                <p className="result__code">Rule: {shown.outcome.decision.reasonCode.replace(/_/g, " ")} · 0 XP</p>
              )}
            </section>
          )}

          {profile.scanEnabled && <ScanPanel onOutcome={present} disabled={busy} />}

          <section aria-labelledby="meals-title">
            <h2 id="meals-title" className="section-title">
              Feed {name}
            </h2>
            <p className="lede">
              Tap a sample receipt. These are made-up receipts that go through the same rules as a real one.
            </p>
            <ul className="samples">{SAMPLE_RECEIPTS.filter((s) => s.group === "meal").map(card)}</ul>
          </section>

          <section aria-labelledby="gaming-title">
            <h2 id="gaming-title" className="section-title">
              Try to game it
            </h2>
            <ul className="samples">{SAMPLE_RECEIPTS.filter((s) => s.group === "gaming").map(card)}</ul>
          </section>
        </>
      )}

      {evolution && active && (
        <EvolutionOverlay
          id={evolution.companion.id}
          fromStage={evolution.fromStage}
          toStage={evolution.toStage}
          halloween={evolution.companion.halloween}
          onClose={() => {
            setEvolution(null);
            navigate("/");
          }}
        />
      )}
    </div>
  );
}
