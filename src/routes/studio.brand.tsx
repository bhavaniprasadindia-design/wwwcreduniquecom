import { useCallback, useEffect, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Save, Upload, ImageOff, Palette } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { getBrandProfile, updateBrandProfile } from "@/lib/studio/brand.functions";
import {
  CTA_LIBRARY,
  FIXED_DISCLAIMER,
  type BrandProfile,
} from "@/lib/studio/brand";
import {
  PLATFORM_ACCOUNTS,
  HANDLE_KEYS,
  HANDLE_NOT_SET,
} from "@/lib/studio/creative/handles";
import { StudioPageHeader } from "@/components/studio/StudioPageHeader";
import { LessonsLearnedCard } from "@/components/studio/LessonsLearnedCard";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";

export const Route = createFileRoute("/studio/brand")({
  component: BrandAssetsPage,
});

const BUCKET = "studio-assets";
const IMG_ACCEPT = ".png,.jpg,.jpeg,.svg,.webp,image/png,image/jpeg,image/svg+xml,image/webp";
const MAX_BYTES = 5 * 1024 * 1024;

type LogoSlot =
  | "logo_path"
  | "logo_white_path"
  | "logo_horizontal_path"
  | "logo_white_horizontal_path"
  | "watermark_path"
  | "qr_path";

const LOGO_SLOTS: { key: LogoSlot; label: string; hint: string }[] = [
  { key: "logo_path", label: "Logo (Navy, Stacked)", hint: "Stacked navy lockup — used by the overlay stamp on light backgrounds. PNG with transparency preferred." },
  { key: "logo_white_path", label: "Logo (White, Stacked)", hint: "Stacked white lockup — used by the overlay stamp on dark / navy backgrounds." },
  { key: "logo_horizontal_path", label: "Logo (Navy, Horizontal)", hint: "Horizontal navy lockup (icon + wordmark side-by-side). Stored for future use." },
  { key: "logo_white_horizontal_path", label: "Logo (White, Horizontal)", hint: "Horizontal white lockup (icon + wordmark side-by-side). Stored for future use." },
  { key: "watermark_path", label: "Watermark", hint: "Optional subtle mark." },
  { key: "qr_path", label: "QR code", hint: "Optional — for future footer QR." },
];

function BrandAssetsPage() {
  const getFn = useServerFn(getBrandProfile);
  const saveFn = useServerFn(updateBrandProfile);

  const [profile, setProfile] = useState<BrandProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [previews, setPreviews] = useState<Record<string, string>>({});
  const [uploadingSlot, setUploadingSlot] = useState<LogoSlot | null>(null);

  // form mirrors
  const [colors, setColors] = useState({ navy: "", royalBlue: "", white: "", gold: "" });
  const [fonts, setFonts] = useState("");
  const [voice, setVoice] = useState("");
  const [website, setWebsite] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [footer, setFooter] = useState("");
  const [disclaimer, setDisclaimer] = useState("");
  const [ctas, setCtas] = useState("");
  const [social, setSocial] = useState("");
  const [handles, setHandles] = useState<Record<string, string>>({});
  const [iconStyle, setIconStyle] = useState("");
  const [humanStyle, setHumanStyle] = useState("");
  const [layoutStyle, setLayoutStyle] = useState("");

  const fileRefs: Record<LogoSlot, React.RefObject<HTMLInputElement | null>> = {
    logo_path: useRef<HTMLInputElement>(null),
    logo_white_path: useRef<HTMLInputElement>(null),
    logo_horizontal_path: useRef<HTMLInputElement>(null),
    logo_white_horizontal_path: useRef<HTMLInputElement>(null),
    watermark_path: useRef<HTMLInputElement>(null),
    qr_path: useRef<HTMLInputElement>(null),
  };

  const hydrateForm = (p: BrandProfile) => {
    setProfile(p);
    setColors(p.colors);
    setFonts(p.fonts.join(", "));
    setVoice(p.brand_voice);
    setWebsite(p.website);
    setPhone(p.phone);
    setEmail(p.email);
    setFooter(p.footer_text);
    setDisclaimer(p.disclaimer);
    setCtas(p.cta_library.join("\n"));
    // The 8 fixed posting handles are managed in their own section; keep them
    // out of the free-form "other links" box so nothing is edited twice.
    setSocial(
      Object.entries(p.social_links)
        .filter(([k]) => !HANDLE_KEYS.includes(k))
        .map(([k, v]) => `${k}: ${v}`)
        .join("\n"),
    );
    const h: Record<string, string> = {};
    for (const acct of PLATFORM_ACCOUNTS) {
      h[acct.key] = p.social_links[acct.key] ?? acct.defaultValue;
    }
    setHandles(h);
    setIconStyle(p.icon_style);
    setHumanStyle(p.human_image_style);
    setLayoutStyle(p.layout_style);
  };

  const signPreviews = useCallback(async (p: BrandProfile) => {
    const paths = LOGO_SLOTS.map((s) => p[s.key]).filter(Boolean) as string[];
    if (!paths.length) {
      setPreviews({});
      return;
    }
    const { data } = await supabase.storage.from(BUCKET).createSignedUrls(paths, 3600);
    const map: Record<string, string> = {};
    (data ?? []).forEach((d) => {
      if (d.signedUrl && d.path) map[d.path] = d.signedUrl;
    });
    setPreviews(map);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const p = await getFn();
      hydrateForm(p);
      await signPreviews(p);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [getFn, signPreviews]);

  useEffect(() => {
    void load();
  }, [load]);

  const onUpload = async (slot: LogoSlot, file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX_BYTES) {
      toast.error("Image too large (max 5 MB).");
      return;
    }
    setUploadingSlot(slot);
    try {
      const ext = file.name.split(".").pop()?.toLowerCase() ?? "png";
      const { data: u } = await supabase.auth.getUser();
      const uid = u.user?.id ?? "anon";
      const path = `brand/${uid}/${slot}-${crypto.randomUUID()}.${ext}`;
      const { error } = await supabase.storage.from(BUCKET).upload(path, file, {
        contentType: file.type || "image/png",
        upsert: false,
      });
      if (error) throw new Error(error.message);
      const updated = await saveFn({ data: { [slot]: path } });
      hydrateForm(updated);
      await signPreviews(updated);
      toast.success("Image uploaded");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setUploadingSlot(null);
    }
  };

  const parseSocial = (raw: string): Record<string, string> => {
    const out: Record<string, string> = {};
    raw
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean)
      .forEach((line) => {
        const idx = line.indexOf(":");
        if (idx > 0) {
          const k = line.slice(0, idx).trim().toLowerCase();
          const v = line.slice(idx + 1).trim();
          if (k && v) out[k] = v;
        }
      });
    return out;
  };

  const onSave = async () => {
    setSaving(true);
    try {
      const updated = await saveFn({
        data: {
          colors,
          fonts: fonts.split(",").map((f) => f.trim()).filter(Boolean),
          brand_voice: voice,
          website,
          phone,
          email,
          footer_text: footer,
          disclaimer,
          cta_library: ctas.split("\n").map((c) => c.trim()).filter(Boolean),
          social_links: {
            ...parseSocial(social),
            // Fixed posting handles override; keep blanks so X stays "not set".
            ...Object.fromEntries(
              HANDLE_KEYS.map((k) => [k, (handles[k] ?? "").trim()]),
            ),
          },
          icon_style: iconStyle,
          human_image_style: humanStyle,
          layout_style: layoutStyle,
        },
      });
      hydrateForm(updated);
      toast.success("Brand profile saved");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const logoMissing = profile && !profile.logo_path && !profile.logo_white_path;

  return (
    <div className="space-y-6">
      <StudioPageHeader
        title="Brand Assets"
        description="The permanent CredUnique brand profile. Once set, every AI creative follows it automatically — no need to repeat instructions."
      />

      {logoMissing && (
        <Card className="flex items-start gap-3 border-destructive/40 bg-destructive/5 p-4">
          <ImageOff className="mt-0.5 h-5 w-5 shrink-0 text-destructive" />
          <div>
            <p className="text-sm font-semibold text-destructive">Official logo required</p>
            <p className="text-sm text-muted-foreground">
              The AI never draws the CredUnique logo. Upload the official logo below to enable
              creative generation.
            </p>
          </div>
        </Card>
      )}

      {/* Logos & marks */}
      <Card className="space-y-4 p-4 sm:p-5">
        <div className="flex items-center gap-2">
          <Upload className="h-4 w-4 text-primary" />
          <h2 className="text-sm font-semibold">Logo & marks</h2>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {LOGO_SLOTS.map((slot) => {
            const path = profile?.[slot.key] ?? null;
            const url = path ? previews[path] : null;
            return (
              <div key={slot.key} className="space-y-2">
                <Label className="text-xs">{slot.label}</Label>
                <div className="flex aspect-square items-center justify-center overflow-hidden rounded-md border bg-muted/40 p-3">
                  {url ? (
                    <img src={url} alt={slot.label} className="max-h-full max-w-full object-contain" />
                  ) : (
                    <ImageOff className="h-6 w-6 text-muted-foreground" />
                  )}
                </div>
                <p className="text-[11px] text-muted-foreground">{slot.hint}</p>
                <input
                  ref={fileRefs[slot.key]}
                  type="file"
                  accept={IMG_ACCEPT}
                  className="hidden"
                  onChange={(e) => void onUpload(slot.key, e.target.files?.[0])}
                />
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full"
                  disabled={uploadingSlot === slot.key}
                  onClick={() => fileRefs[slot.key].current?.click()}
                >
                  {uploadingSlot === slot.key ? (
                    <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Upload className="mr-2 h-3.5 w-3.5" />
                  )}
                  {path ? "Replace" : "Upload"}
                </Button>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Colours */}
      <Card className="space-y-4 p-4 sm:p-5">
        <div className="flex items-center gap-2">
          <Palette className="h-4 w-4 text-primary" />
          <h2 className="text-sm font-semibold">Brand colours</h2>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {([
            ["navy", "Navy Blue"],
            ["royalBlue", "Royal Blue"],
            ["white", "White"],
            ["gold", "Gold"],
          ] as const).map(([key, label]) => (
            <div key={key} className="space-y-1.5">
              <Label className="text-xs">{label}</Label>
              <div className="flex items-center gap-2">
                <span
                  className="h-9 w-9 shrink-0 rounded-md border"
                  style={{ backgroundColor: colors[key] }}
                />
                <Input
                  value={colors[key]}
                  onChange={(e) => setColors((c) => ({ ...c, [key]: e.target.value }))}
                />
              </div>
            </div>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">
          AI creatives use only these colours — no random colours or unrelated gradients.
        </p>
      </Card>

      {/* Typography & voice */}
      <Card className="space-y-4 p-4 sm:p-5">
        <h2 className="text-sm font-semibold">Typography & voice</h2>
        <div className="space-y-1.5">
          <Label className="text-xs">Fonts (comma separated)</Label>
          <Input value={fonts} onChange={(e) => setFonts(e.target.value)} placeholder="Poppins, Montserrat" />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs">Brand voice</Label>
          <Textarea rows={3} value={voice} onChange={(e) => setVoice(e.target.value)} />
        </div>
      </Card>

      {/* Contact & footer */}
      <Card className="space-y-4 p-4 sm:p-5">
        <h2 className="text-sm font-semibold">Contact & footer</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label className="text-xs">Website</Label>
            <Input value={website} onChange={(e) => setWebsite(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Phone</Label>
            <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Email</Label>
            <Input value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs">Footer line</Label>
          <Input value={footer} onChange={(e) => setFooter(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs">Social links (one per line, "platform: url")</Label>
          <Textarea
            rows={4}
            value={social}
            onChange={(e) => setSocial(e.target.value)}
            placeholder={"instagram: https://...\nlinkedin: https://..."}
          />
        </div>
      </Card>

      {/* Social posting handles — the single editable place for all 8 accounts */}
      <Card className="space-y-4 p-4 sm:p-5">
        <div>
          <h2 className="text-sm font-semibold">Social posting handles</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            The accounts posts go out to. The batch{" "}
            <span className="font-medium">Excel posting guide</span> pulls these
            at download time — so updating a handle here is a one-time change,
            never a new build. The two X accounts start blank; fill them in once
            the accounts exist.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {PLATFORM_ACCOUNTS.map((acct) => (
            <div key={acct.key} className="space-y-1.5">
              <Label className="text-xs">
                {acct.platform} — {acct.accountLabel}
              </Label>
              <Input
                value={handles[acct.key] ?? ""}
                onChange={(e) =>
                  setHandles((h) => ({ ...h, [acct.key]: e.target.value }))
                }
                placeholder={
                  acct.defaultValue || "Not yet created — fill in when the account exists"
                }
              />
              {acct.platform === "X" && !(handles[acct.key] ?? "").trim() && (
                <p className="text-[11px] text-amber-600">
                  Blank — content sheets will show “{HANDLE_NOT_SET}”.
                </p>
              )}
            </div>
          ))}
        </div>
      </Card>

      {/* Disclaimer & CTA */}
      <Card className="space-y-4 p-4 sm:p-5">
        <h2 className="text-sm font-semibold">Disclaimer & CTA library</h2>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label className="text-xs">Disclaimer (used verbatim on every creative)</Label>
            {disclaimer.trim() !== FIXED_DISCLAIMER && (
              <Button
                variant="ghost"
                size="sm"
                className="h-6 text-[11px]"
                onClick={() => setDisclaimer(FIXED_DISCLAIMER)}
              >
                Reset to standard
              </Button>
            )}
          </div>
          <Textarea rows={3} value={disclaimer} onChange={(e) => setDisclaimer(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs">CTA library (one per line — the engine rotates these)</Label>
          <Textarea
            rows={6}
            value={ctas}
            onChange={(e) => setCtas(e.target.value)}
            placeholder={CTA_LIBRARY.join("\n")}
          />
        </div>
      </Card>

      {/* Visual direction */}
      <Card className="space-y-4 p-4 sm:p-5">
        <h2 className="text-sm font-semibold">Visual direction</h2>
        <div className="space-y-1.5">
          <Label className="text-xs">Preferred icon style</Label>
          <Textarea rows={2} value={iconStyle} onChange={(e) => setIconStyle(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs">Preferred human image style</Label>
          <Textarea rows={3} value={humanStyle} onChange={(e) => setHumanStyle(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs">Preferred layout style</Label>
          <Textarea rows={2} value={layoutStyle} onChange={(e) => setLayoutStyle(e.target.value)} />
        </div>
      </Card>

      {/* Operator-editable "lessons learned" rules — injected into every
          Content, Trend Research, Art Director and Creative-copy prompt. */}
      <LessonsLearnedCard />

      <div className="sticky bottom-4 flex items-center justify-between gap-3 rounded-lg border bg-background/95 p-3 shadow-lg backdrop-blur">
        <Badge variant="outline" className="text-[11px]">Brand Lock active</Badge>
        <Button onClick={() => void onSave()} disabled={saving}>
          {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
          {saving ? "Saving…" : "Save brand profile"}
        </Button>
      </div>
    </div>
  );
}
