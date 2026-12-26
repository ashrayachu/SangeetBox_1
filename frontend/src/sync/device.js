// Identifies this browser tab to the playback sync (sync/playbackSync.js).
// sessionStorage: each tab is its own device, and a reload keeps the same id.
const KEY = "playbackDeviceId";

const randomId = () =>
  globalThis.crypto?.randomUUID?.() ||
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;

export function getDeviceId() {
  let id = sessionStorage.getItem(KEY);
  if (!id) {
    id = randomId();
    sessionStorage.setItem(KEY, id);
  }
  return id;
}

// Shown on the user's other devices, e.g. "Web Player (Chrome)".
export function getDeviceName() {
  const ua = navigator.userAgent || "";
  const browser = /Edg\//.test(ua)
    ? "Edge"
    : /OPR\//.test(ua)
      ? "Opera"
      : /Firefox\//.test(ua)
        ? "Firefox"
        : /Chrome\//.test(ua)
          ? "Chrome"
          : /Safari\//.test(ua)
            ? "Safari"
            : "Browser";
  return `Web Player (${browser})`;
}
