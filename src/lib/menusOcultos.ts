// Menus e submenus que o administrador desativou (Configurações → Menus).
// Desativar esconde o item e suspende obrigações/atalhos ligados a ele, sem apagar dados.

/** Menus que nunca podem ser ocultados (senão não haveria como reativar). */
export const MENUS_FIXOS = ["/settings"];

export const chaveGrupo = (valor: string) => `grupo:${valor}`;
export const chaveSub = (grupo: string, to: string) => `${grupo}>${to}`;

export function menuVisivel(ocultos: readonly string[] | Set<string>, chave: string) {
  if (MENUS_FIXOS.includes(chave)) return true;
  return ocultos instanceof Set ? !ocultos.has(chave) : !ocultos.includes(chave);
}

/** Submenu aparece só se o grupo e o próprio item estiverem ativos. */
export function subVisivel(ocultos: readonly string[] | Set<string>, grupo: string, to: string) {
  return menuVisivel(ocultos, chaveGrupo(grupo)) && menuVisivel(ocultos, chaveSub(grupo, to));
}

export function alternarMenu(ocultos: readonly string[], chave: string, ativo: boolean) {
  if (MENUS_FIXOS.includes(chave)) return ocultos.filter((c) => c !== chave);
  const sem = ocultos.filter((c) => c !== chave);
  return ativo ? sem : [...sem, chave];
}
