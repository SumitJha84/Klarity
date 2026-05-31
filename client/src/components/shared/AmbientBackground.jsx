import { useEffect, useRef /* , useCallback */ } from 'react';

/**
 * AmbientBackground — global atmospheric layer with floating particles,
 * subtle grid, scan-lines, and corner HUD brackets.
 * Render ONCE in App.jsx, fixed behind all content.
 */
export default function AmbientBackground() {
  const canvasRef = useRef(null);
  const particlesRef = useRef([]);
  const frameRef = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let running = true;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    // Init particles
    const COUNT = 40;
    const particles = [];
    for (let i = 0; i < COUNT; i++) {
      particles.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        vx: (Math.random() - 0.5) * 0.3,
        vy: (Math.random() - 0.5) * 0.2,
        r: Math.random() * 1.5 + 0.5,
        alpha: Math.random() * 0.2 + 0.05,
        color: Math.random() > 0.5 ? '6, 182, 212' : '124, 58, 237',
      });
    }
    particlesRef.current = particles;

    let lastTime = 0;
    const FPS = 30;
    const interval = 1000 / FPS;

    const animate = (time) => {
      if (!running) return;
      frameRef.current = requestAnimationFrame(animate);
      const delta = time - lastTime;
      if (delta < interval) return;
      lastTime = time - (delta % interval);

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0) p.x = canvas.width;
        if (p.x > canvas.width) p.x = 0;
        if (p.y < 0) p.y = canvas.height;
        if (p.y > canvas.height) p.y = 0;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${p.color}, ${p.alpha})`;
        ctx.fill();
      }
    };

    frameRef.current = requestAnimationFrame(animate);

    return () => {
      running = false;
      cancelAnimationFrame(frameRef.current);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 0,
        pointerEvents: 'none',
        overflow: 'hidden',
      }}
    >
      {/* Particle canvas */}
      <canvas
        ref={canvasRef}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
        }}
      />

      {/* Scan-line overlay */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: `repeating-linear-gradient(
            0deg,
            transparent,
            transparent 2px,
            rgba(6, 182, 212, 0.012) 2px,
            rgba(6, 182, 212, 0.012) 3px
          )`,
        }}
      />

      {/* Grid overlay */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage: 'radial-gradient(circle, rgba(6, 182, 212, 0.04) 1px, transparent 1px)',
          backgroundSize: '40px 40px',
          animation: 'grid-scroll 60s linear infinite',
        }}
      />

      {/* Corner brackets */}
      <div style={{ position: 'absolute', top: 12, left: 12, width: 20, height: 20, borderTop: '1px solid rgba(6, 182, 212, 0.2)', borderLeft: '1px solid rgba(6, 182, 212, 0.2)' }} />
      <div style={{ position: 'absolute', top: 12, right: 12, width: 20, height: 20, borderTop: '1px solid rgba(6, 182, 212, 0.2)', borderRight: '1px solid rgba(6, 182, 212, 0.2)' }} />
      <div style={{ position: 'absolute', bottom: 12, left: 12, width: 20, height: 20, borderBottom: '1px solid rgba(6, 182, 212, 0.2)', borderLeft: '1px solid rgba(6, 182, 212, 0.2)' }} />
      <div style={{ position: 'absolute', bottom: 12, right: 12, width: 20, height: 20, borderBottom: '1px solid rgba(6, 182, 212, 0.2)', borderRight: '1px solid rgba(6, 182, 212, 0.2)' }} />
    </div>
  );
}
