import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: "#000000", 900: "#0b0b0b", 800: "#141414", 700: "#1c1c1c", 600: "#262626", 500: "#333333" },
        sun: { DEFAULT: "#FFE135", soft: "#FFE13522", dim: "#c9b02a" },
      },
      fontFamily: {
        sans: ["'Inter Tight'", "Inter", "system-ui", "sans-serif"],
      },
      keyframes: {
        "fade-in": { "0%": { opacity: "0", transform: "translateY(6px)" }, "100%": { opacity: "1", transform: "translateY(0)" } },
        "slide-up": { "0%": { transform: "translateY(100%)" }, "100%": { transform: "translateY(0)" } },
      },
      animation: { "fade-in": "fade-in .2s ease-out", "slide-up": "slide-up .22s ease-out" },
    },
  },
  plugins: [],
};

export default config;
