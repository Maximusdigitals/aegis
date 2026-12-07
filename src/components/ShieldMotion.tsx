// Aegis shield, alive. The gold shield gets depth: a slow idle
// sway on the outside, a pointer/touch tilt with a moving glare on
// the inside, and a red-gold flare when danger is near. Everything
// is transform and opacity only, so the phone GPU does the work.
// When motion is off (in-app switch, or the phone's Reduce Motion),
// the shield renders still: no sway, no tilt, no flare.
//
// The tilt is big on purpose, and it is not only 3D. A pure 3D
// tilt foreshortens and reads as about 0 degrees in a 2D
// screenshot, which is how the first version shipped a tilt nobody
// could see. So the tilt is 16 degrees of 3D lean PLUS a 4 degree
// in-plane lean and a small grow toward the pointer: all three
// show in a screenshot and in live transforms. The pointer zone is
// the whole shield block, not just the shield shape, and a tap
// tilts toward the finger too, so touch gets the same effect as a
// mouse. Vertical scrolling still works (touch-action pan-y).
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
  /** True while a HIGH wallet is in the coin being watched: the shield flares red-gold. */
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
  // Pointer position over the shield block, -0.5 to 0.5 on each axis.
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  // Spring-smoothed tilt, 16 degrees of 3D lean either way, plus a
  // 4 degree in-plane lean and a grow toward the pointer, so the
  // tilt is visible in a still frame as well as in motion.
  const spring = { stiffness: 260, damping: 16 };
  const rotateX = useSpring(useTransform(my, [-0.5, 0.5], [16, -16]), spring);
  const rotateY = useSpring(useTransform(mx, [-0.5, 0.5], [-16, 16]), spring);
  const rotate = useSpring(useTransform(mx, [-0.5, 0.5], [-4, 4]), spring);
  const scale = useSpring(
    useTransform([mx, my], (v: number[]) =>
      1 + Math.max(Math.abs(v[0]), Math.abs(v[1])) * 0.07
    ),
    spring
  );
  // The glare is a wide bright band that slides against the tilt,
  // like light moving over gold. It travels past the shield edges,
  // so the sweep is visible.
  const glareX = useTransform(mx, [-0.5, 0.5], [30, -30]);
  const glareY = useTransform(my, [-0.5, 0.5], [30, -30]);
  const glareOpacity = useTransform(mx, (v) =>
    Math.min(0.85, Math.abs(v) * 1.4 + 0.15)
  );

  const setFromPoint = (clientX: number, clientY: number) => {
    if (!ref.current) return;
    const r = ref.current.getBoundingClientRect();
    if (r.width === 0) return;
    mx.set(
      Math.max(-0.5, Math.min(0.5, (clientX - r.left) / r.width - 0.5))
    );
    my.set(
      Math.max(-0.5, Math.min(0.5, (clientY - r.top) / r.height - 0.5))
    );
  };
  // Typed on the common MouseEvent: a PointerEvent is a
  // MouseEvent, so the same handler serves onPointerMove and
  // onMouseMove (and onPointerDown / onMouseDown). Only clientX
  // and clientY are read.
  const onMove = (e: React.MouseEvent) => {
    if (!motionOn) return;
    setFromPoint(e.clientX, e.clientY);
  };
  // A tap tilts toward the finger too: touch drags send pointer
  // moves, a tap alone only sends pointer down.
  const onDown = (e: React.MouseEvent) => {
    if (!motionOn) return;
    setFromPoint(e.clientX, e.clientY);
  };
  // Mouse fallbacks for the same two handlers. In a real browser
  // a physical move fires both pointermove and mousemove with the
  // same coordinates, so setting the same motion values twice is
  // a no-op. But a synthetic mousemove that never becomes a
  // pointermove (some automation harnesses dispatch mouse events
  // only) would otherwise leave the shield dead while everything
  // else on the page works. Same for mousedown and pointerdown.
  const onLeave = () => {
    mx.set(0);
    my.set(0);
  };

  const height = (size * 140) / 120;

  return (
    <div
      ref={ref}
      data-testid={testId}
      className={motionOn ? "shield-sway" : undefined}
      onPointerMove={onMove}
      onPointerDown={onDown}
      onMouseMove={onMove}
      onMouseDown={onDown}
      onPointerLeave={onLeave}
      style={{
        position: "relative",
        width: size,
        height,
        flexShrink: 0,
        perspective: 600,
        // A padded hit zone around the shield, so the tilt answers
        // a pointer near the shield, not only exactly on it.
        padding: 8,
        margin: -8,
        touchAction: "pan-y",
      }}
    >
      {/* Gold glow behind the shield, red when danger is near. */}
      <div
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
      <motion.div
        data-testid={testId ? `${testId}-tilt` : undefined}
        className={danger && motionOn ? "shield-danger" : undefined}
        style={{
          position: "relative",
          width: size,
          height,
          rotateX: motionOn ? rotateX : 0,
          rotateY: motionOn ? rotateY : 0,
          rotate: motionOn ? rotate : 0,
          scale: motionOn ? scale : 1,
          transformStyle: "preserve-3d",
        }}
      >
        <Shield size={size} withLaurel={withLaurel} />
        {/* Glare: light sliding over the gold as the shield tilts. */}
        <motion.div
          aria-hidden="true"
          data-testid={testId ? `${testId}-glare` : undefined}
          style={{
            position: "absolute",
            inset: "-30%",
            x: glareX,
            y: glareY,
            opacity: motionOn ? glareOpacity : 0,
            background: "var(--aegis-glare)",
            borderRadius: 12,
            pointerEvents: "none",
            mixBlendMode: "screen",
          }}
        />
      </motion.div>
    </div>
  );
}
