import crypto from "node:crypto";
import nodemailer from "nodemailer";

const env = process.env;
const URL_ = (env.SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL || "").trim().replace(/\/(rest\/v1)?\/?$/, "");
const KEY = (env.SUPABASE_SECRET_KEY || env.SUPABASE_SERVICE_ROLE_KEY || "").trim();

export async function db(path, body, method = body ? "POST" : "GET", prefer) {
  if (!URL_ || !KEY) throw new Error(`Server can't see ${[!URL_ && "SUPABASE_URL", !KEY && "SUPABASE_SECRET_KEY"].filter(Boolean).join(" and ")}. Check the name in Vercel, then Redeploy`);
  const headers = { apikey: KEY, "Content-Type": "application/json" };
  if (KEY.startsWith("eyJ")) headers.Authorization = `Bearer ${KEY}`;
  if (prefer) headers.Prefer = prefer;
  const res = await fetch(`${URL_}/rest/v1/${path}`, { method, headers, body: body && JSON.stringify(body), cache: "no-store" });
  if (!res.ok) {
    const e = await res.json().catch(() => ({}));
    throw new Error(`Database ${res.status} on ${path.split("?")[0]}: ${e.message || "no details"}${e.hint ? ` (${e.hint})` : ""}`);
  }
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}
export const log = (me, action) => db("logs", { username: me.u, role: me.r, action });
export const byName = u => `users?username=eq.${encodeURIComponent(u)}`;

export const hash = (pass, salt = crypto.randomBytes(16).toString("hex")) => `${salt}:${crypto.scryptSync(pass, salt, 32).toString("hex")}`;
const same = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
export const check = (pass, stored) => same(hash(pass, stored.split(":")[0]), stored);

const sign = data => crypto.createHmac("sha256", KEY || "local").update(data).digest("base64url");
export function makeToken(u, r) {
  const data = Buffer.from(JSON.stringify({ u, r, exp: Date.now() + 7 * 86400000 })).toString("base64url");
  return `${data}.${sign(data)}`;
}
export async function who(req) {
  const [data, sig] = (req.headers.get("x-key") || "").split(".");
  if (!data || !sig || !same(sig, sign(data))) return null;
  const me = JSON.parse(Buffer.from(data, "base64url"));
  if (me.exp < Date.now()) return null;
  if (me.u === "admin") return me;
  const [user] = await db(byName(me.u));      // removed users lose access at once
  return user ? { u: me.u, r: user.role } : null;
}

const esc = v => String(v).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
function page(subject, text) {
  const sos = subject.startsWith("EMERGENCY");
  const [color, tint, tag] = sos ? ["#c81e1e", "#fde8e8", "EMERGENCY"] : ["#ea580c", "#ffedd5", "WARNING"];
  const when = new Date().toLocaleString("en-GB", { timeZone: "Asia/Karachi", dateStyle: "full", timeStyle: "short" });
  const urdu = sos ? "ہنگامی الرٹ: اپنے حفاظتی منصوبے پر فوراً عمل کریں۔" : "کلاس روم میں دھواں یا آگ کا خطرہ ہے۔ فوراً کمرہ چیک کریں۔";
  const todo = sos ? ["Follow your teacher and the school safety plan.", "Stay calm and keep away from windows and doors unless told to leave.", "Count everyone in your class."]
    : ["Check the room now, only if it is safe.", "If you see fire, leave and close the door.", "Call 1122 for fire or rescue help."];
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return `<div style="background:#eef2f7;padding:24px 12px;font-family:Segoe UI,Arial,sans-serif;color:#0f172a">
<table role="presentation" width="100%" cellspacing="0" style="max-width:520px;margin:0 auto;background:#fff;border-radius:16px;overflow:hidden">
<tr><td style="background:#0b1d3a;color:#fff;padding:22px 28px;font-size:20px;font-weight:800">Smart Classroom</td></tr>
<tr><td style="background:${color};color:#fff;padding:11px 28px;font-size:12px;font-weight:700">${tag} &bull; ${when} PKT</td></tr>
<tr><td style="padding:26px 28px">
<h1 style="margin:0 0 14px;font-size:22px">${esc(subject.replace("EMERGENCY: ", ""))}</h1>
<p style="margin:0 0 16px;line-height:1.6">${esc(text)}</p>
<p dir="rtl" style="margin:0 0 16px;border:1px solid #e2e8f0;border-radius:10px;padding:14px;line-height:2;font-weight:700">${urdu}</p>
<div style="background:${tint};border-radius:10px;padding:14px 18px"><b style="color:${color};font-size:12px">WHAT TO DO</b>
${todo.map(t => `<p style="margin:8px 0 0;font-size:14px">&#10003; ${t}</p>`).join("")}</div>
${host ? `<p style="margin:20px 0 0"><a href="https://${host}" style="display:inline-block;background:${color};color:#fff;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:10px">Open dashboard</a></p>` : ""}
</td></tr>
<tr><td style="background:#f8fafc;padding:16px 28px;font-size:12px;color:#64748b">Sent automatically by Smart Classroom. You get this because you are on the alert list.</td></tr>
</table></div>`;
}

export async function mail(subject, text) {
  const { SMTP_USER, SMTP_PASS, ALERT_EMAILS } = process.env;
  if (!SMTP_USER || !SMTP_PASS) return "Email is not set up";
  try {
    const users = await db("users?select=email&role=eq.admin");
    const to = [ALERT_EMAILS, ...users.map(x => x.email)].filter(Boolean).join(",") || SMTP_USER;
    await nodemailer.createTransport({ service: "gmail", auth: { user: SMTP_USER, pass: SMTP_PASS } })
      .sendMail({ from: `"Smart Classroom Alerts" <${SMTP_USER}>`, to, subject, text, html: page(subject, text) });
    return "Email sent";
  } catch { return "Email failed"; }
}
