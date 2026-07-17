import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";
import {
  DEFAULT_BRAND_PROFILE,
  type BrandColors,
  type BrandProfile,
} from "./brand";

type StudioSupabase = SupabaseClient<Database>;

const PROFILE_SELECT =
  "id, logo_path, logo_white_path, logo_horizontal_path, logo_white_horizontal_path, watermark_path, qr_path, colors, fonts, brand_voice, website, phone, email, footer_text, disclaimer, cta_library, social_links, icon_style, human_image_style, layout_style";

async function assertAdmin(supabase: StudioSupabase, userId: string) {
  const { data: isAdmin, error } = await supabase.rpc("has_role", {
    _user_id: userId,
    _role: "admin",
  });
  if (error) throw new Error(error.message);
  if (!isAdmin) throw new Error("Forbidden: admin role required.");
}

/** Normalise a DB row into a fully-populated BrandProfile (defaults fill gaps). */
function hydrate(row: Record<string, unknown> | null): BrandProfile {
  const d = DEFAULT_BRAND_PROFILE;
  const r = row ?? {};
  return {
    id: (r.id as string) ?? "",
    logo_path: (r.logo_path as string) ?? null,
    logo_white_path: (r.logo_white_path as string) ?? null,
    logo_horizontal_path: (r.logo_horizontal_path as string) ?? null,
    logo_white_horizontal_path: (r.logo_white_horizontal_path as string) ?? null,
    watermark_path: (r.watermark_path as string) ?? null,
    qr_path: (r.qr_path as string) ?? null,
    colors: { ...d.colors, ...((r.colors as Partial<BrandColors>) ?? {}) },
    fonts: Array.isArray(r.fonts) && (r.fonts as string[]).length ? (r.fonts as string[]) : d.fonts,
    brand_voice: (r.brand_voice as string) ?? d.brand_voice,
    website: (r.website as string) ?? d.website,
    phone: (r.phone as string) ?? d.phone,
    email: (r.email as string) ?? d.email,
    footer_text: (r.footer_text as string) ?? d.footer_text,
    disclaimer: (r.disclaimer as string) ?? d.disclaimer,
    cta_library:
      Array.isArray(r.cta_library) && (r.cta_library as string[]).length
        ? (r.cta_library as string[])
        : d.cta_library,
    social_links: (r.social_links as Record<string, string>) ?? d.social_links,
    icon_style: (r.icon_style as string) ?? d.icon_style,
    human_image_style: (r.human_image_style as string) ?? d.human_image_style,
    layout_style: (r.layout_style as string) ?? d.layout_style,
  };
}

/** Read the singleton brand profile, creating it from defaults if absent. */
export async function loadBrandProfile(
  supabase: StudioSupabase,
  userId: string,
): Promise<BrandProfile> {
  const { data } = await supabase
    .from("studio_brand_profile")
    .select(PROFILE_SELECT)
    .limit(1)
    .maybeSingle();
  if (data) return hydrate(data as unknown as Record<string, unknown>);

  // Seed the singleton on first read.
  const { data: created } = await supabase
    .from("studio_brand_profile")
    .insert({ ...DEFAULT_BRAND_PROFILE, created_by: userId } as never)
    .select(PROFILE_SELECT)
    .single();
  return hydrate((created as unknown as Record<string, unknown>) ?? null);
}

export const getBrandProfile = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<BrandProfile> => {
    const { supabase, userId } = context;
    await assertAdmin(supabase, userId);
    return loadBrandProfile(supabase, userId);
  });

const UpdateInput = z.object({
  logo_path: z.string().trim().max(500).nullable().optional(),
  logo_white_path: z.string().trim().max(500).nullable().optional(),
  logo_horizontal_path: z.string().trim().max(500).nullable().optional(),
  logo_white_horizontal_path: z.string().trim().max(500).nullable().optional(),
  watermark_path: z.string().trim().max(500).nullable().optional(),
  qr_path: z.string().trim().max(500).nullable().optional(),
  colors: z
    .object({
      navy: z.string().trim().max(32),
      royalBlue: z.string().trim().max(32),
      white: z.string().trim().max(32),
      gold: z.string().trim().max(32),
    })
    .optional(),
  fonts: z.array(z.string().trim().max(60)).max(6).optional(),
  brand_voice: z.string().trim().max(1200).optional(),
  website: z.string().trim().max(200).optional(),
  phone: z.string().trim().max(60).optional(),
  email: z.string().trim().max(200).optional(),
  footer_text: z.string().trim().max(300).optional(),
  disclaimer: z.string().trim().max(600).optional(),
  cta_library: z.array(z.string().trim().min(2).max(80)).max(20).optional(),
  social_links: z.record(z.string(), z.string().trim().max(300)).optional(),
  icon_style: z.string().trim().max(600).optional(),
  human_image_style: z.string().trim().max(800).optional(),
  layout_style: z.string().trim().max(800).optional(),
});

export const updateBrandProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => UpdateInput.parse(data))
  .handler(async ({ data, context }): Promise<BrandProfile> => {
    const { supabase, userId } = context;
    await assertAdmin(supabase, userId);

    // Ensure the row exists, then update it.
    const current = await loadBrandProfile(supabase, userId);
    const { data: updated, error } = await supabase
      .from("studio_brand_profile")
      .update({ ...data, updated_at: new Date().toISOString() } as never)
      .eq("id", current.id)
      .select(PROFILE_SELECT)
      .single();
    if (error) throw new Error(error.message);
    return hydrate(updated as unknown as Record<string, unknown>);
  });
