// Gold dust drifting through the hero. One small canvas, about
// two dozen slow gold specks rising and swaying, drawn on a single
// requestAnimationFrame loop. Costs almost nothing on the phone:
// no WebGL, no blur, DPR capped at 1.5, and the loop pauses while
// the tab is hidden. Renders nothing when motion is off.
"use client";

import { useEffect, useRef } from "react";

const COUNT = 26;

type Speck = {
  x: number;
  y: number;
  r: number;
  vy: number;
  sway: number;
  phase: number;
  alpha: number;
  twinkle: number;
};

function makeSpecks(): Speck[] {
  return Array.from({ length: COUNT }, () => ({
    x: Math.random(),
    y: Math.random(),
    r: 0.8 + Math.random() * 1.7,
    // Fraction of the hero height per second, rising slowly.
    vy: 0.006 + Math.random() * 0.02,
    sway: 0.2 + Math.random() * 0.6,
    phase: Math.random() * Math.PI * 2,
    alpha: 0.15 + Math.random() * 0.4,
    twinkle: 0.5 + Math.random() * 1.5,
  }));
}

export default function GoldDust({ motionOn }: { motionOn: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!motionOn) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const parent = canvas.parentElement;
    if (!parent) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const specks = makeSpecks();
    let w = 0;
    let h = 0;
    let raf = 0;

    const resize = () => {
      w = parent.clientWidth;
      h = parent.clientHeight;
      canvas.width = Math.max(1, w * dpr);
      canvas.height = Math.max(1, h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(parent);

    let last = performance.now();
    const tick = (t: number) => {
      if (!document.hidden) {
        const dt = Math.min(0.05, (t - last) / 1000);
        last = t;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        for (const p of specks) {
          p.y -= p.vy * dt;
          if (p.y < -0.02) {
            p.y = 1.02;
            p.x = Math.random();
          }
          const x =
            (p.x + Math.sin((t / 1000) * p.sway + p.phase) * 0.015) *
            w *
            dpr;
          const y = p.y * h * dpr;
          const a =
            p.alpha * (0.6 + 0.4 * Math.sin((t / 1000) * p.twinkle + p.phase));
          ctx.beginPath();
          ctx.arc(x, y, p.r * dpr, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(227, 197, 101, ${a.toFixed(3)})`;
          ctx.fill();
        }
      } else {
        last = t;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [motionOn]);

  if (!motionOn) return null;
  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-testid="gold-dust"
      style={{
        position: "absolute",
        inset: 0,
        pointerEvents: "none",
      }}
    />
  );
}
