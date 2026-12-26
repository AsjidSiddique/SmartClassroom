"use client";
import { AdminNav } from "./Manage";
import { useState } from "react";

const TYPES = ["War or air raid", "Attack or intruder", "Fire drill", "Evacuate now"];

export function Alerts({ room, s, d }) {
  const admin = room.state.me?.r !== "student";
  const danger = d.smoke || d.flame;
  return (
    <div className="mb-3 space-y-2">
      {room.state.me && <p className="flex items-center justify-between text-sm font-semibold">
        <span>{room.state.me.u} · {admin ? "Admin" : "Student"}</span>
        <button onClick={room.signOut} className="btn-soft text-sm">Sign out</button>
      </p>}
      {s.emergency && <div role="alert" className="alarm rounded-2xl bg-alarm p-4 text-center text-xl font-bold text-white">
        EMERGENCY: {s.emergency.type}
        {admin && <button onClick={() => room.send({ emergency: null }, "Emergency ended")} className="btn mt-2 w-full bg-white text-alarm">End emergency</button>}
      </div>}
      {admin && danger && s.auto_buzz === false && !s.siren && <div role="alert" className="panel space-y-2 border-2 border-alarm">
        <p className="font-bold">Smoke or flame detected. Sound the alarm?</p>
        <div className="grid grid-cols-2 gap-2">
          <button onClick={() => room.send({ alarm: "confirm" }, "Alarm on")} className="btn bg-alarm text-white">Sound alarm</button>
          <button onClick={() => room.send({ alarm: "stop" }, "Kept silent")} className="btn-soft">Keep silent</button>
        </div>
      </div>}
    </div>
  );
}

function MotionLive({ room }) {
  const { data: d, online } = room.state;
  const rows = [
    ["Sensor signal (D27)", !(d.fw >= 4) ? "Upload the new board code" : d.raw ? `ON for ${d.pir_secs}s` : "OFF"],
    ["IR sensor (D19)", d.ir == null ? "Upload the new board code" : d.ir ? "Object detected" : "Clear"],
    ["System decision", d.pir ? "Movement now" : d.motion ? "No movement, timer running" : "No movement"],
    ["Last movement", d.quiet == null || d.quiet < 0 ? "None yet" : `${d.quiet}s ago`],
    ["Light turns off in", d.left ? `${d.left}s` : "–"],
  ];
  return (
    <div className="rounded-2xl bg-soft p-3">
      <h3 className="font-bold">Motion sensor, live</h3>
      {!online ? <p>ESP32 is offline</p> : <>
        {rows.map(([k, v]) => <p key={k} className="flex justify-between gap-3"><span>{k}</span><b>{v}</b></p>)}
        {d.warm && <p className="text-sm">Warming up, wait a minute.</p>}
        {d.sensors?.pir === "stuck" && <p className="text-sm text-alarm">Signal is stuck on. Check the knobs, jumper and OUT wire.</p>}
      </>}
    </div>
  );
}

export function AdminPanel({ room, s, className }) {
  const [type, setType] = useState(TYPES[0]);


  return (
    <section className={`panel space-y-3 lg:col-span-3 ${className}`}>
      <h2 className="title">Admin</h2>
      <MotionLive room={room} />
      <label className="flex flex-wrap items-center justify-between gap-2 font-semibold">Motion detection
        <select className="field !w-auto" value={s.detect || "both"} onChange={e => room.send({ detect: e.target.value }, "Saved")}>
          <option value="either">Instant: PIR or IR</option><option value="both">Strict: PIR and IR</option>
        </select>
      </label>
      {room.state.data.hold && <p role="alert" className="text-alarm">Local control is on at the board. Website light, fan and timer changes are paused.</p>}
      <div><h3 className="font-bold">Latest logs</h3>
        <ul className="max-h-48 overflow-auto">{(room.state.events || []).map((e, i) => <li key={i} className="flex justify-between gap-3 border-b border-line py-1"><span>{e.text}</span><time className="text-muted">{new Date(e.at).toLocaleTimeString()}</time></li>)}</ul>
      </div>
      <label className="flex justify-between font-semibold">Sound buzzer automatically on smoke or flame
        <input type="checkbox" checked={!!s.auto_buzz} onChange={e => room.send({ auto_buzz: e.target.checked }, "Saved")} />
      </label>
      <div className="flex gap-2">
        <select aria-label="Emergency type" className="field" value={type} onChange={e => setType(e.target.value)}>{TYPES.map(t => <option key={t}>{t}</option>)}</select>
        <button className="btn bg-alarm text-white" onClick={() => confirm(`Send "${type}" alert, buzzer and email?`) && room.send({ emergency: { type } }, "Emergency sent")}>Send</button>
      </div>
      <AdminNav className="lg:hidden" />
    </section>
  );
}
