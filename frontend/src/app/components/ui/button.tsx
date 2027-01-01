import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "./utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap text-sm font-semibold transition-all disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 shrink-0 [&_svg]:shrink-0 outline-none focus-visible:ring-2 focus-visible:ring-offset-2 min-h-[48px]",
  {
    variants: {
      variant: {
        // Primary: Brand color (#FF9494) with black text
        default: "bg-[#FF9494] text-[#000000] hover:shadow-[0_6px_20px_rgba(255,148,148,0.15)] hover:-translate-y-1 active:translate-y-0 focus-visible:ring-[#FF9494]",
        
        // Secondary: White/soft surface with black text
        secondary: "bg-white text-[#000000] border border-[rgba(0,0,0,0.10)] hover:bg-[#FFF4F2] hover:shadow-[0_2px_8px_rgba(0,0,0,0.06)] hover:-translate-y-1 active:translate-y-0",
        
        // Tertiary/Ghost: Transparent with black text
        ghost: "bg-transparent text-[#000000] hover:bg-[#FFF4F2] active:bg-[#F1D1D3]",
        
        // Dark emphasis: Black with white text
        dark: "bg-[#000000] text-white hover:shadow-[0_8px_32px_rgba(0,0,0,0.08)] hover:-translate-y-1 active:translate-y-0",
        
        // Destructive
        destructive: "bg-[#FF9494] text-[#000000] hover:opacity-90",
        
        // Outline
        outline: "border border-[#F1D1D3] bg-white text-[#000000] hover:bg-[#FFF4F2]",
        
        // Link
        link: "text-[#000000] underline-offset-4 hover:underline",
      },
      size: {
        default: "h-12 px-6 py-3 rounded-full",
        sm: "h-10 px-4 py-2 rounded-full gap-1.5",
        lg: "h-14 px-8 py-4 rounded-full text-base",
        icon: "size-12 rounded-full",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

const Button = React.forwardRef<
  HTMLButtonElement,
  React.ComponentProps<"button"> &
    VariantProps<typeof buttonVariants> & {
      asChild?: boolean;
    }
>(({ className, variant, size, asChild = false, ...props }, ref) => {
  const Comp = asChild ? Slot : "button";

  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      ref={ref}
      {...props}
    />
  );
});

Button.displayName = "Button";

export { Button, buttonVariants };
