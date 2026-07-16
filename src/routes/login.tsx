import { useEffect, useState } from "react";
import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { Loader2, Lock } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useStudioAuth } from "@/lib/studio/use-studio-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

// Only allow same-origin relative paths as the post-login redirect target.
const safeNext = (next: string | undefined) =>
  next && next.startsWith("/") && !next.startsWith("//") ? next : null;

export const Route = createFileRoute("/login")({
  // Optional key (return {} when absent) so `search` stays optional for
  // existing navigations to /login elsewhere in the app.
  validateSearch: (s: Record<string, unknown>): { next?: string } =>
    typeof s.next === "string" ? { next: s.next } : {},
  head: () => ({
    meta: [
      { title: "Studio Login · CredUnique" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const navigate = useNavigate();
  const { next } = Route.useSearch();
  const { user, isAdmin, loading } = useStudioAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const target = safeNext(next);

  useEffect(() => {
    if (loading || !user) return;
    // A pending OAuth consent (or other same-origin destination) only needs a
    // session — send the signed-in user straight back to it.
    if (target) {
      void navigate({ href: target });
      return;
    }
    if (isAdmin) void navigate({ to: "/studio/creative", search: {} });
  }, [loading, user, isAdmin, target, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    setSubmitting(false);
    if (signInError) {
      setError(signInError.message);
      return;
    }
    if (target) {
      void navigate({ href: target });
      return;
    }
    void navigate({ to: "/studio/creative", search: {} });
  };


  const signedInNonAdmin = !loading && user && !isAdmin;

  return (
    <div
      className="flex min-h-screen items-center justify-center px-4"
      style={{ background: "var(--gradient-hero)" }}
    >
      <div className="w-full max-w-sm rounded-2xl border border-white/10 bg-card p-8 shadow-premium">

        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <Lock className="h-5 w-5" />
          </div>
          <h1 className="text-lg font-semibold text-foreground">CredUnique Studio</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Internal marketing engine — admin access only.
          </p>
        </div>

        {signedInNonAdmin ? (
          <div className="space-y-4 text-center">
            <p className="text-sm text-muted-foreground">
              You're signed in but don't have Studio access. Contact an administrator.
            </p>
            <Button
              variant="outline"
              className="w-full"
              onClick={async () => {
                await supabase.auth.signOut();
              }}
            >
              Sign out
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@credunique.com"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
              />
            </div>
            {error && <p className="text-sm text-destructive">{error}</p>}
            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Sign in
            </Button>
          </form>
        )}

        <div className="mt-6 text-center">
          <Link to="/" className="text-xs text-muted-foreground hover:text-foreground">
            ← Back to credunique.com
          </Link>
        </div>
      </div>
    </div>
  );
}
