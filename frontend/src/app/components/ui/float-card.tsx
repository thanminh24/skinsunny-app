import { motion } from "motion/react";
import { ReactNode } from "react";

interface FloatCardProps {
  children: ReactNode;
  onClick?: () => void;
  className?: string;
  floatDistance?: number; // Default: -6px
  disabled?: boolean;
}

/**
 * Global Float Interaction Card
 * Applies consistent hover-to-float pattern with coral shadow
 */
export function FloatCard({
  children,
  onClick,
  className = "",
  floatDistance = -6,
  disabled = false,
}: FloatCardProps) {
  return (
    <motion.div
      onClick={disabled ? undefined : onClick}
      className={`
        cursor-pointer select-none
        ${disabled ? "opacity-50 cursor-not-allowed" : ""}
        ${className}
      `}
      whileHover={
        disabled
          ? {}
          : {
              y: floatDistance,
              boxShadow: "0 8px 24px rgba(255, 148, 148, 0.15)",
            }
      }
      transition={{
        type: "tween",
        duration: 0.3,
        ease: "easeOut",
      }}
    >
      {children}
    </motion.div>
  );
}
