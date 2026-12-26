export default function manifest() {
  const icon = (src, size, purpose) => ({ src, sizes: `${size}x${size}`, type: "image/png", purpose });
  return {
    id: "/",
    name: "Smart Classroom",
    short_name: "Classroom",
    description: "Control the light and fan of an ESP32 classroom and watch for smoke and flame.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#e8eff7",
    theme_color: "#e8eff7",
    categories: ["education", "utilities"],
    icons: [icon("/icons/icon-192.png", 192, "any"), icon("/icons/icon-512.png", 512, "any"), icon("/icons/maskable-512.png", 512, "maskable")],
    shortcuts: [{ name: "Try the demo", url: "/?demo", icons: [icon("/icons/icon-192.png", 192, "any")] }],
    screenshots: [
      { src: "/screens/wide.png", sizes: "1280x800", type: "image/png", form_factor: "wide", label: "Dashboard on a laptop" },
      { src: "/screens/phone.png", sizes: "780x1688", type: "image/png", form_factor: "narrow", label: "Dashboard on a phone" },
    ],
  };
}
