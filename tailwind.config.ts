import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        /* Fond de page — navy graphite */
        paper: "#0D1420",
        /* Sections surélevées — ardoise bleue */
        "paper-deep": "#111B2E",
        /* Surface des cartes */
        surface: "#151F33",
        /* Bandes profondes — footer, section preuves */
        deep: "#0A101C",
        /* Texte principal — off-white froid */
        ink: "#E9ECF2",
        "ink-soft": "#A7B2C6",
        /* Accent signal — orange sécurité, calibré pour fond sombre */
        accent: "#FF6B3D",
        "accent-hover": "#FF8560",
        "accent-ink": "#FF9E6E",
        onaccent: "#1A120B",
        critical: "#FF5A4E",
        high: "#FF8A3C",
        medium: "#E3B341",
        pass: "#43D890",
        info: "#93A9C9",
      },
      fontFamily: {
        display: ["var(--font-fraunces)", "Georgia", "serif"],
        sans: ["var(--font-space-grotesk)", "system-ui", "sans-serif"],
        mono: ["var(--font-plex-mono)", "ui-monospace", "monospace"],
      },
      letterSpacing: {
        signage: "0.22em",
      },
      maxWidth: {
        content: "1240px",
      },
      borderRadius: {
        hard: "2px",
      },
      keyframes: {
        marquee: {
          from: { transform: "translateX(0)" },
          to: { transform: "translateX(-50%)" },
        },
        stampIn: {
          "0%": { opacity: "0", transform: "scale(1.6) rotate(-14deg)" },
          "60%": { opacity: "1", transform: "scale(0.92) rotate(-8deg)" },
          "100%": { opacity: "1", transform: "scale(1) rotate(-8deg)" },
        },
        blink: {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.25" },
        },
        riseIn: {
          from: { opacity: "0", transform: "translateY(14px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        marquee: "marquee 36s linear infinite",
        stampIn: "stampIn 0.5s cubic-bezier(0.22, 1, 0.36, 1) both",
        blink: "blink 1.1s steps(2, start) infinite",
        riseIn: "riseIn 0.5s cubic-bezier(0.22, 1, 0.36, 1) both",
      },
      boxShadow: {
        dossier: "0 1px 0 rgba(233,236,242,0.08), 0 16px 40px -16px rgba(0,0,0,0.7)",
      },
    },
  },
  plugins: [],
};

export default config;
