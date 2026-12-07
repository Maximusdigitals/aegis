// Aegis icons. One consistent set: 24x24 viewBox, 1.5px stroke,
// round caps and joins, currentColor, no fill except where noted.
// No emoji icons anywhere. The set is drawn for the temple:
// plain geometric line work in gold and ivory, the same weight
// on every icon, sized for touch (16-18px on the page).

type IconProps = {
  size?: number;
  className?: string;
};

function Base({
  size = 16,
  className,
  children,
  label,
}: IconProps & { children: React.ReactNode; label: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      style={{ flexShrink: 0, verticalAlign: "-3px" }}
      role="img"
      aria-label={label}
    >
      {children}
    </svg>
  );
}

/** Sun: the day temple. */
export function IconSun(props: IconProps) {
  return (
    <Base {...props} label="Sun">
      <circle cx={12} cy={12} r={4.2} />
      <path d="M12 2.5v2.4M12 19.1v2.4M2.5 12h2.4M19.1 12h2.4M4.9 4.9l1.7 1.7M17.4 17.4l1.7 1.7M19.1 4.9l-1.7 1.7M6.6 17.4l-1.7 1.7" />
    </Base>
  );
}

/** Moon: the night temple. */
export function IconMoon(props: IconProps) {
  return (
    <Base {...props} label="Moon">
      <path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a6.8 6.8 0 0 0 10.5 10.5Z" />
    </Base>
  );
}

/** Motion: three bars at different heights, like a pulse. */
export function IconMotion(props: IconProps) {
  return (
    <Base {...props} label="Motion">
      <path d="M4 10v4M9 7v10M14 10v4M19 7v10" />
    </Base>
  );
}

/** Paste: a clipboard with a down arrow. */
export function IconPaste(props: IconProps) {
  return (
    <Base {...props} label="Paste">
      <rect x={6} y={4.5} width={12} height={16} rx={2.5} />
      <path d="M9.5 4.5V3.2A1.2 1.2 0 0 1 10.7 2h2.6a1.2 1.2 0 0 1 1.2 1.2v1.3M12 10.5v5M9.8 13.5 12 15.7l2.2-2.2" />
    </Base>
  );
}

/** Scan: a magnifier with corner ticks, the search for wallets. */
export function IconScan(props: IconProps) {
  return (
    <Base {...props} label="Scan">
      <circle cx={11} cy={11} r={6.5} />
      <path d="M16 16l4.5 4.5M3.5 3.5h4M3.5 3.5v4M20.5 3.5h-4M20.5 3.5v4" />
    </Base>
  );
}

/** Play: the demo, a triangle in a ring. */
export function IconPlay(props: IconProps) {
  return (
    <Base {...props} label="Play">
      <circle cx={12} cy={12} r={9} />
      <path d="M10 8.5v7l6-3.5Z" fill="currentColor" stroke="none" />
    </Base>
  );
}

/** Scroll: the proof, a rolled scroll with a seal. */
export function IconScroll(props: IconProps) {
  return (
    <Base {...props} label="Proof">
      <path d="M7 3.5h11a1.5 1.5 0 0 1 1.5 1.5v14a1.5 1.5 0 0 1-1.5 1.5H7" />
      <path d="M7 3.5A1.5 1.5 0 0 0 5.5 5v14A1.5 1.5 0 0 0 7 20.5" />
      <path d="M9.5 8.5h6M9.5 12h6M9.5 15.5h3.5" />
      <circle cx={16.5} cy={17.5} r={1.6} fill="currentColor" stroke="none" />
    </Base>
  );
}

/** Warning: the danger banner, a triangle with a mark. */
export function IconWarning(props: IconProps) {
  return (
    <Base {...props} label="Warning">
      <path d="M12 3.5 22 20.5H2Z" />
      <path d="M12 9.5v5M12 17.5v.1" />
    </Base>
  );
}

/** Copy: two overlapping sheets, the wallet address. */
export function IconCopy(props: IconProps) {
  return (
    <Base {...props} label="Copy">
      <rect x={8.5} y={8.5} width={12} height={12} rx={2.5} />
      <path d="M15.5 5.5v-1A2.5 2.5 0 0 0 13 2H6a2.5 2.5 0 0 0-2.5 2.5v7A2.5 2.5 0 0 0 6 14h1" />
    </Base>
  );
}

/** Check: a tick, for saved and copied states. */
export function IconCheck(props: IconProps) {
  return (
    <Base {...props} label="Done">
      <path d="M4.5 12.5 10 18 19.5 6.5" />
    </Base>
  );
}

/** Close: an X. */
export function IconClose(props: IconProps) {
  return (
    <Base {...props} label="Close">
      <path d="M6 6l12 12M18 6 6 18" />
    </Base>
  );
}

/** External: an arrow leaving a box, for Explorer links. */
export function IconExternal(props: IconProps) {
  return (
    <Base {...props} label="Open link">
      <path d="M14 4h6v6M20 4 11 13M9 5H5.5A1.5 1.5 0 0 0 4 6.5v11A1.5 1.5 0 0 0 5.5 19h11a1.5 1.5 0 0 0 1.5-1.5V14" />
    </Base>
  );
}

/** Stop: a square in a ring, for stop watching. */
export function IconStop(props: IconProps) {
  return (
    <Base {...props} label="Stop">
      <circle cx={12} cy={12} r={9} />
      <rect x={9} y={9} width={6} height={6} rx={1} fill="currentColor" stroke="none" />
    </Base>
  );
}

/** Seal: a record stamped on chain, for save report. */
export function IconSeal(props: IconProps) {
  return (
    <Base {...props} label="Save record">
      <circle cx={12} cy={9.5} r={6.5} />
      <circle cx={12} cy={9.5} r={2.6} />
      <path d="M9 15.5 8 21l4-2.4L16 21l-1-5.5" />
    </Base>
  );
}

/** Shield eye: the watching state, a shield with an eye line. */
export function IconWatch(props: IconProps) {
  return (
    <Base {...props} label="Watching">
      <path d="M12 3 5 5.5v5.5c0 4.6 3 8.4 7 10 4-1.6 7-5.4 7-10V5.5Z" />
      <path d="M8.5 12a3.5 3.5 0 0 0 7 0M8.5 12a3.5 3.5 0 0 1 7 0" />
      <circle cx={12} cy={12} r={1} fill="currentColor" stroke="none" />
    </Base>
  );
}
