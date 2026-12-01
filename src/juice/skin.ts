import type { DeviceSettings } from "../app/deviceSettings";

export type Skin = DeviceSettings["skin"];

/** Page background per Skin, used for the theme-color meta tag. */
export const SKIN_BACKGROUND: Record<Skin, string> = {
  comic: "#fff6e4",
  spooky: "#110820",
  daylight: "#f6ecd9",
};

/** Set the active Skin on <html> and sync the theme-color meta tag. */
export function applySkin(skin: Skin): void {
  if (typeof document === "undefined") return;
  const safe: Skin = skin in SKIN_BACKGROUND ? skin : "comic";
  document.documentElement.dataset.skin = safe;
  let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (!meta) {
    meta = document.createElement("meta");
    meta.name = "theme-color";
    document.head.appendChild(meta);
  }
  meta.content = SKIN_BACKGROUND[safe];
}
