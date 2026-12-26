// Isometric classroom drawn from live sensor state
const iso = (x, y, z = 0) => [300 + (x - y) * 0.866, 150 + (x + y) * 0.5 - z];
const pts = list => list.map(p => iso(...p).join(",")).join(" ");

function Box({ x, y, z, w, d, h, top, side }) {
  return (
    <g>
      <polygon points={pts([[x, y + d, z + h], [x + w, y + d, z + h], [x + w, y + d, z], [x, y + d, z]])} fill={side} />
      <polygon points={pts([[x + w, y, z + h], [x + w, y + d, z + h], [x + w, y + d, z], [x + w, y, z]])} fill={side} style={{ filter: "brightness(.82)" }} />
      <polygon points={pts([[x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]])} fill={top} />
    </g>
  );
}

export default function Room({ d, danger, blink, speed = 3 }) {
  const [lx, ly] = iso(90, 180, 165);
  const [fx, fy] = iso(170, 130, 180);
  const [px, py] = iso(0, 215, 120);
  const [sx, sy] = iso(215, 25, 0);
  return (
    <svg viewBox="40 -45 520 495" className="mx-auto block max-h-[215px] w-full sm:max-h-[470px]" role="img"
      aria-label={`Classroom. Light ${d.light ? "on" : "off"}, fan ${d.fan ? "on" : "off"}, ${(d.pir ?? d.motion) ? "motion detected" : "no motion"}${danger ? ", danger" : ""}`}>
      <polygon points={pts([[0, 0, 0], [0, 280, 0], [0, 280, 190], [0, 0, 190]])} fill="var(--wall-a)" />
      <polygon points={pts([[0, 0, 0], [280, 0, 0], [280, 0, 190], [0, 0, 190]])} fill="var(--wall-b)" />
      <polygon points={pts([[0, 0], [280, 0], [280, 280], [0, 280]])} fill="var(--floor)" />
      <polygon points={pts([[0, 280], [280, 280], [280, 280, -14], [0, 280, -14]])} fill="var(--floor-edge)" />
      <polygon points={pts([[280, 0], [280, 280], [280, 280, -14], [280, 0, -14]])} fill="var(--floor-edge)" style={{ filter: "brightness(.85)" }} />

      {/* board and window */}
      <polygon points={pts([[55, 0, 55], [225, 0, 55], [225, 0, 135], [55, 0, 135]])} fill="#17594a" stroke="var(--wood)" strokeWidth="5" />
      <polyline points={pts([[75, 0, 112], [150, 0, 112]])} stroke="#e8f5ee" strokeWidth="3" strokeLinecap="round" opacity=".8" />
      <polyline points={pts([[75, 0, 90], [190, 0, 90]])} stroke="#e8f5ee" strokeWidth="3" strokeLinecap="round" opacity=".5" />
      <polygon points={pts([[0, 60, 60], [0, 150, 60], [0, 150, 135], [0, 60, 135]])} fill="var(--window)" stroke="#fff" strokeOpacity=".7" strokeWidth="5" />
      <polyline points={pts([[0, 105, 60], [0, 105, 135]])} stroke="#fff" strokeOpacity=".7" strokeWidth="4" />

      {[60, 140, 215].map(y => [50, 130, 210].map(x => (
        <g key={`${x}-${y}`}>
          <Box x={x + 4} y={y + 4} z={0} w={3} d={3} h={28} top="var(--leg)" side="var(--leg)" />
          <Box x={x + 38} y={y + 20} z={0} w={3} d={3} h={28} top="var(--leg)" side="var(--leg)" />
          <Box x={x} y={y} z={28} w={45} d={28} h={5} top="var(--wood)" side="var(--wood-side)" />
        </g>
      )))}

      {/* lamp */}
      <g className={blink ? "strobe" : ""} style={{ opacity: d.light ? 0.3 + 0.7 * (d.bright ?? 100) / 100 : 1, animationDuration: `${blink * 2}ms` }}>
      <g style={{ opacity: d.light ? 1 : 0, transition: "opacity .6s", mixBlendMode: "soft-light" }}>
        <polygon points={`${lx},${ly} ${iso(15, 240).join(",")} ${iso(130, 265).join(",")} ${iso(185, 140).join(",")}`} fill="#fff3a0" />
      </g>
      <polygon points={`${lx},${ly} ${iso(20, 235).join(",")} ${iso(125, 260).join(",")} ${iso(180, 140).join(",")}`} fill="#ffd34d" style={{ opacity: d.light ? 0.28 : 0, transition: "opacity .6s" }} />
      <line x1={lx} y1={ly - 45} x2={lx} y2={ly} stroke="var(--leg)" strokeWidth="2" />
      <circle cx={lx} cy={ly} r="30" fill="#ffd34d" style={{ opacity: d.light ? 0.35 : 0, transition: "opacity .6s" }} />
      <circle cx={lx} cy={ly} r="11" fill={d.light ? "#ffe27a" : "#8b97ab"} />
      </g>

      {/* ceiling fan: rotate in a flat circle, then squash for perspective */}
      <line x1={fx} y1={fy - 45} x2={fx} y2={fy} stroke="var(--leg)" strokeWidth="4" />
      <g transform={`translate(${fx} ${fy}) scale(1 .45)`}>
        <g className={d.fan ? "spin" : ""} style={{ animationDuration: `${[1.6, 1.1, 0.8, 0.55, 0.35][speed - 1] ?? 0.8}s` }}>
          {[0, 120, 240].map(a => <ellipse key={a} cx="0" cy="-34" rx="13" ry="34" transform={`rotate(${a})`} fill={d.fan ? "rgb(var(--sky))" : "var(--leg)"} />)}
        </g>
        <circle r="13" fill="var(--wood-side)" />
      </g>

      {/* PIR sensor */}
      {(d.pir ?? d.motion) && [0, 0.6, 1.2].map(t => <circle key={t} cx={px} cy={py} r="14" fill="none" stroke="rgb(var(--sun))" strokeWidth="2.5" className="radar" style={{ animationDelay: `${t}s` }} />)}
      <circle cx={px} cy={py} r="10" fill="#f4f6fa" stroke="var(--leg)" strokeWidth="2" />
      <circle cx={px} cy={py} r="3.5" fill={(d.pir ?? d.motion) ? "rgb(var(--sun))" : "var(--leg)"} />

      {(d.flame || d.fire) && (
        <g className="flame">
          <path transform={`translate(${sx} ${sy})`} d="M0 -62C24 -34 30 0 0 4C-30 2 -28 -24 -10 -38C-10 -24 -2 -22 2 -24C-6 -38 -6 -50 0 -62Z" fill="#ff7a1a" />
          <path transform={`translate(${sx} ${sy})`} d="M1 -30C13 -17 14 0 0 1C-14 0 -13 -12 -4 -19C-3 -12 3 -11 3 -15C1 -21 0 -26 1 -30Z" fill="#ffd34d" />
        </g>
      )}
      {d.smoke && [0, 0.8, 1.6, 2.4].map((t, i) => <circle key={t} cx={sx + (i % 2 ? 18 : -12)} cy={sy - 40} r="20" fill="#8c96a8" className="smoke" style={{ animationDelay: `${t}s` }} />)}
      {danger && <polygon points={pts([[0, 0], [280, 0], [280, 280], [0, 280]])} fill="#ff2d3d" opacity=".25" className="blink" />}
    </svg>
  );
}
