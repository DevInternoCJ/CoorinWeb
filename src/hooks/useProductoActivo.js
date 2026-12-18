import { useCatalogStore } from "../contextGlobal/catalogStore";
import { useWalletProducts } from "../views/login/WalletProduct";

/**
 * Producto y cartera con los que trabaja una pantalla de Gespa: el producto elegido en el
 * encabezado (como cmbProductos en el legacy). Si no llega, se usa el primero del usuario.
 */
export const useProductoActivo = (idProductoElegido) => {
    const { walletProducts } = useWalletProducts();
    const productos = useCatalogStore((state) => state.productos);
    const idProducto = idProductoElegido || walletProducts?.[0]?.idProducto;
    const mismoProducto = (item) => String(item?.idProducto) === String(idProducto);
    const idCartera =
        walletProducts?.find?.(mismoProducto)?.idCartera ??
        productos.find(mismoProducto)?.idCartera ??
        walletProducts?.[0]?.idCartera;
    return { idProducto, idCartera };
};
