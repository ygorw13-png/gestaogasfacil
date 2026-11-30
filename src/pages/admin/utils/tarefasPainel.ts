import { menuVisivel, subVisivel } from "@/lib/menusOcultos";

export type ConferenciaPainel = {
  estoque_ok: boolean;
  caixa_ok: boolean;
  rotas_ok: boolean;
} | null | undefined;

export type TarefaPainel = {
  id: "estoque" | "caixa" | "rotas";
  done: boolean;
  label: string;
};

/** Só módulos ativos podem aparecer como tarefa pendente no Painel do Dia. */
export function tarefasPainel(ocultos: readonly string[], conferencia: ConferenciaPainel): TarefaPainel[] {
  const tarefas: TarefaPainel[] = [];
  if (menuVisivel(ocultos, "/inventory")) {
    tarefas.push({ id: "estoque", done: !!conferencia?.estoque_ok, label: "Conferir estoque" });
  }
  if (subVisivel(ocultos, "entrance", "/entrance")) {
    tarefas.push({ id: "caixa", done: !!conferencia?.caixa_ok, label: "Conferir caixa de ontem" });
  }
  if (menuVisivel(ocultos, "/routes")) {
    tarefas.push({ id: "rotas", done: !!conferencia?.rotas_ok, label: "Definir rotas do dia" });
  }
  return tarefas;
}
