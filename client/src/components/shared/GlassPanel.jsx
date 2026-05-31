import { motion } from 'framer-motion';

/**
 * GlassPanel — consistent glassmorphism wrapper used across all cards/panels.
 * @param {string} glowColor - CSS color for border glow (e.g. '#06b6d4')
 * @param {boolean} interactive - enable hover effects (lift + glow)
 * @param {boolean} scanLine - show scan-line overlay
 * @param {boolean} depth3d - enable 3D perspective tilt on hover
 * @param {string} className - additional class names
 * @param {object} style - additional inline styles
 */
export default function GlassPanel({
  children,
  glowColor,
  interactive = false,
  scanLine = false,
  depth3d = false,
  className = '',
  style = {},
  onClick,
  ...rest
}) {
  const glowRgba = glowColor
    ? hexToRgba(glowColor, 0.2)
    : 'rgba(255,255,255,0.05)';
  const glowShadow = glowColor
    ? `0 0 15px ${hexToRgba(glowColor, 0.1)}, inset 0 0 15px ${hexToRgba(glowColor, 0.03)}`
    : 'none';

  const baseStyle = {
    background: 'rgba(8, 8, 18, 0.55)',
    backdropFilter: 'blur(16px)',
    WebkitBackdropFilter: 'blur(16px)',
    border: `1px solid ${glowColor ? hexToRgba(glowColor, 0.15) : 'rgba(255,255,255,0.06)'}`,
    boxShadow: `inset 0 1px 0 rgba(255,255,255,0.03), 0 4px 20px rgba(0,0,0,0.3)${glowColor ? `, ${glowShadow}` : ''}`,
    borderRadius: '16px',
    position: 'relative',
    ...style,
  };

  const motionProps = interactive
    ? {
        whileHover: depth3d
          ? { scale: 1.02, rotateY: -2, rotateX: 2, translateZ: 12 }
          : { scale: 1.02, y: -4 },
        whileTap: { scale: 0.99 },
        transition: { type: 'spring', stiffness: 300, damping: 25 },
      }
    : {};

  return (
    <motion.div
      className={`${className} ${depth3d ? 'card-3d' : ''}`}
      style={{
        ...baseStyle,
        ...(depth3d ? { transformStyle: 'preserve-3d' } : {}),
        ...(onClick ? { cursor: 'pointer' } : {}),
      }}
      onClick={onClick}
      {...motionProps}
      {...rest}
    >
      {children}
      {scanLine && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: 'inherit',
            pointerEvents: 'none',
            background: `repeating-linear-gradient(
              0deg,
              transparent,
              transparent 2px,
              rgba(6, 182, 212, 0.015) 2px,
              rgba(6, 182, 212, 0.015) 3px
            )`,
            zIndex: 1,
          }}
        />
      )}
    </motion.div>
  );
}

function hexToRgba(hex, alpha) {
  if (!hex) return `rgba(255,255,255,${alpha})`;
  if (hex.startsWith('rgba') || hex.startsWith('rgb')) return hex;
  const h = hex.replace('#', '');
  const r = parseInt(h.substring(0, 2), 16) || 0;
  const g = parseInt(h.substring(2, 4), 16) || 0;
  const b = parseInt(h.substring(4, 6), 16) || 0;
  return `rgba(${r},${g},${b},${alpha})`;
}
