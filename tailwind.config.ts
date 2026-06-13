import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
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
    },
  },
  plugins: [],
};
export default config;
