import { motion } from "motion/react";
import { CheckCircle2, Star } from "lucide-react";
import { useEffect, useState } from "react";

interface SuccessAnimationProps {
  show: boolean;
  message?: string;
  onComplete?: () => void;
  duration?: number;
}

export function SuccessAnimation({
  show,
  message = "Thành công!",
  onComplete,
  duration = 2000,
}: SuccessAnimationProps) {
  const [particles, setParticles] = useState<{ id: number; x: number; y: number }[]>([]);

  useEffect(() => {
    if (show) {
      // Generate random particles
      const newParticles = Array.from({ length: 12 }, (_, i) => ({
        id: i,
        x: Math.random() * 100,
        y: Math.random() * 100,
      }));
      setParticles(newParticles);

      const timer = setTimeout(() => {
        onComplete?.();
      }, duration);

      return () => clearTimeout(timer);
    }
  }, [show, onComplete, duration]);

  if (!show) return null;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center pointer-events-none"
    >
      {/* Success circle with checkmark */}
      <motion.div
        initial={{ scale: 0, rotate: -180 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ type: "spring", stiffness: 200, damping: 15, delay: 0.1 }}
        className="relative"
      >
        {/* Pulsing background */}
        <motion.div
          animate={{
            scale: [1, 1.5, 1],
            opacity: [0.5, 0, 0.5],
          }}
          transition={{
            duration: 1.5,
            repeat: Infinity,
            ease: "easeInOut",
          }}
          className="absolute inset-0 bg-green-400 rounded-full blur-xl"
        />

        {/* Main circle */}
        <div className="relative bg-white rounded-full p-8 shadow-2xl">
          <CheckCircle2 className="w-24 h-24 text-green-500" strokeWidth={2} />
        </div>

        {/* Sparkle particles */}
        {particles.map((particle) => (
          <motion.div
            key={particle.id}
            initial={{ opacity: 0, scale: 0, x: 0, y: 0 }}
            animate={{
              opacity: [0, 1, 0],
              scale: [0, 1, 0],
              x: (particle.x - 50) * 3,
              y: (particle.y - 50) * 3,
            }}
            transition={{
              duration: 1.5,
              delay: particle.id * 0.05,
              ease: "easeOut",
            }}
            className="absolute top-1/2 left-1/2"
          >
            <Star className="w-4 h-4 text-yellow-400" fill="currentColor" />
          </motion.div>
        ))}
      </motion.div>

      {/* Success message */}
      {message && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="absolute bottom-1/3 text-center"
        >
          <p className="text-2xl font-bold text-gray-900 bg-white/90 backdrop-blur-sm px-6 py-3 rounded-full shadow-lg">
            {message}
          </p>
        </motion.div>
      )}
    </motion.div>
  );
}
