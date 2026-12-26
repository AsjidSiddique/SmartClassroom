"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { controlDemo, startDemo, tickDemo } from "./demo";

export function useClassroom() {
  const [key, setKey] = useState("");
  const [demo, setDemo] = useState(null);
  const [live, setLive] = useState(null);
  const [toast, setToast] = useState(null);
  const [history, setHistory] = useState([]);
  const [busy, setBusy] = useState(false);
  const timer = useRef();
  const state = demo || live;

  const notify = useCallback((text, bad) => {
    clearTimeout(timer.current);
    setToast({ text, bad, id: Date.now() });
    timer.current = setTimeout(() => setToast(null), 3500);
  }, []);

  const call = useCallback(async (path, password, body) => {
    const res = await fetch(`/api/${path}`, {
      method: body ? "POST" : "GET",
      headers: { "x-key": password, "Content-Type": "application/json" },
      body: body && JSON.stringify(body),
    });
    const json = await res.json().catch(() => ({ error: "The server sent an unreadable reply" }));
    if (!res.ok || json.error) throw new Error(json.error);
    return json;
  }, []);

  const signIn = useCallback(async (password, remember, username) => {
    setBusy(true);
    try {
      if (username) password = (await call("login", "", { username, password })).token;
      setLive(await call("state", password));
      setKey(password); setToast(null);
      sessionStorage.setItem("key", password);
      if (remember) localStorage.setItem("key", password);
    } catch (e) { notify(navigator.onLine ? e.message : "No internet connection", true); }
    setBusy(false);
  }, [call, notify]);

  useEffect(() => {
    if (new URLSearchParams(location.search).has("demo")) return setDemo(tickDemo(startDemo()));
    const resume = () => {
      const saved = sessionStorage.getItem("key") || localStorage.getItem("key");
      if (saved) signIn(saved);
    };
    resume();
    addEventListener("online", resume);
    return () => removeEventListener("online", resume);
  }, [signIn]);

  useEffect(() => {
    if (!key) return;
    const id = setInterval(() => !document.hidden && call("state", key).then(setLive)
      .catch(e => { setLive(s => s && { ...s, online: false }); notify(e.message, true); }), 1000);
    return () => clearInterval(id);
  }, [key, call, notify]);

  const inDemo = !!demo;
  useEffect(() => {
    if (!inDemo) return;
    const id = setInterval(() => setDemo(s => s && tickDemo(s)), 1500);
    return () => clearInterval(id);
  }, [inDemo]);

  // readings kept for the charts while this page is open
  useEffect(() => {
    if (state?.online && state.data.gas != null) setHistory(h => [...h, { at: Date.now(), ...state.data }].slice(-60));
  }, [state?.data]); // eslint-disable-line react-hooks/exhaustive-deps

  const send = useCallback(async (body, done) => {
    try {
      if (demo) setDemo(controlDemo(demo, body));
      else {
        await call("control", key, body);
        setLive(await call("state", key));
      }
      notify(done);
      return true;
    } catch (e) { notify(e.message, true); return false; }
  }, [demo, key, call, notify]);

  return {
    state, demo, toast, admin: () => call("admin", key), saveUser: body => call("admin", key, body), history, busy, signIn, send,
    openDemo: () => { setHistory([]); setToast(null); setDemo(tickDemo(startDemo())); },
    simulate: name => setDemo(s => tickDemo({ ...s, inputs: { ...s.inputs, [name]: !s.inputs[name] } })),
    signOut: () => { sessionStorage.removeItem("key"); localStorage.removeItem("key"); setKey(""); setLive(null); setDemo(null); setHistory([]); },
  };
}
