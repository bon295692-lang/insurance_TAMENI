import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Readex Pro", "Cairo", "Noto Kufi Arabic", "IBM Plex Sans Arabic", "Segoe UI", "Tahoma", "sans-serif"],
        display: ["Cairo", "Readex Pro", "Noto Kufi Arabic", "Tahoma", "sans-serif"],
        mono: ["ui-monospace", "SFMono-Regular", "Menlo", "Monaco", "Consolas", "Liberation Mono", "monospace"]
      },
      colors: {
        brand: {
          50: "#e7f0ff",
          100: "#d6e7ff",
          500: "#0088eb",
          600: "#166aea",
          700: "#0b5cad"
        }
      }
    }
  },
  plugins: []
};

export default config;
