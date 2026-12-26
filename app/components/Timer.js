"use client";
import { useEffect, useRef, useState } from "react";
import { MAX_SECS } from "../lib/timers";

const UNITS = { sec: 1, min: 60, hour: 3600 };
export const clock = s => {
  s = Math.max(0, Math.round(s));
  const m = Math.floor((s % 3600) / 60), ss = String(s % 60).padStart(2, "0");
  return s >= 3600 ? `${Math.floor(s / 3600)}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
};
export const words = s => (s >= 3600 ? "1 hour" : s >= 60 ? `${+(s / 60).toFixed(1)} min` : `${s} s`);

// counts down smoothly between updates from the board
export function useCountdown(seconds, stamp) {
  const [, tick] = useState(0);
  const start = useRef(Date.now());
  const last = useRef(stamp);
  const base = useRef(seconds);
  if (last.current !== stamp) { last.current = stamp; start.current = Date.now(); base.current = seconds; }   // only for a NEW board message
  useEffect(() => {
    if (!seconds) return;
    const id = setInterval(() => tick(n => n + 1), 500);
    return () => clearInterval(id);
  }, [seconds]);
  return seconds ? Math.max(0, Math.ceil(base.current - (Date.now() - start.current) / 1000)) : 0;
}

// a number plus sec / min / hour, such as 1.5 min
export function DurationInput({ onSet, button = "Set" }) {
  const [value, setValue] = useState("");
  const [unit, setUnit] = useState("min");
  const [error, setError] = useState("");
  const submit = async e => {
    e.preventDefault();
    const secs = Math.round(parseFloat(value) * UNITS[unit]);
    if (!(secs >= 5 && secs <= MAX_SECS)) return setError("Enter a time from 5 seconds to 1 hour.");
    setError("");
    if ((await onSet(secs)) !== false) setValue("");
  };
  return (
    <form onSubmit={submit} noValidate>
      <div className="flex gap-1.5">
        <input type="number" inputMode="decimal" step="any" min="0" aria-label="Time" placeholder="e.g. 1.5" value={value} onChange={e => setValue(e.target.value)} className="field min-w-0 flex-1" />
        <select aria-label="Unit" value={unit} onChange={e => setUnit(e.target.value)} className="field !w-24 shrink-0 !px-2">
          {Object.keys(UNITS).map(u => <option key={u} value={u}>{u}</option>)}
        </select>
        <button className="btn-soft shrink-0">{button}</button>
      </div>
      {error && <p role="alert" className="mt-1 text-sm font-semibold text-alarm">{error}</p>}
    </form>
  );
}

export function Switch({ on, onClick, children, hint }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={onClick} className="flex w-full items-center justify-between gap-3 text-left">
      <span><span className="block font-semibold">{children}</span>{hint && <span className="block text-sm text-muted">{hint}</span>}</span>
      <span className={`flex h-7 w-12 shrink-0 rounded-full p-1 transition ${on ? "bg-safe" : "bg-line"}`}><span className={`h-5 w-5 rounded-full bg-white shadow transition ${on ? "translate-x-5" : ""}`} /></span>
    </button>
  );
}

// seconds since the last update from the server, ticking while something is counting
export function useAge(stamp, running) {
  const [, tick] = useState(0);
  const start = useRef(Date.now());
  const last = useRef(stamp);
  if (last.current !== stamp) { last.current = stamp; start.current = Date.now(); }
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => tick(n => n + 1), 500);
    return () => clearInterval(id);
  }, [running]);
  return (Date.now() - start.current) / 1000;
}

export const KIND = { lecture: "Lecture", meeting: "Meeting", timer: "Timer", schedule: "Scheduled" };
const START = { lecture: 3540, meeting: 1800, timer: 900 };

// what happens when the time is up
export function AfterChoice({ value, onChange, sensor }) {
  return (
    <div>
      <p className="mb-1 text-sm font-semibold">When time is up</p>
      <div className="grid grid-cols-2 gap-1 rounded-2xl bg-soft p-1">
        {[["auto", "Auto (motion)"], ["off", "Turn off"]].map(([v, label]) => (
          <button type="button" key={v} aria-pressed={value === v} onClick={() => onChange(v)} className={`rounded-xl py-1.5 text-sm font-bold ${value === v ? "bg-sun text-[#1c1503]" : "text-muted"}`}>{label}</button>
        ))}
      </div>
      <p className="mt-1 text-xs text-muted">{value === "off" ? "Switches off even if people are moving, and stays off." : `Stays on while there is motion, then off ${words(sensor)} after the last movement.`}</p>
    </div>
  );
}

// one compact card per running session
export function SessionRow({ name, keys, t, age, send }) {
  const what = keys.length === 2 ? "Light and fan" : keys[0] === "fan" ? "Fan" : "Light";
  const next = t.after === "off" ? "auto" : "off";
  const small = "rounded-lg px-1 py-1.5 text-xs font-bold active:scale-95";
  return (
    <div className="rounded-2xl bg-ink px-3 py-2 text-page">
      <div className="flex items-center justify-between gap-2">
        <p className="min-w-0 truncate text-sm font-semibold">{name} <span className="opacity-70">· {what}</span></p>
        <p className="font-display text-xl font-extrabold tabular-nums">{clock(t.left - age)}</p>
      </div>
      <button onClick={() => send({ timer: { keys, after: next } }, next === "off" ? "Will turn off when time is up" : "Will go to Auto when time is up")} className="mb-1.5 text-xs opacity-80">
        Then: <b>{t.after === "off" ? "turn off" : "Auto (motion)"}</b> · <span className="underline">change</span>
      </button>
      <div className="grid grid-cols-3 gap-1.5">
        <button className={`${small} bg-page/15`} onClick={() => send({ timer: { keys, add: 300 } }, "Added 5 minutes")}>+5 min</button>
        <button className={`${small} bg-safe text-white`} onClick={() => send({ timer: { keys, end: "auto" } }, "Ended, now on Auto")}>End → Auto</button>
        <button className={`${small} bg-alarm text-white`} onClick={() => send({ timer: { keys, end: "off" } }, "Turned off")}>Turn off</button>
      </div>
    </div>
  );
}

// small bottom sheet: what to switch on, for how long
export function TimerSheet({ kind, keys, forever, temp, limit, sensor, after: afterDefault, onStart, onForever, onClose }) {
  const [use, setUse] = useState(keys);
  const [secs, setSecs] = useState(START[kind]);
  const [custom, setCustom] = useState("");
  const [unit, setUnit] = useState("min");
  const [after, setAfter] = useState(afterDefault);
  const [wait, setWait] = useState(sensor);       // the sensor timer: off after no motion
  const [warm, setWarm] = useState(false);       // the user agreed to run the fan in a cool room
  const cold = temp != null && temp <= limit;
  const session = keys.length === 2;
  // a fan-only request asks first; a lecture or meeting asks when Start is pressed
  const [asking, setAsking] = useState(!session && keys[0] === "fan" && cold);

  useEffect(() => {
    const esc = e => e.key === "Escape" && onClose();
    addEventListener("keydown", esc);
    return () => removeEventListener("keydown", esc);
  }, [onClose]);

  const total = custom === "" ? secs : Math.round(parseFloat(custom) * UNITS[unit]);
  const valid = total === 0 || (total >= 5 && total <= MAX_SECS);
  const go = (list = use, agreed = warm) => {
    if (list.includes("fan") && cold && !agreed) return setAsking(true);
    if (total === 0) onForever(list);
    else onStart(list, total, after, wait);
  };
  const yes = () => { setWarm(true); setAsking(false); if (session) go(use, true); };
  const no = () => { if (!session) return onClose(); setUse(["light"]); setAsking(false); go(["light"]); };
  const chip = on => `rounded-xl px-1 py-2 text-sm font-semibold active:scale-95 ${on ? "bg-ink text-page" : "bg-soft"}`;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 sm:items-center" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={KIND[kind]} onClick={e => e.stopPropagation()} className="pop max-h-[90vh] w-full max-w-sm space-y-2.5 overflow-y-auto rounded-t-3xl border border-line bg-panel p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-2xl sm:rounded-3xl">
        <div className="flex items-center justify-between gap-2">
          <h2 className="title !text-lg">{session ? `Start ${KIND[kind].toLowerCase()}` : `${keys[0] === "fan" ? "Fan" : "Light"} on for`}</h2>
          <button onClick={onClose} aria-label="Close" className="px-2 text-2xl leading-none text-muted">×</button>
        </div>

        {asking ? (
          <>
            <p className="rounded-2xl bg-sun/20 p-3 text-sm font-semibold">It is {temp} °C, not above your {limit} °C limit. Run the fan anyway?</p>
            <div className="grid grid-cols-2 gap-2">
              <button onClick={no} className="btn-soft">{session ? "No, light only" : "No, cancel"}</button>
              <button autoFocus onClick={yes} className="btn-main">Yes, run fan</button>
            </div>
          </>
        ) : (
          <>
            {session && (
              <div className="grid grid-cols-2 gap-1.5">
                {["light", "fan"].map(k => (
                  <button key={k} aria-pressed={use.includes(k)} onClick={() => setUse(use.includes(k) ? use.filter(x => x !== k) : [...use, k])}
                    className={`rounded-xl border-2 py-1.5 text-sm font-semibold ${use.includes(k) ? "border-sun bg-sun/20" : "border-line text-muted"}`}>{use.includes(k) ? "✓ " : ""}{k === "fan" ? "Fan" : "Light"}</button>
                ))}
              </div>
            )}
            <div className={`grid gap-1 ${forever ? "grid-cols-6" : "grid-cols-5"}`}>
              {[900, 1800, 3000, 3540, 3600].map(v => (
                <button key={v} aria-pressed={custom === "" && secs === v} onClick={() => { setSecs(v); setCustom(""); }} className={chip(custom === "" && secs === v)}>{v === 3600 ? "1 h" : `${v / 60} m`}</button>
              ))}
              {forever && <button aria-label="No time limit" aria-pressed={custom === "" && secs === 0} onClick={() => { setSecs(0); setCustom(""); }} className={chip(custom === "" && secs === 0)}>∞</button>}
            </div>
            <div className="flex items-center gap-1.5">
              <span className="shrink-0 text-sm text-muted">or</span>
              <input type="number" inputMode="decimal" step="any" min="0" aria-label="Custom time" placeholder="e.g. 1.5" value={custom} onChange={e => setCustom(e.target.value)} className="field min-w-0 flex-1 !py-1.5" />
              <select aria-label="Unit" value={unit} onChange={e => setUnit(e.target.value)} className="field !w-24 shrink-0 !px-2 !py-1.5">
                {Object.keys(UNITS).map(u => <option key={u} value={u}>{u}</option>)}
              </select>
            </div>
            {!valid && <p role="alert" className="text-sm font-semibold text-alarm">Enter a time from 5 seconds to 1 hour.</p>}
            {total !== 0 && <AfterChoice value={after} onChange={setAfter} sensor={wait} />}
            {total !== 0 && after === "auto" && (
              <div className="grid grid-cols-4 gap-1" aria-label="Sensor timer">
                {[...new Set([sensor, 60, 300, 600])].slice(0, 4).sort((a, b) => a - b).map(v => (
                  <button key={v} aria-pressed={wait === v} onClick={() => setWait(v)} className={chip(wait === v)}>{words(v)}</button>
                ))}
              </div>
            )}
            <button disabled={!valid || !use.length} onClick={() => go()} className="btn-main w-full">{!use.length ? "Choose light or fan" : total === 0 ? "Turn on, no time limit" : `Start · ${valid ? words(total) : ""}`}</button>
          </>
        )}
      </div>
    </div>
  );
}
