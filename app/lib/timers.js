// Timed sessions (lecture, meeting, plain timer) for the light and fan. Used by the server and the demo.
// While a timer runs the device is forced on. When it ends, it goes to the chosen mode:
//   "auto" (default): follow the motion sensor and its off timer
//   "off":            switch off and stay off
import { editSchedules } from "./schedule.js";

export const MAX_SECS = 3600;           // one hour at most
const KEYS = ["light", "fan"];
const KINDS = ["lecture", "meeting", "timer", "schedule"];
const mode = v => (v === "off" ? "off" : "auto");

// finish every timer whose time is up; returns true if something changed
export function advance(cfg, timers, now) {
  let changed = false;
  for (const k of KEYS) {
    const t = timers[k];
    if (!t || now < t.until) continue;
    cfg[k] = mode(t.after);
    delete timers[k];
    changed = true;
  }
  return changed;
}

// the settings the board should follow right now
export function view(cfg, timers) {
  const out = { ...cfg };
  for (const k of KEYS) if (timers[k]) out[k] = "on";
  return out;
}

export function describe(timers, now) {
  return Object.fromEntries(Object.entries(timers).map(([k, t]) => [k, { kind: t.kind, after: t.after, left: Math.max(0, Math.ceil((t.until - now) / 1000)) }]));
}

// apply a button press
export function command(cfg, timers, body, now) {
  advance(cfg, timers, now);
  if ("after" in body) cfg.after = mode(body.after);
  if (body.schedule) editSchedules(cfg, body.schedule, now);
  for (const k of KEYS) if (["auto", "on", "off"].includes(body[k]) || (k === "fan" && body[k] === "temp")) { cfg[k] = body[k]; delete timers[k]; }
  const { keys, secs, add, kind, after, end } = body.timer || {};
  if (Number.isFinite(secs) && !(secs >= 5 && secs <= MAX_SECS)) throw new Error("Choose a time from 5 seconds to 1 hour");
  for (const k of KEYS) {
    if (!keys?.includes(k)) continue;
    const t = timers[k];
    if (Number.isFinite(secs)) {
      timers[k] = { until: now + secs * 1000, after: mode(after ?? cfg.after), kind: KINDS.includes(kind) ? kind : "timer" };
    } else if (!t) continue;
    else if (add > 0) t.until = Math.min(t.until + add * 1000, now + MAX_SECS * 1000);
    else if (after) t.after = mode(after);
    else if (end) { cfg[k] = mode(end); delete timers[k]; }
  }
}
