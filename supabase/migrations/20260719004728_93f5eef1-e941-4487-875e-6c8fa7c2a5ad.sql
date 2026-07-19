
CREATE TABLE public.studio_custom_topics (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  product_line TEXT NOT NULL,
  topic TEXT NOT NULL,
  created_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (product_line, topic)
);

CREATE INDEX studio_custom_topics_product_idx ON public.studio_custom_topics (product_line, created_at DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.studio_custom_topics TO authenticated;
GRANT ALL ON public.studio_custom_topics TO service_role;

ALTER TABLE public.studio_custom_topics ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view all custom topics"
  ON public.studio_custom_topics FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Users can add their own custom topics"
  ON public.studio_custom_topics FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = created_by);

CREATE POLICY "Users can delete their own custom topics"
  ON public.studio_custom_topics FOR DELETE
  TO authenticated
  USING (auth.uid() = created_by);
