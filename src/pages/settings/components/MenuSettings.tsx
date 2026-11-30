import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/auth";
import { chaveMenusOcultos, useMenusOcultos } from "@/hooks/useMenusOcultos";
import { MENUS_FIXOS, alternarMenu, chaveGrupo, chaveSub, menuVisivel } from "@/lib/menusOcultos";
import {
  adminNavItems, financeNavItems, inventoryNavItems, mainNavItems, ordersNavItems,
} from "@/components/layout/sidebar/navigation-config";

type Linha = { chave: string; label: string; subs?: { chave: string; label: string }[] };

const LINHAS: Linha[] = [
  ...[...ordersNavItems, ...financeNavItems].map((g) => ({
    chave: chaveGrupo(g.value),
    label: g.label,
    subs: g.items.map((i) => ({ chave: chaveSub(g.value, i.to), label: i.label })),
  })),
  ...[...mainNavItems, ...inventoryNavItems, ...adminNavItems]
    .filter((i) => !MENUS_FIXOS.includes(i.to))
    .map((i) => ({ chave: i.to, label: i.label })),
];

export function MenuSettings() {
  const { user, organization } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const { ocultos, isLoading, erro } = useMenusOcultos();
  const chave = chaveMenusOcultos(organization?.id);

  const salvar = useMutation({
    mutationFn: async (novos: string[]) => {
      const tabela = () => (supabase as any).from("configuracoes_sistema");
      const { data: atual, error: e1 } = await tabela()
        .select("id").eq("organization_id", organization!.id).maybeSingle();
      if (e1) throw e1;
      const campos = { menus_ocultos: novos, atualizado_por: user?.id, atualizado_em: new Date().toISOString() };
      const { error } = atual?.id
        ? await tabela().update(campos).eq("id", atual.id)
        : await tabela().insert([{ ...campos, organization_id: organization!.id, nome_empresa: organization!.name }]);
      if (error) throw error;
      return novos;
    },
    onMutate: async (novos) => {
      await qc.cancelQueries({ queryKey: chave });
      const antes = qc.getQueryData<string[]>(chave);
      qc.setQueryData(chave, novos);
      return { antes };
    },
    onError: (_e, _n, ctx) => {
      qc.setQueryData(chave, ctx?.antes ?? []);
      toast({ title: "Não foi possível salvar", description: "A escolha dos menus não foi alterada.", variant: "destructive" });
    },
    onSettled: () => qc.invalidateQueries({ queryKey: chave }),
  });

  const bloqueado = isLoading || !!erro || salvar.isPending || !organization?.id;
  const mudar = (c: string, ativo: boolean) => salvar.mutate(alternarMenu(ocultos, c, ativo));

  const Item = ({ c, label, desativado }: { c: string; label: string; desativado?: boolean }) => (
    <div className="flex items-center justify-between gap-4 py-2">
      <Label htmlFor={`menu-${c}`} className="font-normal">{label}</Label>
      <Switch
        id={`menu-${c}`}
        checked={menuVisivel(ocultos, c)}
        disabled={bloqueado || desativado}
        onCheckedChange={(v) => mudar(c, v)}
      />
    </div>
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>Menus</CardTitle>
        <CardDescription>
          Escolha o que aparece no menu lateral da sua loja. Desativar não apaga nada: o item fica
          invisível e também deixa de exigir tarefas ou lançamentos ligados a ele em outras telas.
          Registros antigos continuam no histórico. Vale para todos os usuários da loja.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-1">
        {erro && (
          <p className="text-sm text-destructive pb-2">
            Não foi possível carregar a escolha dos menus. Tente novamente mais tarde.
          </p>
        )}
        {LINHAS.map((l) => (
          <div key={l.chave} className="border-b last:border-b-0">
            <div className={l.subs ? "font-medium" : undefined}>
              <Item c={l.chave} label={l.label} />
            </div>
            {l.subs && (
              <div className="pl-6 pb-2">
                {l.subs.map((s) => (
                  <Item key={s.chave} c={s.chave} label={s.label} desativado={!menuVisivel(ocultos, l.chave)} />
                ))}
              </div>
            )}
          </div>
        ))}
        <p className="pt-3 text-xs text-muted-foreground">
          "Configurações" fica sempre visível. O menu do aplicativo do entregador não muda.
        </p>
      </CardContent>
    </Card>
  );
}
