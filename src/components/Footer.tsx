import { motion } from "framer-motion";
import { Cloud, Mail, Phone, MapPin } from "lucide-react";

const Footer = () => {
  return (
    <footer className="border-t border-border/50 py-12 px-4 md:px-8 relative overflow-hidden">
      {/* Subtle top glow line */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-1/2 h-px animated-border" />

      <div className="container mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="grid md:grid-cols-3 gap-8 mb-8"
        >
          <div>
            <a href="#hero" className="flex items-center gap-2 mb-4">
              <Cloud className="w-7 h-7 text-primary" />
              <span className="text-lg font-display font-bold text-foreground">
                Aer<span className="text-gradient">Digital</span>
              </span>
            </a>
            <p className="text-sm text-muted-foreground max-w-xs">
              Construim, automatizăm, digitalizăm – ușor ca aerul. Partenerul tău digital de încredere.
            </p>
          </div>

          <div>
            <h4 className="font-semibold text-foreground mb-4">Servicii</h4>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li><a href="#servicii" className="hover:text-primary transition-colors reveal-line">Website-uri profesionale</a></li>
              <li><a href="#servicii" className="hover:text-primary transition-colors reveal-line">Aplicații de Automatizare</a></li>
              <li><a href="#contact" className="hover:text-primary transition-colors reveal-line">Consultanță gratuită</a></li>
              <li><a href="#servicii" className="hover:text-primary transition-colors reveal-line">Campanii Publicitare</a></li>
            </ul>
          </div>

          <div>
            <h4 className="font-semibold text-foreground mb-4">Contact</h4>
            <ul className="space-y-3 text-sm text-muted-foreground">
              <li className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-primary" />
                <a href="tel:+40770512346" className="hover:text-primary transition-colors">+40 770 512 346</a>
              </li>
              <li className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-primary" />
                <a href="mailto:contact@aerdigital.ro" className="hover:text-primary transition-colors">contact@aerdigital.ro</a>
              </li>
              <li className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-primary" />
                <span>România</span>
              </li>
            </ul>
          </div>
        </motion.div>

        <div className="border-t border-border/50 pt-6 text-center">
          <p className="text-sm text-muted-foreground">
            © {new Date().getFullYear()} AerDigital. Toate drepturile rezervate.
          </p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
