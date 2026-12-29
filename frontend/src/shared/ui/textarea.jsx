import * as React from "react"

import { cn } from "@/shared/lib/utils"
import { fieldLook } from "@/shared/ui/input"

const Textarea = React.forwardRef(({ className, ...props }, ref) => {
  return (
    <textarea
      className={cn(fieldLook, "h-auto min-h-[60px] py-2.5", className)}
      ref={ref}
      {...props} />
  );
})
Textarea.displayName = "Textarea"

export { Textarea }
