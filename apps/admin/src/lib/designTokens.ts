/**
 * Design tokens extracted directly from the hellopeloha.cc admin reference bundle
 * (`reference/decompiled/reference.css`, byte-identical to the live site CSS).
 * Keep this file as the single source of truth for admin look & feel.
 */
export const designTokens = {
  source: "https://hellopeloha.cc (reference.css)",
  color: {
    primary: "#0088eb",
    primaryForeground: "#ffffff",
    secondary: "#1db97d",
    activeTab: "#166aea",
    ink: "#000624",
    heading: "#1f2937",
    defaultText: "#0f172a",
    muted: "#868aa5",
    subtle: "#475569",
    lightTextSub: "#94a3b8",
    background: "#ffffff",
    surface: "#ffffff",
    line: "#dfe5eb",
    border: "#cbd5e1",
    fieldBorder: "#d1d5db",
    headerShadow: "0 1px 5px rgba(41, 85, 115, 0.212)",
    success: "#22c55e",
    successDark: "#16a34a",
    danger: "#ef4444",
    warning: "#f97316",
    typing: "#3b82f6",
    infoSoft: "#eff6ff",
    successSoft: "#f0fdf4",
    dangerSoft: "#fef2f2",
    neutralSoft: "#f9fafb"
  },
  typography: {
    fontFamily: "\"Noto Kufi Arabic\", -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, Oxygen, Ubuntu, Cantarell, \"Fira Sans\", \"Droid Sans\", \"Helvetica Neue\", sans-serif",
    htmlFontImport: "Noto Kufi Arabic (100-900), IBM Plex Sans Arabic (100-700)",
    indexFontLink: "Readex Pro (200-700)",
    panelBaseFontSizeEm: 0.8,
    loginTitle: "1.25rem",
    pageTitle: "1.125rem",
    employeeName: "0.875rem",
    caption: "0.75rem",
    micro: "0.65rem",
    weights: { regular: 400, medium: 500, semibold: 600, bold: 700 }
  },
  spacing: {
    headerHeight: "48px",
    headerPadding: "0 1rem",
    contentPadding: "1rem",
    cardRadius: "0.375rem",
    modalRadius: "0.5rem",
    loginRadius: "0.5rem",
    tabPadding: "0.5rem 0.75rem",
    fieldPadding: "0.5rem 0.75rem",
    visitorRowHeight: "110px",
    gridGap: "0.5rem",
    spacing: { xs: "0.25rem", sm: "0.5rem", md: "0.625rem", lg: "0.75rem", xl: "1rem", "2xl": "1.5rem", "3xl": "2rem" }
  },
  shadow: {
    header: "0 1px 5px #29557336",
    sm: "0 1px 2px 0 rgb(0 0 0 / 0.05)",
    lg: "0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)",
    xl: "0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1)"
  },
  breakpoints: { xs: 320, sm: 640, md: 768, lg: 1024, xl: 1280, "2xl": 1440, wide: 1920 },
  motion: {
    tab: "all .3s",
    avatar: "border-color .3s, background .3s",
    newUserFlash: "new-user-yellow-flash 1.25s ease-out",
    newCardFlash: "new-card-purple-flash 1.15s ease-out",
    typing: "typing-pulse 1.5s ease-in-out infinite"
  },
  zIndex: { header: 100, dropdown: 9999, modal: 1000, modalHigh: 10000 }
} as const;

export type DesignTokens = typeof designTokens;
