import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva } from "class-variance-authority";
import { Loader2 } from "lucide-react";

import { cn } from "@/shared/lib/utils"

const buttonVariants = cva(
  // DESIGN.md: one shape on phone and computer (12px corners), 44px tall on
  // the phone and 40px on the computer; one cobalt main button per screen.
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-medium transition-[transform,background-color,border-color,color,opacity] duration-200 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] active:scale-[0.97] active:duration-75 disabled:pointer-events-none disabled:bg-muted disabled:text-muted-foreground disabled:border-transparent [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        // While saving it keeps its colour (softened) instead of going grey
        default:
          "bg-primary text-primary-foreground hover:bg-primary/90 aria-busy:bg-primary aria-busy:text-primary-foreground aria-busy:opacity-80",
        destructive:
          "bg-destructive text-destructive-foreground hover:bg-destructive/90",
        outline:
          "border border-input bg-card text-foreground hover:bg-muted",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-secondary/80",
        ghost: "hover:bg-muted text-ink-2 hover:text-foreground",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-11 px-4 lg:h-10",
        sm: "h-9 px-3 text-[13px]",
        lg: "h-11 px-8 text-[15px]",
        icon: "h-11 w-11 lg:h-10 lg:w-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

/** `loading`: shows a spinner and "Saving…" and blocks a second tap. */
const Button = React.forwardRef(({ className, variant, size, asChild = false, loading = false, disabled, children, ...props }, ref) => {
  const Comp = asChild ? Slot : "button"
  return (
    <Comp
      className={cn(buttonVariants({ variant, size, className }))}
      ref={ref}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}>
      {loading && !asChild ? <><Loader2 className="animate-spin" aria-hidden="true" /> Saving…</> : children}
    </Comp>
  );
})
Button.displayName = "Button"

export { Button, buttonVariants }
