import { useEffect, useRef, useState } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Splash from "./juice/Splash";
import { playSfx, unlockAudio } from "./juice/sfx";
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
      playSfx("tap", deviceRef.current);
      vibrate("tap", deviceRef.current);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  return (
    <BrowserRouter>
      {showSplash && (
        <Splash
          onStart={() => {
            unlockAudio();
            setShowSplash(false);
          }}
        />
      )}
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
