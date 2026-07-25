import { motion } from "framer-motion";
import { ExternalLink } from "lucide-react";

const projects = [
  {
    title: "Exoconcept.ro",
    desc: "Site corporativ mobilier comercial cu catalog de produse și sistem de ofertare online",
    tag: "Website",
    image: "https://images.pexels.com/photos/1267338/pexels-photo-1267338.jpeg?auto=compress&cs=tinysrgb&w=600",
    link: "https://exoconcept.ro",
  },
  {
    title: "SmartSubmit",
    desc: "Aplicație de automatizare procesare PDF cu OCR și extragere inteligentă de date",
    tag: "Automatizare",
    image: "https://images.pexels.com/photos/590020/pexels-photo-590020.jpeg?auto=compress&cs=tinysrgb&w=600",
  },
  {
    title: "Drvodita.ro",
    desc: "Site corporativ pentru servicii profesionale cu sistem de programări și prezentare servicii",
    tag: "Website",
    image: "https://images.pexels.com/photos/4386467/pexels-photo-4386467.jpeg?auto=compress&cs=tinysrgb&w=600",
    link: "https://drvodita.ro",
  },
  {
    title: "EnjoyMusic",
    desc: "Aplicație mobilă pentru gestionarea și ascultarea partiturilor muzicale cu player integrat",
    tag: "Aplicație Mobilă",
    image: "https://images.pexels.com/photos/164743/pexels-photo-164743.jpeg?auto=compress&cs=tinysrgb&w=600",
  },
  {
    title: "AERInvest",
    desc: "Aplicație mobilă de analiză a companiilor listate la bursă și educație financiară interactivă",
    tag: "Aplicație Mobilă",
    image: "https://images.pexels.com/photos/6801648/pexels-photo-6801648.jpeg?auto=compress&cs=tinysrgb&w=600",
  },
  {
    title: "LegalDocs Automation",
    desc: "Generare automată de contracte și documente legale din template-uri cu variabile dinamice",
    tag: "Automatizare",
    image: "https://images.pexels.com/photos/5668858/pexels-photo-5668858.jpeg?auto=compress&cs=tinysrgb&w=600",
  },
];

const PortfolioSection = () => {
  return (
    <section id="portofoliu" className="section-padding relative overflow-hidden">
      {/* Ambient glow */}
      <motion.div
        animate={{ opacity: [0.02, 0.05, 0.02] }}
        transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[500px] rounded-full bg-primary blur-3xl pointer-events-none"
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
            <span className="text-gradient">Portofoliu</span>
          </h2>
          <p className="text-muted-foreground max-w-xl mx-auto">
            Proiecte reale care au transformat afaceri românești
          </p>
        </motion.div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {projects.map((p, i) => (
            <motion.div
              key={p.title}
              initial={{ opacity: 0, y: 60, scale: 0.9, filter: "blur(10px)" }}
              whileInView={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
              viewport={{ once: true, margin: "-80px" }}
              transition={{
                duration: 0.8,
                delay: i * 0.1,
                ease: [0.25, 0.4, 0.25, 1] as [number, number, number, number],
              }}
              whileHover={{ y: -6 }}
              className="group glass rounded-2xl overflow-hidden hover:border-primary/30 transition-colors duration-300"
            >
              <div className="relative overflow-hidden aspect-video">
                <motion.img
                  src={p.image}
                  alt={p.title}
                  className="w-full h-full object-cover"
                  loading="lazy"
                  whileHover={{ scale: 1.08 }}
                  transition={{ duration: 0.6, ease: "easeOut" }}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-background/80 to-transparent" />
                <motion.span
                  initial={{ opacity: 0, x: -20 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.5, delay: 0.3 + i * 0.1 }}
                  className="absolute top-4 left-4 px-3 py-1 rounded-full bg-primary/20 text-primary text-xs font-semibold backdrop-blur-sm border border-primary/20"
                >
                  {p.tag}
                </motion.span>
              </div>
              <div className="p-5 flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-bold text-foreground mb-1">{p.title}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">{p.desc}</p>
                </div>
                <motion.div
                  whileHover={{ scale: 1.2, rotate: 15 }}
                  transition={{ duration: 0.2 }}
                  className="shrink-0 mt-0.5"
                >
                  {p.link ? (
                    <a href={p.link} target="_blank" rel="noopener noreferrer">
                      <ExternalLink className="w-5 h-5 text-muted-foreground group-hover:text-primary transition-colors" />
                    </a>
                  ) : (
                    <ExternalLink className="w-5 h-5 text-muted-foreground group-hover:text-primary transition-colors" />
                  )}
                </motion.div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default PortfolioSection;
