import { motion } from "framer-motion";
import { Send, Phone, Mail, MapPin } from "lucide-react";
import { useState } from "react";

type SubmitState = "idle" | "sending" | "success" | "error";

const ContactSection = () => {
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    projectType: "",
    message: "",
  });
  const [submitState, setSubmitState] = useState<SubmitState>("idle");
  const [statusMessage, setStatusMessage] = useState("");

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitState("sending");
    setStatusMessage("");
    const honeypot = e.currentTarget.elements.namedItem("website") as HTMLInputElement | null;

    const fd = new FormData();
    fd.append("name", formData.name);
    fd.append("email", formData.email);
    fd.append("phone", formData.phone);
    fd.append("projectType", formData.projectType);
    fd.append("message", formData.message);
    fd.append("website", honeypot?.value ?? "");

    try {
      const res = await fetch("/send-email.php", {
        method: "POST",
        body: fd,
      });

      const payload = await res.json().catch(() => null);

      if (!res.ok) {
        setSubmitState("error");
        setStatusMessage(payload?.error ?? "Eroare la trimitere. Încearcă din nou.");
        return;
      }

      setSubmitState("success");
      setStatusMessage(payload?.message ?? "Mesaj trimis. Revenim în maxim 24h.");
      setFormData({ name: "", email: "", phone: "", projectType: "", message: "" });
    } catch (err) {
      setSubmitState("error");
      setStatusMessage("Nu s-a putut trimite mesajul. Verifică conexiunea.");
    }
  };

  return (
    <section id="contact" className="section-padding relative overflow-hidden">
      {/* Ambient glow */}
      <motion.div
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 2 }}
        className="absolute bottom-0 right-0 w-[600px] h-[600px] bg-primary/[0.03] rounded-full blur-3xl pointer-events-none"
      />
      <motion.div
        animate={{ opacity: [0.02, 0.04, 0.02] }}
        transition={{ duration: 10, repeat: Infinity, ease: "easeInOut" }}
        className="absolute -top-20 -left-20 w-[400px] h-[400px] rounded-full bg-primary blur-3xl pointer-events-none"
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
            Hai să <span className="text-gradient">vorbim</span>
          </h2>
          <p className="text-muted-foreground max-w-xl mx-auto">
            Consultanță gratuită — analizăm proiectul tău și îți trimitem o ofertă personalizată în maxim 24h.
          </p>
        </motion.div>

        <div className="grid lg:grid-cols-5 gap-12 max-w-5xl mx-auto items-start">
          {/* Contact info */}
          <motion.div
            initial={{ opacity: 0, x: -40, filter: "blur(8px)" }}
            whileInView={{ opacity: 1, x: 0, filter: "blur(0px)" }}
            viewport={{ once: true }}
            transition={{ duration: 0.8, ease: [0.25, 0.4, 0.25, 1] as [number, number, number, number] }}
            className="lg:col-span-2 space-y-6"
          >
            <div>
              <h3 className="text-xl font-bold text-foreground mb-2">Contactează-ne direct</h3>
              <p className="text-muted-foreground text-sm leading-relaxed">
                Suntem disponibili de luni până vineri, 9:00–18:00. Răspundem rapid și fără termeni tehnici complicați.
              </p>
            </div>

            {[
              { icon: Phone, label: "Telefon", value: "+40 770 512 346", href: "tel:+40770512346" },
              { icon: Mail, label: "Email", value: "contact@aerdigital.ro", href: "mailto:contact@aerdigital.ro" },
              { icon: MapPin, label: "Locație", value: "România", href: undefined },
            ].map((item, i) => (
              <motion.div
                key={item.label}
                initial={{ opacity: 0, x: -20 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: 0.2 + i * 0.1 }}
                className="flex items-start gap-4 glass rounded-xl p-4 hover:border-primary/30 transition-colors duration-300 group"
              >
                <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                  <item.icon className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground mb-0.5">{item.label}</p>
                  {item.href ? (
                    <a href={item.href} className="font-medium text-foreground hover:text-primary transition-colors text-sm">
                      {item.value}
                    </a>
                  ) : (
                    <p className="font-medium text-foreground text-sm">{item.value}</p>
                  )}
                </div>
              </motion.div>
            ))}

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: 0.5 }}
              className="glass rounded-xl p-5 border-primary/20"
            >
              <p className="text-sm font-semibold text-foreground mb-1">Consultanță gratuită</p>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Prima sesiune de consultanță este complet gratuită. Analizăm nevoile tale și îți oferim soluții clare, fără obligații.
              </p>
            </motion.div>
          </motion.div>

          {/* Form */}
          <motion.form
            onSubmit={handleSubmit}
            initial={{ opacity: 0, x: 40, scale: 0.97, filter: "blur(8px)" }}
            whileInView={{ opacity: 1, x: 0, scale: 1, filter: "blur(0px)" }}
            viewport={{ once: true }}
            transition={{ duration: 0.8, delay: 0.1, ease: [0.25, 0.4, 0.25, 1] as [number, number, number, number] }}
            className="relative lg:col-span-3 glass rounded-2xl p-8 space-y-5"
          >
            <div className="absolute -left-[9999px] opacity-0" aria-hidden="true">
              <label htmlFor="website">Website</label>
              <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" />
            </div>

            <div className="grid sm:grid-cols-2 gap-5">
              <div>
                <label className="block text-sm font-medium text-foreground mb-2">Nume *</label>
                <input
                  type="text"
                  name="name"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-4 py-3 rounded-xl bg-secondary border border-border text-foreground placeholder:text-muted-foreground focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all text-sm"
                  placeholder="Numele tău"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-foreground mb-2">Telefon</label>
                <input
                  type="tel"
                  name="phone"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  className="w-full px-4 py-3 rounded-xl bg-secondary border border-border text-foreground placeholder:text-muted-foreground focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all text-sm"
                  placeholder="07XX XXX XXX"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-foreground mb-2">Email *</label>
              <input
                type="email"
                name="email"
                required
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="w-full px-4 py-3 rounded-xl bg-secondary border border-border text-foreground placeholder:text-muted-foreground focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all text-sm"
                placeholder="email@exemplu.ro"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-foreground mb-2">Tip proiect</label>
              <select
                name="projectType"
                value={formData.projectType}
                onChange={(e) => setFormData({ ...formData, projectType: e.target.value })}
                className="w-full px-4 py-3 rounded-xl bg-secondary border border-border text-foreground focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all text-sm"
              >
                <option value="" className="bg-card">
                  Selectează tipul proiectului
                </option>
                <option value="website" className="bg-card">
                  Website de prezentare
                </option>
                <option value="ecommerce" className="bg-card">
                  Magazin online
                </option>
                <option value="automatizare" className="bg-card">
                  Automatizare procese
                </option>
                <option value="campanie" className="bg-card">
                  Campanie publicitară
                </option>
                <option value="altele" className="bg-card">
                  Altele
                </option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-foreground mb-2">Mesaj *</label>
              <textarea
                name="message"
                required
                rows={4}
                value={formData.message}
                onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                className="w-full px-4 py-3 rounded-xl bg-secondary border border-border text-foreground placeholder:text-muted-foreground focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all resize-none text-sm"
                placeholder="Descrie-ne proiectul tău, bugetul estimativ și timeline-ul dorit..."
              />
            </div>

            <div className="flex flex-col sm:flex-row gap-3 pt-1">
              <motion.button
                type="submit"
                disabled={submitState === "sending"}
                whileHover={{ scale: 1.03, boxShadow: "0 0 40px -10px hsl(192 100% 50% / 0.4)" }}
                whileTap={{ scale: 0.97 }}
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-primary text-primary-foreground font-semibold transition-all duration-300 flex-1 disabled:cursor-not-allowed disabled:opacity-70"
              >
                <Send className="w-4 h-4" />
                {submitState === "sending" ? "Se trimite..." : "Trimite mesajul"}
              </motion.button>
              <motion.a
                href="tel:+40770512346"
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl glass font-semibold text-foreground hover:border-primary/50 transition-all"
              >
                <Phone className="w-4 h-4 text-primary" />
                Sună direct
              </motion.a>
            </div>

            {statusMessage && (
              <p
                role="status"
                aria-live="polite"
                className={`text-sm ${
                  submitState === "success" ? "text-primary" : "text-destructive"
                }`}
              >
                {statusMessage}
              </p>
            )}
          </motion.form>
        </div>
      </div>
    </section>
  );
};

export default ContactSection;
