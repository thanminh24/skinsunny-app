import { motion, AnimatePresence } from "motion/react";
import { ReactNode } from "react";
import { X } from "lucide-react";

interface GlassmorphismModalProps {
  isOpen: boolean;
  onClose?: () => void;
  children: ReactNode;
  height?: string; // Default: 40vh
  showClose?: boolean;
}

export function GlassmorphismModal({
  isOpen,
  onClose,
  children,
  height = "40vh",
  showClose = true,
}: GlassmorphismModalProps) {
  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3, ease: "easeOut" }}
            className="fixed inset-0 z-40"
            onClick={onClose}
          />

          {/* Glassmorphism Bottom Sheet */}
          <motion.div
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ duration: 0.3, ease: "easeOut" }}
            className="fixed bottom-0 left-0 right-0 z-50"
            style={{ height }}
          >
            {/* Glass Container */}
            <div
              className="w-full h-full relative"
              style={{
                background: "rgba(255, 244, 242, 0.6)", // #FFF4F2 at 60%
                backdropFilter: "blur(20px)",
                WebkitBackdropFilter: "blur(20px)",
                borderTopLeftRadius: "32px",
                borderTopRightRadius: "32px",
                border: "1px solid rgba(255, 255, 255, 0.2)",
                borderBottom: "none",
                boxShadow: "0 -8px 32px rgba(0, 0, 0, 0.08)",
              }}
            >
              {/* Drag Indicator */}
              <div className="flex justify-center pt-4 pb-2">
                <div
                  className="w-12 h-1 rounded-full"
                  style={{ background: "rgba(0, 0, 0, 0.2)" }}
                />
              </div>

              {/* Close Button */}
              {showClose && onClose && (
                <button
                  onClick={onClose}
                  className="absolute top-6 right-6 w-8 h-8 flex items-center justify-center rounded-full transition-all duration-300 hover:bg-white/30"
                  style={{ color: "#000000" }}
                >
                  <X className="w-5 h-5" strokeWidth={1.5} />
                </button>
              )}

              {/* Content */}
              <div className="px-6 pb-6 h-full overflow-y-auto">
                {children}
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
