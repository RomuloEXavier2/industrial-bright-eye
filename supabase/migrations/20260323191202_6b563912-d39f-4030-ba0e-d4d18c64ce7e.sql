
-- Create app_role enum
CREATE TYPE public.app_role AS ENUM ('admin', 'engineer', 'operator', 'owner');

-- Create user_roles table
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  role app_role NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- Security definer function to check roles
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role
  )
$$;

-- RLS for user_roles
CREATE POLICY "Users can view own roles" ON public.user_roles
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Admins can manage all roles" ON public.user_roles
  FOR ALL USING (public.has_role(auth.uid(), 'admin'));

-- Profiles table
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL UNIQUE,
  full_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view all profiles" ON public.profiles FOR SELECT USING (true);
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own profile" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Auto-create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (user_id, full_name)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email));
  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'operator');
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Fornecedores (Suppliers)
CREATE TABLE public.fornecedores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  contact_info TEXT,
  lead_time_days INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.fornecedores ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated users can view suppliers" ON public.fornecedores FOR SELECT TO authenticated USING (true);
CREATE POLICY "Engineers and admins can manage suppliers" ON public.fornecedores FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'engineer'));

-- Unidades de Produção (Machines)
CREATE TABLE public.unidades_producao (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('prensa', 'cnc', 'guilhotina')),
  status TEXT NOT NULL DEFAULT 'Stopped' CHECK (status IN ('Active', 'Stopped', 'Setup')),
  hourly_goal INTEGER NOT NULL DEFAULT 100,
  current_oe_target DECIMAL(5,2) NOT NULL DEFAULT 85.00,
  hourly_machine_cost DECIMAL(10,2) DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.unidades_producao ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated users can view machines" ON public.unidades_producao FOR SELECT TO authenticated USING (true);
CREATE POLICY "Engineers and admins can manage machines" ON public.unidades_producao FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'engineer'));

-- Catálogo de Peças (Parts Catalog)
CREATE TABLE public.catalogo_pecas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sku TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  standard_cycle_time_seconds INTEGER NOT NULL DEFAULT 60,
  material_cost DECIMAL(10,2) NOT NULL DEFAULT 0,
  supplier_id UUID REFERENCES public.fornecedores(id) ON DELETE SET NULL,
  unit_cost_calculated DECIMAL(10,2) DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.catalogo_pecas ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated users can view parts" ON public.catalogo_pecas FOR SELECT TO authenticated USING (true);
CREATE POLICY "Engineers and admins can manage parts" ON public.catalogo_pecas FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'engineer'));

-- Apontamentos (Production Records)
CREATE TABLE public.apontamentos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  machine_id UUID REFERENCES public.unidades_producao(id) ON DELETE CASCADE NOT NULL,
  part_id UUID REFERENCES public.catalogo_pecas(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  qty_ok INTEGER NOT NULL DEFAULT 0,
  qty_nok INTEGER NOT NULL DEFAULT 0,
  start_time TIMESTAMPTZ NOT NULL DEFAULT now(),
  end_time TIMESTAMPTZ,
  calculated_cycle_time_seconds DECIMAL(10,2),
  efficiency_percentage DECIMAL(5,2),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.apontamentos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated users can view apontamentos" ON public.apontamentos FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users can create apontamentos" ON public.apontamentos FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own apontamentos" ON public.apontamentos FOR UPDATE TO authenticated USING (auth.uid() = user_id);

-- Eventos de Parada (Downtime Events)
CREATE TABLE public.eventos_parada (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  machine_id UUID REFERENCES public.unidades_producao(id) ON DELETE CASCADE NOT NULL,
  reason TEXT NOT NULL CHECK (reason IN ('Breakdown', 'Material Lack', 'Setup', 'Other')),
  start_time TIMESTAMPTZ NOT NULL DEFAULT now(),
  end_time TIMESTAMPTZ,
  duration_minutes DECIMAL(10,2),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.eventos_parada ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated users can view downtime" ON public.eventos_parada FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can create downtime" ON public.eventos_parada FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update downtime" ON public.eventos_parada FOR UPDATE TO authenticated USING (true);

-- Updated_at trigger function
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_fornecedores_updated_at BEFORE UPDATE ON public.fornecedores FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_unidades_producao_updated_at BEFORE UPDATE ON public.unidades_producao FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_catalogo_pecas_updated_at BEFORE UPDATE ON public.catalogo_pecas FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Enable realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.unidades_producao;
ALTER PUBLICATION supabase_realtime ADD TABLE public.apontamentos;
ALTER PUBLICATION supabase_realtime ADD TABLE public.eventos_parada;
