import { AccordionMenu, AccordionMenuItem } from "../AccordionMenu";
import { SidebarLink } from "../SidebarLink";
import { financeNavItems } from "../navigation-config";
import { useSidebarOpen } from "@/hooks/useSidebarOpen";
import { useMenusOcultos } from "@/hooks/useMenusOcultos";
import { chaveGrupo, menuVisivel, subVisivel } from "@/lib/menusOcultos";

export const FinanceNavigation = () => {
  const { showLabels } = useSidebarOpen();
  const { ocultos } = useMenusOcultos();

  return (
    <>
      {financeNavItems
        .filter((grupo) => menuVisivel(ocultos, chaveGrupo(grupo.value)))
        .map((grupo) => {
          const itens = grupo.items.filter((i) => subVisivel(ocultos, grupo.value, i.to));
          if (!itens.length) return null;
          if (!showLabels) {
            return itens.map((i) => (
              <SidebarLink key={i.to} to={i.to} icon={i.icon ?? grupo.icon} label={i.shortLabel ?? i.label} />
            ));
          }
          return (
            <AccordionMenu key={grupo.value} icon={grupo.icon} label={grupo.label} value={grupo.value}>
              {itens.map((i) => (
                <AccordionMenuItem key={i.to} to={i.to} label={i.label} />
              ))}
            </AccordionMenu>
          );
        })}
    </>
  );
};
