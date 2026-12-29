import { Toaster as Sonner, toast } from "sonner"

import { useTheme } from "@/shared/lib/theme"

/** Short messages at the top. The colours come from the tokens (index.css). */
const Toaster = (props) => {
  const { dark } = useTheme()
  return (
    <Sonner
      theme={dark ? "dark" : "light"}
      className="toaster group"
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
