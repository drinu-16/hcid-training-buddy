
DROP POLICY "bookings visible to authenticated" ON public.bookings;
CREATE POLICY "bookings own select" ON public.bookings FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP POLICY "resources readable to authenticated" ON public.training_resources;
CREATE POLICY "resources own select" ON public.training_resources FOR SELECT TO authenticated USING (auth.uid() = uploaded_by);
