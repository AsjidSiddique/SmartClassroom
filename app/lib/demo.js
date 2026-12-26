import { advance, command, describe, view } from "./timers";
import { runSchedules } from "./schedule";

// Runs the whole dashboard in the browser with made-up readings. Nothing is sent to the server.
const names = { motion: "Motion", smoke: "Smoke", flame: "Flame", fire: "Fire", light: "Light", fan: "Fan" };

function run(s, inputs, data) {
  const temp = Math.round((29 + Math.sin(Date.now() / 9000) * 1.5) * 10) / 10;
  const { motion, smoke } = inputs;
  const flame = inputs.flame && s.flame_on !== false;
  const fire = smoke && flame;
  const light = fire || s.light === "on" || (s.light === "auto" && motion);
  const fan = !fire && (s.fan === "on" || (s.fan === "temp" && temp >= s.temp_limit) || (s.fan === "auto" && motion && temp > s.temp_limit));
  return { ...data, fan_speed: s.fan_speed, bright: fire ? 100 : s.bright, left: s.light === "auto" && motion && !fire ? s.off_secs : 0, motion, smoke, flame, fire, light, fan, temp, hum: Math.round(58 + Math.sin(Date.now() / 7000) * 4),
    gas: Math.round((smoke ? 1700 : 620) + Math.random() * 60), ldr: Math.round((light ? 2900 : 900) + Math.random() * 80) };
}

export const startDemo = () => ({
  online: true, inputs: { motion: false, smoke: false, flame: false }, data: {}, events: [], clocks: {},
  base: { after: "auto", light: "auto", fan: "auto", mute: false, temp_limit: 28, off_secs: 10, bright: 100, blink: false, blink_ms: 500, fan_speed: 3, flame_on: true, gas_on: true, max_watt: 5, schedules: [], pins: [{ p: 2, watt: 1, on: 1 }] },
  settings: {}, timers: {},
});

export function tickDemo(state) {
  const base = { ...state.base }, clocks = structuredClone(state.clocks);
  advance(base, clocks, Date.now());
  const started = runSchedules(base, clocks, state.data.temp, state.data.temp != null, Date.now()) || [];
  const settings = view(base, clocks);
  const data = run(settings, state.inputs, state.data);
  const changes = Object.keys(names).filter(k => !!data[k] !== !!state.data[k])
    .map(k => ({ at: Date.now(), text: `${names[k]} ${data[k] ? "on" : "off"}` }));
  return { ...state, base, clocks, settings, timers: describe(clocks, Date.now()), data, events: [...started.map(text => ({ at: Date.now(), text })), ...changes, ...state.events].slice(0, 25) };
}

export function controlDemo(state, body) {
  const s = { ...state.base }, clocks = structuredClone(state.clocks);
  command(s, clocks, body, Date.now());
  for (const k of ["mute", "blink", "blink_ms", "flame_on", "gas_on"]) if (k in body) s[k] = body[k];
  for (const [k, lo, hi] of [["temp_limit", 15, 50], ["off_secs", 5, 3600], ["bright", 5, 100], ["fan_speed", 1, 5], ["max_watt", 0, 100]])
    if (k in body) s[k] = Math.min(hi, Math.max(lo, +body[k]));
  if (body.pin) {
    const p = Number(String(body.pin.p).toLowerCase().replace("d", "")), watt = Number(body.pin.watt);
    if (![2, 5, 13, 14, 21, 22, 23, 25, 33].includes(p)) throw new Error("Use one of these pins: 2, 5, 13, 14, 21, 22, 23, 25, 33");
    s.pins = s.pins.filter(x => x.p !== p);
    if (!body.pin.remove) {
      if (!(watt >= 0 && watt <= s.max_watt)) throw new Error(`Watts must be 0 to ${s.max_watt}`);
      s.pins.push({ p, watt, on: body.pin.on ? 1 : 0 });
    }
  }
  s.pins = s.pins.map(x => (x.watt > s.max_watt ? { ...x, on: 0 } : x));
  return tickDemo({ ...state, base: s, clocks });
}
