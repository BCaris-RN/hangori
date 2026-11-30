import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { loadDeviceSettings } from "./app/deviceSettings";
import { applySkin } from "./juice/skin";

const root = document.getElementById("root");
if (!root) throw new Error("No #root element found");

applySkin(loadDeviceSettings().skin);

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>
);
