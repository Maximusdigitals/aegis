// Cursor glow: a soft gold light that follows the pointer, like
// lamplight moving over marble. Desktop pointer only, and only
// while motion is on. It sits above the temple and below the
// content, so it warms the scene without ever washing out a word:
// the blend is screen on the dark temple, multiply on the day
// temple, and the opacity is low in both. Transform only, one
// spring, no re-renders.
"use client";

import { useEffect, useState } from "react";
import { motion, useMotionValue, useSpring } from "motion/react";

export default function CursorGlow({
  motionOn,
  theme,
}: {
  motionOn: boolean;
  theme: "dark" | "light";
}) {
  const [fine, setFine] = useState(false);
  const mx = useMotionValue(-400);
  const my = useMotionValue(-400);
  const x = useSpring(mx, { stiffness: 120, damping: 20 });
  const y = useSpring(my, { stiffness: 120, damping: 20 });

  useEffect(() => {
    const mq = window.matchMedia("(pointer: fine)");
    setFine(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setFine(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    if (!motionOn || !fine) return;
    const onMove = (e: PointerEvent) => {
      mx.set(e.clientX);
      my.set(e.clientY);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [motionOn, fine, mx, my]);

  if (!motionOn || !fine) return null;
  return (
    <motion.div
      aria-hidden="true"
      data-testid="cursor-glow"
      style={{
        position: "fixed",
        left: 0,
        top: 0,
        width: 320,
        height: 320,
        marginLeft: -160,
        marginTop: -160,
        borderRadius: "50%",
        pointerEvents: "none",
        zIndex: 2,
        x,
        y,
        background:
          "radial-gradient(circle, var(--aegis-gold) 0%, transparent 62%)",
        opacity: "var(--aegis-glow-opacity)",
        mixBlendMode: theme === "light" ? "multiply" : "screen",
      }}
    />
  );
}
