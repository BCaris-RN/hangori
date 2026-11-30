import { useEffect, useRef, useState } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Splash from "./juice/Splash";
import Sky from "./juice/SkyBackdrop";
import CalloutHost from "./juice/CalloutHost";
import { getAudioContext, isAudioUnlocked, playSfx, unlockAudio } from "./juice/sfx";
import { setMusicVolume, startMusic, stopMusic } from "./juice/music";
import { vibrate } from "./juice/haptics";
import { useDeviceSettings } from "./app/deviceSettings";
import { ProfileProvider } from "./app/ProfileProvider";
import BottomNav from "./ui/BottomNav";
import CompanionScreen from "./features/companion/CompanionScreen";
import DealsScreen from "./features/deals/DealsScreen";
import FeedScreen from "./features/feed/FeedScreen";
import SavingsScreen from "./features/savings/SavingsScreen";
import SettingsScreen from "./features/settings/SettingsScreen";
import "./ui/theme.css";
import "./App.css";

export default function App() {
  const [showSplash, setShowSplash] = useState(() => !new URLSearchParams(window.location.search).has("nosplash"));

  const [device] = useDeviceSettings();
  const deviceRef = useRef(device);
  deviceRef.current = device;

  // One delegated listener: every button, link-button and role=button gets the tap sound.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const target = e.target;
      if (!(target instanceof Element)) return;
      const el = target.closest("button, [role='button'], .btn");
      if (!el || (el as HTMLButtonElement).disabled || el.getAttribute("aria-disabled") === "true") return;
      // The first tap (the splash button) lands while the context is still suspended,
      // so resume it and play the tap once it is running.
      const c = getAudioContext();
      const play = () => playSfx("tap", deviceRef.current);
      if (c && c.state !== "running") {
        c.resume().then(play, () => undefined);
      } else {
        play();
      }
      vibrate("tap", deviceRef.current);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  // True once the audio context has been running at least once. It never goes back to false,
  // so the loop keeps its place when the page is hidden and the context is suspended.
  const [audioUnlocked, setAudioUnlocked] = useState(isAudioUnlocked);
  const watchedCtx = useRef<AudioContext | null>(null);

  const unlockAndWatch = useRef(() => {
    unlockAudio();
    const c = getAudioContext();
    if (!c) return;
    const sync = () => {
      if (c.state === "running") setAudioUnlocked(true);
    };
    if (watchedCtx.current !== c) {
      watchedCtx.current = c;
      c.addEventListener("statechange", sync);
    }
    sync();
  }).current;

  // ?nosplash has no start tap, so unlock on the first gesture. Keep trying until it works.
  useEffect(() => {
    if (audioUnlocked) return;
    const onGesture = () => unlockAndWatch();
    const events = ["pointerdown", "keydown", "click"] as const;
    for (const ev of events) document.addEventListener(ev, onGesture, true);
    return () => {
      for (const ev of events) document.removeEventListener(ev, onGesture, true);
    };
  }, [audioUnlocked, unlockAndWatch]);

  // Start, stop, and re-volume the music loop. On by default (video priority).
  useEffect(() => {
    if (device.musicOn && audioUnlocked) {
      startMusic(device.musicVolume);
      setMusicVolume(device.musicVolume);
    } else {
      stopMusic();
    }
  }, [device.musicOn, device.musicVolume, audioUnlocked]);

  useEffect(() => stopMusic, []);

  // Pause while hidden, resume when visible and music is on.
  useEffect(() => {
    const onVisibility = () => {
      const c = getAudioContext();
      if (!c || !deviceRef.current.musicOn) return;
      if (document.hidden) {
        void c.suspend().catch(() => undefined);
      } else {
        void c
          .resume()
          .then(() => {
            if (deviceRef.current.musicOn) startMusic(deviceRef.current.musicVolume);
          })
          .catch(() => undefined);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  return (
    <BrowserRouter>
      {showSplash && (
        <Splash
          onStart={() => {
            unlockAndWatch();
            setShowSplash(false);
          }}
        />
      )}
      <Sky />
      <CalloutHost />
      <ProfileProvider>
        <div className="app">
          <main className="app-content">
            <Routes>
              <Route path="/" element={<CompanionScreen />} />
              <Route path="/deals" element={<DealsScreen />} />
              <Route path="/feed" element={<FeedScreen />} />
              <Route path="/savings" element={<SavingsScreen />} />
              <Route path="/settings" element={<SettingsScreen />} />
            </Routes>
          </main>
          <BottomNav />
        </div>
      </ProfileProvider>
    </BrowserRouter>
  );
}
