import { motion } from "framer-motion";
import { Star, Quote, BadgeCheck } from "lucide-react";

const testimonials = [
  {
    quote: "Site-ul modern cu sistem de programări online ne-a transformat complet modul în care interacționăm cu clienții. Numărul comenzilor a crescut cu 180% în primele 3 luni.",
    name: "Alexandru Popescu",
    role: "Director General, TechSolutions SRL",
    avatar: "https://images.pexels.com/photos/2182970/pexels-photo-2182970.jpeg?auto=compress&cs=tinysrgb&w=100&h=100&fit=crop",
    rating: 5,
    date: "Ianuarie 2025",
    verified: true,
  },
  {
    quote: "SmartSubmit ne economisește peste 15 ore pe săptămână în procesarea documentelor. Automatizarea a eliminat complet erorile manuale și a îmbunătățit dramatic eficiența echipei.",
    name: "Marius Georgescu",
    role: "Manager Operațiuni, LogiPro",
    avatar: "https://images.pexels.com/photos/2379004/pexels-photo-2379004.jpeg?auto=compress&cs=tinysrgb&w=100&h=100&fit=crop",
    rating: 5,
    date: "Decembrie 2024",
    verified: true,
  },
  {
    quote: "Aplicația mobilă pentru partituri a revoluționat modul în care studenții noștri exersează. Interfața intuitivă și calitatea audio sunt excepționale.",
    name: "Elena Dragomir",
    role: "Profesor de Muzică, Conservator",
    avatar: "https://images.pexels.com/photos/3756679/pexels-photo-3756679.jpeg?auto=compress&cs=tinysrgb&w=100&h=100&fit=crop",
    rating: 5,
    date: "Noiembrie 2024",
    verified: true,
  },
  {
    quote: "Platforma de analiză bursieră ne-a ajutat să luăm decizii mai informate. ROI-ul investiției în aplicație a fost recuperat în doar 2 luni.",
    name: "Andrei Nicolescu",
    role: "CEO, FinConsult Group",
    avatar: "https://images.pexels.com/photos/1222271/pexels-photo-1222271.jpeg?auto=compress&cs=tinysrgb&w=100&h=100&fit=crop",
    rating: 5,
    date: "Octombrie 2024",
    verified: true,
  },
];

const TestimonialsSection = () => {
  return (
    <section id="testimoniale" className="section-padding relative overflow-hidden">
      <div className="absolute inset-0 pointer-events-none">
        <motion.div
          animate={{ opacity: [0.02, 0.05, 0.02] }}
          transition={{ duration: 6, repeat: Infinity }}
          className="absolute bottom-0 left-0 w-[600px] h-[400px] rounded-full bg-primary blur-3xl"
        />
      </div>

      <div className="container mx-auto relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 30, filter: "blur(6px)" }}
          whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          viewport={{ once: true }}
          transition={{ duration: 0.7, ease: [0.25, 0.4, 0.25, 1] as [number, number, number, number] }}
          className="text-center mb-6"
        >
          <h2 className="text-3xl md:text-4xl font-bold mb-4">
            Ce spun <span className="text-gradient">clienții</span> noștri
          </h2>
          <p className="text-muted-foreground max-w-2xl mx-auto">
            Rezultate reale de la afaceri care au ales să se digitalizeze cu AerDigital
          </p>
        </motion.div>

        {/* Trust bar */}
        <motion.div
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, delay: 0.3 }}
          className="flex items-center justify-center gap-6 mb-14 text-sm text-muted-foreground"
        >
          <div className="flex items-center gap-1.5">
            <div className="flex gap-0.5">
              {[...Array(5)].map((_, i) => (
                <Star key={i} className="w-3.5 h-3.5 text-primary fill-primary" />
              ))}
            </div>
            <span>5.0 din 5</span>
          </div>
          <span className="w-px h-4 bg-border" />
          <span>20+ proiecte livrate</span>
          <span className="w-px h-4 bg-border hidden sm:block" />
          <span className="hidden sm:inline">100% clienți mulțumiți</span>
        </motion.div>

        <div className="grid md:grid-cols-2 gap-6">
          {testimonials.map((t, i) => (
            <motion.div
              key={t.name}
              initial={{ opacity: 0, y: 40, filter: "blur(8px)" }}
              whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              viewport={{ once: true, margin: "-50px" }}
              transition={{
                duration: 0.7,
                delay: i * 0.12,
                ease: [0.25, 0.4, 0.25, 1] as [number, number, number, number],
              }}
              whileHover={{ y: -4 }}
              className="glass rounded-2xl p-8 relative transition-colors duration-300 hover:border-primary/20 group"
            >
              <Quote className="w-10 h-10 text-primary/10 absolute top-6 right-6 group-hover:text-primary/20 transition-colors" />

              {/* Stars */}
              <div className="flex gap-1 mb-4">
                {[...Array(t.rating)].map((_, j) => (
                  <motion.div
                    key={j}
                    initial={{ opacity: 0, scale: 0 }}
                    whileInView={{ opacity: 1, scale: 1 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.3, delay: 0.4 + j * 0.06 }}
                  >
                    <Star className="w-4 h-4 text-primary fill-primary" />
                  </motion.div>
                ))}
              </div>

              {/* Quote */}
              <p className="text-secondary-foreground mb-6 leading-relaxed text-[15px]">
                "{t.quote}"
              </p>

              {/* Author */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <motion.img
                    src={t.avatar}
                    alt={t.name}
                    className="w-11 h-11 rounded-full object-cover ring-2 ring-border"
                    loading="lazy"
                    whileHover={{ scale: 1.1 }}
                    transition={{ duration: 0.2 }}
                  />
                  <div>
                    <div className="flex items-center gap-1.5">
                      <p className="font-semibold text-foreground text-sm">{t.name}</p>
                      {t.verified && (
                        <BadgeCheck className="w-4 h-4 text-primary" />
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">{t.role}</p>
                  </div>
                </div>
                <span className="text-xs text-muted-foreground/60">{t.date}</span>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default TestimonialsSection;
