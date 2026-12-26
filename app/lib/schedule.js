// Planned starts, such as "every day at 8:00 for 50 minutes" or "in 2 hours".
// A start creates an ordinary timed session, so +5 min, End and Turn off work on it too.
const DAY = 86400000;
export const MAX_SCHEDULES = 10;

// next moment the clock shows `time` ("08:00"); tz is the user's offset from UTC in minutes
export function nextAt(time, repeat, tz, now) {
  const [h, m] = time.split(":").map(Number);
  const offset = tz * 60000;
  let at = Math.floor((now + offset) / DAY) * DAY + (h * 60 + m) * 60000 - offset;
  const weekend = t => [0, 6].includes(new Date(t + offset).getUTCDay());
  while (at <= now || (repeat === "weekdays" && weekend(at))) at += DAY;
  return at;
}

export function editSchedules(cfg, edit, now) {
  let list = cfg.schedules || [];
  if (edit.remove) list = list.filter(s => s.id !== edit.remove);
  if (edit.change) {
    const { id, on, after } = edit.change;
    list = list.map(s => {
      if (s.id !== id) return s;
      const out = { ...s };
      if (after) out.after = after === "off" ? "off" : "auto";
      if (on !== undefined) {
        out.on = !!on;
        if (out.on && out.time) out.next = nextAt(out.time, out.repeat, out.tz, now);
      }
      return out;
    });
  }
  if (edit.add) {
    const a = edit.add;
    const timed = /^([01]\d|2[0-3]):[0-5]\d$/.test(a.time || "");
    const tz = Number.isFinite(a.tz) && Math.abs(a.tz) <= 840 ? a.tz : 0;
    const repeat = timed && ["daily", "weekdays"].includes(a.repeat) ? a.repeat : "once";
    const fan = ["temp", "on", "off"].includes(a.fan) ? a.fan : "temp";
    if (!timed && !(a.delay >= 5 && a.delay <= 86400)) throw new Error("Choose a start time, or a wait of up to 24 hours");
    if (!(a.secs >= 5 && a.secs <= 3600)) throw new Error("It can run from 5 seconds to 1 hour");
    if (!a.light && fan === "off") throw new Error("Choose the light, the fan, or both");
    if (list.length >= MAX_SCHEDULES) throw new Error(`You can keep ${MAX_SCHEDULES} schedules. Delete one first.`);
    list = [...list, {
      id: `${now.toString(36)}${Math.floor(Math.random() * 1000)}`, on: true, tz, repeat, fan,
      time: timed ? a.time : null, light: !!a.light, secs: Math.round(a.secs), after: a.after === "off" ? "off" : "auto",
      next: timed ? nextAt(a.time, repeat, tz, now) : now + Math.round(a.delay) * 1000,
    }];
  }
  cfg.schedules = list;
}

// Start whatever is due. `temp` is the room temperature, `fresh` is true when the board is reporting.
// Returns null if nothing was due, otherwise lines for the event list.
export function runSchedules(cfg, timers, temp, fresh, now) {
  let log = null;
  const list = [];
  for (const s of cfg.schedules || []) {
    const late = now - s.next;
    const missed = late >= s.secs * 1000;          // the whole slot passed while the board was away
    if (!s.on || late < 0 || (!missed && s.fan === "temp" && !fresh)) { list.push(s); continue; }
    log = log || [];
    if (!missed) {
      const timer = { until: s.next + s.secs * 1000, after: s.after, kind: "schedule" };
      const warm = temp != null && temp > cfg.temp_limit;
      const fan = s.fan === "on" || (s.fan === "temp" && warm);
      if (s.light) timers.light = { ...timer };
      if (fan) timers.fan = { ...timer };
      const what = s.light && fan ? "light and fan on" : s.light ? "light on" : fan ? "fan on" : "nothing switched";
      const why = s.fan === "temp" && !warm ? (temp == null ? ", no temperature so no fan" : `, ${temp} °C so no fan`) : "";
      log.push(`Schedule: ${what}${why}`);
    }
    if (s.repeat !== "once") list.push({ ...s, next: nextAt(s.time, s.repeat, s.tz, now) });
  }
  if (log) cfg.schedules = list;
  return log;
}
