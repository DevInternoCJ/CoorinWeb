import { useCatalogStore } from "../contextGlobal/catalogStore";
import { useComplementoStore } from "../contextGlobal/complementoStore";
import { useUserStore } from "../contextGlobal/userStore";
import { obtenerPermisosMenu } from "../utils/permisosMenu";

const usePermisosMenu = () => {
    const user = useUserStore((state) => state.user);
    const habilitadoPara = useComplementoStore((state) => state.habilitadoPara);
    const carteraConComplemento = useCatalogStore((state) =>
        state.carteras.some((item) => String(item.idCartera) === String(user?.idCartera ?? "")
            && (item.complemento ?? item.Complemento) === true));

    return obtenerPermisosMenu(user, {
        carteraConComplemento,
        complementoHabilitado: habilitadoPara !== null && habilitadoPara === String(user?.idEjecutivo ?? ""),
    });
};

export default usePermisosMenu;
