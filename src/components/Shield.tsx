// Aegis shield emblem. Drawn in code, no stock images. A gold
// heater shield on dark stone, with the REAL helmet photo at its
// heart and laurel leaves at its base. The shield is the
// interactive emblem: it tilts and flares. The helmet is the mark.
const MARK = "logo/helmet-mark.png";

const GOLD = "#c9a227";
const GOLD_DEEP = "#8c6d1f";
const STONE = "#1d1813";

type ShieldProps = {
  size?: number;
  withLaurel?: boolean;
};

// Laurel leaves, left branch (right branch is the mirror). Each
// leaf is an ellipse placed along the curve under the shield.
const LEFT_LEAVES: Array<{ x: number; y: number; r: number }> = [
  { x: 30, y: 128, r: -50 },
  { x: 22, y: 118, r: -35 },
  { x: 16, y: 106, r: -20 },
  { x: 12, y: 94, r: -5 },
];

function Laurel() {
  // The rotation lives on the wrapping <g>: the leaf itself is
  // animated by CSS (scale draw-in), and a CSS transform would
  // override the SVG rotate attribute if both were on one element.
  return (
    <g fill={GOLD} opacity={0.9}>
      {LEFT_LEAVES.map((l, i) => (
        <g key={`l${i}`} transform={`rotate(${l.r} ${l.x} ${l.y})`}>
          <ellipse
            className="laurel-leaf"
            style={{ animationDelay: `${i * 90}ms` }}
            cx={l.x}
            cy={l.y}
            rx={7.5}
            ry={3}
          />
        </g>
      ))}
      {LEFT_LEAVES.map((l, i) => (
        <g key={`r${i}`} transform={`rotate(${-l.r} ${120 - l.x} ${l.y})`}>
          <ellipse
            className="laurel-leaf"
            style={{ animationDelay: `${(i + 4) * 90}ms` }}
            cx={120 - l.x}
            cy={l.y}
            rx={7.5}
            ry={3}
          />
        </g>
      ))}
    </g>
  );
}

export default function Shield({ size = 40, withLaurel = false }: ShieldProps) {
  return (
    <svg
      width={size}
      height={(size * 140) / 120}
      viewBox="0 0 120 140"
      role="img"
      aria-label="Aegis shield"
      style={{ flexShrink: 0, display: "block" }}
    >
      {/* Shield body */}
      <path
        d="M60 6 L106 22 V72 C106 104 86 126 60 136 C34 126 14 104 14 72 V22 Z"
        fill={STONE}
        stroke={GOLD}
        strokeWidth={3}
        strokeLinejoin="round"
      />
      {/* Carved inner line */}
      <path
        d="M60 16 L96 29 V71 C96 97 79 115 60 124 C41 115 24 97 24 71 V29 Z"
        fill="none"
        stroke={GOLD_DEEP}
        strokeWidth={1.5}
        strokeLinejoin="round"
      />
      {/* The real helmet photo at the heart of the shield, the
         mark itself, the same file the header and hero show. The
         mark is 533x640, so a 56x67 box holds it with almost no
         letterboxing (meet keeps the whole helmet in frame). */}
      <image
        href={MARK}
        x={32}
        y={24}
        width={56}
        height={67}
        preserveAspectRatio="xMidYMid meet"
        data-testid="helmet-in-shield"
      />
      {withLaurel && <Laurel />}
    </svg>
  );
}
