"use client";
import { useCallback, useEffect, useState } from "react";

export function AdminNav({ at, className = "" }) {
  return (
    <nav aria-label="Admin pages" className={`flex flex-wrap gap-2 ${className}`}>
      {[["/", "Dashboard"], ["/users", "Users"], ["/history", "History"]].map(([href, name]) =>
        <a key={href} href={href} aria-current={at === href ? "page" : undefined} className={`btn ${at === href ? "bg-sun text-black" : "btn-soft"}`}>{name}</a>)}
    </nav>
  );
}

const KINDS = { "Sign-ins": /sign/i, Controls: /^(control|emergency|saved|removed)/i, Sensors: /^(motion|smoke|flame|fire)/i, "Light and fan": /^(light|fan)/i, Alerts: /emergency|email|smoke|flame|fire/i };

export default function Manage({ view }) {
  const [info, setInfo] = useState(null);
  const [error, setError] = useState("");
  const [limit, setLimit] = useState(100);
  const [f, setF] = useState({ q: "", role: "", kind: "", from: "", to: "" });
  const [user, setUser] = useState({ username: "", password: "", email: "", role: "student" });

  const load = useCallback(async body => {
    try {
      const key = sessionStorage.getItem("key") || localStorage.getItem("key");
      if (!key) throw new Error("Sign in on the Dashboard first");
      const res = await fetch("/api/admin", { method: "POST", headers: { "x-key": key, "Content-Type": "application/json" }, body: JSON.stringify(body || {}) });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error);
      setInfo(out); setError("");
    } catch (e) { setError(e.message); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const has = text => String(text || "").toLowerCase().includes(f.q.toLowerCase());
  const day = at => new Date(at).toLocaleDateString("en-CA");
  const users = (info?.users || []).filter(u => (!f.role || u.role === f.role) && (has(u.username) || has(u.email)));
  const logs = (info?.logs || []).filter(l => (!f.role || l.role === f.role) && (has(l.username) || has(l.action)) && (!f.kind || KINDS[f.kind].test(l.action)) && (!f.from || day(l.at) >= f.from) && (!f.to || day(l.at) <= f.to));
  const filter = k => ({ className: "field", value: f[k], onChange: e => setF({ ...f, [k]: e.target.value }) });
  const field = k => ({ className: "field", value: user[k], onChange: e => setUser({ ...user, [k]: e.target.value }) });
  const download = () => {
    const cell = v => `"${String(v ?? "").replace(/^[=+@-]/, "'$&").replace(/"/g, '""')}"`;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([["time,user,role,action", ...logs.map(l => [l.at, l.username, l.role, l.action].map(cell).join(","))].join("\n")], { type: "text/csv" }));
    a.download = "classroom-history.csv";
    a.click();
  };

  const all = view === "users" ? info?.users || [] : info?.logs || [];
  const count = test => all.filter(test).length;
  const stats = view === "users"
    ? [["All users", all.length], ["Admins", count(u => u.role === "admin")], ["Students", count(u => u.role === "student")]]
    : [["Entries", all.length], ["Sign-ins", count(l => KINDS["Sign-ins"].test(l.action))], ["Alerts", count(l => KINDS.Alerts.test(l.action))]];
  const badge = role => `rounded-full px-2.5 py-0.5 text-xs font-semibold ${role === "admin" ? "bg-sun/25" : role === "student" ? "bg-safe/15 text-safe" : "bg-line/60 text-muted"}`;
  const dot = a => (/fail|emergency|smoke on|flame on|fire on/i.test(a) ? "bg-alarm" : / on$|signed in/i.test(a) ? "bg-safe" : "bg-muted");
  const days = [...new Set(logs.slice(0, limit).map(l => day(l.at)))];
  const labelled = (text, child) => <label className="block text-sm font-semibold"><span className="mb-1 block">{text}</span>{child}</label>;

  return (
    <main className="mx-auto max-w-5xl space-y-4 p-4 pb-12">
      <header className="flex flex-wrap items-center gap-3">
        <img src="/icon.svg" alt="" className="h-12 w-12 rounded-2xl" />
        <div className="mr-auto">
          <h1 className="title">{view === "users" ? "Manage users" : "Activity history"}</h1>
          <p className="text-sm text-muted">{view === "users" ? "Who can sign in to the classroom" : "What happened in the classroom, newest first"}</p>
        </div>
        <AdminNav at={`/${view}`} />
      </header>

      {error && <p role="alert" className="panel text-alarm">{error}. <a className="underline" href="/">Open the dashboard</a></p>}
      {!info ? !error && <p className="panel">Loading…</p> : <>
        <dl className="panel grid grid-cols-3 divide-x divide-line text-center">
          {stats.map(([k, v]) => <div key={k}><dt className="text-sm text-muted">{k}</dt><dd className="font-display text-3xl font-extrabold tabular-nums">{v}</dd></div>)}
        </dl>

        {view === "users" && <section className="panel space-y-3">
          <h2 className="font-bold">{all.some(u => u.username === user.username.toLowerCase()) ? `Update ${user.username}` : "Add a user"}</h2>
          <form id="user-form" className="grid items-end gap-3 sm:grid-cols-2" onSubmit={async e => { e.preventDefault(); await load({ add: user }); setUser({ username: "", password: "", email: "", role: "student" }); }}>
            {labelled("Username", <input required {...field("username")} />)}
            {labelled("Password (6 characters or more)", <input type="password" required minLength={6} autoComplete="new-password" {...field("password")} />)}
            {labelled("Email for alerts (optional)", <input type="email" {...field("email")} />)}
            {labelled("Role", <select {...field("role")}><option value="student">Student</option><option value="admin">Admin</option></select>)}
            <button className="btn-main sm:col-span-2">Save user</button>
          </form>
        </section>}

        <section className="panel space-y-3">
          <div className="grid gap-2 sm:grid-cols-2">
            <input aria-label="Search" placeholder={view === "users" ? "Search name or email" : "Search person or action"} {...filter("q")} />
            <select aria-label="Role filter" {...filter("role")}><option value="">All roles</option><option value="admin">Admin</option><option value="student">Student</option>{view === "history" && <option value="device">Board</option>}</select>
          </div>
          {view === "users" ? <ul className="divide-y divide-line">
            {users.map(u => <li key={u.username} className="flex flex-wrap items-center gap-3 py-3">
              <span aria-hidden className="grid h-10 w-10 place-items-center rounded-full bg-ink font-bold text-page">{u.username[0].toUpperCase()}</span>
              <div className="mr-auto min-w-0"><p className="font-bold">{u.username} <span className={badge(u.role)}>{u.role}</span></p><p className="break-all text-sm text-muted">{u.email || "No email"}</p></div>
              {u.username !== "admin" && <>
                <button className="btn btn-soft text-sm" onClick={() => { setUser({ username: u.username, password: "", email: u.email || "", role: u.role }); document.getElementById("user-form").scrollIntoView({ behavior: "smooth", block: "center" }); }}>Edit</button>
                <button className="btn text-sm text-alarm" onClick={() => confirm(`Remove ${u.username}?`) && load({ remove: u.username })}>Remove</button>
              </>}
            </li>)}
            {!users.length && <li className="py-6 text-center text-muted">No users match. Clear the search or role filter.</li>}
          </ul> : <>
            <div className="flex flex-wrap gap-2">
              {["", ...Object.keys(KINDS)].map(k => <button key={k} aria-pressed={f.kind === k} onClick={() => setF({ ...f, kind: k })} className={`btn text-sm ${f.kind === k ? "bg-sun text-[#1c1503]" : "btn-soft"}`}>{k || "All activity"}</button>)}
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {labelled("From", <input type="date" {...filter("from")} />)}
              {labelled("To", <input type="date" {...filter("to")} />)}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="mr-auto text-sm text-muted">{logs.length} of {all.length} entries</p>
              <button className="btn btn-soft text-sm" onClick={() => setF({ q: "", role: "", kind: "", from: "", to: "" })}>Clear filters</button>
              <button className="btn btn-soft text-sm" onClick={() => load()}>Refresh</button>
              <button className="btn-main text-sm" onClick={download}>Download CSV</button>
            </div>
            {days.map(d => <div key={d}>
              <h2 className="mt-2 font-bold">{new Date(`${d}T12:00`).toLocaleDateString("en-GB", { dateStyle: "full" })}</h2>
              <ul className="divide-y divide-line">
                {logs.slice(0, limit).filter(l => day(l.at) === d).map((l, i) => <li key={i} className="flex items-center gap-3 py-2">
                  <span aria-hidden className={`h-2.5 w-2.5 shrink-0 rounded-full ${dot(l.action)}`} />
                  <p className="mr-auto min-w-0 break-words"><b>{l.username}</b> <span className={badge(l.role)}>{l.role === "device" ? "board" : l.role}</span> {l.action}</p>
                  <time className="shrink-0 text-sm tabular-nums text-muted">{new Date(l.at).toLocaleTimeString()}</time>
                </li>)}
              </ul>
            </div>)}
            {!logs.length && <p className="py-6 text-center text-muted">Nothing matches. Clear the filters to see everything.</p>}
            {logs.length > limit && <button className="btn btn-soft w-full" onClick={() => setLimit(limit + 100)}>Show more</button>}
          </>}
        </section>
      </>}
    </main>
  );
}
