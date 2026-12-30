import { Logo } from "@/components/app/logo";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="grid min-h-dvh lg:grid-cols-[minmax(320px,2fr)_3fr]">
      <div className="hidden flex-col justify-between bg-side p-10 text-side-foreground lg:flex">
        <Logo />
        <p className="max-w-xs font-display text-2xl leading-snug text-white">Fiecare firmă contactată, fiecare discuție, fiecare revenire. La un loc.</p>
        <p className="text-xs">Aplicație internă. Accesul se face numai cu invitație.</p>
      </div>
      <div className="flex flex-col items-center justify-center px-4 py-10">
        <div className="w-full max-w-sm space-y-6">
          <div className="rounded-md bg-side px-3 py-2 lg:hidden"><Logo /></div>
          {children}
        </div>
      </div>
    </main>
  );
}
