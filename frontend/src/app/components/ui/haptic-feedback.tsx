import { motion } from "motion/react";
import { ReactNode } from "react";

interface HapticFeedbackProps {
  children: ReactNode;
  onPress?: () => void;
  className?: string;
  type?: "tap" | "press" | "scale" | "shake" | "pulse";
  disabled?: boolean;
}

export function HapticFeedback({
  children,
  onPress,
  className = "",
  type = "tap",
  disabled = false,
}: HapticFeedbackProps) {
  const animations = {
    tap: {
      whileTap: { scale: 0.95 },
      transition: { type: "spring", stiffness: 400, damping: 17 },
    },
    press: {
      whileTap: { scale: 0.9, y: 2 },
      transition: { type: "spring", stiffness: 500, damping: 15 },
    },
    scale: {
      whileHover: { scale: 1.05 },
      whileTap: { scale: 0.95 },
      transition: { type: "spring", stiffness: 300, damping: 20 },
    },
    shake: {
      whileTap: { x: [0, -10, 10, -10, 10, 0] },
      transition: { duration: 0.4 },
    },
    pulse: {
      whileTap: { scale: [1, 1.1, 0.9, 1] },
      transition: { duration: 0.3 },
    },
  };

  const currentAnimation = animations[type] as Record<string, unknown>;

  return (
    <motion.div
      onClick={disabled ? undefined : onPress}
      className={`cursor-pointer select-none ${disabled ? "opacity-50 cursor-not-allowed" : ""} ${className}`}
      {...currentAnimation}
    >
      {children}
    </motion.div>
  );
}
