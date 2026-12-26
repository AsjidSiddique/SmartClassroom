"use client";
import { useState } from "react";
import { AfterChoice, DurationInput, KIND, SessionRow, Switch, TimerSheet, clock, useAge, useCountdown, words } from "./components/Timer";
import { AdminPanel, Alerts } from "./components/Roles";
import Background from "./components/Background";
import SensorCheck from "./components/SensorCheck";
import { sensorHealth } from "./lib/sensors";
import { InstallButton } from "./components/Pwa";
import Room from "./components/Room";
import Dial, { Levels } from "./components/Dial";
import ThemeToggle from "./components/ThemeToggle";
import Trend from "./components/Trend";
import Scheduler, { when } from "./components/Scheduler";
import { useClassroom } from "./lib/useClassroom";

const settingsList = [
  ["temp_limit", "Fan starts above", "°C", 1, 15, 50],
  ["max_watt", "Pin power limit", "W", 1, 0, 100],
];

const TABS = [
  ["home", "Home", "M3 11 12 4l9 7M5 10v10h5v-6h4v6h5V10"],
  ["controls", "Controls", "M4 7h10M18 7h2M4 17h2M10 17h10M16 4v6M8 14v6"],
  ["schedule", "Schedule", "M7 3v4M17 3v4M4 9h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM12 12v3l2 1"],
  ["sensors", "Sensors", "M3 12h4l3-8 4 16 3-8h4"],
  ["history", "Trend", "M12 7v5l3 2M3 12a9 9 0 1 0 3-6.700M6 2v4h4"],
  ["settings", "Settings", "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"],
];


const BLINK = [1000, 700, 500, 300, 200];   // milliseconds for blink speed 1 to 5

export default function Home() {
  const room = useClassroom();
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [sheet, setSheet] = useState(null);
  const [fanAsk, setFanAsk] = useState(false);
  const [visible, setVisible] = useState(false);
  const [pin, setPin] = useState({ p: "", watt: "" });
  const [still, setStill] = useState(false);
  const [drag, setDrag] = useState(null);
  const [remember, setRemember] = useState(true);
  const [tab, setTab] = useState("home");
  const { state, demo, toast, history, send } = room;
  // hooks must run on every render, before the signed-out screen returns early
  const autoLeft = useCountdown(state?.online && state.data.left ? Math.max(0, state.data.left - (state.age || 0) / 1000) : 0, state?.seen ?? state?.data);
  const age = useAge(state?.timers, Object.keys(state?.timers || {}).length > 0);

  const note = toast && (
    <p key={toast.id} role="status" className={`pop fixed bottom-24 left-1/2 z-50 lg:bottom-4 w-max max-w-[90vw] -translate-x-1/2 rounded-2xl px-5 py-3 font-semibold shadow-2xl ${toast.bad ? "bg-alarm text-white" : "bg-ink text-page"}`}>{toast.text}</p>
  );

  if (!state) return (
    <>
      <Background paused={still} />
      <div className="absolute right-4" style={{ top: "calc(1rem + env(safe-area-inset-top))" }}><ThemeToggle /></div>
      <main className="mx-auto grid min-h-screen max-w-5xl items-center gap-8 px-4 py-14 sm:px-5 sm:py-20 lg:grid-cols-2">
        <div>
          <img src="/logo.svg" alt="" width="84" height="84" className="pop mb-3 h-16 w-16 drop-shadow-xl sm:mb-5 sm:h-[84px] sm:w-[84px]" />
          <h1 className="font-display text-4xl font-extrabold leading-[1.02] tracking-tight sm:text-7xl">Smart classroom</h1>
          <p className="mt-2 max-w-md text-muted sm:mt-4 sm:text-lg">See who’s in the room, run the light and fan, and get warned about smoke and flame.</p>
          <form className="panel pop mt-5 max-w-md space-y-3 sm:mt-8" onSubmit={e => { e.preventDefault(); room.signIn(password, remember, username); }}>
            <input aria-label="Username" placeholder="Username" required autoComplete="username" autoCapitalize="none" className="field" value={username} onChange={e => setUsername(e.target.value)} />
            <label className="block font-semibold" htmlFor="password">Password</label>
            <div className="relative">
              <input id="password" required type={visible ? "text" : "password"} autoComplete="current-password" className="field pr-16" value={password} onChange={e => setPassword(e.target.value)} />
              <button type="button" onClick={() => setVisible(!visible)} className="absolute right-2 top-1/2 -translate-y-1/2 px-2 text-sm font-semibold text-muted">{visible ? "Hide" : "Show"}</button>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)} className="h-4 w-4 accent-sun" />
              Keep me signed in on this device
            </label>
            <button className="btn-main w-full" disabled={room.busy}>{room.busy ? "Opening…" : "Open dashboard"}</button>
            <button type="button" onClick={room.openDemo} className="btn-soft w-full">Try the demo</button>
            <InstallButton className="w-full !py-2.5" />
          </form>
        </div>
        <div className="hidden lg:block"><Room d={{ light: true, fan: true, motion: true }} /></div>
      </main>
      {note}
    </>
  );

  const { settings: s, online, events } = state;
  const d = online ? state.data : {};
  const danger = d.fire ? "Fire detected. Leave the room now." : d.flame ? "Flame detected. Check the room." : d.smoke ? "Smoke detected. Check the room." : "";
  const show = (v, unit = "") => (v == null ? "–" : v + unit);
  const bright = drag ?? s.bright ?? 100;
  const commit = async () => {
    if (drag == null) return;
    await send({ bright: drag }, `Brightness ${drag}%`);
    setDrag(null);
  };
  const speed = s.fan_speed ?? 3;
  const setSpeed = n => send({ fan_speed: n }, `Fan speed ${n}`);
  const blinkLevel = Math.max(1, BLINK.indexOf(s.blink_ms ?? 500) + 1);
  const timers = state.timers || {};
  const ask = (kind, keys, forever) => setSheet({ kind, keys, forever });
  const askFan = () => ask("timer", ["fan"], true);
  // light and fan started together are shown as one row
  const together = timers.light && timers.fan && timers.light.kind === timers.fan.kind && timers.light.left === timers.fan.left && timers.light.after === timers.fan.after;
  const rows = together ? [["light", "fan"]] : Object.keys(timers).map(k => [k]);
  const countdown = autoLeft && autoLeft < s.off_secs - 2;
  // the small print under a switch
  const status = k => {
    const t = timers[k];
    if (t) return `${clock(t.left - age)} left`;
    if (!d[k]) return s[k] === "off" ? "Off (manual)" : "Off";
    if (s[k] !== "auto") return "On (manual)";
    return countdown ? `Off in ${clock(autoLeft)}` : "On, motion";
  };
  const setMode = (k, m) => (k === "fan" && m === "on" ? (d.temp == null || d.temp < s.temp_limit ? setFanAsk(true) : askFan()) : send({ [k]: m }, `${k === "fan" ? "Fan" : "Light"} set to ${m}`));
  const series = k => history.filter(h => h[k] != null).map(h => ({ at: h.at, v: h[k] }));
  const lost = online ? new Set(sensorHealth(d).filter(x => x.state === "missing").map(x => x.id)) : new Set();
  const read = (id, value) => (lost.has(id) ? "Not connected" : value);
  const readings = [
    ["Temperature", read("dht", show(d.temp, " °C"))], ["Humidity", read("dht", show(d.hum, " %"))],
    ["Motion", online ? ((d.pir ?? d.motion) ? "Detected" : d.motion ? "Timer running" : "None") : "–"],
    ["Gas level", read("gas", d.warm ? "Warming up" : show(d.gas))], ["Light sensor", read("ldr", show(d.ldr))],
  ];

  // on small screens only the chosen tab is shown; large screens show everything
  const student = state.me?.r === "student";
  const allowed = name => !student || ["home", "controls", "sensors"].includes(name);
  const tabs = [...TABS.filter(t => allowed(t[0])), ...(state.me?.r === "admin" ? [["admin", "Admin", "M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z"]] : [])];
  const on = name => (!allowed(name) ? "hidden" : `sec-${name} scroll-mt-20 ${tab === name ? "" : "max-lg:hidden"}`);
  const go = name => { setTab(name); scrollTo(0, 0); };
  const next = (s.schedules || []).filter(x => x.on).sort((a, b) => a.next - b.next)[0];
  const openSchedule = () => { if (matchMedia("(min-width: 1024px)").matches) document.getElementById("schedule").scrollIntoView({ behavior: "smooth" }); else go("schedule"); };

  return (
    <>
      <Background motion={d.pir ?? d.motion} smoke={d.smoke} flame={d.flame} paused={still} />
      <div className="mx-auto max-w-6xl px-3 pb-24 sm:px-4 lg:pb-16">
        <header className="flex items-center justify-between gap-3 py-3 lg:py-6">
          <div className="flex min-w-0 items-center gap-3">
            <img src="/logo.svg" alt="" width="44" height="44" className="h-10 w-10 shrink-0 sm:h-11 sm:w-11" />
            <div className="min-w-0 lg:flex lg:items-center lg:gap-4">
              <h1 className="truncate font-display text-xl font-extrabold tracking-tight sm:text-3xl">Smart classroom</h1>
              <span className="flex w-max items-center gap-2 text-sm font-semibold lg:rounded-full lg:border lg:border-line lg:bg-panel/80 lg:px-3 lg:py-1">
                <span className={`h-2.5 w-2.5 rounded-full ${online ? "blink bg-safe" : "bg-muted"}`} />
                {demo ? "Demo data" : online ? "ESP32 online" : "ESP32 offline"}
              </span>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <InstallButton />
            <div className="hidden items-center gap-2 lg:flex">
              <ThemeToggle />
              <button onClick={() => setStill(!still)} aria-pressed={!still} className="btn-soft text-sm">{still ? "Play background" : "Pause background"}</button>
              <button onClick={room.signOut} className="btn-soft text-sm">{demo ? "Leave demo" : "Sign out"}</button>
            </div>
          </div>
        </header>
        <nav aria-label="All sections" className="sticky top-2 z-20 mb-4 hidden flex-wrap items-center gap-1 rounded-2xl border border-line bg-panel/95 p-1.5 shadow-sm backdrop-blur-xl lg:flex">
          {tabs.filter(t => t[0] !== "settings").map(([id, label, path]) => (
            <button key={id} onClick={() => { setTab(id); document.querySelector(`.sec-${id}`)?.scrollIntoView({ behavior: "smooth" }); }} aria-current={tab === id ? "page" : undefined}
              className={`btn flex items-center gap-2 text-sm ${tab === id ? "bg-sun text-[#1c1503]" : ""}`}>
              <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={path} /></svg>{label}
            </button>
          ))}
          {state.me?.r === "admin" && <span className="ml-auto flex gap-1">
            <a href="/users" className="btn btn-soft text-sm">Manage users</a>
            <a href="/history" className="btn btn-soft text-sm">Full history</a>
          </span>}
        </nav>

        {danger && !(student && s.auto_buzz === false && !s.siren) && <p role="alert" className="alarm pop mb-4 rounded-2xl bg-alarm p-4 text-center font-display text-xl font-bold text-white">{danger}</p>}

        <Alerts room={room} s={s} d={d} />

        <main className="grid gap-3 lg:grid-cols-3 lg:gap-4">
          <section className={`panel lg:col-span-2 lg:self-start ${on("home")}`}>
            <div className="stage relative mb-3 overflow-hidden rounded-2xl px-2 pb-1 pt-9">
              <p className="absolute left-2 top-2 flex items-center gap-1.5 rounded-full border border-line bg-panel/90 px-2.5 py-1 text-xs font-bold sm:text-sm">
                <span className={`h-2 w-2 rounded-full ${(d.pir ?? d.motion) ? "blink bg-sun" : "bg-muted"}`} />{!online ? "Offline" : (d.pir ?? d.motion) ? "Movement now" : d.motion ? "No movement, timer running" : "No movement"}
              </p>
              <p className="absolute right-2 top-2 rounded-full border border-line bg-panel/90 px-2.5 py-1 text-xs font-bold tabular-nums sm:text-sm">{d.temp == null ? "– °C" : `${d.temp} °C`}</p>
              <div className="mb-2 flex flex-wrap gap-2 text-sm font-semibold">
                {[["PIR", d.raw], ["IR", d.ir]].map(([name, on]) => <span key={name} className={`rounded-full px-3 py-1 ${online && on ? "bg-sun text-[#1c1503]" : "bg-soft text-muted"}`}>{name}: {!online ? "offline" : on == null ? "–" : on ? "detected" : "clear"}</span>)}
              </div>
              <Room d={d} danger={!!danger} blink={s.blink && d.light && !d.fire ? s.blink_ms ?? 500 : 0} speed={speed} />
            </div>
            {demo && (
              <div className="mb-3 grid grid-cols-3 gap-1.5 sm:flex sm:justify-center sm:gap-2" aria-label="Demo sensors">
                {[["motion", "Motion"], ["smoke", "Smoke"], ["flame", "Flame"]].map(([k, label]) => (
                  <button key={k} aria-pressed={demo.inputs[k]} onClick={() => room.simulate(k)} className={`btn !px-1 !py-2 text-sm sm:!px-4 ${demo.inputs[k] ? "bg-ink text-page" : "bg-soft"}`}>{demo.inputs[k] ? "Stop" : <><span className="hidden sm:inline">Simulate </span><span className="sm:hidden">Try </span></>} {label.toLowerCase()}</button>
                ))}
              </div>
            )}
            <div className="mb-2 space-y-1.5">
              {rows.map(keys => <SessionRow key={keys.join()} keys={keys} name={KIND[timers[keys[0]].kind]} t={timers[keys[0]]} age={age} send={send} />)}
              {!rows.length && (
                <div className="flex items-center gap-1.5">
                  <span className="mr-auto text-sm font-semibold">Start a session</span>
                  <button onClick={() => ask("lecture", ["light", "fan"])} className="btn-main !px-3 !py-1.5 text-sm">Lecture</button>
                  <button onClick={() => ask("meeting", ["light", "fan"])} className="btn !px-3 !py-1.5 bg-ink text-sm text-page">Meeting</button>
                </div>
              )}
            </div>
            <button onClick={openSchedule} className="mb-2 flex w-full items-center justify-between gap-2 rounded-2xl border border-line bg-soft/60 px-3 py-2 text-left text-sm">
              <span className="truncate">{next ? <>Next schedule: <b>{when(next.next)}</b></> : "No schedule yet"}</span>
              <span className="shrink-0 font-bold underline">{next ? "Edit" : "Add one"}</span>
            </button>
            <div className="mb-2 grid grid-cols-2 gap-2 lg:hidden">
              {[["light", "Light"], ["fan", "Fan"]].map(([k, label]) => (
                <div key={k} className={`rounded-2xl border-2 p-2 transition ${d[k] ? "border-sun bg-sun/15" : "border-line bg-soft/60"}`}>
                  <div className="flex items-center gap-2 px-1">
                    <svg aria-hidden viewBox="0 0 24 24" className={`h-6 w-6 shrink-0 fill-none stroke-current ${k === "fan" && d.fan ? "spin" : ""}`} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <path d={k === "light" ? "M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.500c1 1 1 1.500 1 2.500h6c0-1 0-1.500 1-2.500A6 6 0 0 0 12 3z" : "M12 12c-1-4 0-8 3-8s3 5-3 8m0 0c4 1 7 4 5 6.500s-6 0-5-6.500m0 0c-3 3-7 4-8.500 1.500S7 10 12 12z"} />
                    </svg>
                    <div className="min-w-0">
                      <p className="font-display font-bold leading-tight">{label}</p>
                      <p className="truncate text-xs tabular-nums text-muted">{online ? status(k) : "Offline"}</p>
                    </div>
                  </div>
                  <div className="mt-1.5 grid grid-cols-3 gap-0.5 rounded-xl bg-panel p-0.5">
                    {["auto", "on", "off"].map(m => (
                      <button key={m} aria-label={`${label} ${m}`} aria-pressed={s[k] === m} onClick={() => setMode(k, m)} className={`rounded-lg py-1.5 text-xs font-bold capitalize ${s[k] === m ? "bg-sun text-[#1c1503]" : "text-muted"}`}>{m}</button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <div className="mb-3 lg:hidden">
              <p className="mb-1 text-sm font-semibold">Fan speed</p>
              <Levels label="Fan speed" value={speed} onChange={setSpeed} />
            </div>
            <dl className="grid grid-cols-3 gap-1.5 border-t border-line pt-3 sm:grid-cols-5 sm:gap-2 sm:pt-4">
              {readings.map(([name, value]) => (
                <div key={name} className="rounded-2xl bg-soft/70 px-2.5 py-2"><dt className="text-xs text-muted sm:text-sm">{name}</dt><dd className={`font-display font-bold tabular-nums ${value === "Not connected" ? "text-xs text-alarm sm:text-base" : "text-base sm:text-xl"}`}>{value}</dd></div>
              ))}
            </dl>
          </section>

          <section className={`panel space-y-5 lg:row-span-2 lg:self-start ${on("controls")}`}>
            <h2 className="title">Controls</h2>
            {[["light", "Light"], ["fan", "Fan"]].map(([k, label]) => (
              <div key={k}>
                <div className="mb-1.5 flex justify-between text-sm">
                  <span className="font-semibold">{label}</span>
                  <span className="flex items-center gap-2">
                    <span className={`tabular-nums ${d[k] ? "font-semibold text-safe" : "text-muted"}`}>{online ? status(k) : ""}</span>
                    <button onClick={() => ask("timer", [k], k === "fan")} className="rounded-lg border border-line px-2 py-0.5 text-xs font-bold">⏱ Set time</button>
                  </span>
                </div>
                <div className="relative grid grid-cols-3 rounded-2xl bg-soft p-1">
                  <span aria-hidden className="absolute bottom-1 left-1 top-1 w-[calc((100%-0.5rem)/3)] rounded-xl bg-sun transition-transform duration-300" style={{ transform: `translateX(${["auto", "on", "off"].indexOf(s[k]) * 100}%)` }} />
                  {["auto", "on", "off"].map(m => (
                    <button key={m} aria-pressed={s[k] === m} onClick={() => setMode(k, m)} className={`relative rounded-xl py-2.5 font-semibold capitalize ${s[k] === m ? "text-[#1c1503]" : "text-muted"}`}>{m}</button>
                  ))}
                </div>
                {k === "fan" && s.fan === "temp" && <p role="status" className="mt-2 rounded-xl bg-soft p-2 text-sm font-semibold">Waiting: the fan starts at {s.temp_limit} °C, with or without motion. Now {d.temp ?? "no reading"}.</p>}
                {k === "fan" && (
                  <div className="mt-3 rounded-2xl border border-line p-3">
                    <p className="text-sm font-semibold">Fan speed</p>
                    <Dial value={speed} onChange={setSpeed} running={!!d.fan} />
                    <div className="mt-2"><Levels label="Fan speed level" value={speed} onChange={setSpeed} /></div>
                    {d.fan_speed === 0 && <p className="mt-2 text-sm text-muted">The board is set to a relay, so the fan only switches on and off.</p>}
                  </div>
                )}
                {k === "light" && (
                  <div className="mt-3 space-y-3 rounded-2xl border border-line p-3">
                    <label className="block text-sm">
                      <span className="flex justify-between"><span>Brightness</span><b className="tabular-nums">{bright}%</b></span>
                      <input type="range" min="5" max="100" step="5" value={bright} className="mt-2 w-full accent-sun"
                        onChange={e => setDrag(+e.target.value)} onPointerUp={commit} onKeyUp={commit} onBlur={commit} />
                    </label>
                    <div>
                      <button role="switch" aria-checked={!!s.blink} onClick={() => send({ blink: !s.blink }, s.blink ? "Blinking off" : "Blinking on")} className="flex w-full items-center justify-between text-sm">
                        Blink
                        <span className={`flex h-7 w-12 rounded-full p-1 transition ${s.blink ? "bg-sun" : "bg-line"}`}><span className={`h-5 w-5 rounded-full bg-white shadow transition ${s.blink ? "translate-x-5" : ""}`} /></span>
                      </button>
                      {s.blink && (
                        <div className="pop mt-2 space-y-2">
                          <div className="flex justify-between text-sm text-muted"><span>Slow</span><span>Blink speed</span><span>Fast</span></div>
                          <Levels label="Blink speed" value={blinkLevel} onChange={n => send({ blink_ms: BLINK[n - 1] }, `Blink speed ${n}`)} />
                        </div>
                      )}
                    </div>
                    <div>
                      <div className="mb-1.5 flex justify-between text-sm">
                        <span>Off after no motion: <b>{words(s.off_secs)}</b></span>
                        <span className="tabular-nums text-safe">{d.light && autoLeft ? `${clock(autoLeft)} left` : ""}</span>
                      </div>
                      <div className="mb-2 grid grid-cols-4 gap-1">
                        {[10, 30, 60, 300].map(v => (
                          <button key={v} aria-pressed={s.off_secs === v} onClick={() => send({ off_secs: v }, `Timer set to ${words(v)}`)}
                            className={`btn !px-1 text-sm ${s.off_secs === v ? "bg-ink text-page" : "bg-soft"}`}>{words(v)}</button>
                        ))}
                      </div>
                      <DurationInput onSet={v => send({ off_secs: v }, `Timer set to ${words(v)}`)} />
                    </div>
                  </div>
                )}
              </div>
            ))}
            <AfterChoice value={s.after || "auto"} sensor={s.off_secs} onChange={v => send({ after: v }, v === "off" ? "Timers will turn off" : "Timers will go to Auto")} />
            <button role="switch" aria-checked={!s.mute} onClick={() => send({ mute: !s.mute }, s.mute ? "Buzzer on" : "Buzzer muted")} className="flex w-full items-center justify-between font-semibold">
              Alarm buzzer
              <span className={`flex h-7 w-12 rounded-full p-1 transition ${s.mute ? "bg-line" : "bg-safe"}`}><span className={`h-5 w-5 rounded-full bg-white shadow transition ${s.mute ? "" : "translate-x-5"}`} /></span>
            </button>
            <div className="space-y-3 border-t border-line pt-4">
              {settingsList.map(([k, label, unit, step, min, max]) => (
                <div key={k} className="flex items-center justify-between gap-2">
                  <span className="text-sm">{label}</span>
                  <div className="flex items-center gap-1">
                    <button aria-label={`Lower: ${label}`} disabled={s[k] <= min} onClick={() => send({ [k]: Math.max(min, s[k] - step) }, "Saved")} className="btn-soft h-9 w-9 !p-0">−</button>
                    <b className="w-16 text-center tabular-nums">{s[k]} {unit}</b>
                    <button aria-label={`Raise: ${label}`} disabled={s[k] >= max} onClick={() => send({ [k]: Math.min(max, s[k] + step) }, "Saved")} className="btn-soft h-9 w-9 !p-0">+</button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <Scheduler className={on("schedule")} list={s.schedules || []} limit={s.temp_limit} send={send} />

          <SensorCheck gasOn={s.gas_on === true} onGas={v => send({ gas_on: v }, `Smoke sensor turned ${v ? "on" : "off"}`)} className={on("sensors")} data={d} online={online} flameOn={s.flame_on !== false} onFlame={v => send({ flame_on: v }, `Flame sensor turned ${v ? "on" : "off"}`)} />

          <section className={`panel lg:col-span-3 ${on("history")}`}>
            <h2 className="title">Trends</h2>
            <p className="mb-4 text-sm text-muted">Collected since you opened this page.</p>
            <div className="grid gap-6 md:grid-cols-3">
              <Trend label="Temperature" unit=" °C" color="sun" points={series("temp")} />
              <Trend label="Humidity" unit=" %" color="sky" points={series("hum")} />
              <Trend label="Gas level" unit="" color="safe" points={lost.has("gas") ? [] : series("gas")} />
            </div>
          </section>

          <section className={`panel lg:col-span-2 ${on("controls")}`}>
            <h2 className="title">Extra pins</h2>
            <p className="text-sm text-muted">Type the wattage yourself. The ESP32 can’t measure it.</p>
            <form className="my-4 flex flex-wrap gap-2" onSubmit={async e => { e.preventDefault(); if (await send({ pin }, "Pin added")) setPin({ p: "", watt: "" }); }}>
              <input required aria-label="Pin" className="field min-w-0 flex-1" placeholder="Pin, e.g. d5" value={pin.p} onChange={e => setPin({ ...pin, p: e.target.value })} />
              <input required aria-label="Watts" type="number" step="0.1" min="0" className="field min-w-0 flex-1" placeholder="Watts" value={pin.watt} onChange={e => setPin({ ...pin, watt: e.target.value })} />
              <button className="btn-main">Add pin</button>
            </form>
            <ul className="grid gap-2 sm:grid-cols-2">
              {[...s.pins].sort((a, b) => a.p - b.p).map(x => (
                <li key={x.p} className={`pop flex items-center gap-3 rounded-2xl border p-3 transition ${x.on ? "border-sun bg-sun/15" : "border-line bg-soft/60"}`}>
                  <div><b className="font-display text-lg">D{x.p}</b><p className="text-sm text-muted">{x.watt} W</p></div>
                  <button onClick={() => send({ pin: { ...x, remove: true } }, `D${x.p} removed`)} className="ml-auto text-sm text-alarm hover:underline">Remove</button>
                  <button aria-pressed={!!x.on} onClick={() => send({ pin: { ...x, on: !x.on } }, `D${x.p} turned ${x.on ? "off" : "on"}`)} className={`btn w-16 ${x.on ? "bg-sun text-[#1c1503]" : "bg-panel"}`}>{x.on ? "On" : "Off"}</button>
                </li>
              ))}
            </ul>
            {!s.pins.length && <p className="text-sm text-muted">No pins yet. Add one above.</p>}
          </section>

          <section className={`panel ${on("history")}`}>
            <h2 className="title mb-2">Recent events</h2>
            <ul className="max-h-72 overflow-y-auto text-sm">
              {events.map((e, i) => (
                <li key={`${e.at}-${e.text}-${i}`} className="pop flex items-center gap-2 border-b border-line/60 py-2">
                  <span className={`h-2 w-2 rounded-full ${/fire|smoke|flame/i.test(e.text) && e.text.endsWith("on") ? "bg-alarm" : e.text.endsWith("on") ? "bg-safe" : "bg-muted"}`} />
                  {e.text}<time className="ml-auto text-muted tabular-nums">{new Date(e.at).toLocaleTimeString()}</time>
                </li>
              ))}
              {!events.length && <li className="text-muted">Nothing has happened yet.</li>}
            </ul>
          </section>

          <section className={`panel space-y-4 lg:hidden ${on("settings")}`}>
            <h2 className="title">Settings</h2>
            <div className="flex items-center justify-between gap-3"><span className="font-semibold">Theme</span><ThemeToggle /></div>
            <button onClick={() => setStill(!still)} className="btn-soft w-full">{still ? "Play background" : "Pause background"}</button>
            <InstallButton className="w-full !py-2.5" />
            <button onClick={room.signOut} className="btn w-full bg-alarm/15 text-alarm">{demo ? "Leave demo" : "Sign out"}</button>
          </section>
          {state.me?.r === "admin" && <AdminPanel room={room} s={s} className={on("admin")} />}
        </main>
      </div>

      <nav aria-label="Sections" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-panel/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden">
        <div className="mx-auto grid max-w-md auto-cols-fr grid-flow-col">
          {tabs.map(([id, label, path]) => (
            <button key={id} onClick={() => go(id)} aria-current={tab === id ? "page" : undefined} className={`flex flex-col items-center gap-0.5 py-2 text-[10.5px] font-semibold ${tab === id ? "text-ink" : "text-muted"}`}>
              <span className={`rounded-full px-2.5 py-1 transition ${tab === id ? "bg-sun text-[#1c1503]" : ""}`}>
                <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-current" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={path} /></svg>
              </span>
              {label}
            </button>
          ))}
        </div>
      </nav>
      {fanAsk && <div role="dialog" aria-modal="true" aria-label="Turn the fan on?" className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4">
        <div className="panel w-full max-w-sm space-y-3">
          <h2 className="title">Turn the fan on now?</h2>
          <p>{d.temp == null ? "The temperature sensor has no reading." : `It is ${d.temp} °C, below your ${s.temp_limit} °C limit.`}</p>
          <button className="btn-main w-full" onClick={() => { setFanAsk(false); askFan(); }}>Yes, turn it on</button>
          <button className="btn btn-soft w-full" onClick={() => { setFanAsk(false); send({ fan: "temp" }, `Fan will start at ${s.temp_limit} °C`); }}>No, wait for {s.temp_limit} °C</button>
          <button className="btn w-full" onClick={() => setFanAsk(false)}>Cancel</button>
        </div>
      </div>}
      {sheet && (
        <TimerSheet {...sheet} temp={d.temp} limit={s.temp_limit} sensor={s.off_secs} after={s.after || "auto"} onClose={() => setSheet(null)}
          onStart={async (keys, secs, after, wait) => { if (await send({ after, off_secs: wait, timer: { keys, secs, kind: sheet.kind } }, `${KIND[sheet.kind]} started, ${words(secs)}`)) setSheet(null); }}
          onForever={async keys => { if (await send(Object.fromEntries(keys.map(k => [k, "on"])), "On with no time limit")) setSheet(null); }} />
      )}
      {note}
    </>
  );
}
