"use client";
import { useRef, useState } from "react";

// point on the dial; 0 degrees is straight up
const at = (deg, r) => [100 + r * Math.sin(deg * Math.PI / 180), 100 - r * Math.cos(deg * Math.PI / 180)].map(n => n.toFixed(2));
const arc = (from, to) => `M${at(from, 78)} A78 78 0 ${to - from > 180 ? 1 : 0} 1 ${at(to, 78)}`;
const angle = level => -135 + (level - 1) * 67.5;

export function Levels({ value, onChange, label }) {
  return (
    <div className="grid grid-cols-5 gap-1.5" role="group" aria-label={label}>
      {[1, 2, 3, 4, 5].map(n => (
        <button key={n} aria-pressed={value === n} onClick={() => onChange(n)} className={`rounded-xl py-2 font-display font-bold transition active:scale-95 ${value === n ? "bg-sun text-[#1c1503]" : "bg-soft text-muted"}`}>{n}</button>
      ))}
    </div>
  );
}

// A regulator knob: drag around it, or use the arrow keys, for speed 1 to 5
export default function Dial({ value, onChange, running }) {
  const [drag, setDrag] = useState(null);
  const latest = useRef(null);
  const level = drag ?? value;

  const pick = e => {
    const box = e.currentTarget.getBoundingClientRect();
    const deg = Math.atan2(e.clientX - box.left - box.width / 2, box.top + box.height / 2 - e.clientY) * 180 / Math.PI;
    latest.current = Math.round((Math.max(-135, Math.min(135, deg)) + 135) / 67.5) + 1;
    setDrag(latest.current);
  };
  const release = async () => {
    const next = latest.current;
    latest.current = null;
    if (next != null && next !== value) await onChange(next);
    setDrag(null);
  };
  const keys = e => {
    const step = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = Math.max(1, Math.min(5, value + step));
    if (next !== value) onChange(next);
  };

  return (
    <svg viewBox="0 0 200 180" className="mx-auto block w-52 max-w-full cursor-pointer select-none" style={{ touchAction: "none" }}
      role="slider" tabIndex={0} aria-label="Fan speed" aria-valuemin={1} aria-valuemax={5} aria-valuenow={level}
      onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); pick(e); }}
      onPointerMove={e => e.buttons && latest.current != null && pick(e)}
      onPointerUp={release} onPointerCancel={() => { latest.current = null; setDrag(null); }} onKeyDown={keys}>
      <path d={arc(-135, 135)} fill="none" stroke="rgb(var(--line))" strokeWidth="14" strokeLinecap="round" />
      {level > 1 && <path d={arc(-135, angle(level))} fill="none" stroke="rgb(var(--sun))" strokeWidth="14" strokeLinecap="round" />}
      {[1, 2, 3, 4, 5].map(n => <circle key={n} cx={at(angle(n), 78)[0]} cy={at(angle(n), 78)[1]} r="3" fill={n <= level ? "#1c1503" : "rgb(var(--muted))"} />)}
      <circle cx="100" cy="100" r="56" fill="rgb(var(--panel))" stroke="rgb(var(--line))" strokeWidth="2" style={{ filter: "drop-shadow(0 8px 10px rgb(10 25 55 / .25))" }} />
      <g style={{ transform: `rotate(${angle(level)}deg)`, transformOrigin: "100px 100px", transition: "transform .2s" }}>
        <circle cx="100" cy="54" r="5" fill="rgb(var(--sun))" />
      </g>
      <text x="100" y="110" textAnchor="middle" className="font-display" fontSize="38" fontWeight="800" fill="rgb(var(--ink))">{level}</text>
      <text x="100" y="130" textAnchor="middle" fontSize="12" fill="rgb(var(--muted))">{running ? "Running" : "Speed"}</text>
      <text x="38" y="176" textAnchor="middle" fontSize="12" fill="rgb(var(--muted))">Min</text>
      <text x="162" y="176" textAnchor="middle" fontSize="12" fill="rgb(var(--muted))">Max</text>
    </svg>
  );
}
