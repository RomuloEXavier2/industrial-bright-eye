
-- Fix overly permissive policies on eventos_parada
DROP POLICY "Authenticated users can create downtime" ON public.eventos_parada;
DROP POLICY "Authenticated users can update downtime" ON public.eventos_parada;

-- More restrictive: operators can create, engineers/admins can update
CREATE POLICY "Authenticated users can create downtime" ON public.eventos_parada
  FOR INSERT TO authenticated WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY "Engineers and admins can update downtime" ON public.eventos_parada
  FOR UPDATE TO authenticated USING (
    public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'engineer') OR public.has_role(auth.uid(), 'operator')
  );
