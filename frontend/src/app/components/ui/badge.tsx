import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "./utils";

const badgeVariants = cva(
  "inline-flex items-center justify-center rounded-full px-3 py-1.5 text-xs font-semibold w-fit whitespace-nowrap shrink-0 [&>svg]:size-3 gap-1.5 [&>svg]:pointer-events-none transition-all min-h-[32px]",
  {
    variants: {
      variant: {
        // Active chip - Brand color with black text
        default:
          "border-none bg-[#FF9494] text-[#000000] hover:shadow-[0_2px_8px_rgba(255,148,148,0.2)] hover:-translate-y-0.5",
        
        // Inactive chip - White/soft with subtle border
        secondary:
          "border border-[rgba(0,0,0,0.10)] bg-white text-[#000000] hover:bg-[#FFF4F2]",
        
        // Muted chip
        outline:
          "border border-[#F1D1D3] bg-[#FFF4F2] text-[#000000] hover:bg-[#F1D1D3]",
        
        // Destructive/Warning
        destructive:
          "border-none bg-[#FF9494] text-[#000000]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

const Badge = React.forwardRef<
  HTMLSpanElement,
  React.ComponentProps<"span"> &
    VariantProps<typeof badgeVariants> & { asChild?: boolean }
>(({ className, variant, asChild = false, ...props }, ref) => {
  const Comp = asChild ? Slot : "span";

  return (
    <Comp
      ref={ref}
      data-slot="badge"
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  );
});

Badge.displayName = "Badge";

export { Badge, badgeVariants };
