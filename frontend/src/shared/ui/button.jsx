import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva } from "class-variance-authority";
import { Loader2 } from "lucide-react";

import { cn } from "@/shared/lib/utils"

const buttonVariants = cva(
  // DESIGN.md: one shape on phone and computer (12px corners), compact 36px
  // tall (40px for Save buttons); one filled main button per screen. The icon
  // needs no size or margin of its own.
  "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl text-sm font-medium select-none transition-[transform,background-color,border-color,color,opacity] duration-200 ease-soft active:scale-[0.97] active:duration-75 disabled:pointer-events-none disabled:bg-muted disabled:text-muted-foreground disabled:border-transparent [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        // While saving it keeps its colour (softened) instead of going grey
        default:
          "bg-primary text-primary-foreground hover:bg-primary/90 active:bg-primary/85 aria-busy:bg-primary aria-busy:text-primary-foreground aria-busy:opacity-80",
        destructive:
          "bg-destructive text-destructive-foreground hover:bg-destructive/90 active:bg-destructive/85 aria-busy:bg-destructive aria-busy:text-destructive-foreground aria-busy:opacity-80",
        outline:
          "border border-input bg-card text-foreground hover:bg-muted active:bg-muted",
        ghost: "text-ink-2 hover:bg-muted hover:text-foreground active:bg-muted",
      },
      size: {
        default: "h-9 px-4",
        sm: "h-8 px-3 text-xs",
        icon: "h-9 w-9 [&_svg]:size-[18px]",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

/** `loading`: shows a spinner with `loadingText` and blocks a second tap. */
const Button = React.forwardRef(({ className, variant, size, asChild = false, loading = false, loadingText = 'Saving…', disabled, children, ...props }, ref) => {
  const Comp = asChild ? Slot : "button"
  return (
    <Comp
      className={cn(buttonVariants({ variant, size, className }))}
      ref={ref}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}>
      {loading && !asChild ? <><Loader2 className="animate-spin" aria-hidden="true" /> {loadingText}</> : children}
    </Comp>
  );
})
Button.displayName = "Button"

export { Button, buttonVariants }
