import { useEffect, useState } from "react";
import {
  createFileRoute,
  Outlet,
  useNavigate,
  Link,
} from "@tanstack/react-router";
import { Loader2, LogOut, Menu, ExternalLink } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useStudioAuth } from "@/lib/studio/use-studio-auth";
import { StudioSidebar } from "@/components/studio/StudioSidebar";
import { RasaPicker } from "@/components/studio/RasaPicker";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from "@/components/ui/sheet";
import { Toaster } from "@/components/ui/sonner";

export const Route = createFileRoute("/studio")({
  head: () => ({
    meta: [
      { title: "CredUnique Studio" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: StudioLayout,
});

function StudioLayout() {
  const navigate = useNavigate();
  const { user, isAdmin, loading } = useStudioAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!loading && (!user || !isAdmin)) {
      void navigate({ to: "/login" });
    }
  }, [loading, user, isAdmin, navigate]);

  if (loading || !user || !isAdmin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-background">
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-sidebar-border bg-sidebar lg:block">
        <div className="sticky top-0 h-screen">
          <StudioSidebar />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-border bg-card/80 px-4 backdrop-blur">
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="lg:hidden">
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-64 bg-sidebar p-0">
              <SheetTitle className="sr-only">Studio navigation</SheetTitle>
              <StudioSidebar onNavigate={() => setMobileOpen(false)} />
            </SheetContent>
          </Sheet>

          <div className="flex-1" />

          <RasaPicker />

          <Link
            to="/"
            className="hidden items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground sm:flex"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            View site
          </Link>
          <span className="hidden text-xs text-muted-foreground md:inline">
            {user.email}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={async () => {
              await supabase.auth.signOut();
              void navigate({ to: "/login" });
            }}
          >
            <LogOut className="mr-1.5 h-3.5 w-3.5" />
            Sign out
          </Button>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto w-full max-w-7xl">
            <Outlet />
          </div>
        </main>
      </div>

      <Toaster position="top-right" richColors />
    </div>
  );
}
