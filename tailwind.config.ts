import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#1d2924",
        muted: "#77827c",
        forest: "#18764e",
        mint: "#eaf4ed",
        canvas: "#f7f8f5",
      },
      boxShadow: {
        soft: "0 8px 30px rgba(29, 41, 36, 0.06)",
      },
    },
  },
  plugins: [],
};

export default config;
