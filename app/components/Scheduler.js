"use client";
import { useState } from "react";
import { Switch, words } from "./Timer";

const DAYS = { once: "Once", daily: "Every day", weekdays: "Mon to Fri" };
const FAN = { temp: "If it is warm", on: "Always on", off: "Don’t use" };

export const when = at => {
  const d = new Date(at), time = d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  const days = Math.round((new Date(at).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 86400000);
  return days === 0 ? time : days === 1 ? `Tomorrow ${time}` : `${d.toLocaleDateString([], { weekday: "short" })} ${time}`;
};
const away = at => {
  const m = Math.max(0, Math.ceil((at - Date.now()) / 60000));
  return m < 60 ? `in ${m} min` : `in ${Math.floor(m / 60)} h ${m % 60} min`;
};
const what = s => [s.light && "Light", s.fan === "on" ? "Fan" : s.fan === "temp" && "Fan if warm"].filter(Boolean).join(" + ");

function Choice({ label, value, onChange, options }) {
  return (
    <div>
      <p className="mb-1 text-sm font-semibold">{label}</p>
      <div className="grid gap-1 rounded-2xl bg-soft p-1" style={{ gridTemplateColumns: `repeat(${options.length}, 1fr)` }} role="group" aria-label={label}>
        {options.map(([v, text]) => (
          <button type="button" key={v} aria-pressed={value === v} onClick={() => onChange(v)} className={`rounded-xl px-1 py-2 text-sm font-bold ${value === v ? "bg-sun text-[#1c1503]" : "text-muted"}`}>{text}</button>
        ))}
      </div>
    </div>
  );
}

export default function Scheduler({ list, limit, send, className = "" }) {
  const [mode, setMode] = useState("time");
  const [time, setTime] = useState("08:00");
  const [repeat, setRepeat] = useState("daily");
  const [wait, setWait] = useState("2");
  const [unit, setUnit] = useState("hour");
  const [mins, setMins] = useState("50");
  const [light, setLight] = useState(true);
  const [fan, setFan] = useState("temp");
  const [off, setOff] = useState(false);

  const add = async e => {
    e.preventDefault();
    const start = mode === "time" ? { time, repeat } : { delay: Math.round(parseFloat(wait) * (unit === "hour" ? 3600 : 60)) };
    await send({ schedule: { add: { ...start, tz: -new Date().getTimezoneOffset(), secs: Math.round(parseFloat(mins) * 60), light, fan, after: off ? "off" : "auto" } } }, "Schedule added");
  };

  return (
    <section id="schedule" className={`panel lg:col-span-2 lg:self-start ${className}`}>
      <h2 className="title">Schedule</h2>
      <p className="mb-4 text-sm text-muted">Switch the room on by itself. The board has to be powered and online.</p>
      <div className="grid gap-5 lg:grid-cols-2">
        <form onSubmit={add} className="space-y-3">
          <Choice label="Start" value={mode} onChange={setMode} options={[["time", "At a time"], ["delay", "After a while"]]} />
          {mode === "time" ? (
            <>
              <input type="time" required aria-label="Start time" value={time} onChange={e => setTime(e.target.value)} className="field" />
              <Choice label="Repeat" value={repeat} onChange={setRepeat} options={Object.entries(DAYS)} />
            </>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-sm">Start in</span>
              <input type="number" required step="any" min="0" aria-label="Wait" value={wait} onChange={e => setWait(e.target.value)} className="field min-w-0 flex-1" />
              <select aria-label="Wait unit" value={unit} onChange={e => setUnit(e.target.value)} className="field !w-28 shrink-0"><option value="min">min</option><option value="hour">hour</option></select>
            </div>
          )}
          <div>
            <p className="mb-1 text-sm font-semibold">Run for (minutes, up to 60)</p>
            <div className="flex gap-1.5">
              {["30", "50", "60"].map(v => <button type="button" key={v} aria-pressed={mins === v} onClick={() => setMins(v)} className={`btn !px-3 text-sm ${mins === v ? "bg-ink text-page" : "bg-soft"}`}>{v}</button>)}
              <input type="number" required step="any" min="0.1" max="60" aria-label="Run for minutes" value={mins} onChange={e => setMins(e.target.value)} className="field min-w-0 flex-1" />
            </div>
          </div>
          <Switch on={light} onClick={() => setLight(!light)}>Light on</Switch>
          <Choice label={`Fan (warm means above ${limit} °C)`} value={fan} onChange={setFan} options={Object.entries(FAN)} />
          <Switch on={off} onClick={() => setOff(!off)} hint={off ? "Switches off at the end, even if people are moving." : "After the time, it stays on while there is motion."}>Turn off when time ends</Switch>
          <button className="btn-main w-full">Add schedule</button>
        </form>

        <ul className="space-y-2">
          {[...list].sort((a, b) => a.next - b.next).map(s => (
            <li key={s.id} className={`pop rounded-2xl border p-3 ${s.on ? "border-sun/70 bg-sun/10" : "border-line bg-soft/60"}`}>
              <div className="flex items-center justify-between gap-2">
                <p className={`font-display text-xl font-extrabold ${s.on ? "" : "text-muted"}`}>{when(s.next)}</p>
                <button role="switch" aria-checked={s.on} aria-label={`Schedule at ${when(s.next)}`} onClick={() => send({ schedule: { change: { id: s.id, on: !s.on } } }, s.on ? "Schedule paused" : "Schedule on")}
                  className={`flex h-7 w-12 shrink-0 rounded-full p-1 transition ${s.on ? "bg-safe" : "bg-line"}`}><span className={`h-5 w-5 rounded-full bg-white shadow transition ${s.on ? "translate-x-5" : ""}`} /></button>
              </div>
              <p className="text-sm">{DAYS[s.repeat]} · {words(s.secs)} · {what(s)}{s.on && <span className="text-muted"> · {away(s.next)}</span>}</p>
              <div className="mt-2 flex items-center justify-between gap-2">
                <button onClick={() => send({ schedule: { change: { id: s.id, after: s.after === "off" ? "auto" : "off" } } }, s.after === "off" ? "Will stay on with motion" : "Will turn off at the end")}
                  className="rounded-lg border border-line bg-panel px-2 py-1 text-xs font-bold">Then: {s.after === "off" ? "turn off" : "Auto (motion)"}</button>
                <button onClick={() => send({ schedule: { remove: s.id } }, "Schedule deleted")} className="text-sm font-semibold text-alarm">Delete</button>
              </div>
            </li>
          ))}
          {!list.length && <li className="rounded-2xl border border-dashed border-line p-4 text-sm text-muted">No schedules yet. For a class at 8:00, keep the values shown and press Add schedule.</li>}
        </ul>
      </div>
    </section>
  );
}
