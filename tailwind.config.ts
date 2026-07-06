import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Near-black canvas + hairline system, single accent.
        ink: {
          950: "#0A0A0B",
          900: "#111113",
          850: "#161619",
          800: "#1C1C20",
          700: "#26262B",
          600: "#33333A",
        },
        hairline: "rgba(255,255,255,0.08)",
        accent: {
          DEFAULT: "#7C8BFF",
          soft: "rgba(124,139,255,0.14)",
          ring: "rgba(124,139,255,0.45)",
        },
        muted: "#8A8A93",
        faint: "#5C5C66",
      },
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
        display: ["var(--font-grotesk)", "var(--font-inter)", "system-ui", "sans-serif"],
      },
      maxWidth: {
        content: "72rem",
      },
      keyframes: {
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(6px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        shimmer: {
          "0%": { backgroundPosition: "-400px 0" },
          "100%": { backgroundPosition: "400px 0" },
        },
      },
      animation: {
        "fade-up": "fade-up 0.35s ease-out both",
        shimmer: "shimmer 1.4s linear infinite",
      },
    },
  },
  plugins: [],
};

export default config;
