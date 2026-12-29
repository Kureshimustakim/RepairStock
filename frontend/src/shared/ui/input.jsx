import * as React from "react"

import { cn } from "@/shared/lib/utils"

/** The one look of every field: text boxes and the buttons that open a picker,
 * a list or the calendar. 40px tall with 14px text (the compact size the owner
 * prefers); a clear border and a soft champagne ring when focused, red when
 * aria-invalid is set. */
export const fieldLook =
  "w-full h-10 rounded-xl border border-input bg-card px-3 text-sm text-foreground placeholder-shown:text-ellipsis transition-[border-color,box-shadow,background-color] duration-150 hover:border-placeholder/60 focus-visible:outline-none focus-visible:border-primary focus-visible:ring-[3px] focus-visible:ring-brand/35 aria-[invalid=true]:border-destructive aria-[invalid=true]:focus-visible:ring-destructive/20 disabled:cursor-not-allowed disabled:border-border disabled:bg-muted disabled:text-muted-foreground"

const Input = React.forwardRef(({ className, type, ...props }, ref) => {
  return (
    <input
      type={type}
      className={cn(fieldLook, "py-2 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground", className)}
      ref={ref}
      {...props} />
  );
})
Input.displayName = "Input"

export { Input }
