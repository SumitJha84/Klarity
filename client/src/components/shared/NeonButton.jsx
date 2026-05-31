import { motion } from 'framer-motion';

/**
 * NeonButton — sci-fi button with glow, shimmer, and 3D press effect.
 * @param {'primary'|'danger'|'ghost'|'gold'|'emerald'} variant
 * @param {boolean} shimmer - animated shimmer sweep
 * @param {boolean} loading - show loading state
 * @param {boolean} fullWidth - w-full
 */
const VARIANTS = {
  primary: {
    bg: 'linear-gradient(135deg, #7c3aed, #06b6d4)',
    shadow: '0 4px 20px rgba(124, 58, 237, 0.3)',
    color: '#fff',
    border: '1px solid rgba(124, 58, 237, 0.4)',
  },
  danger: {
    bg: 'linear-gradient(135deg, #ef4444, #dc2626)',
    shadow: '0 4px 20px rgba(239, 68, 68, 0.3)',
    color: '#fff',
    border: '1px solid rgba(239, 68, 68, 0.4)',
  },
  ghost: {
    bg: 'rgba(255, 255, 255, 0.03)',
    shadow: 'none',
    color: '#94a3b8',
    border: '1px solid rgba(255, 255, 255, 0.08)',
  },
  gold: {
    bg: 'linear-gradient(135deg, #f59e0b, #fbbf24)',
    shadow: '0 4px 20px rgba(251, 191, 36, 0.3)',
    color: '#1a1a2e',
    border: '1px solid rgba(251, 191, 36, 0.4)',
  },
  emerald: {
    bg: 'linear-gradient(135deg, #10b981, #059669)',
    shadow: '0 4px 20px rgba(16, 185, 129, 0.3)',
    color: '#fff',
    border: '1px solid rgba(16, 185, 129, 0.4)',
  },
};

export default function NeonButton({
  children,
  variant = 'primary',
  shimmer = false,
  loading = false,
  fullWidth = false,
  disabled = false,
  className = '',
  style = {},
  onClick,
  type = 'button',
  ...rest
}) {
  const v = VARIANTS[variant] || VARIANTS.primary;

  return (
    <motion.button
      type={type}
      whileHover={disabled ? {} : { scale: 1.02, y: -2 }}
      whileTap={disabled ? {} : { scale: 0.98, y: 0 }}
      className={`btn-3d ${fullWidth ? 'w-full' : ''} ${className}`}
      disabled={disabled || loading}
      onClick={onClick}
      style={{
        background: disabled ? 'rgba(255,255,255,0.05)' : v.bg,
        boxShadow: disabled ? 'none' : v.shadow,
        color: disabled ? '#475569' : v.color,
        border: disabled ? '1px solid rgba(255,255,255,0.06)' : v.border,
        borderRadius: '12px',
        padding: '12px 24px',
        fontSize: '13px',
        fontWeight: 700,
        fontFamily: "'Orbitron', sans-serif",
        letterSpacing: '0.5px',
        cursor: disabled ? 'not-allowed' : 'pointer',
        position: 'relative',
        overflow: 'hidden',
        opacity: disabled ? 0.5 : 1,
        transition: 'opacity 0.2s',
        ...style,
      }}
      {...rest}
    >
      <span style={{ position: 'relative', zIndex: 2, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
        {loading ? (
          <>
            <motion.span
              animate={{ rotate: 360 }}
              transition={{ repeat: Infinity, duration: 1, ease: 'linear' }}
              style={{ display: 'inline-block' }}
            >
              ⚙
            </motion.span>
            Processing...
          </>
        ) : children}
      </span>
      {shimmer && !disabled && (
        <span
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '50%',
            height: '100%',
            background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.08), transparent)',
            animation: 'shimmer-sweep 3s ease-in-out infinite',
            zIndex: 1,
          }}
        />
      )}
    </motion.button>
  );
}
