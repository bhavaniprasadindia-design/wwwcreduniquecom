import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

export interface StudioAuthState {
  user: User | null;
  isAdmin: boolean;
  loading: boolean;
}

/**
 * Client-side auth + admin-role check for the internal Studio.
 * Reads the current session and verifies the user has the `admin` role
 * in `user_roles` (the RLS-protected source of truth).
 */
export function useStudioAuth(): StudioAuthState {
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    const resolve = async (nextUser: User | null) => {
      if (!nextUser) {
        if (active) {
          setUser(null);
          setIsAdmin(false);
          setLoading(false);
        }
        return;
      }
      if (active) setUser(nextUser);
      try {
        const lookup = supabase
          .from("user_roles")
          .select("role")
          .eq("user_id", nextUser.id)
          .eq("role", "admin")
          .maybeSingle();
        // Hard timeout: a hanging request must not freeze the login screen.
        const data = await Promise.race([
          lookup.then((r) => r.data),
          new Promise<null>((_, reject) =>
            setTimeout(() => reject(new Error("role lookup timed out")), 8000),
          ),
        ]);
        if (active) setIsAdmin(Boolean(data));

      } catch {
        if (active) setIsAdmin(false);
      } finally {
        // Never leave the Studio stuck on its loading spinner: a failed or
        // slow role lookup must still resolve the auth state.
        if (active) setLoading(false);
      }
    };

    // Listen first, then read the existing session. The Supabase client holds
    // an internal auth lock while running onAuthStateChange callbacks, so any
    // supabase call made *synchronously inside* the callback can deadlock and
    // hang forever (the "stuck spinner" symptom). Defer out of the callback.
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      const nextUser = session?.user ?? null;
      setTimeout(() => {
        void resolve(nextUser);
      }, 0);
    });
    supabase.auth.getSession().then(({ data }) => resolve(data.session?.user ?? null));

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);


  return { user, isAdmin, loading };
}
