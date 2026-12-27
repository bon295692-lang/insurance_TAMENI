import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#e7f0ff",
          100: "#d6e7ff",
          500: "#0088eb",
          600: "#166aea",
          700: "#0b5cad"
        }
      },
      fontFamily: {
        sans: ["Noto Kufi Arabic", "Segoe UI", "Tahoma", "Arial", "sans-serif"]
      }
    }
  },
  plugins: []
};

export default config;
