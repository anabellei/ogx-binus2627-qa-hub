import type { Config } from "tailwindcss";

/** Colours that change between light and dark mode live in src/app/globals.css. */
const v = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;
const tint = (name: string, mid: Record<string, string>) => ({ 50: v(`${name}-bg`), 100: v(`${name}-bg`), 200: v(`${name}-line`), 700: v(`${name}-ink`), 800: v(`${name}-ink`), 900: v(`${name}-ink`), ...mid });

const config: Config = {
  darkMode: "class",
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        page: v("page"), surface: v("surface"), soft: v("soft"), line: v("line"),
        ink: v("ink"), ink2: v("ink2"), muted: v("muted"), link: v("link"),
        brand: { 50: v("blue-bg"), 100: v("blue-bg"), 200: v("blue-line"), 500: "#2b8fff", 600: "#0a6cf0", 700: "#0857c4", 900: "#0a3a78" },
        amber: tint("amber", { 400: "#fbbf24", 500: "#f59e0b", 600: "#d97706" }),
        emerald: tint("green", { 400: "#2dd4a7", 500: "#10b981", 600: "#059669" }),
        red: tint("red", { 400: "#fb7a63", 500: "#f8573b", 600: "#dc3a20" }),
      },
      fontFamily: { sans: ["Lato", "ui-sans-serif", "system-ui", "Segoe UI", "Roboto", "Arial", "sans-serif"] },
      keyframes: {
        slide: { "0%": { transform: "translateX(-100%)" }, "100%": { transform: "translateX(250%)" } },
        pop: { "0%": { transform: "scale(.96)", opacity: "0" }, "100%": { transform: "scale(1)", opacity: "1" } },
      },
      animation: { slide: "slide 1.2s ease-in-out infinite", pop: "pop .18s ease-out" },
    },
  },
  plugins: [],
};
export default config;
