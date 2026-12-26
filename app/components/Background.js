"use client";
import { useEffect, useRef } from "react";

// A dot field that behaves like the room's sensors: ripples for motion, smoke and embers for danger.
export default function Background({ motion, smoke, flame, paused }) {
  const ref = useRef(null);
  const live = useRef({});
  live.current = { motion, smoke, flame };

  useEffect(() => {
    const canvas = ref.current, c = canvas.getContext("2d");
    const still = paused || matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w, h, frame, last = 0, nextPing = 0, rings = [], bits = [];
    const mouse = { x: -999, y: -999 };

    const color = name => getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim().split(" ").join(",");
    const resize = () => {
      const ratio = Math.min(devicePixelRatio || 1, 2);
      w = innerWidth; h = innerHeight;
      canvas.width = w * ratio; canvas.height = h * ratio;
      c.setTransform(ratio, 0, 0, ratio, 0, 0);
      if (still) draw(0);
    };
    const move = e => { mouse.x = e.clientX; mouse.y = e.clientY; };
    const click = e => rings.push({ x: e.clientX, y: e.clientY, born: last });

    function draw(now) {
      const { motion, smoke, flame } = live.current;
      const ink = color("ink"), accent = color(smoke || flame ? "alarm" : motion ? "sun" : "sky");
      c.clearRect(0, 0, w, h);

      if (!still && now > nextPing) {
        rings.push({ x: Math.random() * w, y: Math.random() * h, born: now });
        nextPing = now + (motion ? 650 : 2200);
      }
      rings = rings.filter(r => now - r.born < 3200);

      const gap = 34;
      for (let x = gap / 2; x < w; x += gap) for (let y = gap / 2; y < h; y += gap) {
        let lift = 0;
        for (const r of rings) {
          const age = now - r.born, off = Math.abs(Math.hypot(x - r.x, y - r.y) - age * 0.16);
          if (off < 40) lift = Math.max(lift, (1 - off / 40) * (1 - age / 3200));
        }
        lift = Math.max(lift, 1 - Math.hypot(x - mouse.x, y - mouse.y) / 120);
        const drift = still ? 0 : Math.sin(now / 1400 + x / 130 + y / 90);
        c.fillStyle = lift > 0.02 ? `rgba(${accent},${0.2 + lift * 0.75})` : `rgba(${ink},${0.11 + drift * 0.05})`;
        c.beginPath();
        c.arc(x, y + drift * 3 - lift * 5, 1.4 + lift * 2.8, 0, 7);
        c.fill();
      }

      if (!still && flame && Math.random() < 0.6) bits.push({ x: Math.random() * w, y: h + 10, r: 1 + Math.random() * 3, vy: -1 - Math.random() * 2.5, fire: true, life: 1 });
      if (!still && smoke && Math.random() < 0.12) bits.push({ x: Math.random() * w, y: h + 80, r: 30 + Math.random() * 60, vy: -0.6 - Math.random(), life: 1 });
      bits = bits.filter(b => (b.life -= b.fire ? 0.005 : 0.0022) > 0);
      for (const b of bits) {
        b.y += b.vy; b.x += Math.sin(now / 500 + b.r) * 0.5;
        if (!b.fire) b.r += 0.2;
        c.fillStyle = b.fire ? `rgba(255,${110 + b.r * 30},40,${b.life})` : `rgba(130,140,155,${b.life * 0.13})`;
        c.beginPath(); c.arc(b.x, b.y, b.r, 0, 7); c.fill();
      }
    }

    const loop = now => { last = now; draw(now); frame = requestAnimationFrame(loop); };
    resize();
    addEventListener("resize", resize);
    let observer;
    if (still) {
      observer = new MutationObserver(() => draw(0));
      observer.observe(document.documentElement, { attributeFilter: ["class"] });
    } else {
      addEventListener("pointermove", move);
      addEventListener("pointerdown", click);
      frame = requestAnimationFrame(loop);
    }
    return () => {
      cancelAnimationFrame(frame); observer?.disconnect();
      removeEventListener("resize", resize); removeEventListener("pointermove", move); removeEventListener("pointerdown", click);
    };
  }, [paused]);

  return (
    <>
      <div aria-hidden className="pointer-events-none fixed inset-0 -z-20" style={{ background: "radial-gradient(60vw 50vh at 8% 0%, rgb(var(--sky) / .20), transparent 70%), radial-gradient(55vw 55vh at 100% 25%, rgb(var(--sun) / .17), transparent 70%), radial-gradient(60vw 50vh at 50% 110%, rgb(var(--safe) / .16), transparent 70%)" }} />
      <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 -z-10 h-screen w-screen" />
    </>
  );
}
