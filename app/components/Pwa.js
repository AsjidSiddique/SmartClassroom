"use client";
import { useEffect, useState } from "react";

// Registers the service worker and shows a banner while there is no internet
export function AppStatus() {
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") navigator.serviceWorker.register("/sw.js").catch(() => {});
    const update = () => setOffline(!navigator.onLine);
    update();
    addEventListener("online", update);
    addEventListener("offline", update);
    return () => { removeEventListener("online", update); removeEventListener("offline", update); };
  }, []);
  return offline && (
    <p role="status" className="sticky top-0 z-30 bg-alarm px-4 py-2 text-center text-sm font-semibold text-white">
      No internet. Live data and controls are paused. The demo still works.
    </p>
  );
}

const open = () => dispatchEvent(new Event("openinstall"));
const installed = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone;

function useCanInstall() {
  const [can, setCan] = useState(false);
  useEffect(() => {
    setCan(!installed());
    const done = () => setCan(false);
    addEventListener("appinstalled", done);
    return () => removeEventListener("appinstalled", done);
  }, []);
  return can;
}

export function InstallButton({ className = "" }) {
  if (!useCanInstall()) return null;
  return (
    <button type="button" onClick={open} className={`btn flex items-center justify-center gap-1.5 bg-sun !px-3 !py-1.5 text-sm text-[#1c1503] ${className}`}>
      <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M12 4v11m-5-5 5 5 5-5M5 20h14" /></svg>
      Install
    </button>
  );
}

export function InstallPopup() {
  const can = useCanInstall();
  const [show, setShow] = useState(false);
  const [help, setHelp] = useState("");

  useEffect(() => {
    const reveal = () => setShow(true);
    addEventListener("openinstall", reveal);
    let timer;
    try {
      if (!localStorage.getItem("noInstall") && !sessionStorage.getItem("noInstall")) timer = setTimeout(reveal, 3000);
    } catch {}
    return () => { removeEventListener("openinstall", reveal); clearTimeout(timer); };
  }, []);

  if (!can || !show) return null;
  const close = forever => {
    try { (forever ? localStorage : sessionStorage).setItem("noInstall", "1"); } catch {}
    setShow(false);
    setHelp("");
  };
  const install = async () => {
    const prompt = window.__install;
    if (!prompt) {
      return setHelp(/iphone|ipad|ipod/i.test(navigator.userAgent)
        ? "In Safari, tap the Share button, then “Add to Home Screen”."
        : "Open the browser menu (⋮) or the icon in the address bar, then choose “Install app” or “Add to Home screen”.");
    }
    prompt.prompt();
    await prompt.userChoice;
    window.__install = null;
    close(false);
  };

  return (
    <div role="dialog" aria-label="Install Smart Classroom" className="pop fixed inset-x-3 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-40 rounded-3xl border border-line bg-panel p-4 shadow-2xl sm:left-auto sm:right-4 sm:w-96 lg:bottom-4">
      <div className="flex items-center gap-3">
        <img src="/logo.svg" alt="" width="52" height="52" />
        <div className="min-w-0 flex-1">
          <p className="font-display text-lg font-bold leading-tight">Install Smart Classroom</p>
          <p className="text-sm text-muted">Use it like a phone app</p>
        </div>
        <button onClick={() => close(false)} aria-label="Close" className="self-start px-2 text-2xl leading-none text-muted">×</button>
      </div>
      <ul className="my-3 space-y-1 text-sm">
        <li>⚡ Opens from your home screen</li>
        <li>📱 Full screen, with tabs at the bottom</li>
        <li>📴 The demo works without internet</li>
      </ul>
      {help && <p className="mb-3 rounded-2xl bg-soft p-3 text-sm">{help}</p>}
      <button onClick={install} className="btn-main w-full">Install app</button>
      <div className="mt-2 flex justify-between text-sm text-muted">
        <button onClick={() => close(false)} className="py-1">Not now</button>
        <button onClick={() => close(true)} className="py-1">Don’t ask again</button>
      </div>
    </div>
  );
}
