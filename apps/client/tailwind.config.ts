import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#e7f0ff",
          100: "#d6e7ff",
          500: "#0088eb",
          600: "#166aea",
          700: "#0b5cad",
          900: "#0f172a"
        }
      },
      fontFamily: {
        sans: ["Readex Pro", "Cairo", "Noto Kufi Arabic", "IBM Plex Sans Arabic", "Segoe UI", "Tahoma", "Arial", "sans-serif"],
        display: ["Cairo", "Readex Pro", "Noto Kufi Arabic", "Tahoma", "sans-serif"],
        mono: ["ui-monospace", "SFMono-Regular", "Menlo", "Monaco", "Consolas", "Liberation Mono", "Courier New", "monospace"]
      }
    }
  },
  plugins: []
};

export default config;
