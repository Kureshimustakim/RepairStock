import * as React from "react"
import * as SheetPrimitive from "@radix-ui/react-dialog"
import { X } from "lucide-react"

import { cn } from "@/shared/lib/utils"
import { DialogOverlay } from "@/shared/ui/dialog"
import { useSwipeToClose } from "@/shared/ui/swipe"

/** A panel from the right edge: the phone's page menu and the board's repair.
 * A swipe to the right closes it. */
const Sheet = SheetPrimitive.Root

const SheetContent = React.forwardRef(({ className, children, hideClose = false, ...props }, ref) => {
  const [setRef, closeRef] = useSwipeToClose(ref, 'right')
  return (
  <SheetPrimitive.Portal>
    <DialogOverlay />
    <SheetPrimitive.Content
      ref={setRef}
      className={cn(
        "swipe-right fixed inset-y-0 right-0 z-50 h-full w-3/4 bg-background shadow-dialog outline-none [animation-timing-function:var(--ease-sheet)] data-[state=closed]:[animation-duration:200ms] data-[state=open]:[animation-duration:300ms] data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:slide-out-to-right data-[state=open]:slide-in-from-right",
        className
      )}
      {...props}>
      {/* The swipe presses it too, so it is always there */}
      <SheetPrimitive.Close ref={closeRef} className={cn("pressable absolute right-4 top-4 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-muted text-muted-foreground hover:text-foreground", hideClose && "hidden")}>
        <X size={18} aria-hidden="true" />
        <span className="sr-only">Close</span>
      </SheetPrimitive.Close>
      {children}
    </SheetPrimitive.Content>
  </SheetPrimitive.Portal>
  )
})
SheetContent.displayName = SheetPrimitive.Content.displayName

const SheetTitle = React.forwardRef(({ className, ...props }, ref) => (
  <SheetPrimitive.Title ref={ref} className={cn("text-lg font-medium text-foreground", className)} {...props} />
))
SheetTitle.displayName = SheetPrimitive.Title.displayName

export { Sheet, SheetContent, SheetTitle }
