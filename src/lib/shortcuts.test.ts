import { describe, expect, it } from "vitest";
import { chaveGrupo, chaveSub } from "./menusOcultos";
import { atalhoVisivel, SHORTCUTS } from "./shortcuts";

const atalho = (key: string) => SHORTCUTS.find((s) => s.key === key)!;

describe("atalhos de menus desativados", () => {
  it("F3 não pede lançamento de despesa quando Despesas ou Financeiro está desativado", () => {
    expect(atalhoVisivel([chaveSub("financeiro", "/finance/expenses")], atalho("F3"))).toBe(false);
    expect(atalhoVisivel([chaveGrupo("financeiro")], atalho("F3"))).toBe(false);
    expect(atalhoVisivel([], atalho("F3"))).toBe(true);
  });

  it("atalhos de Estoque e Pedidos respeitam seus menus", () => {
    expect(atalhoVisivel(["/inventory"], atalho("F6"))).toBe(false);
    expect(atalhoVisivel([chaveSub("entrance", "/orders")], atalho("F2"))).toBe(false);
  });

  it("a ajuda continua disponível", () => {
    expect(atalhoVisivel(["/inventory", chaveGrupo("financeiro")], atalho("F8"))).toBe(true);
  });
});
