import { useEffect, useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PartnerJoinForm } from "@/components/partners/PartnerJoinForm";
import { PartnerReferralForm } from "@/components/partners/PartnerReferralForm";

type PartnerTab = "join" | "refer";

function tabFromHash(hash: string): PartnerTab | null {
  const h = hash.toLowerCase();
  if (h.includes("refer-a-client") || h.includes("refer-client")) return "refer";
  if (h.includes("partner-forms") || h.includes("become-a-partner") || h === "#join") return "join";
  return null;
}

/**
 * Tabbed container for the two Partner Program paths:
 *  - "Become a Partner": onboarding application (PartnerJoinForm)
 *  - "Refer a Client": referral submission (PartnerReferralForm)
 *
 * The active tab is driven by the URL hash so cross-page CTAs land on the right
 * form:
 *   - #partner-forms / #become-a-partner → "Become a Partner"
 *   - #refer-a-client                    → "Refer a Client"
 * Defaults to the "Become a Partner" application tab.
 */
export function PartnerForms() {
  const [tab, setTab] = useState<PartnerTab>("join");

  useEffect(() => {
    const sync = () => {
      const next = tabFromHash(window.location.hash);
      if (next) {
        setTab(next);
        // Ensure the forms are in view when arriving via a deep link.
        requestAnimationFrame(() => {
          document
            .getElementById("partner-forms")
            ?.scrollIntoView({ behavior: "smooth", block: "start" });
        });
      }
    };
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);

  return (
    <div id="partner-forms" className="scroll-mt-24">
      <p className="mb-4 text-sm text-muted-foreground">
        New here? Apply to become a partner. Already a partner? Refer a client.
      </p>
      <Tabs value={tab} onValueChange={(v) => setTab(v as PartnerTab)} className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="join">Become a Partner</TabsTrigger>
          <TabsTrigger value="refer">Refer a Client</TabsTrigger>
        </TabsList>
        <TabsContent value="join" className="mt-5">
          <PartnerJoinForm />
        </TabsContent>
        <TabsContent value="refer" className="mt-5">
          <PartnerReferralForm />
        </TabsContent>
      </Tabs>
    </div>
  );
}
