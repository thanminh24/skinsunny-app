import { motion } from "motion/react";

interface CircularGaugeProps {
  value: number; // 0-100
  label: string;
  isWarning?: boolean; // true = #FF9494, false = #F1D1D3
  size?: number; // Default: 100
}

export function CircularGauge({
  value,
  label,
  isWarning = false,
  size = 100,
}: CircularGaugeProps) {
  const radius = (size - 8) / 2; // Account for stroke width (3px * 2 + padding)
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (value / 100) * circumference;

  const color = isWarning ? "#FF9494" : "#F1D1D3";

  return (
    <div className="flex flex-col items-center">
      {/* Circular Gauge */}
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="transform -rotate-90">
          {/* Background Circle (Track) */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#F1D1D3"
            strokeWidth="3"
          />

          {/* Progress Circle */}
          <motion.circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={circumference}
            animate={{ strokeDashoffset: offset }}
            transition={{ duration: 1, ease: "easeOut", delay: 0.2 }}
          />
        </svg>

        {/* Center Text */}
        <div className="absolute inset-0 flex items-center justify-center">
          <span
            className="font-bold"
            style={{
              fontSize: size * 0.24,
              color: "#000000",
              fontFeatureSettings: "'tnum' on, 'lnum' on",
            }}
          >
            {value}%
          </span>
        </div>
      </div>

      {/* Label */}
      <p
        className="mt-2 text-center font-semibold"
        style={{
          fontSize: size * 0.14,
          color: "#000000",
        }}
      >
        {label}
      </p>
    </div>
  );
}