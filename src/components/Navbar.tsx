import { useState, useEffect, type CSSProperties } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Cloud, Menu, X } from "lucide-react";

const navLinks = [
  { label: "Servicii", href: "#servicii" },
  { label: "Proces", href: "#proces" },
  { label: "Portofoliu", href: "#portofoliu" },
  { label: "Contact", href: "#contact" },
];

const gradientBorderStyle: CSSProperties & {
  WebkitMaskComposite?: string;
  maskComposite?: string;
} = {
  padding: "1px",
  background:
    "linear-gradient(90deg, hsl(192 100% 50% / 0), hsl(192 100% 50% / 0.5), hsl(210 100% 60% / 0.5), hsl(192 100% 50% / 0))",
  backgroundSize: "300% 100%",
  animation: "navbar-border-flow 4s ease-in-out infinite",
  WebkitMask: "linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)",
  mask: "linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)",
  WebkitMaskComposite: "xor",
  maskComposite: "exclude",
};

const Navbar = () => {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const handler = () => setScrolled(window.scrollY > 50);
    window.addEventListener("scroll", handler);
    return () => window.removeEventListener("scroll", handler);
  }, []);

  return (
    <motion.header
      initial={{ y: -100, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.8, ease: [0.25, 0.4, 0.25, 1] as [number, number, number, number] }}
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-500 ${
        scrolled ? "shadow-lg" : "bg-transparent"
      }`}
      style={{
        background: scrolled ? "hsl(220 18% 10% / 0.7)" : "transparent",
        backdropFilter: scrolled ? "blur(20px)" : "none",
      }}
    >
      {/* Animated gradient border */}
      <div
        className={`absolute inset-0 pointer-events-none transition-opacity duration-500 ${
          scrolled ? "opacity-100" : "opacity-0"
        }`}
        style={gradientBorderStyle}
      />

      <div className="container mx-auto flex items-center justify-between py-4 px-4 md:px-8">
        <a href="#hero" className="flex items-center gap-2 group">
          <motion.div whileHover={{ rotate: 360 }} transition={{ duration: 0.6 }}>
            <Cloud className="w-8 h-8 text-primary transition-transform group-hover:scale-110" />
          </motion.div>
          <span className="text-xl font-display font-bold text-foreground">
            Aer<span className="text-gradient">Digital</span>
          </span>
        </a>

        <nav className="hidden md:flex items-center gap-8">
          {navLinks.map((link, i) => (
            <motion.a
              key={link.href}
              href={link.href}
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.1 * i + 0.3 }}
              className="text-sm font-medium text-muted-foreground hover:text-primary transition-colors duration-200 reveal-line"
            >
              {link.label}
            </motion.a>
          ))}
          <motion.a
            href="#contact"
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.6 }}
            whileHover={{ scale: 1.05, boxShadow: "0 0 30px -8px hsl(192 100% 50% / 0.4)" }}
            whileTap={{ scale: 0.95 }}
            className="px-5 py-2.5 rounded-lg bg-primary text-primary-foreground text-sm font-semibold transition-all duration-300"
          >
            Consultanță gratuită
          </motion.a>
        </nav>

        <button
          onClick={() => setMobileOpen(!mobileOpen)}
          className="md:hidden text-foreground"
        >
          {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <motion.nav
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.3, ease: "easeInOut" }}
            className="md:hidden glass border-t border-border/50 overflow-hidden"
          >
            <div className="flex flex-col gap-4 p-6">
              {navLinks.map((link, i) => (
                <motion.a
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.3, delay: i * 0.08 }}
                  className="text-foreground hover:text-primary transition-colors"
                >
                  {link.label}
                </motion.a>
              ))}
              <a
                href="#contact"
                onClick={() => setMobileOpen(false)}
                className="px-5 py-2.5 rounded-lg bg-primary text-primary-foreground text-sm font-semibold text-center"
              >
                Consultanță gratuită
              </a>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </motion.header>
  );
};

export default Navbar;
