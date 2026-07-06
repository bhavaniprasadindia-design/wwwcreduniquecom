## Goal

Rebuild account selection + creative generation so every checked account gets its **own unique concept, unique on-image headline, and unique filename (now including pixel size)**, and the whole batch downloads as one organized package (images + interactive Excel + summary text). Add X as live, add YouTube and WhatsApp, for a **total capacity of 13 accounts**. Keep all existing engines (Creative Concept library, No-Repeat rule, medium→model routing, brand lock/logo compositing, compliance, Director report/audit, caption generators) exactly as-is — extend, don't rebuild.

## The 13 accounts

```text
Facebook   Personal  |  Business        (2)
Instagram  Personal  |  Business        (2)
LinkedIn   Personal  |  Business        (2)
X/Twitter  Personal  |  Business        (2)
YouTube    Personal  |  Business        (2)
WhatsApp   Square | Vertical | Status   (3)
                                    total 13
```

WhatsApp is NOT Personal/Business — it is three format variants (Square, Vertical, Status), each its own selectable account.

## Formats & pixel sizes (drive filename + render)

| Account | Format key | Pixels |
|---|---|---|
| Facebook P/B | facebook_post | 1200×630 |
| Instagram P/B | instagram_post | 1080×1080 |
| LinkedIn P/B | linkedin_post | 1200×627 |
| X P/B | x_post (new, landscape) | 1600×900 |
| YouTube P/B | youtube_thumbnail | 1280×720 |
| WhatsApp Square | whatsapp_square (new) | 1080×1080 |
| WhatsApp Vertical | whatsapp_vertical (new) | 1080×1350 |
| WhatsApp Status | whatsapp_status (new) | 1080×1920 |

(If you'd prefer different WhatsApp dimensions, edit this table before approving.)

## Changes

**1. `src/lib/studio/creative/handles.ts` — 13 accounts**
- Extend `PLATFORM_ACCOUNTS` to the 13 rows above. X handles seeded with editable defaults (`x.com/credunique` business, `x.com/bhavaniprasadindia` personal); YouTube seeded too. All still editable in Brand Assets.
- WhatsApp rows use a new `variant` field ("Square"/"Vertical"/"Status") instead of Personal/Business; `accountType`/`accountLabel` adapt so downstream code (captions, CSV) keeps working. `CAPTION_PLATFORMS` still derives dynamically — WhatsApp contributes one caption platform (`whatsapp`) shared by its three variants.
- Each account maps to its exact format key + pixel size.

**2. Formats/render — new sizes**
- Add `x_post`, `whatsapp_square`, `whatsapp_vertical`, `whatsapp_status` HeroFormats with the pixels above in the formats/output config and render sizing. YouTube headline gets a format-aware bold/scale bump; all other formats untouched.

**3. Filenames — add pixel size**
- Pattern: `{YYYYMMDD}_{network}_{accountSlug}_{conceptSlug}_{WxH}.png`
  e.g. `20260706_whatsapp_status_diwali-loan-offer_1080x1920.png`, `20260706_x_business_festive-emi_1600x900.png`. Guaranteed unique per account.

**4. Generation — one unique concept + headline per checked account**
- Generalize concept snapping to target count N = number of checked accounts (up to 13), family-spread; overflow into same-family only when the diverse pool is exhausted (No-Repeat rule preserved).
- `generateCreative` gains `account_key` / `network` / `variant` inputs stored in metadata; Director gate runs once per checked account. Each account gets its own AI image + headline; caption logic unchanged, paired to each account.
- `runCampaign` iterates only the checked accounts with bounded concurrency.

**5. Selection UI (`studio.creative.tsx`)**
- 13 checkboxes grouped by network (WhatsApp group shows Square/Vertical/Status), all default-checked. Read-only concept preview maps concepts 1:1 to checked accounts. Only checked accounts generate.

**6. Packaged download**
- Single zip `CredUnique_Batch_{YYYYMMDD}.zip` containing `/images/` (one per checked account, pixel-sized filenames), `PostingGuide.xlsx` (interactive), `BatchSummary.txt`. Wired into the existing download button.

**7. Interactive Excel (`xlsx.ts`)**
- One row per checked account: Network, Account/Variant, Handle, Concept, Headline, Caption, Hashtags, Image filename, Status dropdown, Intended Date, Date Posted. Conditional formatting (green=Posted, red/orange=overdue & Not Started), frozen header, auto-filter, Summary tab. Only references generated accounts.

## Explicitly unchanged
Creative Concept library, No-Repeat rule, medium→model routing, brand lock/logo compositing, compliance rules, Director report/audit fields, existing caption generation.

## Test
1. Check exactly 3 (e.g. Facebook Personal, Instagram Business, WhatsApp Status) → confirm 3 unique images/concepts/headlines/filenames; zip/Excel/summary reference only those 3.
2. Check all 13 → confirm 13 unique images with no concept repeats (overflow only if pool exhausted).
3. Report both runs: list filenames + headlines for cross-check.
