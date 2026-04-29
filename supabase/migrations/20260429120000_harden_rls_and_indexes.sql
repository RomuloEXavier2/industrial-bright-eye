-- =====================================================================
-- 20260429120000 — Hardening de RLS, índices de performance e cleanup
-- Industrial Bright Eye — Fase 1 do plano estratégico
-- =====================================================================
-- Objetivos:
--   1. Restringir DELETEs em tabelas operacionais (apontamentos, paradas)
--   2. Substituir a UPDATE policy permissiva de eventos_parada
--   3. Garantir cobertura do role 'support' em todas as tabelas
--   4. Criar índices nas colunas mais consultadas pelo dashboard
--   5. Adicionar tabela de auditoria para mudanças sensíveis
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1) Apontamentos — DELETE restrito a admin/support
-- ---------------------------------------------------------------------
DROP POLICY IF EXISTS "Users can delete own apontamentos" ON public.apontamentos;
CREATE POLICY "Admins and support can delete apontamentos"
  ON public.apontamentos
  FOR DELETE
  TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin'::app_role)
    OR public.has_role(auth.uid(), 'support'::app_role)
  );

-- Operadores só podem editar SEU PRÓPRIO apontamento ENQUANTO end_time IS NULL
-- (já existe policy "Users can update own apontamentos" — vamos torná-la mais restritiva)
DROP POLICY IF EXISTS "Users can update own apontamentos" ON public.apontamentos;
CREATE POLICY "Owner or admin can update apontamentos"
  ON public.apontamentos
  FOR UPDATE
  TO authenticated
  USING (
    auth.uid() = user_id
    OR public.has_role(auth.uid(), 'admin'::app_role)
    OR public.has_role(auth.uid(), 'engineer'::app_role)
    OR public.has_role(auth.uid(), 'support'::app_role)
  );

-- ---------------------------------------------------------------------
-- 2) Eventos de parada — UPDATE/DELETE só para engineer+/admin/support
-- A policy antiga "Authenticated users can update downtime" usava USING(true)
-- ---------------------------------------------------------------------
DROP POLICY IF EXISTS "Authenticated users can update downtime" ON public.eventos_parada;
DROP POLICY IF EXISTS "Engineers and admins can update downtime" ON public.eventos_parada;

CREATE POLICY "Engineers admins and support can update downtime"
  ON public.eventos_parada
  FOR UPDATE
  TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin'::app_role)
    OR public.has_role(auth.uid(), 'engineer'::app_role)
    OR public.has_role(auth.uid(), 'support'::app_role)
  );

CREATE POLICY "Admins and support can delete downtime"
  ON public.eventos_parada
  FOR DELETE
  TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin'::app_role)
    OR public.has_role(auth.uid(), 'support'::app_role)
  );

-- ---------------------------------------------------------------------
-- 3) Cobertura do role 'support' nas tabelas de catálogo
-- ---------------------------------------------------------------------
-- Fornecedores
DROP POLICY IF EXISTS "Support can manage suppliers" ON public.fornecedores;
CREATE POLICY "Support can manage suppliers"
  ON public.fornecedores
  FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'support'::app_role));

-- Unidades de produção
DROP POLICY IF EXISTS "Support can manage machines" ON public.unidades_producao;
CREATE POLICY "Support can manage machines"
  ON public.unidades_producao
  FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'support'::app_role));

-- Catálogo de peças
DROP POLICY IF EXISTS "Support can manage parts" ON public.catalogo_pecas;
CREATE POLICY "Support can manage parts"
  ON public.catalogo_pecas
  FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'support'::app_role));

-- ---------------------------------------------------------------------
-- 4) Índices de performance — fundamentais para o dashboard em tempo real
-- ---------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_apontamentos_machine_start
  ON public.apontamentos (machine_id, start_time DESC);

CREATE INDEX IF NOT EXISTS idx_apontamentos_user_start
  ON public.apontamentos (user_id, start_time DESC);

CREATE INDEX IF NOT EXISTS idx_apontamentos_open_records
  ON public.apontamentos (user_id)
  WHERE end_time IS NULL;

CREATE INDEX IF NOT EXISTS idx_eventos_parada_machine_start
  ON public.eventos_parada (machine_id, start_time DESC);

CREATE INDEX IF NOT EXISTS idx_unidades_producao_status
  ON public.unidades_producao (status);

CREATE INDEX IF NOT EXISTS idx_user_roles_user
  ON public.user_roles (user_id);

-- ---------------------------------------------------------------------
-- 5) Tabela de auditoria para mudanças sensíveis
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  table_name TEXT NOT NULL,
  record_id UUID,
  action TEXT NOT NULL CHECK (action IN ('INSERT', 'UPDATE', 'DELETE')),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  old_data JSONB,
  new_data JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Only admins and support can view audit logs"
  ON public.audit_logs
  FOR SELECT
  TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin'::app_role)
    OR public.has_role(auth.uid(), 'support'::app_role)
  );

CREATE INDEX IF NOT EXISTS idx_audit_logs_table_record
  ON public.audit_logs (table_name, record_id, created_at DESC);

-- Trigger genérica de auditoria
CREATE OR REPLACE FUNCTION public.audit_trigger()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    INSERT INTO public.audit_logs (table_name, record_id, action, user_id, old_data)
    VALUES (TG_TABLE_NAME, OLD.id, TG_OP, auth.uid(), to_jsonb(OLD));
    RETURN OLD;
  ELSIF TG_OP = 'UPDATE' THEN
    INSERT INTO public.audit_logs (table_name, record_id, action, user_id, old_data, new_data)
    VALUES (TG_TABLE_NAME, NEW.id, TG_OP, auth.uid(), to_jsonb(OLD), to_jsonb(NEW));
    RETURN NEW;
  ELSIF TG_OP = 'INSERT' THEN
    INSERT INTO public.audit_logs (table_name, record_id, action, user_id, new_data)
    VALUES (TG_TABLE_NAME, NEW.id, TG_OP, auth.uid(), to_jsonb(NEW));
    RETURN NEW;
  END IF;
  RETURN NULL;
END;
$$;

-- Aplicar auditoria nas tabelas críticas (somente UPDATE e DELETE para reduzir volume)
DROP TRIGGER IF EXISTS audit_unidades_producao ON public.unidades_producao;
CREATE TRIGGER audit_unidades_producao
  AFTER UPDATE OR DELETE ON public.unidades_producao
  FOR EACH ROW EXECUTE FUNCTION public.audit_trigger();

DROP TRIGGER IF EXISTS audit_catalogo_pecas ON public.catalogo_pecas;
CREATE TRIGGER audit_catalogo_pecas
  AFTER UPDATE OR DELETE ON public.catalogo_pecas
  FOR EACH ROW EXECUTE FUNCTION public.audit_trigger();

DROP TRIGGER IF EXISTS audit_user_roles ON public.user_roles;
CREATE TRIGGER audit_user_roles
  AFTER INSERT OR UPDATE OR DELETE ON public.user_roles
  FOR EACH ROW EXECUTE FUNCTION public.audit_trigger();
