CREATE TABLE public.outbreaks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  location TEXT,
  description TEXT NOT NULL,
  date_reported DATE NOT NULL DEFAULT CURRENT_DATE,
  source_url TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT ON public.outbreaks TO authenticated;
GRANT ALL ON public.outbreaks TO service_role;

ALTER TABLE public.outbreaks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated can read outbreaks" ON public.outbreaks
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "Admins can insert outbreaks" ON public.outbreaks
  FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update outbreaks" ON public.outbreaks
  FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete outbreaks" ON public.outbreaks
  FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER update_outbreaks_updated_at BEFORE UPDATE ON public.outbreaks
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();