import { createFileRoute } from "@tanstack/react-router";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { Hero } from "@/components/home/Hero";
import { Services } from "@/components/home/Services";
import { WhyUs } from "@/components/home/WhyUs";
import { Process } from "@/components/home/Process";
import { Founder } from "@/components/home/Founder";
import { WhatsAppBanner } from "@/components/home/WhatsAppBanner";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "CredUnique — Strategic Loan Guidance for Businesses & Professionals" },
      {
        name: "description",
        content:
          "CredUnique offers structured, advisor-first loan guidance across business loans, LAP, working capital, personal loans and financial consultation in India.",
      },
      { property: "og:title", content: "CredUnique — Strategic Loan Guidance" },
      {
        property: "og:description",
        content:
          "Professional, transparent loan guidance for businesses and professionals across India.",
      },
      { property: "og:type", content: "website" },
    ],
  }),
  component: Index,
});

function Index() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      <main className="flex-1">
        <Hero />
        <Services />
        <WhyUs />
        <Process />
        <Founder />
        <WhatsAppBanner />
      </main>
      <Footer />
    </div>
  );
}
