import { motion } from 'framer-motion';

export default function HealthRingLight({ value = 0, size = 56, strokeWidth = 5 }) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (value / 100) * circumference;

  const getColor = (val) => {
    if (val >= 70) return { stroke: '#10b981', trail: '#d1fae5' }; // emerald
    if (val >= 40) return { stroke: '#f59e0b', trail: '#fef3c7' }; // amber
    return { stroke: '#ef4444', trail: '#fee2e2' }; // red
  };

  const { stroke, trail } = getColor(value);

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        {/* Trail ring */}
        <circle
          cx={size / 2} cy={size / 2} r={radius}
          stroke={trail}
          strokeWidth={strokeWidth}
          fill="none"
        />
        {/* Value ring */}
        <motion.circle
          cx={size / 2} cy={size / 2} r={radius}
          stroke={stroke}
          strokeWidth={strokeWidth}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 1.2, ease: 'easeOut' }}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="text-sm font-bold" style={{ color: stroke }}>
          {Math.round(value)}%
        </span>
      </div>
    </div>
  );
}
