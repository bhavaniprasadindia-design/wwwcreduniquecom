CREATE TABLE public.studio_lessons_learned (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  rule_text TEXT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT true,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.studio_lessons_learned TO authenticated;
GRANT ALL ON public.studio_lessons_learned TO service_role;

ALTER TABLE public.studio_lessons_learned ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can view lessons"
  ON public.studio_lessons_learned FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can insert lessons"
  ON public.studio_lessons_learned FOR INSERT
  TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update lessons"
  ON public.studio_lessons_learned FOR UPDATE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete lessons"
  ON public.studio_lessons_learned FOR DELETE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER studio_lessons_learned_set_updated_at
  BEFORE UPDATE ON public.studio_lessons_learned
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX studio_lessons_learned_active_idx
  ON public.studio_lessons_learned (active, created_at DESC);