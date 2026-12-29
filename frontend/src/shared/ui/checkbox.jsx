import * as React from "react"
import * as CheckboxPrimitive from "@radix-ui/react-checkbox"

import { cn } from "@/shared/lib/utils"

/** The square with a tick; also used alone (as a picture) in the part picker. */
export function TickBox({ on, className }) {
  return (
    <span aria-hidden="true" data-on={on || undefined}
      className={cn("tick-box flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-md border-[1.5px] border-input bg-card text-primary-foreground transition-colors duration-150 data-[on]:border-primary data-[on]:bg-primary", className)}>
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M5 12.5l4.5 4.5L19 7.5" pathLength="1" />
      </svg>
    </span>
  )
}

const Checkbox = React.forwardRef(({ className, checked, ...props }, ref) => (
  <CheckboxPrimitive.Root
    ref={ref}
    checked={checked}
    className={cn("shrink-0 rounded-md disabled:cursor-not-allowed disabled:opacity-50", className)}
    {...props}>
    <TickBox on={checked === true} />
  </CheckboxPrimitive.Root>
))
Checkbox.displayName = CheckboxPrimitive.Root.displayName

export { Checkbox }
