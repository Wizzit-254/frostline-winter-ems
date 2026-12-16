import { useEffect, useRef } from 'react';

/**
 * Reactive atmospheric particle field driven by live wind speed and snowfall.
 * Keeps pointer-events: none so it never blocks UI controls.
 */
export default function BlizzardCanvas({ windKmh = 25, snowfallCm = 1.2, whiteoutMode = false }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const handleResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', handleResize);

    // Scale particle density with snowfall, capped so mobile stays smooth at 60fps
    const count = prefersReduced ? 24 : Math.min(180, Math.max(48, Math.round(48 + snowfallCm * 26)));
    const windFactor = Math.max(0.4, Math.min(6.5, windKmh / 14));

    const particles = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 0.9 + Math.random() * 2.2,
      speedY: 0.55 + Math.random() * 1.4,
      drift: (Math.random() - 0.3) * 0.6,
      alpha: 0.16 + Math.random() * 0.48,
    }));

    let rafId = 0;
    const render = () => {
      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const vx = windFactor * (0.7 + p.r * 0.25) + p.drift;
        const vy = p.speedY * (1 + snowfallCm * 0.12);

        if (!prefersReduced) {
          p.x += vx;
          p.y += vy;
          if (p.x > width + 16) p.x = -16;
          if (p.y > height + 16) {
            p.y = -16;
            p.x = Math.random() * width;
          }
        }

        ctx.beginPath();
        if (windKmh >= 35 && !prefersReduced) {
          // High wind turns flakes into crisp wind-driven print streaks
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - vx * 2.2, p.y - vy * 2.2);
          ctx.strokeStyle = whiteoutMode
            ? `rgba(30, 21, 34, ${Math.min(0.45, p.alpha)})`
            : `rgba(131, 51, 173, ${Math.min(0.28, p.alpha * 0.65)})`;
          ctx.lineWidth = p.r * 0.85;
          ctx.stroke();
        } else {
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fillStyle = whiteoutMode
            ? `rgba(30, 21, 34, ${Math.min(0.32, p.alpha * 0.6)})`
            : `rgba(238, 67, 27, ${Math.min(0.22, p.alpha * 0.5)})`;
          ctx.fill();
        }
      }

      if (!prefersReduced) {
        rafId = requestAnimationFrame(render);
      }
    };

    render();
    return () => {
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(rafId);
    };
  }, [windKmh, snowfallCm, whiteoutMode]);

  return <canvas ref={canvasRef} className="blizzard-canvas" aria-hidden="true" />;
}
