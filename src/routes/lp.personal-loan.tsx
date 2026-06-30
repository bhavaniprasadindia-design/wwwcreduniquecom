import { createFileRoute } from "@tanstack/react-router";
import { LandingTemplate } from "@/components/lp/LandingTemplate";
import { LP_OFFERS } from "@/lib/lp/offers";

const offer = LP_OFFERS["personal-loan"];

export const Route = createFileRoute("/lp/personal-loan")({
  head: () => ({
    meta: [
      { title: offer.metaTitle },
      { name: "description", content: offer.metaDescription },
      { name: "robots", content: "noindex, follow" },
      { property: "og:title", content: offer.metaTitle },
      { property: "og:description", content: offer.metaDescription },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://www.credunique.com/lp/personal-loan" },
    ],
    links: [{ rel: "canonical", href: "https://www.credunique.com/lp/personal-loan" }],
  }),
  component: () => <LandingTemplate offer={offer} />,
});
