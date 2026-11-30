import { describe, expect, it } from "vitest";
import { chaveGrupo, chaveSub } from "@/lib/menusOcultos";
import { tarefasPainel } from "./tarefasPainel";

describe("tarefas do Painel do Dia", () => {
  it("menus desativados não geram obrigação de conferência ou lançamento", () => {
    const ocultos = ["/inventory", "/routes", chaveSub("entrance", "/entrance")];
    expect(tarefasPainel(ocultos, null)).toEqual([]);
    expect(tarefasPainel(ocultos, null).filter((t) => !t.done)).toHaveLength(0);
  });

  it("desativar o grupo Portaria também remove a tarefa de caixa", () => {
    const tarefas = tarefasPainel([chaveGrupo("entrance")], null);
    expect(tarefas.map((t) => t.id)).toEqual(["estoque", "rotas"]);
  });

  it("reativar Rotas restaura somente sua tarefa", () => {
    const tarefas = tarefasPainel(["/inventory", chaveSub("entrance", "/entrance")], null);
    expect(tarefas.map((t) => t.id)).toEqual(["rotas"]);
    expect(tarefas[0].done).toBe(false);
  });
});
