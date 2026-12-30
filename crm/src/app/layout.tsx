import type { Metadata, Viewport } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import { ThemeProvider } from "next-themes";
import { Toaster } from "sonner";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin", "latin-ext"] });
const space = Space_Grotesk({ variable: "--font-space", subsets: ["latin", "latin-ext"] });

export const metadata: Metadata = {
  title: { default: "AerDigital CRM", template: "%s · AerDigital CRM" },
  description: "Lead-uri și vânzări AerDigital",
  robots: { index: false, follow: false },
};
export const viewport: Viewport = {
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#f7f9fb" }, { media: "(prefers-color-scheme: dark)", color: "#0e1218" }],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ro" className={`${inter.variable} ${space.variable}`} suppressHydrationWarning>
      <body>
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          {children}
          <Toaster richColors closeButton position="top-center" offset={68} mobileOffset={68} />
        </ThemeProvider>
      </body>
    </html>
  );
}
