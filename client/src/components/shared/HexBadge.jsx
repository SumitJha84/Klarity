/**
 * HexBadge — hexagonal clip-path badge with optional glow and 3D rotation.
 * @param {number} size - pixel size
 * @param {string} color - CSS color for background gradient + glow
 * @param {boolean} glowing - animated glow pulse
 * @param {boolean} animate3d - subtle 3D rotation animation
 */
export default function HexBadge({
  children,
  size = 40,
  color = '#7c3aed',
  glowing = false,
  animate3d = false,
  className = '',
  style = {},
}) {
  const hexStyle = {
    width: size,
    height: size,
    clipPath: 'polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)',
    background: `linear-gradient(135deg, ${color}, ${adjustBrightness(color, -30)})`,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    position: 'relative',
    ...style,
  };

  const outerStyle = {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    filter: glowing ? `drop-shadow(0 0 8px ${color}60)` : 'none',
    ...(animate3d ? {
      transformStyle: 'preserve-3d',
      animation: 'hex-rotate-3d 12s ease-in-out infinite',
    } : {}),
  };

  return (
    <div className={className} style={outerStyle}>
      <div style={hexStyle}>
        <span style={{ fontSize: size * 0.4, lineHeight: 1, position: 'relative', zIndex: 1 }}>
          {children}
        </span>
      </div>
    </div>
  );
}

function adjustBrightness(hex, amount) {
  if (!hex || !hex.startsWith('#')) return hex;
  const h = hex.replace('#', '');
  const r = Math.max(0, Math.min(255, parseInt(h.substring(0, 2), 16) + amount));
  const g = Math.max(0, Math.min(255, parseInt(h.substring(2, 4), 16) + amount));
  const b = Math.max(0, Math.min(255, parseInt(h.substring(4, 6), 16) + amount));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}
