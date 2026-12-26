import { sensorHealth } from "../lib/sensors";

const STYLE = {
  ok: ["Working", "bg-safe/15 text-safe", "bg-safe"],
  missing: ["Not connected", "bg-alarm/15 text-alarm", "bg-alarm"],
  untested: ["Not tested yet", "bg-sun/20 text-ink", "bg-sun"],
  stuck: ["Signal stuck on", "bg-alarm/15 text-alarm", "bg-alarm"],
  off: ["Turned off", "bg-line/60 text-muted", "bg-muted"],
};

export default function SensorCheck({ data, online, flameOn, onFlame, gasOn, onGas, className = "" }) {
  const list = online ? sensorHealth(data).map(s => ((s.id === "flame" && !flameOn) || (s.id === "gas" && !gasOn) ? { ...s, state: "off" } : s)) : [];
  const working = list.filter(s => s.state === "ok").length;
  const missing = list.filter(s => s.state === "missing").length;
  return (
    <section className={`panel lg:col-span-3 ${className}`}>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="title">Sensor check</h2>
        <p className="text-sm text-muted">{online ? `${working} of ${list.length} working${missing ? `, ${missing} not connected` : ""}` : "The ESP32 is offline, so sensors can’t be checked."}</p>
      </div>
      <ul className="grid grid-cols-2 gap-2 lg:grid-cols-3">
        {list.map(s => {
          const [label, chip, dot] = STYLE[s.state] || STYLE.untested;
          return (
            <li key={s.id} className="rounded-2xl border border-line bg-soft/60 p-3">
              <p className="font-semibold">{s.name}</p>
              <p className="text-sm text-muted">Pin {s.pin}</p>
              <span className={`mt-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-sm font-semibold ${chip}`}><span className={`h-2 w-2 rounded-full ${dot}`} />{label}</span>
              {s.state === "missing" && <p className="mt-2 text-sm">{s.fix}</p>}
              {(s.state === "untested" || s.state === "stuck") && <p className="mt-2 text-sm">{s.test} {s.fix}</p>}
              {((s.id === "pir" && data.raw) || (s.id === "ir" && data.ir)) && <p className="mt-2 text-sm font-bold text-safe">Detecting now</p>}
              {s.state === "off" && <p className="mt-2 text-sm">{s.id === "gas" ? "No smoke alarm until you turn it on." : "Flames will not raise an alarm."}</p>}
              {s.id === "gas" && <button className="btn mt-2 w-full border border-line bg-panel !py-1.5 text-sm" onClick={() => onGas(!gasOn)}>{gasOn ? "Turn off" : "Turn on"}</button>}
              {s.id === "flame" && (
                <button className="btn mt-2 w-full border border-line bg-panel !py-1.5 text-sm"
                  onClick={() => (!flameOn || confirm("Turn off flame detection? The board will not warn you about flames.")) && onFlame(!flameOn)}>
                  {flameOn ? "Turn off" : "Turn on"}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
