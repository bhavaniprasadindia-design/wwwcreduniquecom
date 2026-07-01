import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PartnerJoinForm } from "@/components/partners/PartnerJoinForm";
import { PartnerReferralForm } from "@/components/partners/PartnerReferralForm";

/**
 * Tabbed container for the two Partner Program paths:
 *  - "Become a Partner": onboarding application (PartnerJoinForm)
 *  - "Refer a Client": referral submission (PartnerReferralForm)
 *
 * Carries the shared `#refer` scroll anchor so existing CTAs land here, and
 * defaults to the "Become a Partner" application tab.
 */
export function PartnerForms() {
  return (
    <div id="refer" className="scroll-mt-24">
      <p className="mb-4 text-sm text-muted-foreground">
        New here? Apply to become a partner. Already a partner? Refer a client.
      </p>
      <Tabs defaultValue="join" className="w-full">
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
