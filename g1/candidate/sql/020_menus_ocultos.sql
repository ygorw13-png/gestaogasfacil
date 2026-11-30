-- 020 — Menus ocultos por loja: o administrador escolhe quais menus/submenus aparecem no menu lateral.
-- Aditivo: só uma coluna com padrão vazio (nada oculto). Não remove telas nem muda permissões;
-- a gravação continua restrita ao administrador pelas políticas já existentes de configuracoes_sistema.
ALTER TABLE public.configuracoes_sistema
  ADD COLUMN IF NOT EXISTS menus_ocultos text[] NOT NULL DEFAULT '{}';
COMMENT ON COLUMN public.configuracoes_sistema.menus_ocultos IS
  'Chaves de menus/submenus ocultos no menu lateral (ver src/lib/menusOcultos.ts). Só visual: não bloqueia a tela.';
