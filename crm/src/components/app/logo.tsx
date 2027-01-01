export function Logo() {
  return (
    <span className="flex items-center gap-2 font-display text-[17px] font-semibold tracking-tight text-white">
      <svg viewBox="0 0 24 24" className="size-5 text-brand" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" />
      </svg>
      AerDigital <span className="font-normal text-side-foreground">CRM</span>
    </span>
  );
}
