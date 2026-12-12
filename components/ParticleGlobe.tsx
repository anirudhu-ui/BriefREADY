"use client";
import { useEffect, useRef } from "react";

const R = 54;
const N = 160;
const COLORS = ["--accent", "--accent", "--confirmed", "--unclear", "--missing"];
const GOLDEN = Math.PI * (3 - Math.sqrt(5));
const POINTS = Array.from({ length: N }, (_, i) => {
  const y = 1 - (i / (N - 1)) * 2;
  const r = Math.sqrt(1 - y * y);
  return [Math.cos(GOLDEN * i) * r, y, Math.sin(GOLDEN * i) * r] as const;
});

export function ParticleGlobe() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = canvas.height = 144 * dpr;
    ctx.scale(dpr, dpr);
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let mx = -999, my = -999, rotY = 0, rotX = 0.24, tiltTo = 0.24, vel = 0.008, raf = 0;

    const move = (e: PointerEvent) => {
      const box = canvas.getBoundingClientRect();
      const x = e.clientX - box.left, y = e.clientY - box.top;
      if (mx !== -999) {
        rotY += (x - mx) * 0.014;
        vel = (x - mx) * 0.004;
        tiltTo = Math.max(-0.9, Math.min(0.9, tiltTo - (y - my) * 0.012));
      }
      mx = x;
      my = y;
    };
    const leave = () => { mx = my = -999; tiltTo = 0.24; };

    const tick = () => {
      ctx.clearRect(0, 0, 144, 144);
      vel += (0.008 - vel) * 0.05;
      rotY += vel;
      rotX += (tiltTo - rotX) * 0.08;
      const css = getComputedStyle(document.documentElement); // read each frame so theme switches apply
      const palette = COLORS.map((v) => css.getPropertyValue(v).trim());
      POINTS.map(([x, y, z], i) => {
        const x1 = x * Math.cos(rotY) - z * Math.sin(rotY);
        const z1 = z * Math.cos(rotY) + x * Math.sin(rotY);
        const y2 = y * Math.cos(rotX) - z1 * Math.sin(rotX);
        const z2 = z1 * Math.cos(rotX) + y * Math.sin(rotX);
        const s = 190 / (190 - z2 * R);
        let sx = 72 + x1 * R * s, sy = 72 + y2 * R * s;
        const d = Math.hypot(sx - mx, sy - my);
        if (d < 38 && d > 0.1) {
          const push = ((38 - d) / 38) * 14;
          sx += ((sx - mx) / d) * push;
          sy += ((sy - my) / d) * push;
        }
        return { sx, sy, z2, s, color: palette[i % 5] };
      })
        .sort((a, b) => a.z2 - b.z2)
        .forEach((p) => {
          ctx.globalAlpha = Math.max(0.22, Math.min(0.95, (p.z2 + 1.1) * 0.48));
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.sx, p.sy, Math.max(1.2, 2.2 * p.s), 0, Math.PI * 2);
          ctx.fill();
        });
      if (!still) raf = requestAnimationFrame(tick);
    };
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerleave", leave);
    tick();
    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerleave", leave);
    };
  }, []);

  return <canvas ref={ref} aria-hidden="true" className="h-36 w-36 shrink-0 rounded-full border border-rule bg-sheet" />;
}
