"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

const PLACEHOLDER = { date: "zz.ll.aaaa", "datetime-local": "zz.ll.aaaa oo:mm" };

/**
 * Browserul afișează datele în limba lui (de exemplu 01/08/2027, 11:30 AM în Chrome englezesc).
 * Când câmpul nu este activ arătăm noi valoarea: 08.01.2027 11:30.
 */
const DateInput = React.forwardRef<HTMLInputElement, React.ComponentProps<"input"> & { type: keyof typeof PLACEHOLDER }>(
  ({ className, type, onInput, ...props }, ref) => {
    const el = React.useRef<HTMLInputElement>(null);
    const [value, setValue] = React.useState("");
    React.useImperativeHandle(ref, () => el.current!);
    // fără dependențe: valoarea poate fi schimbată și din cod (react-hook-form scrie direct în DOM)
    // eslint-disable-next-line react-hooks/exhaustive-deps
    React.useEffect(() => setValue(el.current!.value));
    const [day, hour] = value.split("T");
    return (
      <div className="relative">
        <Input
          type={type} native ref={el} className={cn("peer [&:not(:focus)]:text-transparent", className)}
          onInput={(e) => { setValue(e.currentTarget.value); onInput?.(e); }} {...props}
        />
        <span aria-hidden className={cn("pointer-events-none absolute inset-y-0 left-3 flex items-center text-base peer-focus:hidden md:text-sm", !value && "text-muted-foreground")}>
          {value ? [day!.split("-").reverse().join("."), hour?.slice(0, 5)].filter(Boolean).join(" ") : PLACEHOLDER[type]}
        </span>
      </div>
    );
  },
);
DateInput.displayName = "DateInput";

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input"> & { native?: boolean }>(
  ({ className, type, native, ...props }, ref) => {
    if (!native && (type === "date" || type === "datetime-local")) return <DateInput type={type as keyof typeof PLACEHOLDER} className={className} {...props} ref={ref} />;
    return (
      <input
        type={type}
        className={cn(
          "flex h-9 w-full rounded-md border border-input bg-card px-3 py-2 text-base file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground  disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",
          className,
        )}
        ref={ref}
        {...props}
      />
    );
  },
);
Input.displayName = "Input";

export { Input };
