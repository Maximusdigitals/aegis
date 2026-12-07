// Aegis temple. The Greek scene is the site itself, not a
// wallpaper on top of it: three fixed layers, each moving at its
// own rate, so the page reads as looking INTO a temple.
//
//   far    — the ruined temple on its hill, in mist, very dim
//   mid    — Athena herself, standing behind the hero and the scan
//   front  — the fluted columns framing the left and right edges,
//            slightly IN FRONT of the content, like a temple frame
//
// Pointer parallax (each layer moves against the pointer by a
// different amount) plus scroll parallax (each layer drifts down
// at its own fraction of the scroll) gives the depth. Everything
// is transform only, one rAF loop, no re-renders, no WebGL, no
// blur. When motion is off (in-app switch, or the phone's Reduce
// Motion), the scene renders still: no loop, no transforms.
//
// The art is original, generated for this site: a marble Athena
// with her round shield, a fluted Doric column, and a misty ruin.
// The images live in public/temple/ and their pure black is lifted
// to the page ground #0d0b09, so their edges dissolve into the
// marble background instead of showing a black box.
"use client";

import { useEffect, useRef } from "react";

// Parallax rates. Foreground moves most, farthest moves least:
// that difference is what reads as depth. The pillar rate is
// capped on purpose: the strips sit at the viewport edges, and
// a bigger sideways shift would push their inner fade over the
// wallet names at the content edge.
const RATES = {
  haze: { px: 5, py: 5, scroll: 0.04, cap: 60 },
  statue: { px: 12, py: 12, scroll: 0.1, cap: 140 },
  pillar: { px: 16, py: 0, scroll: 0.18, cap: 220 },
};

export default function TempleScene({
  motionOn,
  theme,
}: {
  motionOn: boolean;
  theme: "dark" | "light";
}) {
  const hazeRef = useRef<HTMLDivElement>(null);
  const statueRef = useRef<HTMLDivElement>(null);
  const pillarLRef = useRef<HTMLDivElement>(null);
  const pillarRRef = useRef<HTMLDivElement>(null);

  // The scene has two skies: the night temple (Athena in shadow)
  // and the day temple (Athena in sun, pale marble on pale sky).
  // Same composition, same layers, so the theme switch changes
  // the light, not the place.
  const IMG =
    theme === "light"
      ? {
          haze: "temple/haze-day.jpg",
          statue: "temple/statue-day.jpg",
          pillar: "temple/pillar-day.jpg",
        }
      : {
          haze: "temple/haze.jpg",
          statue: "temple/statue.jpg",
          pillar: "temple/pillar.jpg",
        };

  // Warm the cache for the other sky, so the first theme switch
  // does not flash an empty temple while the daylight art loads.
  useEffect(() => {
    const other =
      theme === "light"
        ? ["temple/haze.jpg", "temple/statue.jpg", "temple/pillar.jpg"]
        : ["temple/haze-day.jpg", "temple/statue-day.jpg", "temple/pillar-day.jpg"];
    for (const src of other) {
      const img = new Image();
      img.src = src;
    }
  }, [theme]);

  useEffect(() => {
    if (!motionOn) return;
    // Targets, smoothed toward the pointer and the scroll in one
    // rAF loop. Direct DOM writes only: no React state, no
    // re-render per frame.
    let tx = 0;
    let ty = 0;
    let cx = 0;
    let cy = 0;
    let scroll = window.scrollY || 0;
    let raf = 0;

    const onPointer = (e: PointerEvent) => {
      tx = e.clientX / window.innerWidth - 0.5;
      ty = e.clientY / window.innerHeight - 0.5;
    };
    const onScroll = () => {
      scroll = window.scrollY || 0;
    };
    const tick = () => {
      cx += (tx - cx) * 0.08;
      cy += (ty - cy) * 0.08;
      if (!document.hidden) {
        const h = hazeRef.current;
        if (h) {
          h.style.transform = `translate3d(${(cx * -RATES.haze.px).toFixed(2)}px, ${(cy * -RATES.haze.py + Math.min(scroll * RATES.haze.scroll, RATES.haze.cap)).toFixed(2)}px, 0)`;
        }
        const s = statueRef.current;
        if (s) {
          s.style.transform = `translate3d(${(cx * -RATES.statue.px).toFixed(2)}px, ${(cy * -RATES.statue.py + Math.min(scroll * RATES.statue.scroll, RATES.statue.cap)).toFixed(2)}px, 0)`;
        }
        const pl = pillarLRef.current;
        if (pl) {
          pl.style.transform = `translate3d(${(cx * -RATES.pillar.px).toFixed(2)}px, ${Math.min(scroll * RATES.pillar.scroll, RATES.pillar.cap).toFixed(2)}px, 0)`;
        }
        const pr = pillarRRef.current;
        if (pr) {
          // The right column is mirrored, so it reads as the
          // other side of the same temple.
          pr.style.transform = `translate3d(${(cx * -RATES.pillar.px).toFixed(2)}px, ${Math.min(scroll * RATES.pillar.scroll, RATES.pillar.cap).toFixed(2)}px, 0) scaleX(-1)`;
        }
      }
      raf = requestAnimationFrame(tick);
    };
    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("scroll", onScroll);
    };
  }, [motionOn]);

  return (
    <>
      {/* Far + mid layers, behind the content. */}
      <div
        aria-hidden="true"
        style={{
          position: "fixed",
          inset: 0,
          zIndex: 0,
          pointerEvents: "none",
          overflow: "hidden",
        }}
      >
        {/* The ruined temple on its hill, in mist. */}
        <div
          ref={hazeRef}
          data-testid="temple-haze"
          className="temple-haze"
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: "52vh",
            backgroundImage: `url(${IMG.haze})`,
            backgroundSize: "cover",
            backgroundPosition: "center 42%",
            opacity: theme === "light" ? 0.55 : 0.6,
            willChange: "transform",
          }}
        />
        {/* Athena, standing behind the hero and the scan. She
           stands a little right of centre, so her face stays
           clear of the gold shield emblem, which floats over the
           dark ground to her left. Her head starts near the top
           of the page and her plinth sits behind the hero shield. */}
        <div
          style={{
            position: "absolute",
            top: 56,
            left: "calc(50% + 84px)",
            transform: "translateX(-50%)",
            width: "min(88vw, 430px)",
            height: "min(108vh, 860px)",
          }}
        >
          <div
            ref={statueRef}
            data-testid="temple-statue"
            className="temple-statue"
            style={{
              width: "100%",
              height: "100%",
              backgroundImage: `url(${IMG.statue})`,
              backgroundSize: "contain",
              backgroundRepeat: "no-repeat",
              backgroundPosition: "center top",
              /* Daylight statue at 0.5, not 0.8: at 0.8 her
                 mid-grey drapery sat right behind the dark
                 text and the demo link measured 3.05:1; at
                 0.55 it measured 4.46:1, still a hair under
                 the 4.5 bar, so 0.5. The pale page ground
                 shows through her and she still reads as a
                 sun-bleached ghost. The night statue stays
                 0.9: her file is already dimmed to 0.55
                 brightness, so she ghosts dark. */
              opacity: theme === "light" ? 0.5 : 0.9,
              willChange: "transform",
            }}
          />
        </div>
      </div>

      {/* Foreground: the columns, slightly IN FRONT of the
         content, framing the page like a temple. Narrow on the
         phone, wider on a big screen, always faded on the inner
         edge so no score or text ever hides behind stone. */}
      <div
        aria-hidden="true"
        style={{
          position: "fixed",
          inset: 0,
          zIndex: 30,
          pointerEvents: "none",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            left: 0,
            width: "clamp(28px, 8vw, 120px)",
          }}
        >
          <div
            ref={pillarLRef}
            data-testid="temple-pillar-left"
            className="temple-pillar-l"
            style={{
              width: "100%",
              height: "100%",
              backgroundImage: `url(${IMG.pillar})`,
              backgroundSize: "cover",
              backgroundPosition: "center top",
              willChange: "transform",
            }}
          />
        </div>
        <div
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            right: 0,
            width: "clamp(28px, 8vw, 120px)",
          }}
        >
          <div
            ref={pillarRRef}
            data-testid="temple-pillar-right"
            className="temple-pillar-r"
            style={{
              width: "100%",
              height: "100%",
              backgroundImage: `url(${IMG.pillar})`,
              backgroundSize: "cover",
              backgroundPosition: "center top",
              willChange: "transform",
            }}
          />
        </div>
      </div>
    </>
  );
}
