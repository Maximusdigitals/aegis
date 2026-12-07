// Score ring. The wallet's score counts up from 0 and the ring
// fills around it when the row first appears, instead of a static
// number. The count runs once, on mount only: later re-scores
// (the 10 second beat re-sorts the list) show the new value at
// once, with no replay. When motion is off the final value and
// the filled ring render at once, with no animation.
// The wrapper carries data-score, the final score, so checks can
// read it without waiting on the count-up.
"use client";

import { useEffect, useRef, useState } from "react";
import { animate, motion } from "motion/react";

const R = 22;
const C = 2 * Math.PI * R;

type ScoreRingProps = {
  score: number | null;
  level: string | null;
  motionOn?: boolean;
  testId?: string;
};

export default function ScoreRing({
  score,
  level,
  motionOn = true,
  testId,
}: ScoreRingProps) {
  const [shown, setShown] = useState<number | null>(motionOn ? 0 : score);
  const animatedRef = useRef(false);

  useEffect(() => {
    if (score === null) {
      setShown(null);
      return;
    }
    if (!motionOn || animatedRef.current) {
      // Motion off, or a later re-score: show the value at once.
      setShown(score);
      return;
    }
    animatedRef.current = true;
    const controls = animate(0, score, {
      duration: 0.9,
      ease: "easeOut",
      onUpdate: (v) => setShown(Math.round(v)),
    });
    return () => controls.stop();
  }, [score, motionOn]);

  const frac = score === null ? 0 : score / 100;
  const color =
    level === "HIGH"
      ? "var(--aegis-red-bright)"
      : level === "MEDIUM"
        ? "var(--aegis-gold-bright)"
        : "var(--aegis-green)";
  const offset = C * (1 - frac);

  return (
    <span
      data-testid={testId}
      data-score={score ?? ""}
      style={{
        position: "relative",
        width: 52,
        height: 52,
        flexShrink: 0,
        display: "inline-block",
      }}
    >
      <svg width={52} height={52} viewBox="0 0 52 52" aria-hidden="true">
        <circle
          cx={26}
          cy={26}
          r={R}
          fill="none"
          stroke="var(--aegis-line)"
          strokeWidth={3.5}
        />
        {motionOn ? (
          <motion.circle
            data-testid={testId ? `${testId}-arc` : undefined}
            cx={26}
            cy={26}
            r={R}
            fill="none"
            stroke={color}
            strokeWidth={3.5}
            strokeLinecap="round"
            strokeDasharray={C}
            initial={{ strokeDashoffset: C }}
            animate={{ strokeDashoffset: offset }}
            transition={{ duration: 0.9, ease: "easeOut" }}
            transform="rotate(-90 26 26)"
          />
        ) : (
          <circle
            data-testid={testId ? `${testId}-arc` : undefined}
            cx={26}
            cy={26}
            r={R}
            fill="none"
            stroke={color}
            strokeWidth={3.5}
            strokeLinecap="round"
            strokeDasharray={C}
            strokeDashoffset={offset}
            transform="rotate(-90 26 26)"
          />
        )}
      </svg>
      <span
        data-testid={testId ? `${testId}-number` : undefined}
        className="font-display"
        style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: 19,
          fontWeight: 800,
          color: "var(--aegis-gold-bright)",
        }}
      >
        {shown === null ? "-" : shown}
      </span>
    </span>
  );
}
