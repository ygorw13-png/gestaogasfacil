import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/auth";

export const chaveMenusOcultos = (orgId?: string) => ["menus-ocultos", orgId];

/** Chaves dos menus que o administrador desativou para a loja. Vazio enquanto carrega ou se falhar. */
export function useMenusOcultos() {
  const { organization } = useAuth();
  const query = useQuery({
    queryKey: chaveMenusOcultos(organization?.id),
    enabled: !!organization?.id,
    staleTime: 5 * 60 * 1000,
    queryFn: async (): Promise<string[]> => {
      const { data, error } = await (supabase as any)
        .from("configuracoes_sistema")
        .select("menus_ocultos")
        .eq("organization_id", organization!.id)
        .maybeSingle();
      if (error) throw error;
      return (data?.menus_ocultos as string[] | null) ?? [];
    },
  });
  return { ocultos: query.data ?? [], isLoading: query.isLoading, erro: query.error };
}
