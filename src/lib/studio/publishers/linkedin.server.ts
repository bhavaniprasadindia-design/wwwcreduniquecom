/**
 * LinkedIn Page adapter — via the Lovable connector gateway (UGC Posts API).
 *
 * Posts to a LinkedIn Organization (Company Page) feed. The current managed
 * connector exposes member posting by default; Page publishing must stay off
 * unless organization posting has been explicitly enabled for the connector.
 *
 * Required secrets:
 *  - LINKEDIN_API_KEY   injected automatically by the LinkedIn connector
 *  - LINKEDIN_ORG_ID    the numeric Organization ID for the Company Page
 *  - LOVABLE_API_KEY    present by default (gateway auth)
 *  - LINKEDIN_PAGE_PUBLISH_ENABLED=true when org posting scope is available
 */
import {
  type PlatformAdapter,
  type PublishContext,
  type PublishResult,
  ensureOk,
} from "./types";
import { getCred, hasCreds } from "./creds.server";

const GATEWAY = "https://connector-gateway.lovable.dev/linkedin";
const REQUIRED = ["LINKEDIN_API_KEY", "LINKEDIN_ORG_ID", "LOVABLE_API_KEY"];

function commentary(ctx: PublishContext): string {
  const tags = ctx.hashtags.length ? `\n\n${ctx.hashtags.join(" ")}` : "";
  const link = ctx.trackedUrl ? `\n\n${ctx.trackedUrl}` : "";
  return `${ctx.text}${tags}${link}`.trim();
}

export const linkedinAdapter: PlatformAdapter = {
  id: "linkedin",
  label: "LinkedIn Page",
  studioKeys: ["linkedin"],
  requiredSecrets: ["LINKEDIN_API_KEY", "LINKEDIN_ORG_ID", "LINKEDIN_PAGE_PUBLISH_ENABLED"],
  isConfigured: () => hasCreds(REQUIRED) && getCred("LINKEDIN_PAGE_PUBLISH_ENABLED") === "true",
  async publish(ctx: PublishContext): Promise<PublishResult> {
    const lovableKey = getCred("LOVABLE_API_KEY")!;
    const connKey = getCred("LINKEDIN_API_KEY")!;
    const orgId = getCred("LINKEDIN_ORG_ID")!;
    const author = `urn:li:organization:${orgId.replace(/\D/g, "")}`;

    const body = {
      author,
      lifecycleState: "PUBLISHED",
      specificContent: {
        "com.linkedin.ugc.ShareContent": {
          shareCommentary: { text: commentary(ctx) },
          shareMediaCategory: ctx.trackedUrl ? "ARTICLE" : "NONE",
          ...(ctx.trackedUrl
            ? {
                media: [
                  {
                    status: "READY",
                    originalUrl: ctx.trackedUrl,
                  },
                ],
              }
            : {}),
        },
      },
      visibility: { "com.linkedin.ugc.MemberNetworkVisibility": "PUBLIC" },
    };

    const res = await fetch(`${GATEWAY}/v2/ugcPosts`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${lovableKey}`,
        "X-Connection-Api-Key": connKey,
        "Content-Type": "application/json",
        "X-Restli-Protocol-Version": "2.0.0",
      },
      body: JSON.stringify(body),
    });
    const out = (await ensureOk(res, "LinkedIn")) as { id?: string };
    const id = out.id ?? res.headers.get("x-restli-id") ?? "";
    return {
      platformPostId: id,
      permalink: id ? `https://www.linkedin.com/feed/update/${id}` : null,
      raw: out as Record<string, unknown>,
    };
  },
};
