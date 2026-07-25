import Navbar from "@/components/Navbar";
import Hero from "@/components/Hero";
import StatsSection from "@/components/StatsSection";
import ServicesSection from "@/components/ServicesSection";
import ProcessSection from "@/components/ProcessSection";
import PortfolioSection from "@/components/PortfolioSection";
import WhyUsSection from "@/components/WhyUsSection";

import FAQSection from "@/components/FAQSection";
import ContactSection from "@/components/ContactSection";
import Footer from "@/components/Footer";
import CursorGlow from "@/components/CursorGlow";
import FloatingParticles from "@/components/FloatingParticles";

const Index = () => {
  return (
    <main className="min-h-screen bg-background relative">
      <CursorGlow />
      <FloatingParticles />
      <Navbar />
      <Hero />
      <StatsSection />
      <ServicesSection />
      <ProcessSection />
      <PortfolioSection />
      <WhyUsSection />

      <FAQSection />
      <ContactSection />
      <Footer />
    </main>
  );
};

export default Index;
