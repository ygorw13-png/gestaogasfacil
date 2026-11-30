
import { SidebarLink } from "../SidebarLink";
import { useMenusOcultos } from "@/hooks/useMenusOcultos";
import { menuVisivel } from "@/lib/menusOcultos";
import { adminNavItems } from "../navigation-config";

export const AdminNavigation = () => {
  const { ocultos } = useMenusOcultos();
  return (
    <>
      {adminNavItems.filter((item) => menuVisivel(ocultos, item.to)).map((item) => (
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
