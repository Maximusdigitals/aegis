// Aegis Roman palette, as design tokens. Every value below is a
// CSS variable, so the same inline style reads dark in the night
// temple and light in the day temple. The variables live in
// globals.css: :root is dark, [data-theme="light"] is light.
// GOLD is the accent: primary actions, links, the score.
export const GOLD = "var(--aegis-gold)";
export const GOLD_BRIGHT = "var(--aegis-gold-bright)";
export const GOLD_DEEP = "var(--aegis-gold-deep)";
export const INK = "var(--aegis-ivory)";
export const MUTED = "var(--aegis-muted)";
export const LINE = "var(--aegis-line)";
export const PAPER = "var(--aegis-stone)";
export const BG = "var(--aegis-bg)";
export const RIGHT = "var(--aegis-green)";
export const RIGHT_SOFT = "var(--aegis-green-soft)";
export const WRONG = "var(--aegis-red-bright)";
export const WRONG_SOFT = "var(--aegis-error-bg)";
export const SURFACE = "var(--aegis-surface)";
export const SURFACE_STRONG = "var(--aegis-surface-strong)";
export const BANNER_BG = "var(--aegis-banner-bg)";
export const BANNER_TEXT = "var(--aegis-banner-text)";
export const BANNER_SHADOW = "var(--aegis-banner-shadow)";
export const PILL_HIGH_BG = "var(--aegis-pill-high-bg)";
export const PILL_HIGH_FG = "var(--aegis-pill-high-fg)";
export const PILL_MED_BG = "var(--aegis-pill-med-bg)";
export const PILL_MED_FG = "var(--aegis-pill-med-fg)";
export const PILL_LOW_BG = "var(--aegis-pill-low-bg)";
export const PILL_LOW_FG = "var(--aegis-pill-low-fg)";
export const PILL_LOW_BORDER = "var(--aegis-pill-low-border)";
export const ERROR_BG = "var(--aegis-error-bg)";
export const ERROR_BORDER = "var(--aegis-error-border)";
export const NOTE_BG = "var(--aegis-note-bg)";
export const SCRIM = "var(--aegis-scrim)";

export const card: React.CSSProperties = {
  background: PAPER,
  border: `1px solid ${LINE}`,
  borderRadius: 16,
  padding: 16,
};

export const primaryBtn: React.CSSProperties = {
  minHeight: 48,
  padding: "12px 20px",
  borderRadius: 12,
  border: "none",
  background: GOLD,
  color: "#171310",
  fontWeight: 800,
  fontSize: 16,
  cursor: "pointer",
  width: "100%",
};

export const secondaryBtn: React.CSSProperties = {
  minHeight: 48,
  padding: "12px 20px",
  borderRadius: 12,
  border: `1px solid ${GOLD_DEEP}`,
  background: "transparent",
  color: INK,
  fontWeight: 700,
  fontSize: 16,
  cursor: "pointer",
  width: "100%",
};
