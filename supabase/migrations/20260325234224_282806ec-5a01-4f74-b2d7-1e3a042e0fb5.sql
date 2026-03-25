
-- Allow authenticated users to insert their OWN role (fallback for client-side)
CREATE POLICY "Users can insert own role"
  ON public.user_roles
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Allow support role to manage all roles
CREATE POLICY "Support can manage all roles"
  ON public.user_roles
  FOR ALL
  TO authenticated
  USING (has_role(auth.uid(), 'support'::app_role));
