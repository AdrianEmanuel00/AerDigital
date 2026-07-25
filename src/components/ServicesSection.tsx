import { motion } from "framer-motion";
import { Globe, Zap, ArrowRight, Megaphone, Check } from "lucide-react";

const services = [
  {
    icon: Globe,
    title: "Website-uri Profesionale",
    desc: "Site-uri rapide, responsive și optimizate SEO care transformă vizitatorii în clienți.",
    features: [
      "Design modern și personalizat",
      "Optimizat pentru mobil",
      "SEO on-page complet",
      "Sistem de administrare simplu",
      "Viteză maximă de încărcare",
      "SSL + securitate avansată",
    ],
  },
  {
    icon: Zap,
    title: "Aplicații de Automatizare",
    desc: "Automatizări inteligente care economisesc timp și elimină erorile manuale din procesele tale.",
    features: [
      "Procesare automată documente",
      "Integrare cu sisteme existente",
      "Rapoarte și notificări automate",
      "Fluxuri de lucru personalizate",
      "OCR și extragere date",
      "Integrări API",
    ],
  },
  {
    icon: Megaphone,
    title: "Campanii Publicitare",
    desc: "Strategii de marketing digital care îți aduc clienți noi și cresc vizibilitatea brandului.",
    features: [
      "Google Ads & Meta Ads",
      "Strategie și audit complet",
      "Rapoarte lunare detaliate",
      "Optimizare continuă ROI",
      "Remarketing și retargeting",
      "Landing pages dedicate",
    ],
  },
];

const cardVariants = {
  hidden: { opacity: 0, y: 50, scale: 0.95, filter: "blur(8px)" },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    scale: 1,
    filter: "blur(0px)",
    transition: {
      duration: 0.7,
      delay: 0.15 * i,
      ease: [0.25, 0.4, 0.25, 1] as [number, number, number, number],
    },
  }),
};

const ServicesSection = () => {
  return (
    <section id="servicii" className="section-padding relative overflow-hidden">
      {/* Ambient glow */}
      <motion.div
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 1.5 }}
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[900px] h-[500px] bg-primary/[0.03] rounded-full blur-3xl pointer-events-none"
      />

      <div className="container mx-auto relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 30, filter: "blur(6px)" }}
          whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          viewport={{ once: true }}
          transition={{ duration: 0.7, ease: [0.25, 0.4, 0.25, 1] as [number, number, number, number] }}
          className="text-center mb-16"
        >
          <h2 className="text-3xl md:text-4xl font-bold mb-4">
            Serviciile <span className="text-gradient">noastre</span>
          </h2>
          <p className="text-muted-foreground max-w-xl mx-auto">
            Soluții digitale complete și eficiente pentru afacerea ta
          </p>
        </motion.div>

        <div className="grid md:grid-cols-3 gap-8">
          {services.map((service, i) => (
            <motion.div
              key={service.title}
              variants={cardVariants}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, margin: "-50px" }}
              custom={i}
              whileHover={{
                y: -8,
                transition: { duration: 0.3, ease: "easeOut" },
              }}
              className="glass rounded-2xl p-8 hover:border-primary/30 transition-colors duration-300 group flex flex-col"
            >
              <motion.div
                whileHover={{ rotate: [0, -10, 10, 0], scale: 1.1 }}
                transition={{ duration: 0.5 }}
                className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center mb-5"
              >
                <service.icon className="w-6 h-6 text-primary" />
              </motion.div>
              <h3 className="text-xl font-bold text-foreground mb-3">{service.title}</h3>
              <p className="text-muted-foreground mb-6 leading-relaxed">{service.desc}</p>

              <ul className="space-y-2.5 mb-8 flex-1">
                {service.features.map((feature, j) => (
                  <motion.li
                    key={j}
                    initial={{ opacity: 0, x: -10 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.4, delay: 0.3 + j * 0.06 }}
                    className="flex items-center gap-2.5 text-sm text-muted-foreground"
                  >
                    <Check className="w-4 h-4 text-primary shrink-0" />
                    {feature}
                  </motion.li>
                ))}
              </ul>

              <a
                href="#contact"
                className="inline-flex items-center gap-2 text-primary font-semibold text-sm group-hover:gap-3 transition-all mt-auto"
              >
                Solicită ofertă <ArrowRight className="w-4 h-4" />
              </a>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default ServicesSection;
