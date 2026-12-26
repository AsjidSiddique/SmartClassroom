import "@fontsource-variable/figtree";
import "@fontsource-variable/bricolage-grotesque";
import "./globals.css";
import { AppStatus, InstallPopup } from "./components/Pwa";

// link previews (WhatsApp, etc.) need a full address
const site = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "https://smartclassroom-bay.vercel.app";
const summary = "Control the light and fan from your phone, with motion, smoke and flame alerts.";
const preview = { url: "/og.jpg", width: 1200, height: 630, type: "image/jpeg", alt: "Smart Classroom dashboard" };

export const metadata = {
  metadataBase: new URL(site),
  openGraph: { type: "website", url: "/", siteName: "Smart Classroom", title: "Smart Classroom", description: summary, images: [preview] },
  twitter: { card: "summary_large_image", title: "Smart Classroom", description: summary, images: [preview.url] },
  title: "Smart Classroom",
  applicationName: "Smart Classroom",
  description: summary,
  appleWebApp: { capable: true, title: "Classroom", statusBarStyle: "default" },
  formatDetection: { telephone: false },
};
export const viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

// runs before first paint: sets the theme and catches the browser's install offer early
const boot = `try{var t=localStorage.getItem("look")||"light",d=t==="dark"||(t==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",d);var m=document.createElement("meta");m.name="theme-color";m.id="theme-color";m.content=d?"#091524":"#e8eff7";document.head.appendChild(m)}catch(e){}
addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.__install=e;dispatchEvent(new Event("installready"))});`;

export default function Layout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: boot }} /></head>
      <body className="min-h-screen font-sans antialiased"><AppStatus />{children}<InstallPopup /></body>
    </html>
  );
}
