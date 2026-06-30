import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Loader2, Trash2, FileText } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { StudioPageHeader } from "@/components/studio/StudioPageHeader";
import { StudioNextStep } from "@/components/studio/StudioNextStep";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/studio/drafts")({
  component: DraftsPage,
});

interface PostRow {
  id: string;
  title: string;
  status: string;
  platforms: string[];
  language: string;
  updated_at: string;
}

const STATUS_VARIANT: Record<string, "default" | "secondary" | "outline" | "destructive"> = {
  draft: "secondary",
  pending_review: "outline",
  approved: "default",
  scheduled: "default",
  published: "default",
  manual: "outline",
  rejected: "destructive",
};

function DraftsPage() {
  const [rows, setRows] = useState<PostRow[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("studio_posts")
      .select("id, title, status, platforms, language, updated_at")
      .order("updated_at", { ascending: false });
    if (error) toast.error(error.message);
    setRows((data as PostRow[]) ?? []);
    setLoading(false);
  };

  useEffect(() => {
    void load();
  }, []);

  const remove = async (id: string) => {
    if (!confirm("Delete this post?")) return;
    const { error } = await supabase.from("studio_posts").delete().eq("id", id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Post deleted");
    void load();
  };

  return (
    <div>
      <StudioPageHeader
        title="Drafts"
        description="Every saved post across all statuses. Content, creatives and scheduling are added as those modules come online."
      />

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : rows.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center">
          <FileText className="mx-auto mb-3 h-8 w-8 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">
            No posts yet. They'll appear here once you generate content from a trend recommendation.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {rows.map((p) => (
            <div
              key={p.id}
              className="flex items-center justify-between gap-4 rounded-xl border border-border bg-card p-4 shadow-card"
            >
              <div className="min-w-0">
                <div className="mb-1 flex flex-wrap items-center gap-2">
                  <Badge variant={STATUS_VARIANT[p.status] ?? "secondary"}>
                    {p.status.replace("_", " ")}
                  </Badge>
                  <Badge variant="outline">{p.language.toUpperCase()}</Badge>
                  <span className="truncate font-medium text-foreground">{p.title}</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  {p.platforms.length ? p.platforms.join(", ") : "No platforms selected"} ·{" "}
                  {new Date(p.updated_at).toLocaleDateString()}
                </p>
              </div>
              <Button variant="ghost" size="icon" onClick={() => remove(p.id)}>
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            </div>
          ))}
        </div>
      )}
      <StudioNextStep
        steps={[
          { to: "/studio/review", label: "Review & Approve", hint: "Move drafts through the approval gate" },
          { to: "/studio/publishing", label: "Publishing", hint: "Schedule or publish approved posts" },
        ]}
      />
    </div>
  );
}
