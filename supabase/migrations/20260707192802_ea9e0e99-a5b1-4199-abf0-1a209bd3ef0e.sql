
-- updated_at helper
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$ LANGUAGE plpgsql SET search_path = public;

-- PROFILES
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT,
  id_number TEXT,
  role_title TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own profile select" ON public.profiles FOR SELECT TO authenticated USING (auth.uid() = id);
CREATE POLICY "own profile insert" ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);
CREATE POLICY "own profile update" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
CREATE TRIGGER trg_profiles_updated BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Auto-create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'full_name', ''));
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- TRAINING MODULES
CREATE TABLE public.training_modules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT,
  order_index INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.training_modules TO authenticated;
GRANT ALL ON public.training_modules TO service_role;
ALTER TABLE public.training_modules ENABLE ROW LEVEL SECURITY;
CREATE POLICY "modules readable" ON public.training_modules FOR SELECT TO authenticated USING (true);

-- TRAINING RECORDS
CREATE TYPE public.training_status AS ENUM ('not_started','in_progress','completed');
CREATE TABLE public.training_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  module_id UUID NOT NULL REFERENCES public.training_modules(id) ON DELETE CASCADE,
  status public.training_status NOT NULL DEFAULT 'not_started',
  completed_at TIMESTAMPTZ,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, module_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.training_records TO authenticated;
GRANT ALL ON public.training_records TO service_role;
ALTER TABLE public.training_records ENABLE ROW LEVEL SECURITY;
CREATE POLICY "records own select" ON public.training_records FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "records own insert" ON public.training_records FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "records own update" ON public.training_records FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "records own delete" ON public.training_records FOR DELETE TO authenticated USING (auth.uid() = user_id);
CREATE TRIGGER trg_records_updated BEFORE UPDATE ON public.training_records FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- TRAINING SLOTS
CREATE TABLE public.training_slots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  module_id UUID NOT NULL REFERENCES public.training_modules(id) ON DELETE CASCADE,
  starts_at TIMESTAMPTZ NOT NULL,
  duration_minutes INT NOT NULL DEFAULT 90,
  location TEXT NOT NULL DEFAULT 'Simulation Lab',
  capacity INT NOT NULL DEFAULT 8,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.training_slots TO authenticated;
GRANT ALL ON public.training_slots TO service_role;
ALTER TABLE public.training_slots ENABLE ROW LEVEL SECURITY;
CREATE POLICY "slots readable" ON public.training_slots FOR SELECT TO authenticated USING (true);

-- BOOKINGS
CREATE TABLE public.bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  slot_id UUID NOT NULL REFERENCES public.training_slots(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, slot_id)
);
GRANT SELECT, INSERT, DELETE ON public.bookings TO authenticated;
GRANT ALL ON public.bookings TO service_role;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
-- Users can see their own bookings, plus aggregate counts for any slot (we allow seeing all rows for counting; no PII beyond user_id)
CREATE POLICY "bookings visible to authenticated" ON public.bookings FOR SELECT TO authenticated USING (true);
CREATE POLICY "bookings own insert" ON public.bookings FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "bookings own delete" ON public.bookings FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- SEED MODULES
INSERT INTO public.training_modules (code, name, description, order_index) VALUES
  ('PPE',   'PPE Donning & Doffing', 'Correct sequence for donning and doffing personal protective equipment for HCID care.', 1),
  ('ISO',   'Isolation Procedures',  'Establishing and maintaining isolation rooms and cohorting suspected HCID patients.', 2),
  ('VHF',   'Ebola / VHF Awareness', 'Recognising, triaging, and managing viral haemorrhagic fever presentations.', 3),
  ('RESP',  'Respiratory HCID',      'Airborne HCID (e.g. Nipah, MERS-CoV, avian influenza) infection prevention.', 4),
  ('WASTE', 'Waste Handling',        'Safe categorisation, packaging, and disposal of Category A infectious waste.', 5),
  ('TRANS', 'Patient Transfer',      'Safe intra- and inter-facility transfer of confirmed HCID patients.', 6);

-- SEED SLOTS (next 30 days, one per module every few days)
INSERT INTO public.training_slots (module_id, starts_at, location, capacity)
SELECT m.id,
       (now()::date + (m.order_index * 3 || ' days')::interval + time '09:00')::timestamptz,
       'Simulation Lab A', 8
FROM public.training_modules m;

INSERT INTO public.training_slots (module_id, starts_at, location, capacity)
SELECT m.id,
       (now()::date + ((m.order_index * 3) + 10 || ' days')::interval + time '14:00')::timestamptz,
       'Simulation Lab B', 6
FROM public.training_modules m;
