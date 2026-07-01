import { createFileRoute } from "@tanstack/react-router";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { Hero } from "@/components/home/Hero";
import { Services } from "@/components/home/Services";
import { BeyondLoans } from "@/components/home/BeyondLoans";
import { WhyUs } from "@/components/home/WhyUs";
import { Process } from "@/components/home/Process";
import { Founder } from "@/components/home/Founder";
import { WhatsAppBanner } from "@/components/home/WhatsAppBanner";


export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "CredUnique — Strategic Loan Guidance for Businesses" },
      {
        name: "description",
        content:
          "Strategic loan guidance, business banking solutions and financial advisory for individuals, professionals, MSMEs and growing enterprises across India.",
      },
      { property: "og:title", content: "CredUnique — Strategic Loan Guidance" },
      {
        property: "og:description",
        content:
          "Strategic loan guidance, business banking solutions and financial advisory for individuals, professionals and businesses across India.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://www.credunique.com/" },
    ],
    links: [{ rel: "canonical", href: "https://www.credunique.com/" }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "Organization",
              "@id": "https://www.credunique.com/#organization",
              name: "CredUnique",
              url: "https://www.credunique.com/",
              logo: "https://www.credunique.com/android-chrome-512x512.png",
              description:
                "Professional financial consultancy offering structured, advisor-first loan guidance across India.",
              telephone: "+91-99494-62001",
              email: "support@credunique.com",
              address: {
                "@type": "PostalAddress",
                streetAddress: "Wellwork, Vasavi MPM Grand, Ameerpet",
                addressLocality: "Hyderabad",
                addressRegion: "Telangana",
                postalCode: "500073",
                addressCountry: "IN",
              },
              parentOrganization: {
                "@type": "Organization",
                name: "Gouranga Technologies LLP",
                url: "https://gourangatechnologies.com",
              },
              founder: {
                "@type": "Person",
                name: "Bhavani Prasad",
                jobTitle: "Founder & Strategic Financial Consultant",
                url: "https://bhavaniprasad.in",
                sameAs: ["https://bhavaniprasad.in"],
              },
            },
            {
              "@type": "WebSite",
              "@id": "https://www.credunique.com/#website",
              url: "https://www.credunique.com/",
              name: "CredUnique",
              publisher: { "@id": "https://www.credunique.com/#organization" },
            },
          ],
        }),
      },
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
        <BeyondLoans />
        <WhyUs />
        <Process />
        <Founder />
        <WhatsAppBanner />
      </main>
      <Footer />

    </div>
  );
}
