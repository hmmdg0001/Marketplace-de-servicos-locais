import tailwindcssAnimate from "tailwindcss-animate";

/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    container: {
      center: true,
      padding: "1.25rem",
      screens: { "2xl": "1200px" },
    },
    extend: {
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        brand: {
          primary: "#6D28D9",
          primaryHover: "#5B21B6",
          primaryActive: "#4C1D95",
          primarySoft: "#F5F3FF",
          ink: "#1C1626",
          muted: "#5F5A6B",
          line: "#E7E2F0",
          mist: "#FAF9FC",
          band: "#241533",
          success: "#15803D",
          warning: "#B45309",
          danger: "#DC2626",
          star: "#F59E0B",
          // Aliases temporários para classes ainda existentes; removidos nas fases seguintes.
          navy: "#241533",
          blue: "#6D28D9",
          blueDark: "#5B21B6",
          purple: "#6D28D9",
          purpleDark: "#5B21B6",
        },
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      fontFamily: {
        sans: ["DM Sans", "system-ui", "sans-serif"],
        display: ["Manrope", "system-ui", "sans-serif"],
      },
      boxShadow: {
        soft: "0 1px 2px rgba(28,22,38,.06), 0 8px 24px rgba(28,22,38,.06)",
        card: "0 1px 2px rgba(28,22,38,.06), 0 8px 24px rgba(28,22,38,.06)",
        lift: "0 1px 2px rgba(28,22,38,.06), 0 8px 24px rgba(28,22,38,.06)",
      },
    },
  },
  plugins: [tailwindcssAnimate],
};
