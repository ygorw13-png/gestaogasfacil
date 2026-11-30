
import { SidebarLink } from "../SidebarLink";
import { useMenusOcultos } from "@/hooks/useMenusOcultos";
import { menuVisivel } from "@/lib/menusOcultos";
import { mainNavItems } from "../navigation-config";

export const MainNavigation = () => {
  const { ocultos } = useMenusOcultos();
  return (
    <>
      {mainNavItems.filter((item) => menuVisivel(ocultos, item.to)).map((item) => (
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
