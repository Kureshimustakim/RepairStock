import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva } from "class-variance-authority";
import { Loader2 } from "lucide-react";

import { cn } from "@/shared/lib/utils"

const buttonVariants = cva(
  // DESIGN.md (Samsung Health style): soft grey pills everywhere, even Save;
  // compact 36px tall (40px for Save buttons). A turned-off button is paler
  // grey with light text, so it still looks different from one you can tap.
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-semibold transition-[transform,background-color,border-color,color,opacity] duration-200 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] active:scale-[0.97] active:duration-75 disabled:pointer-events-none disabled:bg-muted disabled:text-placeholder disabled:border-transparent [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        // While saving it keeps its look (softened) instead of going pale
        default:
          "bg-secondary text-foreground hover:bg-[#DCDDE2] aria-busy:bg-secondary aria-busy:text-foreground aria-busy:opacity-80",
        destructive:
          "bg-destructive-soft text-destructive hover:bg-destructive/15",
        outline:
          "border border-border bg-card text-foreground hover:bg-muted",
        secondary:
          "bg-muted text-foreground hover:bg-secondary",
        ghost: "hover:bg-muted text-ink-2 hover:text-foreground",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-9 px-4",
        sm: "h-8 px-3 text-xs",
        lg: "h-10 px-8",
        icon: "h-9 w-9",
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
