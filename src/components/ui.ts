// Aegis Roman palette. Dark marble and obsidian, gold and ivory.
// GOLD is the accent now: primary actions, links, the score.
// The old blue is gone.
export const GOLD = "#c9a227";
export const GOLD_BRIGHT = "#e3c565";
export const GOLD_DEEP = "#8c6d1f";
export const INK = "#f2ead8";
export const MUTED = "#a89f8a";
export const LINE = "#3a2f1e";
export const PAPER = "#171310";
export const BG = "#0d0b09";
export const RIGHT = "#7ba05b";
export const RIGHT_SOFT = "#16241a";
export const WRONG = "#e0654f";
export const WRONG_SOFT = "#2a0f0d";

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
