import { motion } from "motion/react";
import { ReactNode, useState } from "react";
import { toast } from "sonner";
import { CheckCircle2 } from "lucide-react";

interface InteractiveButtonProps {
  children: ReactNode;
  onClick?: () => void | Promise<void>;
  className?: string;
  successMessage?: string;
  errorMessage?: string;
  type?: "button" | "submit" | "reset";
  disabled?: boolean;
  variant?: "default" | "success" | "primary";
  showSuccessAnimation?: boolean;
}

export function InteractiveButton({
  children,
  onClick,
  className = "",
  successMessage,
  errorMessage,
  type = "button",
  disabled = false,
  variant = "default",
  showSuccessAnimation = true,
}: InteractiveButtonProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [ripples, setRipples] = useState<{ x: number; y: number; id: number }[]>([]);

  const handleClick = async (e: React.MouseEvent<HTMLButtonElement>) => {
    if (disabled || isLoading) return;

    // Create ripple effect at click position
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const id = Date.now();
    
    setRipples([...ripples, { x, y, id }]);
    setTimeout(() => {
      setRipples((prev) => prev.filter((r) => r.id !== id));
    }, 600);

    if (!onClick) return;

    setIsLoading(true);
    
    try {
      await onClick();
      
      if (showSuccessAnimation) {
        setShowSuccess(true);
        setTimeout(() => setShowSuccess(false), 1500);
      }
      
      if (successMessage) {
        toast.success(successMessage, {
          icon: <CheckCircle2 className="w-5 h-5 text-green-500" />,
        });
      }
    } catch (error) {
      if (errorMessage) {
        toast.error(errorMessage);
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <motion.button
      type={type}
      onClick={handleClick}
      disabled={disabled || isLoading}
      className={`relative overflow-hidden ${className}`}
      whileTap={{ scale: 0.95 }}
      whileHover={{ scale: 1.02 }}
      transition={{ type: "spring", stiffness: 400, damping: 17 }}
    >
      {/* Ripple effects */}
      {ripples.map((ripple) => (
        <span
          key={ripple.id}
          className="absolute bg-white/30 rounded-full animate-ripple pointer-events-none"
          style={{
            left: ripple.x,
            top: ripple.y,
            width: 0,
            height: 0,
            transform: "translate(-50%, -50%)",
            animation: "ripple 0.6s ease-out",
          }}
        />
      ))}

      {/* Success overlay */}
      {showSuccess && (
        <motion.div
          initial={{ opacity: 0, scale: 0 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          className="absolute inset-0 bg-green-500/20 flex items-center justify-center"
        >
          <CheckCircle2 className="w-8 h-8 text-green-600" />
        </motion.div>
      )}

      {/* Content */}
      <span className={isLoading || showSuccess ? "opacity-0" : "opacity-100"}>
        {children}
      </span>

      {/* Loading spinner */}
      {isLoading && !showSuccess && (
        <span className="absolute inset-0 flex items-center justify-center">
          <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
              fill="none"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
            />
          </svg>
        </span>
      )}

      <style>{`
        @keyframes ripple {
          to {
            width: 500px;
            height: 500px;
            opacity: 0;
          }
        }
      `}</style>
    </motion.button>
  );
}
