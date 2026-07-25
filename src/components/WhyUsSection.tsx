import { motion } from "framer-motion";
import { MessageSquare, Shield, Sparkles, Clock, HeartHandshake, BarChart3 } from "lucide-react";

const reasons = [
  {
    icon: MessageSquare,
    title: "Claritate în comunicare",
    desc: "Fără termeni tehnici complicați. Îți explicăm totul simplu și transparent.",
  },
  {
    icon: Sparkles,
    title: "Servicii dedicate IMM-urilor",
    desc: "Soluții scalabile și accesibile, gândite pentru afaceri ca a ta.",
  },
  {
    icon: Shield,
    title: "Ne adaptăm nevoilor tale",
    desc: "Nu folosim șabloane standard. Fiecare proiect este unic.",
  },
  {
    icon: Clock,
    title: "Livrăm rapid, dar corect",
    desc: "Respectăm deadlinurile fără compromisuri la calitate.",
  },
  {
    icon: HeartHandshake,
    title: "Suport uman real",
    desc: "Fără roboți sau ticketing complicat. Ești mereu pe primul loc.",
  },
  {
    icon: BarChart3,
    title: "Rezultate măsurabile",
    desc: "Beneficii concrete și raportare clară a investiției tale.",
  },
];

const containerVariants = {
  hidden: {},
  visible: {
    transition: { staggerChildren: 0.1 },
  },
};

const cardVariants = {
  hidden: { opacity: 0, y: 40, filter: "blur(8px)" },
  visible: {
    opacity: 1,
    y: 0,
    filter: "blur(0px)",
    transition: {
      duration: 0.6,
      ease: [0.25, 0.4, 0.25, 1] as [number, number, number, number],
    },
  },
};

const WhyUsSection = () => {
  return (
    <section className="section-padding relative overflow-hidden">
      {/* Background grid pattern */}
      <div
        className="absolute inset-0 pointer-events-none opacity-[0.015]"
        style={{
          backgroundImage:
            "linear-gradient(hsl(var(--primary)) 1px, transparent 1px), linear-gradient(90deg, hsl(var(--primary)) 1px, transparent 1px)",
          backgroundSize: "60px 60px",
        }}
      />

      {/* Ambient glow top-right */}
      <motion.div
        animate={{ opacity: [0.02, 0.05, 0.02] }}
        transition={{ duration: 9, repeat: Infinity, ease: "easeInOut" }}
        className="absolute -top-20 -right-20 w-[500px] h-[500px] rounded-full bg-primary blur-3xl pointer-events-none"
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
            De ce <span className="text-gradient">AerDigital</span>
          </h2>
          <p className="text-muted-foreground max-w-2xl mx-auto">
            Abordarea noastră unică în digitalizarea afacerilor românești
          </p>
        </motion.div>

        <motion.div
          variants={containerVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: "-60px" }}
          className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5"
        >
          {reasons.map((r, i) => (
            <motion.div
              key={r.title}
              variants={cardVariants}
              whileHover={{ y: -6, transition: { duration: 0.3, ease: "easeOut" } }}
              className="flex items-start gap-4 glass rounded-2xl p-6 hover:border-primary/30 transition-colors duration-300 group"
            >
              <motion.div
                whileHover={{ scale: 1.15, rotate: [0, -8, 8, 0] }}
                transition={{ duration: 0.4 }}
                className="w-11 h-11 rounded-xl bg-primary/10 flex items-center justify-center shrink-0"
              >
                <r.icon className="w-5 h-5 text-primary" />
              </motion.div>
              <div>
                <h3 className="font-semibold text-foreground mb-1.5">{r.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{r.desc}</p>
              </div>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  );
};

export default WhyUsSection;
