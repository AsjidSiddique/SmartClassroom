import { advance, command, describe, view } from "../../lib/timers";
import { runSchedules } from "../../lib/schedule";

import { byName, check, db, hash, log, mail, makeToken, who } from "../../lib/server";

export const dynamic = "force-dynamic";

const PINS = [2, 5, 13, 14, 21, 22, 23, 25, 33];
const DEFAULTS = { light: "auto", fan: "auto", mute: false, temp_limit: 28, off_secs: 10, bright: 100, blink: false, blink_ms: 500, fan_speed: 3, detect: "both", flame_on: true, gas_on: false, after: "auto", max_watt: 5, pins: [], schedules: [], auto_buzz: true, siren: false, emergency: null };
const memory = globalThis.memory || (globalThis.memory = {});   // local testing only

// cfg is written by the website, live by the ESP32, so they never overwrite each other
async function load() {
  const rows = await db("kv?select=key,value");
  const { cfg: c, live: l, timers: t } = Object.fromEntries(rows.map(x => [x.key, x.value]));
  const cfg = { ...DEFAULTS, ...c };
  if (!cfg.detect_set) cfg.detect = "both";   // both sensors until the admin picks otherwise
  cfg.pins = cfg.pins.filter(x => PINS.includes(x.p));
  return { cfg, live: l || { data: {}, seen: 0, events: [], mailed: 0 }, timers: t || {} };
}
const save = (key, value) => db("kv", { key, value }, "POST", "resolution=merge-duplicates");
const reply = (body, status = 200) => Response.json(body, { status });
const board = (cfg, timers) => {
  const { emergency, siren, ...rest } = view(cfg, timers);
  return { ...rest, siren: siren || !!emergency };
};
const STUDENT = ["light", "fan", "bright", "fan_speed", "timer"];   // all a student may change

async function handle(req, name) {
  const body = req.method === "POST" ? await req.json().catch(() => null) : {};
  if (!body) return reply({ error: "Bad data" }, 400);

  if (name === "login") {
    const [done] = await db("kv?key=eq.seeded&select=key");
    if (!done) {   // once only, so a removed student stays removed
      await db("users", ["ali", "asad"].map(username => ({ username, pass: hash("123"), role: "student", email: "" })), "POST", "resolution=ignore-duplicates");
      await save("seeded", true);
    }
    const u = String(body.username || "").trim().toLowerCase();
    let role = u === "admin" && [process.env.APP_PASSWORD, "admina"].filter(Boolean).includes(body.password) ? "admin" : null;
    if (!role && u && u !== "admin") {
      const [user] = await db(byName(u));
      if (user && check(String(body.password), user.pass)) role = user.role;
    }
    await log({ u: u || "?", r: role || "none" }, role ? "Signed in" : "Failed sign-in");
    return role ? reply({ token: makeToken(u, role) }) : reply({ error: "Wrong username or password" }, 401);
  }

  if (name === "device") {
    if (!process.env.DEVICE_KEY || req.headers.get("x-key") !== process.env.DEVICE_KEY) return reply({ error: "Wrong key" }, 401);
    const { cfg, live, timers } = await load();
    if (!cfg.gas_on) {   // no MQ-2 fitted: ignore whatever the empty pin reads
      body.smoke = body.fire = false;
      if (body.sensors) body.sensors.gas = "off";
    }
    const before = JSON.stringify([cfg, timers]);
    const changes = [];
    for (const k of ["motion", "smoke", "flame", "fire", "light", "fan"])
      if (!!body[k] !== !!live.data[k]) changes.push(`${k[0].toUpperCase() + k.slice(1)} ${body[k] ? "on" : "off"}`);
    advance(cfg, timers, Date.now());
    changes.push(...(runSchedules(cfg, timers, body.temp, true, Date.now()) || []));
    const danger = body.smoke || body.flame;
    if (!danger) cfg.siren = false;
    let mailed = live.mailed || 0;
    if (danger && !(live.data.smoke || live.data.flame) && Date.now() - mailed > 300000) {
      mailed = Date.now();
      changes.push(await mail("Classroom alert: smoke or flame", `Smoke: ${!!body.smoke}, flame: ${!!body.flame}, temperature: ${body.temp ?? "unknown"}. Check the room now.`));
    }
    const changed = JSON.stringify([cfg, timers]) !== before;
    const events = [...changes.map(text => ({ at: Date.now(), text })), ...live.events].slice(0, 25);
    await Promise.all([   // all at once, so the board gets its answer sooner
      save("live", { data: body, seen: Date.now(), events, mailed }),
      ...(changed ? [save("cfg", cfg), save("timers", timers)] : []),
      ...changes.map(text => log({ u: "board", r: "device" }, text)),
    ]);
    return reply(board(cfg, timers));
  }

  const me = await who(req);
  if (!me) return reply({ error: "Please sign in again" }, 401);
  const admin = me.r === "admin";

  if (name === "admin") {
    if (!admin) return reply({ error: "Admins only" }, 403);
    if (body.add) {
      const u = String(body.add.username || "").trim().toLowerCase();
      if (!/^[a-z0-9._-]{3,30}$/.test(u) || u === "admin" || String(body.add.password).length < 6)
        return reply({ error: "Use a new username (3+ letters) and a password of 6+ characters" }, 400);
      await db("users", { username: u, pass: hash(String(body.add.password)), role: body.add.role === "admin" ? "admin" : "student", email: body.add.email || "" }, "POST", "resolution=merge-duplicates");
      await log(me, `Saved user ${u}`);
    }
    if (body.remove) { await db(byName(body.remove), undefined, "DELETE"); await log(me, `Removed user ${body.remove}`); }
    return reply({ users: await db("users?select=username,role,email&order=username"), logs: await db("logs?select=at,username,role,action&order=id.desc&limit=1000") });
  }

  const { cfg, live, timers } = await load();
  const online = Date.now() - live.seen < 8000;

  if (name === "state" && req.method === "GET") {
    advance(cfg, timers, Date.now());   // for display; the board's next message saves it
    runSchedules(cfg, timers, live.data.temp, online, Date.now());
    return reply({ me, settings: view(cfg, timers), timers: describe(timers, Date.now()), data: live.data, seen: live.seen, age: Date.now() - live.seen, events: admin ? live.events : [], online });
  }
  if (name !== "control" || req.method !== "POST") return reply({ error: "Not found" }, 404);
  if (!admin && !Object.keys(body).every(k => STUDENT.includes(k))) return reply({ error: "Only the admin can change this" }, 403);
  let note = `Control ${JSON.stringify(body).slice(0, 150)}`;
  const before = JSON.stringify(timers);
  runSchedules(cfg, timers, live.data.temp, Date.now() - live.seen < 8000, Date.now());
  try { command(cfg, timers, body, Date.now()); } catch (e) { return reply({ error: e.message }, 400); }
  if ("mute" in body) cfg.mute = !!body.mute;
  if ("blink" in body) cfg.blink = !!body.blink;
  if ("gas_on" in body) cfg.gas_on = !!body.gas_on;
  if (body.detect === "either" || body.detect === "both") { cfg.detect = body.detect; cfg.detect_set = true; }
  if ("flame_on" in body) cfg.flame_on = !!body.flame_on;
  if ([1000, 700, 500, 300, 200].includes(body.blink_ms)) cfg.blink_ms = body.blink_ms;
  for (const [k, lo, hi] of [["temp_limit", 15, 50], ["off_secs", 5, 3600], ["bright", 5, 100], ["fan_speed", 1, 5], ["max_watt", 0, 100]])
    if (Number.isFinite(+body[k]) && body[k] !== undefined) cfg[k] = Math.min(hi, Math.max(lo, +body[k]));
  if (body.pin) {
    const p = Number(String(body.pin.p).toLowerCase().replace("d", ""));
    const watt = Number(body.pin.watt);
    if (!PINS.includes(p)) return reply({ error: `Use one of these pins: ${PINS.join(", ")}` }, 400);
    cfg.pins = cfg.pins.filter(x => x.p !== p);
    if (!body.pin.remove) {
      if (!(watt >= 0 && watt <= cfg.max_watt)) return reply({ error: `Watts must be 0 to ${cfg.max_watt}` }, 400);
      cfg.pins.push({ p, watt, on: body.pin.on ? 1 : 0 });
    }
  }
  if ("auto_buzz" in body) cfg.auto_buzz = !!body.auto_buzz;
  if (body.alarm) { cfg.siren = body.alarm === "confirm"; cfg.mute = !cfg.siren; }
  if ("emergency" in body) {
    cfg.emergency = body.emergency ? { type: String(body.emergency.type).slice(0, 40), at: Date.now() } : null;
    note = cfg.emergency ? `Emergency: ${cfg.emergency.type}. ${await mail(`EMERGENCY: ${cfg.emergency.type}`, "An emergency alert was sent from the classroom app. Follow your safety plan now.")}` : "Emergency ended";
  }
  cfg.pins = cfg.pins.map(x => (x.watt > cfg.max_watt ? { ...x, on: 0 } : x));
  await save("cfg", cfg);
  if (JSON.stringify(timers) !== before) await save("timers", timers);
  await log(me, note);
  return reply(view(cfg, timers));
}

async function route(req, { params }) {
  try { return await handle(req, (await params).name); }
  catch (e) { return reply({ error: e.message }, 500); }
}
export { route as GET, route as POST };
