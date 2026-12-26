"use client";
import { useState } from "react";

// One reading over time, with hover to inspect a point
export default function Trend({ label, unit, color, points }) {
  const [hover, setHover] = useState(null);
  const values = points.map(p => p.v);
  const min = Math.min(...values), max = Math.max(...values), span = max - min || 1;
  const X = i => (values.length < 2 ? 0 : (i / (values.length - 1)) * 300);
  const Y = v => (max === min ? 40 : 72 - ((v - min) / span) * 64);
  const line = values.map((v, i) => `${X(i)},${Y(v)}`).join(" ");
  const shown = points[hover] ?? points[points.length - 1];
  const pick = e => {
    const box = e.currentTarget.getBoundingClientRect();
    setHover(Math.round(Math.min(1, Math.max(0, (e.clientX - box.left) / box.width)) * (values.length - 1)));
  };
  return (
    <div className="min-w-0">
      <div className="flex items-baseline justify-between">
        <h3 className="font-semibold">{label}</h3>
        <p className="font-display text-2xl font-bold tabular-nums">{shown ? `${shown.v}${unit}` : "–"}</p>
      </div>
      {values.length > 1 ? (
        <>
          <svg viewBox="0 0 300 80" preserveAspectRatio="none" className="mt-2 h-20 w-full touch-none" style={{ color: `rgb(var(--${color}))` }}
            onPointerMove={pick} onPointerLeave={() => setHover(null)} role="img" aria-label={`${label} from ${min} to ${max}${unit}`}>
            <polygon points={`0,80 ${line} 300,80`} fill="currentColor" opacity=".13" />
            <polyline points={line} fill="none" stroke="currentColor" strokeWidth="2.5" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
            {hover !== null && <line x1={X(hover)} x2={X(hover)} y1="0" y2="80" stroke="currentColor" vectorEffect="non-scaling-stroke" />}
          </svg>
          <p className="mt-1 text-xs text-muted">{hover !== null ? new Date(shown.at).toLocaleTimeString() : `Low ${min}${unit}, high ${max}${unit}`}</p>
        </>
      ) : <p className="mt-2 grid h-20 place-items-center text-sm text-muted">Waiting for readings</p>}
    </div>
  );
}
