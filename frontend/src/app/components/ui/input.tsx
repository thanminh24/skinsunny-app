import * as React from "react";

import { cn } from "./utils";

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        data-slot="input"
        className={cn(
          "flex h-12 w-full min-w-0 rounded-[20px] border border-[#F1D1D3] bg-white px-4 py-3 text-base text-[#000000] transition-all outline-none",
          "placeholder:text-[rgba(0,0,0,0.38)]",
          "focus:border-[#FF9494] focus:ring-4 focus:ring-[rgba(255,148,148,0.1)]",
          "disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50",
          "file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-[#000000]",
          "min-h-[48px]",
          className,
        )}
        ref={ref}
        {...props}
      />
    );
  }
);

Input.displayName = "Input";

export { Input };
