import { describe, expect, it } from "vitest";
import { alternarMenu, chaveGrupo, chaveSub, menuVisivel, subVisivel } from "./menusOcultos";

describe("menus ocultos", () => {
  it("menu desativado fica invisível e volta ao reativar", () => {
    const off = alternarMenu([], "/routes", false);
    expect(menuVisivel(off, "/routes")).toBe(false);
    expect(menuVisivel(off, "/inventory")).toBe(true);
    expect(menuVisivel(alternarMenu(off, "/routes", true), "/routes")).toBe(true);
  });

  it("Configurações nunca pode ser ocultada", () => {
    const off = alternarMenu([], "/settings", false);
    expect(off).toEqual([]);
    expect(menuVisivel(["/settings"], "/settings")).toBe(true);
  });

  it("grupo desativado esconde os submenus sem apagar a escolha deles", () => {
    const off = [chaveGrupo("entrance")];
    expect(subVisivel(off, "entrance", "/orders")).toBe(false);
    expect(subVisivel([], "entrance", "/orders")).toBe(true);
    expect(subVisivel([chaveSub("entrance", "/orders")], "entrance", "/orders")).toBe(false);
    expect(subVisivel([chaveSub("entrance", "/orders")], "entrance", "/entrance")).toBe(true);
  });
});
