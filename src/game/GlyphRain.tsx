"use client";

import { useEffect, useRef } from "react";

const GLYPHS = "ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ0123456789<>/=+*#%△▽◇○□";

/** Glyph rain for the edges of the terminal. Static when the visitor asks for less motion. */
export function GlyphRain({ side, still }: { side: "left" | "right"; still: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const cell = 18;
    let columns: { y: number; speed: number }[] = [];
    let frame = 0;
    let last = 0;

    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(canvas.clientWidth * dpr);
      canvas.height = Math.round(canvas.clientHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.ceil(canvas.clientWidth / cell);
      columns = Array.from({ length: count }, () => ({ y: Math.random() * canvas.clientHeight, speed: 40 + Math.random() * 90 }));
    };

    const draw = (dt: number) => {
      const h = canvas.clientHeight;
      ctx.fillStyle = "rgba(1, 8, 3, 0.18)";
      ctx.fillRect(0, 0, canvas.clientWidth, h);
      ctx.font = `${cell - 2}px var(--font-terminal), monospace`;
      columns.forEach((column, i) => {
        column.y += column.speed * dt;
        if (column.y > h + 200) column.y = -Math.random() * 300;
        const glyph = GLYPHS[Math.floor(Math.random() * GLYPHS.length)] ?? "0";
        ctx.fillStyle = "#b9ffcc";
        ctx.fillText(glyph, i * cell, column.y);
        ctx.fillStyle = "#1fbf4f";
        ctx.fillText(GLYPHS[Math.floor(Math.random() * GLYPHS.length)] ?? "1", i * cell, column.y - cell);
      });
    };

    resize();
    if (still) {
      for (let i = 0; i < 90; i++) draw(0.08);
      return;
    }
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      draw(dt);
    };
    frame = requestAnimationFrame(loop);
    window.addEventListener("resize", resize);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
    };
  }, [still]);

  return <canvas ref={ref} className={`glyph-rain glyph-rain-${side}`} aria-hidden="true" />;
}
