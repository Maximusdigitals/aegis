// Athena's helmet, the Aegis mark. A REAL helmet now, not a
// drawing: a bronze Corinthian helmet, front view, 700-500 BC,
// Walters Art Museum, accession 54.2304, photographed in 2012.
// The photo is cropped (museum stand removed), cut out, and gold
// graded to the Aegis palette in public/logo/helmet-mark.png.
// Source and license live in public/logo/helmet.json and in the
// README: CC BY-SA 3.0, credited in the site footer.
// One art source: the header, hero, banner, favicon and boot
// screen all show this one photo, never a copy. It reads at 36px
// in the header (dome, face opening, nose guard, cheek guards)
// and at 88px in the hero. The shield carries the same photo at
// its heart (Shield.tsx renders it as an SVG image, same file).
// Server-safe, no client hooks.
const MARK = "logo/helmet-mark.png";

type HelmetProps = {
  size?: number;
  /** True while a HIGH wallet is in the coin being watched: the glow behind the mark flares red-gold, same as the shield halo. */
  danger?: boolean;
  testId?: string;
};

export default function Helmet({ size = 40, danger = false, testId }: HelmetProps) {
  return (
    <span
      data-testid={testId}
      style={{
        position: "relative",
        display: "inline-block",
        width: size,
        height: size,
        flexShrink: 0,
      }}
    >
      {/* Gold glow behind the mark, red when danger is near. */}
      <span
        aria-hidden="true"
        data-testid={testId ? `${testId}-glow` : undefined}
        style={{
          position: "absolute",
          inset: -size * 0.4,
          borderRadius: "50%",
          background: danger
            ? "radial-gradient(circle, rgba(224,101,79,0.38), transparent 65%)"
            : "radial-gradient(circle, rgba(201,162,39,0.30), transparent 65%)",
          pointerEvents: "none",
        }}
      />
      {/* The real helmet. The mark file is 533x640, so it stays
         sharp from the 36px header to the 88px hero. objectFit
         contain keeps the whole helmet in the square box. */}
      <img
        src={MARK}
        alt="Athena helmet, the Aegis mark: a real bronze Corinthian helmet"
        width={size}
        height={size}
        draggable={false}
        style={{
          position: "relative",
          display: "block",
          width: size,
          height: size,
          objectFit: "contain",
        }}
      />
    </span>
  );
}
