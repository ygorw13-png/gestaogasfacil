
import { inventoryNavItems } from "../navigation-config";
import { SidebarLink } from "../SidebarLink";
import { useMenusOcultos } from "@/hooks/useMenusOcultos";
import { menuVisivel } from "@/lib/menusOcultos";

export const InventoryNavigation = () => {
  const { ocultos } = useMenusOcultos();
  return (
    <>
      {inventoryNavItems.filter((item) => menuVisivel(ocultos, item.to)).map((item) => (
        <SidebarLink 
          key={item.to}
          to={item.to} 
          icon={item.icon} 
          label={item.label} 
          aria-label={item.ariaLabel}
        />
      ))}
    </>
  );
};
