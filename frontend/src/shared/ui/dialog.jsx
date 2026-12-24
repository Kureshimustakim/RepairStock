import * as React from "react"
import * as DialogPrimitive from "@radix-ui/react-dialog"
import { X } from "lucide-react"

import { cn } from "@/shared/lib/utils"

const Dialog = DialogPrimitive.Root

const DialogTrigger = DialogPrimitive.Trigger

const DialogPortal = DialogPrimitive.Portal

const DialogClose = DialogPrimitive.Close

const DialogOverlay = React.forwardRef(({ className, ...props }, ref) => (
  <DialogPrimitive.Overlay
    ref={ref}
    className={cn(
      "fixed inset-0 z-50 bg-black/45 lg:bg-black/40 lg:backdrop-blur-[2px] data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=open]:[animation-duration:220ms] data-[state=closed]:[animation-duration:160ms] [animation-timing-function:cubic-bezier(0.22,1,0.36,1)]",
      className
    )}
    {...props} />
))
DialogOverlay.displayName = DialogPrimitive.Overlay.displayName

/** Phone: drag the sheet down by its top part (handle and title) to close it. */
function useSwipeToClose(forwardedRef) {
  const closeRef = React.useRef(null)
  const cleanup = React.useRef(null)
  const setRef = React.useCallback((el) => {
    if (typeof forwardedRef === 'function') forwardedRef(el)
    else if (forwardedRef) forwardedRef.current = el
    cleanup.current?.()
    cleanup.current = null
    if (!el) return
    let startY = null, dy = 0, t0 = 0
    const down = (e) => {
      if (window.innerWidth >= 640 || e.touches.length !== 1) return
      const y = e.touches[0].clientY
      if (y - el.getBoundingClientRect().top > 64 || el.scrollTop > 0) return
      startY = y; dy = 0; t0 = Date.now()
      el.style.transition = 'none'
    }
    const move = (e) => {
      if (startY === null) return
      dy = Math.max(0, e.touches[0].clientY - startY)
      el.style.transform = `translateY(${dy}px)`
    }
    const up = () => {
      if (startY === null) return
      const fast = dy / Math.max(1, Date.now() - t0) > 0.5
      startY = null
      el.style.transition = 'transform 220ms cubic-bezier(0.22,1,0.36,1)'
      if (dy > 110 || (fast && dy > 30)) {
        el.style.transform = 'translateY(100%)'
        setTimeout(() => { el.style.animation = 'none'; closeRef.current?.click() }, 180)
      } else {
        el.style.transform = ''
      }
    }
    el.addEventListener('touchstart', down, { passive: true })
    el.addEventListener('touchmove', move, { passive: true })
    el.addEventListener('touchend', up)
    el.addEventListener('touchcancel', up)
    cleanup.current = () => {
      el.removeEventListener('touchstart', down)
      el.removeEventListener('touchmove', move)
      el.removeEventListener('touchend', up)
      el.removeEventListener('touchcancel', up)
    }
  }, [forwardedRef])
  return [setRef, closeRef]
}

const DialogContent = React.forwardRef(({ className, children, hideClose = false, onOpenAutoFocus, ...props }, ref) => {
  const [setRef, closeRef] = useSwipeToClose(ref)
  // Do not jump to (and ring) the first button: a field with autoFocus still gets the cursor
  const openFocus = onOpenAutoFocus || ((e) => { e.preventDefault(); e.currentTarget?.focus?.({ preventScroll: true }) })
  return (
  <DialogPortal>
    <DialogOverlay />
    <DialogPrimitive.Content
      ref={setRef}
      onOpenAutoFocus={openFocus}
      className={cn(
        // Phone: a sheet from the bottom, kept above the keyboard (--kb) and
        // scrolling inside. Tablet / computer: a centred box.
        "kb-follow outline-none fixed inset-x-0 bottom-[var(--kb,0px)] mx-auto z-50 grid w-full gap-4 bg-popover border-t border-border p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] rounded-t-3xl max-h-[calc(100dvh-var(--kb,0px)-2rem)] overflow-y-auto overscroll-contain shadow-premium-xl data-[state=open]:[animation-duration:240ms] data-[state=closed]:[animation-duration:160ms] [animation-timing-function:cubic-bezier(0.22,1,0.36,1)] data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:slide-in-from-bottom data-[state=closed]:slide-out-to-bottom " +
        "sm:bottom-auto sm:right-auto sm:left-[50%] sm:top-[50%] sm:translate-x-[-50%] sm:translate-y-[-50%] sm:max-w-lg sm:border sm:rounded-2xl lg:rounded-3xl lg:border-transparent sm:p-6 sm:max-h-[90dvh] sm:data-[state=open]:fade-in-0 sm:data-[state=closed]:fade-out-0 sm:data-[state=open]:zoom-in-[0.96] sm:data-[state=closed]:zoom-out-[0.98] sm:data-[state=open]:slide-in-from-left-1/2 sm:data-[state=open]:slide-in-from-top-1/2 sm:data-[state=closed]:slide-out-to-left-1/2 sm:data-[state=closed]:slide-out-to-top-1/2",
        className
      )}
      {...props}>
      <div aria-hidden="true" className="sm:hidden mx-auto -mt-2 h-1.5 w-10 rounded-full bg-muted" />
      {children}
      {/* A big round close button; kept (hidden) for swipe-to-close when hideClose */}
      <DialogPrimitive.Close ref={closeRef}
        className={hideClose ? "hidden" : "pressable absolute right-4 top-[2.125rem] sm:right-5 sm:top-5 w-9 h-9 rounded-full bg-muted text-muted-foreground flex items-center justify-center hover:text-foreground hover:bg-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/30 disabled:pointer-events-none"}>
        <X className="h-[18px] w-[18px]" />
        <span className="sr-only">Close</span>
      </DialogPrimitive.Close>
    </DialogPrimitive.Content>
  </DialogPortal>
  )
})
DialogContent.displayName = DialogPrimitive.Content.displayName

const DialogHeader = ({
  className,
  ...props
}) => (
  <div
    className={cn("flex flex-col space-y-1.5 text-left pr-11 min-h-9 justify-center", className)}
    {...props} />
)
DialogHeader.displayName = "DialogHeader"

const DialogFooter = ({
  className,
  ...props
}) => (
  <div
    className={cn("flex gap-2 [&>*]:flex-1 sm:[&>*]:flex-none sm:justify-end", className)}
    {...props} />
)
DialogFooter.displayName = "DialogFooter"

const DialogTitle = React.forwardRef(({ className, ...props }, ref) => (
  <DialogPrimitive.Title
    ref={ref}
    className={cn("text-lg font-semibold leading-tight tracking-tight text-foreground", className)}
    {...props} />
))
DialogTitle.displayName = DialogPrimitive.Title.displayName

const DialogDescription = React.forwardRef(({ className, ...props }, ref) => (
  <DialogPrimitive.Description
    ref={ref}
    className={cn("text-sm text-muted-foreground", className)}
    {...props} />
))
DialogDescription.displayName = DialogPrimitive.Description.displayName

export {
  Dialog,
  DialogPortal,
  DialogOverlay,
  DialogTrigger,
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
}
