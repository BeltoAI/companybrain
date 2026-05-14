import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        cream: "#f7f1df",
        ink: "#101010",
        electric: "#1647ff",
        lime: "#c9ff35",
      },
      borderRadius: {
        "4xl": "2rem",
        "5xl": "2.5rem",
      },
      boxShadow: {
        soft: "0 8px 30px rgba(16,16,16,0.06)",
        softer: "0 4px 18px rgba(16,16,16,0.04)",
      },
      fontFamily: {
        sans: ["ui-sans-serif", "system-ui", "-apple-system", "Segoe UI", "Inter", "sans-serif"],
      },
      keyframes: {
        pulse2: {
          "0%,100%": { opacity: "0.35", transform: "scale(1)" },
          "50%": { opacity: "1", transform: "scale(1.08)" },
        },
        dash: {
          to: { strokeDashoffset: "-40" },
        },
      },
      animation: {
        pulse2: "pulse2 2.4s ease-in-out infinite",
        dash: "dash 3s linear infinite",
      },
    },
  },
  plugins: [],
};
export default config;
