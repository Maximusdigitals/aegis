// Smooth scrolling with Lenis: the page glides instead of
// jumping, with a soft ease on the wheel. Desktop wheel only:
// Lenis leaves touch scrolling native, so the phone scrolls
// exactly as it always did. Runs only while motion is on; with
// motion off there is no smoothing at all, and a plain
// window.scrollTo still works because Lenis follows the native
// scroll position. The instance is exposed on window as
// __lenis so checks can scroll through it when it is active.
"use client";

import { useEffect } from "react";
import Lenis from "lenis";

export default function SmoothScroll({ motionOn }: { motionOn: boolean }) {
  useEffect(() => {
    if (!motionOn) return;
    const lenis = new Lenis({ lerp: 0.1, smoothWheel: true });
    (window as unknown as Record<string, unknown>).__lenis = lenis;
    let raf = 0;
    const loop = (time: number) => {
      lenis.raf(time);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      lenis.destroy();
      delete (window as unknown as Record<string, unknown>).__lenis;
    };
  }, [motionOn]);

  return null;
}
