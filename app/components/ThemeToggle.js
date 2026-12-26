"use client";
import { useEffect, useState } from "react";

export default function ThemeToggle() {
  const [theme, setTheme] = useState(null);

  useEffect(() => {
    try { setTheme(localStorage.getItem("look") || "light"); } catch { setTheme("light"); }
  }, []);

  useEffect(() => {
    const sync = e => setTheme(e.detail);
    addEventListener("look", sync);
    return () => removeEventListener("look", sync);
  }, []);

  useEffect(() => {
    if (!theme) return;
    const media = matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const dark = theme === "dark" || (theme === "system" && media.matches);
      document.documentElement.classList.toggle("dark", dark);
      document.getElementById("theme-color")?.setAttribute("content", dark ? "#091524" : "#e8eff7");
    };
    apply();
    try { localStorage.setItem("look", theme); } catch {}
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [theme]);

  return (
    <div role="group" aria-label="Theme" className="flex rounded-full border border-line bg-panel/80 p-1 text-sm font-semibold">
      {[["light", "Light"], ["dark", "Dark"], ["system", "Auto"]].map(([id, label]) => (
        <button key={id} onClick={() => dispatchEvent(new CustomEvent("look", { detail: id }))} aria-pressed={theme === id}
          className={`rounded-full px-3 py-1 transition ${theme === id ? "bg-ink text-page" : "text-muted hover:text-ink"}`}>{label}</button>
      ))}
    </div>
  );
}
