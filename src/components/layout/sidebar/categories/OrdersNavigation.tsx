
import { useState } from "react";
import { useLocation } from "react-router-dom";
import { AccordionMenu, AccordionMenuItem } from "../AccordionMenu";
import { ordersNavItems } from "../navigation-config";
import { useLateOrdersCount } from "@/hooks/useLateOrdersCount";
import { useMenusOcultos } from "@/hooks/useMenusOcultos";
import { chaveGrupo, menuVisivel, subVisivel } from "@/lib/menusOcultos";

export const OrdersNavigation = () => {
  const { pathname } = useLocation();
  const lateCount = useLateOrdersCount();
  const { ocultos } = useMenusOcultos();

  // Mantém aberto o grupo que contém a rota atual
  const activeSection = ordersNavItems.find((section) =>
    section.items.some((item) => pathname.startsWith(item.to))
  )?.value;

  const [accordionValue, setAccordionValue] = useState<string | undefined>(activeSection);

  return (
    <>
      {ordersNavItems
        .filter((section) => menuVisivel(ocultos, chaveGrupo(section.value)))
        .filter((section) => section.items.some((item) => subVisivel(ocultos, section.value, item.to)))
        .map((section) => (
        <AccordionMenu 
          key={section.value}
          icon={section.icon} 
          label={section.label} 
          value={section.value}
          badge={lateCount}
          accordionValue={accordionValue ?? activeSection} 
          onValueChange={(value) => setAccordionValue(value)}
        >
          {section.items.filter((item) => subVisivel(ocultos, section.value, item.to)).map((item) => (
            <AccordionMenuItem 
              key={item.to}
              to={item.to} 
              label={item.label} 
              isEnd={item.isEnd} 
              badge={item.to === "/orders" ? lateCount : undefined}
            />
          ))}
        </AccordionMenu>
      ))}
    </>
  );
};
