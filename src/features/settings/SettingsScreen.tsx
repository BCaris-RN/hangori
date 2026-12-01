import { useState } from "react";
import { defaultMealRules } from "@/contracts/index";
import { useProfile } from "@/app/ProfileProvider";
import { useDeviceSettings, type DeviceSettings } from "@/app/deviceSettings";
import { HAPTIC_SUPPORTED } from "@/juice/haptics";
import "./SettingsScreen.css";

const SKIN_OPTIONS: { value: DeviceSettings["skin"]; label: string }[] = [
  { value: "comic", label: "Comic" },
  { value: "spooky", label: "Spooky" },
  { value: "daylight", label: "Daylight" },
];

const SKY_OPTIONS: { value: DeviceSettings["sky"]; label: string }[] = [
  { value: "auto", label: "Auto" },
  { value: "day", label: "Day" },
  { value: "night", label: "Night" },
];

export default function SettingsScreen() {
  const profile = useProfile();
  const [device, updateDevice] = useDeviceSettings();
  const [confirmReset, setConfirmReset] = useState(false);
  const rules = defaultMealRules;

  return (
    <div className="screen" data-testid="screen-settings">
      <h1>Settings</h1>

      <section className="panel" aria-labelledby="profile-title">
        <h2 id="profile-title" className="section-title">
          Profile
        </h2>
        <p data-testid="profile-kind">
          {profile.demo ? "Demo den: made-up companions and meals." : "Local profile on this device."}
        </p>
        <p className="fineprint">No account and no login. Everything stays on this device.</p>
        <div className="actions">
          <button type="button" className="btn" onClick={() => void profile.loadDemoDen()} data-testid="settings-load-demo">
            Load the demo den
          </button>
          {!confirmReset ? (
            <button type="button" className="btn btn--danger" onClick={() => setConfirmReset(true)} data-testid="settings-reset">
              Reset everything
            </button>
          ) : (
            <button
              type="button"
              className="btn btn--danger"
              onClick={() => {
                setConfirmReset(false);
                void profile.reset();
              }}
              data-testid="settings-reset-confirm"
            >
              Tap again to erase all local data
            </button>
          )}
        </div>
      </section>

      <section className="panel" aria-labelledby="look-title">
        <h2 id="look-title" className="section-title">
          Look
        </h2>
        <fieldset className="choice-group">
          <legend>Skin</legend>
          {SKIN_OPTIONS.map((o) => (
            <label key={o.value} className="choice">
              <input
                type="radio"
                name="skin"
                value={o.value}
                checked={device.skin === o.value}
                onChange={() => updateDevice({ skin: o.value })}
                data-testid={`skin-${o.value}`}
              />
              <span>{o.label}</span>
            </label>
          ))}
        </fieldset>
        <fieldset className="choice-group">
          <legend>Sky</legend>
          {SKY_OPTIONS.map((o) => (
            <label key={o.value} className="choice">
              <input
                type="radio"
                name="sky"
                value={o.value}
                checked={device.sky === o.value}
                onChange={() => updateDevice({ sky: o.value })}
                data-testid={`sky-${o.value}`}
              />
              <span>{o.label}</span>
            </label>
          ))}
        </fieldset>
        <label className="switch">
          <input
            type="checkbox"
            checked={profile.halloween}
            onChange={(e) => void profile.setHalloween(e.target.checked)}
            data-testid="halloween-toggle"
          />
          <span>Halloween forms 🎃</span>
        </label>
        <p className="fineprint">A purple glow and a floating jack-o'-lantern.</p>
      </section>

      <section className="panel" aria-labelledby="feel-title">
        <h2 id="feel-title" className="section-title">
          Sound &amp; feel
        </h2>
        <label className="switch">
          <input
            type="checkbox"
            checked={device.soundOn}
            onChange={(e) => updateDevice({ soundOn: e.target.checked })}
            data-testid="sound-toggle"
          />
          <span>Sound effects</span>
        </label>
        <label className="choice">
          <span>Sound volume</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={device.soundVolume}
            onChange={(e) => updateDevice({ soundVolume: Number(e.target.value) })}
            aria-label="Sound volume"
            data-testid="sound-volume"
          />
        </label>
        <label className="switch">
          <input
            type="checkbox"
            checked={device.musicOn}
            onChange={(e) => updateDevice({ musicOn: e.target.checked })}
            data-testid="music-toggle"
          />
          <span>Music</span>
        </label>
        <label className="choice">
          <span>Music volume</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={device.musicVolume}
            onChange={(e) => updateDevice({ musicVolume: Number(e.target.value) })}
            aria-label="Music volume"
            data-testid="music-volume"
          />
        </label>
        {HAPTIC_SUPPORTED ? (
          <label className="switch">
            <input
              type="checkbox"
              checked={device.hapticsOn}
              onChange={(e) => updateDevice({ hapticsOn: e.target.checked })}
              data-testid="haptics-toggle"
            />
            <span>Haptics (vibration)</span>
          </label>
        ) : (
          <p data-testid="haptics-unsupported">Haptics: Not supported on this device</p>
        )}
      </section>

      <section className="panel" aria-labelledby="scan-title">
        <h2 id="scan-title" className="section-title">
          Receipt scanning
        </h2>
        <label className="switch">
          <input
            type="checkbox"
            checked={profile.scanEnabled}
            onChange={(e) => void profile.setScanEnabled(e.target.checked)}
            data-testid="scan-toggle"
          />
          <span>Experimental: scan a real receipt</span>
        </label>
        <p className="fineprint">Reads a receipt photo on this device. The photo is never saved or sent anywhere.</p>
      </section>

      <section className="panel" aria-labelledby="rules-title">
        <h2 id="rules-title" className="section-title">
          Meal rules in play
        </h2>
        <dl className="rules">
          <dt>XP per meal</dt>
          <dd>{rules.xpPerMeal}, whatever the price</dd>
          <dt>Meals per 24 hours</dt>
          <dd>{rules.maxMealsPer24h} at most</dd>
          <dt>Time between meals</dt>
          <dd>{rules.minHoursBetweenMeals} hours at least</dd>
          <dt>Receipt age</dt>
          <dd>{rules.maxReceiptAgeHours} hours at most</dd>
          <dt>Deal-only mode</dt>
          <dd>{rules.countOnlyDealMeals ? "On" : "Off"}</dd>
        </dl>
        <p className="fineprint">Full rules live in the repo, in .kiro/steering/hangori-rules.md.</p>
      </section>
    </div>
  );
}
