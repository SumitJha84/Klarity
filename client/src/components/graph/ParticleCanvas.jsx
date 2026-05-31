import { useEffect, useRef, forwardRef, useImperativeHandle } from 'react';
import { ParticleSystem } from '../../utils/particleEngine';

const ParticleCanvas = forwardRef(function ParticleCanvas(props, ref) {
  const canvasRef = useRef(null);
  const systemRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const resizeCanvas = () => {
      canvas.width = canvas.offsetWidth;
      canvas.height = canvas.offsetHeight;
    };

    resizeCanvas();
    systemRef.current = new ParticleSystem(canvas);
    window.addEventListener('resize', resizeCanvas);

    return () => window.removeEventListener('resize', resizeCanvas);
  }, []);

  useImperativeHandle(ref, () => ({
    burst: (x, y) => {
      if (systemRef.current) systemRef.current.burst(x, y);
    },
    burstGreen: (x, y) => {
      if (systemRef.current) systemRef.current.burstGreen(x, y);
    },
    cascadeBurst: (positions, delay) => {
      if (systemRef.current) systemRef.current.cascadeBurst(positions, delay);
    },
    /**
     * Cascade Ripple — spawn green-tinted particles that travel
     * from a center position outward toward each target position.
     * Creates the visual effect of green energy flowing along edges.
     */
    /** Green trail streams from center to each target; delayMs = stagger between wave targets. */
    cascadeRipple: (centerPos, targetPositions, delayMs = 80) => {
      if (!systemRef.current || !centerPos || !targetPositions?.length) return;
      systemRef.current.cascadeRipple(centerPos, targetPositions, 20, delayMs);
    },
    clear: () => {
      if (systemRef.current) systemRef.current.clear();
    },
  }));

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 w-full h-full pointer-events-none z-10"
      style={{ mixBlendMode: 'screen' }}
    />
  );
});

export default ParticleCanvas;
