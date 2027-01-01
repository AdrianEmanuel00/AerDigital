import { ChevronDown } from "lucide-react";
import * as React from "react";
import { cn } from "@/lib/utils";

type Props = React.ComponentProps<"select"> & {
  options?: Record<string, string> | readonly string[];
  /** Textul opțiunii goale. Fără el, nu există opțiune goală. */
  empty?: string;
  wrapperClassName?: string;
};

export const NativeSelect = React.forwardRef<HTMLSelectElement, Props>(
  ({ className, wrapperClassName, options, empty, children, ...props }, ref) => (
    <span className={cn("relative block", wrapperClassName)}>
      <select
        ref={ref}
        className={cn(
          "h-9 w-full appearance-none truncate rounded-md border border-input bg-card pl-3 pr-8 text-base disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",
          className,
        )}
        {...props}
      >
        {empty !== undefined && <option value="">{empty}</option>}
        {options &&
          (Array.isArray(options) ? options.map((o) => [o, o]) : Object.entries(options)).map(([v, l]) => (
            <option key={v} value={v}>{l}</option>
          ))}
        {children}
      </select>
      <ChevronDown aria-hidden className="pointer-events-none absolute right-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
    </span>
  ),
);
NativeSelect.displayName = "NativeSelect";
