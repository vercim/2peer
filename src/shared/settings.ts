export const defaults = {
  theme: "dark",
  fontSize: 14,
  soundEnabled: true,
  reduceMotion: false,
  monochromatic: false,
  resolution: "1080p",
  fps: 60,
  streamAudio: true,
  trafficLimits: { enabled: false, uploadGB: 50, downloadGB: 50 },
  callNotifications: true,
  startAtLogin: false,
  trayEnabled: true,
  minimizeToTray: true,
};
export type Settings = typeof defaults;
export type Profile = { id: string; lastCalledId: string };
export type Source = {
  id: string;
  name: string;
  thumbnail: string;
  isScreen: boolean;
};
export function validId(id: unknown): id is string {
  return typeof id === "string" && /^[A-Z0-9]{12}$/.test(id);
}
export function normalize(raw: Partial<Settings>): Settings {
  const next = { ...defaults };
  for (const key of Object.keys(defaults) as (keyof Settings)[]) {
    const value = raw[key];
    if (typeof value === typeof defaults[key] && typeof value === "boolean")
      Object.assign(next, { [key]: value });
  }
  const theme = raw.theme === "light" ? "blush" : raw.theme;
  if (theme && ["dark", "midnight", "blush", "pure"].includes(theme))
    next.theme = theme;
  if (
    raw.resolution &&
    ["360p", "480p", "720p", "1080p", "1440p", "2160p"].includes(raw.resolution)
  )
    next.resolution = raw.resolution;
  if (raw.fps && [15, 24, 30, 60, 90, 120].includes(raw.fps))
    next.fps = raw.fps;
  if (raw.fontSize && Number.isInteger(raw.fontSize))
    next.fontSize = Math.min(18, Math.max(11, raw.fontSize));
  const limits = raw.trafficLimits;
  const limit = (n: number) =>
    Number.isFinite(n) ? Math.min(9999, Math.max(1, n)) : 50;
  if (limits)
    next.trafficLimits = {
      enabled: limits.enabled === true,
      uploadGB: limit(limits.uploadGB),
      downloadGB: limit(limits.downloadGB),
    };
  return next;
}
