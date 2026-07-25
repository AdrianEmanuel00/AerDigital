import { motion } from "framer-motion";
import { MessageCircle, BarChart3, Code, Rocket } from "lucide-react";

const steps = [
  {
    icon: MessageCircle,
    num: "01",
    title: "Consultanță",
    desc: "Analizăm nevoile tale și identificăm oportunitățile de digitalizare pentru afacerea ta.",
  },
  {
    icon: BarChart3,
    num: "02",
    title: "Planificare",
    desc: "Creăm strategia optimă adaptată specificului și bugetului afacerii tale.",
  },
  {
    icon: Code,
    num: "03",
    title: "Dezvoltare",
    desc: "Construim soluția cu cele mai noi tehnologii și bune practici din industrie.",
  },
  {
    icon: Rocket,
    num: "04",
    title: "Lansare",
    desc: "Publicăm, testăm și optimizăm continuu pentru rezultate maxime.",
  },
];

const ProcessSection = () => {
  return (
    <section id="proces" className="section-padding relative overflow-hidden">
      {/* Connector line between cards - desktop only */}
      <div className="absolute top-1/2 left-[15%] right-[15%] h-px bg-gradient-to-r from-transparent via-primary/20 to-transparent hidden lg:block pointer-events-none" />

      {/* Ambient glow */}
      <motion.div
        animate={{ opacity: [0.02, 0.05, 0.02] }}
        transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[400px] rounded-full bg-primary blur-3xl pointer-events-none"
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
            Procesul în <span className="text-gradient">4 pași</span>
          </h2>
          <p className="text-muted-foreground max-w-2xl mx-auto">
            Un proces simplu și transparent pentru a-ți aduce afacerea în era digitală
          </p>
        </motion.div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {steps.map((step, i) => (
            <motion.div
              key={step.num}
              initial={{ opacity: 0, y: 60, filter: "blur(10px)" }}
              whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              viewport={{ once: true, margin: "-40px" }}
              transition={{
                duration: 0.7,
                delay: i * 0.15,
                ease: [0.25, 0.4, 0.25, 1] as [number, number, number, number],
              }}
              whileHover={{ y: -8, transition: { duration: 0.3, ease: "easeOut" } }}
              className="relative glass rounded-2xl p-6 text-center hover:border-primary/30 transition-colors duration-300 group"
            >
              {/* Big number watermark */}
              <motion.span
                initial={{ opacity: 0 }}
                whileInView={{ opacity: 1 }}
                viewport={{ once: true }}
                transition={{ duration: 1, delay: 0.3 + i * 0.15 }}
                className="text-6xl font-bold text-primary/[0.06] absolute top-3 right-4 font-display select-none"
              >
                {step.num}
              </motion.span>

              <motion.div
                whileHover={{ rotate: [0, -10, 10, 0], scale: 1.1 }}
                transition={{ duration: 0.5 }}
                className="w-14 h-14 rounded-xl bg-primary/10 flex items-center justify-center mx-auto mb-5 relative z-10"
              >
                <step.icon className="w-7 h-7 text-primary" />
              </motion.div>

              {/* Step indicator dot */}
              <motion.div
                initial={{ scale: 0 }}
                whileInView={{ scale: 1 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4, delay: 0.5 + i * 0.15, type: "spring" }}
                className="w-2 h-2 rounded-full bg-primary mx-auto mb-3"
              />

              <h3 className="text-lg font-bold text-foreground mb-2">{step.title}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">{step.desc}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default ProcessSection;
