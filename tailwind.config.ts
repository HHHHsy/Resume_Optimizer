import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        /* ── 暖棕主色系 ── */
        primary: {
          "50":  "#f5f1f1",
          "100": "#e8dfdf",
          "200": "#c9b8b8",
          "300": "#a08080",
          "400": "#8b6b6b",
          "500": "#7d5555",
          "600": "#6b4545",
          "700": "#5a3a3a",
          "800": "#472d2d",
          "900": "#2d1f1f",
        },
        /* ── 点缀色 ── */
        accent: {
          gold:   "#d4af37",
          copper: "#cd853f",
          sage:   "#87a96b",
          blue:   "#6b8caf",
        },
        /* ── 中性色 ── */
        neutral: {
          white:  "#faf8f5",
          cream:  "#f0ebe5",
          light:  "#e6ddd7",
          medium: "#8b7d7d",
          dark:   "#2d2d2d",
        },
        /* ── 语义色（保持原有组件兼容） ── */
        app: {
          bg: "var(--app-bg)",
          surface: "var(--surface)",
          "surface-alt": "var(--surface-alt)",
        },
        theme: {
          border: "var(--border)",
          "border-light": "var(--border-light)",
          text: "var(--text)",
          "text-secondary": "var(--text-secondary)",
          muted: "var(--text-muted)",
          dim: "var(--text-dim)",
          accent: "var(--accent)",
          "accent-hover": "var(--accent-hover)",
          "accent-bg": "var(--accent-bg)",
          success: "var(--success)",
          warning: "var(--warning)",
          danger: "var(--danger)",
          "danger-bg": "var(--danger-bg)",
        },
      },
      boxShadow: {
        card: "0 1px 3px 0 rgb(0 0 0 / 0.06), 0 1px 2px -1px rgb(0 0 0 / 0.06)",
        dialog: "0 20px 60px -12px rgb(0 0 0 / 0.25)",
        subtle: "0 1px 2px 0 rgba(45, 31, 31, 0.05)",
      },
      keyframes: {
        "modal-in": {
          from: { opacity: "0", transform: "scale(0.95)" },
          to: { opacity: "1", transform: "scale(1)" },
        },
        "fade-in": {
          from: { opacity: "0", transform: "scale(0.97)" },
          to: { opacity: "1", transform: "scale(1)" },
        },
        "slide-up": {
          from: { opacity: "0", transform: "translateY(8px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        "slide-in-right": {
          from: { transform: "translateX(100%)" },
          to: { transform: "translateX(0)" },
        },
        "scale-in": {
          from: { opacity: "0", transform: "scale(0.92)" },
          to: { opacity: "1", transform: "scale(1)" },
        },
        "bounce-dot": {
          "0%, 80%, 100%": { transform: "scale(0)" },
          "40%": { transform: "scale(1)" },
        },
        "progress-fill": {
          from: { width: "0%" },
        },
        fadeSlideIn: {
          from: { opacity: "0", transform: "translateY(6px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        "modal-in": "modal-in 0.2s ease-out",
        "fade-in": "fade-in 0.2s ease-out",
        "slide-up": "slide-up 0.2s ease-out",
        "slide-in-right": "slide-in-right 0.25s ease-out",
        "scale-in": "scale-in 0.2s ease-out",
        "bounce-dot": "bounce-dot 1.4s infinite ease-in-out both",
        "progress-fill": "progress-fill 0.6s ease-out forwards",
        "fade-slide-in": "fadeSlideIn 0.35s ease-out",
      },
    },
  },
  plugins: [],
};
export default config;
