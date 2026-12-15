import { forwardRef, type ComponentPropsWithoutRef } from "react";
import { cn } from "@/lib/cn";

interface InputProps extends ComponentPropsWithoutRef<"input"> {
  invalid?: boolean;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ className, invalid, ...props }, ref) => (
    <input
      ref={ref}
      aria-invalid={invalid || undefined}
      className={cn(
        "block w-full border-0 border-b bg-transparent py-3 font-body text-reading text-ink placeholder:text-ink-muted focus:outline-none focus:ring-0",
        // input-border, not rule: the underline is the whole field, so it
        // needs 3:1 (WCAG 1.4.11). Errors use danger, not the link colour.
        invalid
          ? "border-danger focus:border-danger"
          : "border-input-border focus:border-ink",
        className,
      )}
      {...props}
    />
  ),
);
Input.displayName = "Input";
