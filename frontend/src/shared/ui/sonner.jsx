import { Toaster as Sonner, toast } from "sonner"

import { useTheme } from "@/shared/lib/theme"

const Mark = ({ children }) => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" className="saved-mark" aria-hidden="true">
    <circle cx="12" cy="12" r="9.5" />{children}
  </svg>
)
const ICONS = {
  success: <Mark><path d="M7.8 12.4l2.9 2.9 5.5-6" pathLength="1" /></Mark>,
  error: <Mark><path d="M12 7.5v5.2" pathLength="1" /><path d="M12 16.3v.01" /></Mark>,
}

/** Short messages at the top, on a computer under the top bar. The colours come from the tokens (index.css). */
const Toaster = (props) => {
  const { dark } = useTheme()
  return (
    <Sonner
      theme={dark ? "dark" : "light"}
      className="toaster group"
      offset={{ top: 80 }}
      icons={ICONS}
      toastOptions={{
        classNames: {
          title: "text-sm font-medium leading-snug",
          description: "text-[13px] text-muted-foreground",
        },
      }}
      {...props} />
  );
}

export { Toaster, toast }
