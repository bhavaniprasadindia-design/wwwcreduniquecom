import { useState } from "react";
import { toast } from "sonner";
import { Copy, Check, Megaphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  HASHTAG_RULES,
  type PublishingPackage,
} from "@/lib/studio/creative/formats";

/**
 * Compact viewer for the one-click publishing package generated with every
 * creative: title, caption, per-platform hashtags, SEO keywords, alt text, CTA,
 * suggested publish time, plus YouTube/Pinterest copy. Each block is copyable so
 * the operator can paste straight into each platform.
 */
export function PublishingPackagePanel({ pkg }: { pkg: PublishingPackage }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  // Prefer the new per-platform `captions` record. Fall back to the legacy
  // single-string (or old-record) `caption` stored on pre-reshape assets so
  // revisiting old batches never shows an empty caption block.
  const legacy = (pkg as { caption?: string | Record<string, string> }).caption;
  const captions: Record<string, string> =
    pkg.captions && Object.keys(pkg.captions).length > 0
      ? pkg.captions
      : typeof legacy === "string"
        ? legacy.trim()
          ? { all: legacy }
          : {}
        : legacy && typeof legacy === "object"
          ? legacy
          : {};

  const captionsTe: Record<string, string> =
    pkg.captions_te && Object.keys(pkg.captions_te).length > 0 ? pkg.captions_te : {};

  const copy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      toast.success("Copied");
      setTimeout(() => setCopied((c) => (c === key ? null : c)), 1500);
    } catch {
      toast.error("Could not copy");
    }
  };

  const Row = ({ label, value, copyKey }: { label: string; value: string; copyKey: string }) => (
    <div className="rounded-md border bg-muted/30 p-2">
      <div className="mb-1 flex items-center justify-between gap-2">
        <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
          {label}
        </span>
        <button
          type="button"
          className="text-muted-foreground hover:text-foreground"
          onClick={() => void copy(copyKey, value)}
          aria-label={`Copy ${label}`}
        >
          {copied === copyKey ? (
            <Check className="h-3.5 w-3.5 text-green-600" />
          ) : (
            <Copy className="h-3.5 w-3.5" />
          )}
        </button>
      </div>
      <p className="whitespace-pre-wrap break-words text-xs text-foreground/90">{value}</p>
    </div>
  );

  return (
    <div className="rounded-md border border-primary/20 bg-primary/[0.03]">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-1.5 px-2 py-1.5 text-left text-xs font-semibold"
      >
        <Megaphone className="h-3.5 w-3.5 text-primary" />
        Publishing package
        <span className="ml-auto text-[10px] font-normal text-muted-foreground">
          {open ? "Hide" : "Show"}
        </span>
      </button>

      {open && (
        <div className="flex flex-col gap-2 p-2 pt-0">
          {pkg.title && <Row label="Title" value={pkg.title} copyKey="title" />}

          {Object.keys(captions).length > 0 && (
            <div className="rounded-md border bg-muted/30 p-2">
              <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                Captions — English (per platform)
              </span>
              <div className="flex flex-col gap-1.5">
                {Object.entries(captions).map(([platform, text]) => {
                  if (!text?.trim()) return null;
                  const label = HASHTAG_RULES[platform]?.label ?? platform;
                  return (
                    <div key={platform} className="flex items-start gap-1.5">
                      <Badge variant="outline" className="shrink-0 text-[9px]">
                        {label}
                      </Badge>
                      <p className="flex-1 whitespace-pre-wrap break-words text-[11px] text-foreground/80">
                        {text}
                      </p>
                      <button
                        type="button"
                        className="mt-0.5 text-muted-foreground hover:text-foreground"
                        onClick={() => void copy(`cap-${platform}`, text)}
                        aria-label={`Copy ${label} English caption`}
                      >
                        {copied === `cap-${platform}` ? (
                          <Check className="h-3 w-3 text-green-600" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {Object.keys(captionsTe).length > 0 && (
            <div className="rounded-md border border-primary/20 bg-primary/[0.04] p-2">
              <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                Captions — Telugu (per platform)
              </span>
              <div className="flex flex-col gap-1.5">
                {Object.entries(captionsTe).map(([platform, text]) => {
                  if (!text?.trim()) return null;
                  const label = HASHTAG_RULES[platform]?.label ?? platform;
                  return (
                    <div key={platform} className="flex items-start gap-1.5">
                      <Badge variant="outline" className="shrink-0 text-[9px]">
                        {label}
                      </Badge>
                      <p
                        lang="te"
                        className="flex-1 whitespace-pre-wrap break-words text-[11px] text-foreground/80"
                      >
                        {text}
                      </p>
                      <button
                        type="button"
                        className="mt-0.5 text-muted-foreground hover:text-foreground"
                        onClick={() => void copy(`cap-te-${platform}`, text)}
                        aria-label={`Copy ${label} Telugu caption`}
                      >
                        {copied === `cap-te-${platform}` ? (
                          <Check className="h-3 w-3 text-green-600" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {pkg.hashtags && Object.keys(pkg.hashtags).length > 0 && (
            <div className="rounded-md border bg-muted/30 p-2">
              <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                Hashtags
              </span>
              <div className="flex flex-col gap-1.5">
                {Object.entries(pkg.hashtags).map(([platform, tags]) => {
                  if (!tags?.length) return null;
                  const line = tags.join(" ");
                  const label = HASHTAG_RULES[platform]?.label ?? platform;
                  return (
                    <div key={platform} className="flex items-start gap-1.5">
                      <Badge variant="outline" className="shrink-0 text-[9px]">
                        {label}
                      </Badge>
                      <p className="flex-1 break-words text-[11px] text-foreground/80">{line}</p>
                      <button
                        type="button"
                        className="mt-0.5 text-muted-foreground hover:text-foreground"
                        onClick={() => void copy(`ht-${platform}`, line)}
                        aria-label={`Copy ${label} hashtags`}
                      >
                        {copied === `ht-${platform}` ? (
                          <Check className="h-3 w-3 text-green-600" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {pkg.cta && <Row label="Call to action" value={pkg.cta} copyKey="cta" />}
          {pkg.alt_text && <Row label="Alt text" value={pkg.alt_text} copyKey="alt" />}
          {pkg.seo_keywords?.length > 0 && (
            <Row label="SEO keywords" value={pkg.seo_keywords.join(", ")} copyKey="seo" />
          )}
          {pkg.suggested_publish_time && (
            <Row label="Suggested time" value={pkg.suggested_publish_time} copyKey="time" />
          )}
          {pkg.youtube_thumbnail_title && (
            <Row label="YouTube thumbnail" value={pkg.youtube_thumbnail_title} copyKey="yt" />
          )}
          {pkg.pinterest_title && (
            <Row label="Pinterest title" value={pkg.pinterest_title} copyKey="pin-t" />
          )}
          {pkg.pinterest_description && (
            <Row
              label="Pinterest description"
              value={pkg.pinterest_description}
              copyKey="pin-d"
            />
          )}
        </div>
      )}
    </div>
  );
}
