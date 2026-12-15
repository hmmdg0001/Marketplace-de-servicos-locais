import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva } from "class-variance-authority";
import { cn } from "../../lib/utils.js";

const buttonVariants = cva(
  "inline-flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-semibold transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: "bg-primary text-white shadow-soft hover:bg-brand-primaryHover active:bg-brand-primaryActive",
        default: "bg-primary text-white shadow-soft hover:bg-brand-primaryHover active:bg-brand-primaryActive",
        secondary: "border border-brand-line bg-white text-brand-ink hover:bg-brand-primarySoft",
        outline: "border border-brand-line bg-white text-brand-ink hover:bg-brand-primarySoft",
        ghost: "text-brand-ink hover:bg-brand-primarySoft",
        danger: "bg-brand-danger text-white hover:bg-red-700 active:bg-red-800",
      },
      size: {
        sm: "h-11 px-4 text-sm",
        md: "h-11 px-5 text-sm",
        default: "h-11 px-5 text-sm",
        lg: "h-12 px-7 text-base",
        icon: "h-11 w-11",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  }
);

const Button = React.forwardRef(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Componente = asChild ? Slot : "button";
    return (
      <Componente
        ref={ref}
        className={cn(buttonVariants({ variant, size, className }))}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
