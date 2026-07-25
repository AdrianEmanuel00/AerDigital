import { motion, useScroll, useTransform } from "framer-motion";
import { ArrowRight, Globe, Zap } from "lucide-react";
import heroImage from "@/assets/hero-image.jpg";
import { useRef } from "react";

const textReveal = {
  hidden: { opacity: 0, y: 60, filter: "blur(10px)" },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    filter: "blur(0px)",
    transition: {
      duration: 0.8,
      delay: 0.15 * i,
      ease: [0.25, 0.4, 0.25, 1] as [number, number, number, number],
    },
  }),
};

const fadeUp = {
  hidden: { opacity: 0, y: 40 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.7,
      delay: 0.6 + 0.1 * i,
      ease: [0.25, 0.4, 0.25, 1] as [number, number, number, number],
    },
  }),
};

const Hero = () => {
  const sectionRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start start", "end start"],
  });

  const imageY = useTransform(scrollYProgress, [0, 1], [0, 100]);
  const imageScale = useTransform(scrollYProgress, [0, 1], [1, 0.9]);
  const beamOpacity = useTransform(scrollYProgress, [0, 0.5], [1, 0]);

  return (
    <section
      ref={sectionRef}
      id="hero"
      className="relative min-h-screen flex items-center overflow-hidden"
    >
      {/* Huly-inspired light beam */}
      <motion.div className="light-beam" style={{ opacity: beamOpacity }} />

      {/* Background gradient orbs */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <motion.div
          animate={{
            scale: [1, 1.2, 1],
            opacity: [0.03, 0.06, 0.03],
          }}
          transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
          className="absolute -top-40 -left-40 w-[600px] h-[600px] rounded-full bg-primary/5 blur-3xl"
        />
        <motion.div
          animate={{
            scale: [1, 1.15, 1],
            opacity: [0.03, 0.05, 0.03],
          }}
          transition={{ duration: 10, repeat: Infinity, ease: "easeInOut", delay: 2 }}
          className="absolute -bottom-40 -right-40 w-[500px] h-[500px] rounded-full bg-accent/5 blur-3xl"
        />
      </div>

      <div className="container mx-auto px-4 md:px-8 pt-28 pb-16">
        <div className="grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">
          {/* Left - Staggered text reveal */}
          <div>
            <motion.div
              variants={textReveal}
              initial="hidden"
              animate="visible"
              custom={0}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full glass mb-6"
            >
              <span className="w-2 h-2 rounded-full bg-primary animate-pulse-glow" />
              <span className="text-sm text-muted-foreground">Partenerul tău digital de încredere</span>
            </motion.div>

            <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold leading-tight mb-6">
              <motion.span
                variants={textReveal}
                initial="hidden"
                animate="visible"
                custom={1}
                className="block"
              >
                Digitalizează-ți
              </motion.span>
              <motion.span
                variants={textReveal}
                initial="hidden"
                animate="visible"
                custom={2}
                className="block"
              >
                <span className="text-gradient">afacerea</span>, fără
              </motion.span>
              <motion.span
                variants={textReveal}
                initial="hidden"
                animate="visible"
                custom={3}
                className="block"
              >
                complicații
              </motion.span>
            </h1>

            <motion.p
              variants={textReveal}
              initial="hidden"
              animate="visible"
              custom={4}
              className="text-lg text-muted-foreground max-w-lg mb-10"
            >
              Construim, automatizăm, digitalizăm – ușor ca aerul. Soluții digitale complete
              care îți economisesc timp și resurse.
            </motion.p>

            <div className="flex flex-col sm:flex-row gap-4">
              <motion.a
                variants={fadeUp}
                initial="hidden"
                animate="visible"
                custom={0}
                whileHover={{ scale: 1.04, boxShadow: "0 0 40px -10px hsl(192 100% 50% / 0.4)" }}
                whileTap={{ scale: 0.97 }}
                href="#servicii"
                className="inline-flex items-center justify-center gap-3 px-6 py-4 rounded-xl bg-primary text-primary-foreground font-semibold transition-all duration-300 group"
              >
                <Globe className="w-5 h-5" />
                Vreau un Website
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </motion.a>
              <motion.a
                variants={fadeUp}
                initial="hidden"
                animate="visible"
                custom={1}
                whileHover={{ scale: 1.04 }}
                whileTap={{ scale: 0.97 }}
                href="#servicii"
                className="inline-flex items-center justify-center gap-3 px-6 py-4 rounded-xl glass font-semibold text-foreground hover:border-primary/50 transition-all duration-300 group"
              >
                <Zap className="w-5 h-5 text-primary" />
                Vreau Automatizare
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </motion.a>
            </div>
          </div>

          {/* Right - Hero Image with parallax */}
          <motion.div
            initial={{ opacity: 0, scale: 0.9, filter: "blur(20px)" }}
            animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
            transition={{ duration: 1.2, delay: 0.3, ease: [0.25, 0.4, 0.25, 1] }}
            style={{ y: imageY, scale: imageScale }}
            className="relative"
          >
            <div className="relative rounded-2xl overflow-hidden glow-border">
              <img
                src={heroImage}
                alt="Echipa AerDigital lucrând la soluții digitale"
                className="w-full h-auto rounded-2xl"
                loading="eager"
              />
              {/* Floating badges */}
              <motion.div
                initial={{ opacity: 0, x: 30 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.6, delay: 1.2 }}
              >
                <motion.div
                  animate={{ y: [0, -8, 0] }}
                  transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
                  className="absolute top-6 right-6 glass rounded-xl px-4 py-3 flex items-center gap-2"
                >
                  <span className="w-2.5 h-2.5 rounded-full bg-primary animate-pulse-glow" />
                  <span className="text-sm font-medium text-foreground">Website live</span>
                </motion.div>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, x: -30 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.6, delay: 1.4 }}
              >
                <motion.div
                  animate={{ y: [0, -6, 0] }}
                  transition={{ duration: 5, repeat: Infinity, ease: "easeInOut", delay: 1 }}
                  className="absolute bottom-6 left-6 glass rounded-xl px-4 py-3"
                >
                  <p className="text-sm font-medium text-primary">Automatizare activă</p>
                  <p className="text-xs text-muted-foreground">15h economisit/săptămână</p>
                </motion.div>
              </motion.div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
};

export default Hero;
