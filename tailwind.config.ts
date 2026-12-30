import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#0b1114",
        panel: "#111a1e",
        mint: "#9ce8ca",
        teal: "#48bfa2",
      },
      boxShadow: {
        orb: "0 0 90px rgba(72, 191, 162, .25)",
      },
    },
  },
  plugins: [],
};

export default config;
