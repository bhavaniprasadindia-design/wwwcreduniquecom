/**
 * Assets Library — the central, reusable taxonomy that every Studio module
 * references (Research, Campaign Builder, Creative, Publishing).
 *
 * Assets are grouped into fixed categories. The *items* inside each category
 * are fully editable by the admin and stored in `studio_assets_library`, so
 * adding a new loan product, city or campaign type instantly flows everywhere.
 */

export type AssetCategory =
  | "loan"
  | "industry"
  | "audience"
  | "city"
  | "language"
  | "offer"
  | "campaign_type";

export interface AssetCategoryMeta {
  value: AssetCategory;
  label: string;
  /** lucide-react icon name */
  icon: string;
  helper: string;
}

export const ASSET_CATEGORIES: AssetCategoryMeta[] = [
  {
    value: "loan",
    label: "Loans",
    icon: "Landmark",
    helper: "Loan products you advise on — used as research topics & campaign subjects.",
  },
  {
    value: "industry",
    label: "Industries",
    icon: "Factory",
    helper: "Customer segments you serve — used for audience targeting.",
  },
  {
    value: "audience",
    label: "Audiences",
    icon: "Users",
    helper: "Broad borrower types (Business Owner, Salaried, etc.) — used for campaign audience targeting.",
  },
  {
    value: "city",
    label: "Cities",
    icon: "MapPin",
    helper: "Locations you focus on — used for regional research & local targeting.",
  },
  {
    value: "language",
    label: "Languages",
    icon: "Languages",
    helper: "Languages content is produced in.",
  },
  {
    value: "offer",
    label: "Offers",
    icon: "Gift",
    helper: "Standing offers used as CTAs across content.",
  },
  {
    value: "campaign_type",
    label: "Campaign Types",
    icon: "Megaphone",
    helper: "Campaign angles reused across Research & Campaign Builder.",
  },
];

export const ASSET_CATEGORY_LABEL: Record<AssetCategory, string> = Object.fromEntries(
  ASSET_CATEGORIES.map((c) => [c.value, c.label]),
) as Record<AssetCategory, string>;

export interface StudioAsset {
  id: string;
  category: AssetCategory;
  name: string;
  emoji: string | null;
  description: string | null;
  meta: Record<string, unknown>;
  sort_order: number;
  is_active: boolean;
  is_favorite: boolean;
}

/** Group a flat asset list into category buckets, favorites first then sort_order. */
export function groupAssets(assets: StudioAsset[]): Record<AssetCategory, StudioAsset[]> {
  const out = {} as Record<AssetCategory, StudioAsset[]>;
  for (const cat of ASSET_CATEGORIES) out[cat.value] = [];
  for (const a of assets) {
    if (out[a.category]) out[a.category].push(a);
  }
  for (const cat of ASSET_CATEGORIES) {
    out[cat.value].sort((a, b) => {
      if (a.is_favorite !== b.is_favorite) return a.is_favorite ? -1 : 1;
      if (a.sort_order !== b.sort_order) return a.sort_order - b.sort_order;
      return a.name.localeCompare(b.name);
    });
  }
  return out;
}
