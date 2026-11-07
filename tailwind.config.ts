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
        paper: "#F6F4EE",
        "paper-deep": "#EDEAE0",
        ink: "#171512",
        "ink-soft": "#3C3831",
        surface: "#FFFFFF",
        accent: "#E4572E",
        "accent-ink": "#C2401C",
        critical: "#B3261E",
        high: "#C2410C",
        medium: "#A16207",
        pass: "#1F7A3D",
        info: "#3F4F5F",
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
        dossier: "0 1px 0 rgba(23,21,18,0.9), 0 12px 32px -12px rgba(23,21,18,0.35)",
      },
    },
  },
  plugins: [],
};

export default config;
