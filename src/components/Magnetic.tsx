// Magnetic button: the button leans toward the pointer while it
// hovers, then springs back. Small and springy on purpose: a few
// pixels of pull, never a lurch. Desktop pointer only, and only
// while motion is on. On touch there is no hover to follow, so
// the button sits still and the tap lift does the work instead.
// The wrapper is a plain motion div: the button inside keeps its
// own test id, its own press state, and its own 44px target.
"use client";

import { useRef } from "react";
import { motion, useMotionValue, useSpring } from "motion/react";

type MagneticProps = {
  children: React.ReactNode;
  motionOn?: boolean;
  strength?: number;
  testId?: string;
  /** Full-width block wrapper (for full-width buttons). */
  fullWidth?: boolean;
};

export default function Magnetic({
  children,
  motionOn = true,
  strength = 6,
  testId,
  fullWidth = false,
}: MagneticProps) {
  const ref = useRef<HTMLDivElement>(null);
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const x = useSpring(mx, { stiffness: 260, damping: 18 });
  const y = useSpring(my, { stiffness: 260, damping: 18 });

  const onMove = (e: React.PointerEvent) => {
    if (!motionOn) return;
    if (e.pointerType !== "mouse") return;
    const r = ref.current?.getBoundingClientRect();
    if (!r || r.width === 0) return;
    mx.set(((e.clientX - r.left) / r.width - 0.5) * strength);
    my.set(((e.clientY - r.top) / r.height - 0.5) * strength);
  };
  const onLeave = () => {
    mx.set(0);
    my.set(0);
  };

  return (
    <motion.div
      ref={ref}
      data-testid={testId}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      style={{
        x: motionOn ? x : 0,
        y: motionOn ? y : 0,
        display: fullWidth ? "block" : "inline-block",
        width: fullWidth ? "100%" : undefined,
      }}
    >
      {children}
    </motion.div>
  );
}
