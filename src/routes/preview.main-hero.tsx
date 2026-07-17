import { createFileRoute } from "@tanstack/react-router";
import { MainHero } from "@/components/home/MainHero";

export const Route = createFileRoute("/preview/main-hero")({
  head: () => ({
    meta: [
      { title: "Preview · Main Hero — CredUnique" },
      { name: "description", content: "Internal preview of the new Main Hero component." },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: PreviewMainHero,
});

function PreviewMainHero() {
  return (
    <main>
      <MainHero />
      <div className="mx-auto max-w-4xl px-4 py-10 text-sm text-muted-foreground">
        <p>
          Internal preview only. This component is not yet wired into the live homepage
          (<code>src/routes/index.tsx</code>). Phase 3 will insert it above the existing Hero.
        </p>
      </div>
    </main>
  );
}
