import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: "#000000", 900: "#09090b", 800: "#111113", 700: "#18181b", 600: "#232327", 500: "#2e2e33" },
        brand: { DEFAULT: "#22C55E", soft: "#22C55E1f", light: "#86EFAC", dim: "#16a34a" },
      },
      fontFamily: {
        sans: ["'Plus Jakarta Sans'", "system-ui", "-apple-system", "Segoe UI", "Roboto", "sans-serif"],
      },
      keyframes: {
        "fade-in": { "0%": { opacity: "0", transform: "translateY(6px)" }, "100%": { opacity: "1", transform: "translateY(0)" } },
        "slide-up": { "0%": { transform: "translateY(100%)" }, "100%": { transform: "translateY(0)" } },
        pop: { "0%": { opacity: "0", transform: "scale(.85)" }, "60%": { opacity: "1", transform: "scale(1.04)" }, "100%": { transform: "scale(1)" } },
        confetti: { "0%": { transform: "translateY(0) rotate(0)", opacity: "1" }, "100%": { transform: "translateY(110vh) rotate(720deg)", opacity: "0.6" } },
        check: { "0%": { transform: "scale(.6)" }, "70%": { transform: "scale(1.2)" }, "100%": { transform: "scale(1)" } },
      },
      animation: {
        "fade-in": "fade-in .25s ease-out",
        "slide-up": "slide-up .22s ease-out",
        pop: "pop .35s ease-out",
        check: "check .25s ease-out",
      },
    },
  },
  plugins: [],
};

export default config;
