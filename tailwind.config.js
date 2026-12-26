const v = n => `rgb(var(--${n}) / <alpha-value>)`;
module.exports = {
  content: ["./app/**/*.js"],
  theme: { extend: {
    colors: { page: v("page"), panel: v("panel"), soft: v("soft"), ink: v("ink"), muted: v("muted"), line: v("line"), sun: v("sun"), safe: v("safe"), alarm: v("alarm"), sky: v("sky") },
    fontFamily: { sans: ["Figtree Variable", "system-ui", "sans-serif"], display: ["Bricolage Grotesque Variable", "system-ui", "sans-serif"] },
  } },
};
