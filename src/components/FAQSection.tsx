import { motion } from "framer-motion";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

const faqs = [
  {
    q: "Cât durează realizarea unui site?",
    a: "Durata depinde de complexitatea proiectului. Un site de prezentare standard se realizează în 1-2 săptămâni, iar un magazin online în 3-4 săptămâni. Îți oferim un timeline exact după consultanța inițială.",
  },
  {
    q: "Automatizările pot fi integrate în platforma mea existentă?",
    a: "Da, ne integrăm cu orice platformă existentă — CRM, ERP, API-uri externe. Analizăm sistemele tale actuale și creăm soluții care funcționează perfect cu ce ai deja.",
  },
  {
    q: "Oferiți mentenanță lunară?",
    a: "Da, oferim pachete de mentenanță care includ actualizări, backup-uri, securitate și suport tehnic. Te asigurăm că site-ul tău funcționează întotdeauna perfect.",
  },
  {
    q: "Care sunt costurile pentru automatizări?",
    a: "Costurile variază în funcție de complexitate. Oferim consultanță gratuită unde evaluăm nevoile tale și îți prezentăm un cost transparent, fără surprize.",
  },
];

const FAQSection = () => {
  return (
    <section className="section-padding">
      <div className="container mx-auto max-w-3xl">
        <motion.div
          initial={{ opacity: 0, y: 30, filter: "blur(6px)" }}
          whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          viewport={{ once: true }}
          transition={{ duration: 0.7, ease: [0.25, 0.4, 0.25, 1] as [number, number, number, number] }}
          className="text-center mb-16"
        >
          <h2 className="text-3xl md:text-4xl font-bold mb-4">
            Întrebări <span className="text-gradient">Frecvente</span>
          </h2>
          <p className="text-muted-foreground">
            Răspunsuri la cele mai comune întrebări despre serviciile noastre
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, delay: 0.15 }}
        >
          <Accordion type="single" collapsible className="space-y-3">
            {faqs.map((faq, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, x: -30 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{
                  duration: 0.5,
                  delay: i * 0.1,
                  ease: [0.25, 0.4, 0.25, 1] as [number, number, number, number],
                }}
              >
                <AccordionItem
                  value={`item-${i}`}
                  className="glass rounded-xl px-6 border-border/50 hover:border-primary/20 transition-colors duration-300"
                >
                  <AccordionTrigger className="text-foreground hover:text-primary font-medium text-left">
                    {faq.q}
                  </AccordionTrigger>
                  <AccordionContent className="text-muted-foreground">
                    {faq.a}
                  </AccordionContent>
                </AccordionItem>
              </motion.div>
            ))}
          </Accordion>
        </motion.div>
      </div>
    </section>
  );
};

export default FAQSection;
