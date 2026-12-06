// Aegis shield, alive. The gold shield gets depth: a slow idle
// sway on the outside, a pointer/touch tilt with a moving glare on
// the inside, and a red-gold flare when danger is near. Everything
// is transform and opacity only, so the phone GPU does the work.
// When motion is off (in-app switch, or the phone's Reduce Motion),
// the shield renders still: no sway, no tilt, no flare.
"use client";

import { useRef } from "react";
import {
  motion,
  useMotionValue,
  useSpring,
  useTransform,
} from "motion/react";
import Shield from "./Shield";

type ShieldMotionProps = {
  size?: number;
  withLaurel?: boolean;
  /** True while a HIGH wallet is in the coin: the shield flares red-gold. */
  danger?: boolean;
  motionOn?: boolean;
  testId?: string;
};

export default function ShieldMotion({
  size = 40,
  withLaurel = false,
  danger = false,
  motionOn = true,
  testId,
}: ShieldMotionProps) {
  const ref = useRef<HTMLDivElement>(null);
  // Pointer position over the shield, -0.5 to 0.5 on each axis.
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  // Spring-smoothed tilt, at most 9 degrees either way.
  const rotateX = useSpring(useTransform(my, [-0.5, 0.5], [9, -9]), {
    stiffness: 220,
    damping: 18,
  });
  const rotateY = useSpring(useTransform(mx, [-0.5, 0.5], [-9, 9]), {
    stiffness: 220,
    damping: 18,
  });
  // The glare slides against the tilt, like light moving over gold.
  const glareX = useTransform(mx, [-0.5, 0.5], [16, -16]);
  const glareY = useTransform(my, [-0.5, 0.5], [16, -16]);
  const glareOpacity = useTransform(mx, (v) =>
    Math.min(0.5, Math.abs(v) * 1.1 + 0.12)
  );

  const onMove = (e: React.PointerEvent) => {
    if (!motionOn || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    if (r.width === 0) return;
    mx.set((e.clientX - r.left) / r.width - 0.5);
    my.set((e.clientY - r.top) / r.height - 0.5);
  };
  const onLeave = () => {
    mx.set(0);
    my.set(0);
  };

  const height = (size * 140) / 120;

  return (
    <div
      data-testid={testId}
      className={motionOn ? "shield-sway" : undefined}
      style={{
        position: "relative",
        width: size,
        height,
        flexShrink: 0,
        perspective: 500,
      }}
    >
      {/* Gold glow behind the shield, red when danger is near. */}
      <div
        aria-hidden="true"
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
      <motion.div
        ref={ref}
        data-testid={testId ? `${testId}-tilt` : undefined}
        onPointerMove={onMove}
        onPointerLeave={onLeave}
        className={danger && motionOn ? "shield-danger" : undefined}
        style={{
          position: "relative",
          width: size,
          height,
          rotateX: motionOn ? rotateX : 0,
          rotateY: motionOn ? rotateY : 0,
          transformStyle: "preserve-3d",
        }}
      >
        <Shield size={size} withLaurel={withLaurel} />
        {/* Glare: light sliding over the gold as the shield tilts. */}
        <motion.div
          aria-hidden="true"
          style={{
            position: "absolute",
            inset: 0,
            x: glareX,
            y: glareY,
            opacity: motionOn ? glareOpacity : 0,
            background:
              "linear-gradient(135deg, rgba(242,234,216,0.4), transparent 55%)",
            borderRadius: 12,
            pointerEvents: "none",
            mixBlendMode: "screen",
          }}
        />
      </motion.div>
    </div>
  );
}
