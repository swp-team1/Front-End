import { useEffect, useRef } from 'react';
import { useMediaQuery } from '@/shared/hooks/useMediaQuery';

interface Flake {
  x: number;
  y: number;
  radius: number;
  sway: number;
}

/**
 * Tuyết rơi nhẹ phía sau chữ của hero. Dừng khi cuộn khỏi hero hoặc ẩn tab;
 * người bật "giảm chuyển động" thấy tuyết đứng yên.
 */
export function SnowCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)', false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof CanvasRenderingContext2D === 'undefined') return;
    const context = canvas.getContext('2d');
    if (!context) return;

    const pixelRatio = Math.min(2, window.devicePixelRatio || 1);
    let width = 0;
    let height = 0;
    let flakes: Flake[] = [];
    let onScreen = true;
    let lastTime = 0;
    let frame = 0;

    const draw = (seconds: number) => {
      context.clearRect(0, 0, width, height);
      context.fillStyle = '#f7f2ec';
      for (const flake of flakes) {
        flake.y += (10 + flake.radius * 14) * seconds; // bông to rơi nhanh hơn
        flake.sway += seconds * 0.7;
        flake.x += Math.sin(flake.sway) * 8 * seconds;
        if (flake.y > height + 4) {
          flake.y = -4;
          flake.x = Math.random() * width;
        }
        context.globalAlpha = 0.22 + flake.radius * 0.2;
        context.beginPath();
        context.arc(flake.x, flake.y, flake.radius, 0, Math.PI * 2);
        context.fill();
      }
    };

    const resize = () => {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = width * pixelRatio;
      canvas.height = height * pixelRatio;
      context.scale(pixelRatio, pixelRatio);
      flakes = Array.from({ length: Math.min(110, Math.floor(width / 11)) }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        radius: 0.8 + Math.random() ** 2 * 2.4,
        sway: Math.random() * Math.PI * 2,
      }));
      draw(0);
    };

    const loop = (time: number) => {
      if (onScreen && !document.hidden) draw(Math.min(0.05, (time - lastTime) / 1000));
      lastTime = time;
      frame = requestAnimationFrame(loop);
    };

    resize();
    window.addEventListener('resize', resize);
    const observer = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
    });
    observer.observe(canvas);
    if (!reducedMotion) frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('resize', resize);
    };
  }, [reducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
}
