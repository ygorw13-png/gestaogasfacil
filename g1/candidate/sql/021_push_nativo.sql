-- 021 — Tokens de push nativo (app Android do entregador, Firebase Cloud Messaging).
-- CANDIDATO: não aplicar em produção sem autorização explícita (o banco do Cloud é compartilhado).
-- Aditivo: uma tabela nova; não altera pedidos, estoque, caixa nem acessos existentes.
CREATE TABLE IF NOT EXISTS public.push_tokens_nativos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  organization_id uuid NOT NULL DEFAULT public.get_my_org(),
  token text NOT NULL UNIQUE,
  plataforma text NOT NULL DEFAULT 'android' CHECK (plataforma IN ('android','ios')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS push_tokens_nativos_user_idx ON public.push_tokens_nativos (organization_id, user_id);

ALTER TABLE public.push_tokens_nativos ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.push_tokens_nativos FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.push_tokens_nativos TO authenticated;
GRANT ALL ON public.push_tokens_nativos TO service_role;

-- Cada usuário só enxerga e grava os próprios tokens, sempre na própria empresa.
CREATE POLICY push_tokens_nativos_select ON public.push_tokens_nativos
  FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY push_tokens_nativos_insert ON public.push_tokens_nativos
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid() AND organization_id = public.get_my_org());
CREATE POLICY push_tokens_nativos_update ON public.push_tokens_nativos
  FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid() AND organization_id = public.get_my_org());
CREATE POLICY push_tokens_nativos_delete ON public.push_tokens_nativos
  FOR DELETE TO authenticated USING (user_id = auth.uid());

CREATE TRIGGER push_tokens_nativos_updated_at
  BEFORE UPDATE ON public.push_tokens_nativos
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
