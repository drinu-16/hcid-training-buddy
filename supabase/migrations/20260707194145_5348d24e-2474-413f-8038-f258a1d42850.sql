
CREATE TYPE public.resource_type AS ENUM ('video', 'document', 'pdf', 'image', 'link');

CREATE TABLE public.training_resources (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  uploaded_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  module_id UUID REFERENCES public.training_modules(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  description TEXT,
  resource_type public.resource_type NOT NULL,
  url TEXT NOT NULL,
  storage_path TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.training_resources TO authenticated;
GRANT ALL ON public.training_resources TO service_role;

ALTER TABLE public.training_resources ENABLE ROW LEVEL SECURITY;

CREATE POLICY "resources readable to authenticated" ON public.training_resources
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "resources insert own" ON public.training_resources
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = uploaded_by);
CREATE POLICY "resources update own" ON public.training_resources
  FOR UPDATE TO authenticated USING (auth.uid() = uploaded_by) WITH CHECK (auth.uid() = uploaded_by);
CREATE POLICY "resources delete own" ON public.training_resources
  FOR DELETE TO authenticated USING (auth.uid() = uploaded_by);

CREATE TRIGGER update_training_resources_updated_at
  BEFORE UPDATE ON public.training_resources
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
