import { useMemo } from "react";
import dataSidebar from "../views/dashboard/sideBar/DataSidebar";
import { crearIndiceMenus } from "../views/dashboard/sideBar/indiceMenus";
import { filtrarSubMenus } from "../utils/permisosMenu";
import usePermisosMenu from "./usePermisosMenu";

/** Menús que el usuario puede abrir, en el orden de la barra lateral. */
const useIndiceMenus = () => {
    const permisos = usePermisosMenu();
    const llave = JSON.stringify(permisos);
    return useMemo(() => {
        const vigentes = JSON.parse(llave);
        return crearIndiceMenus(
            Object.values(dataSidebar).flat().map((seccion) => ({
                titulo: seccion.divider,
                subMenus: seccion.Menu.flatMap((menu) => filtrarSubMenus(menu.subMenus, vigentes)),
            })),
            vigentes,
        );
    }, [llave]);
};

export default useIndiceMenus;
