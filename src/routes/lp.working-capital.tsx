import { createFileRoute } from "@tanstack/react-router";
import { LandingTemplate } from "@/components/lp/LandingTemplate";
import { LP_OFFERS } from "@/lib/lp/offers";

const offer = LP_OFFERS["working-capital"];

export const Route = createFileRoute("/lp/working-capital")({
  head: () => ({
    meta: [
      { title: offer.metaTitle },
      { name: "description", content: offer.metaDescription },
      { name: "robots", content: "noindex, follow" },
      { property: "og:title", content: offer.metaTitle },
      { property: "og:description", content: offer.metaDescription },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://www.credunique.com/lp/working-capital" },
    ],
    links: [{ rel: "canonical", href: "https://www.credunique.com/lp/working-capital" }],
  }),
  component: () => <LandingTemplate offer={offer} />,
});
