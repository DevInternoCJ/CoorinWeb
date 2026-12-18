import { useCatalogStore } from "../contextGlobal/catalogStore";

const readField = (value, ...keys) => {
  for (const key of keys) {
    if (value?.[key] !== undefined && value?.[key] !== null) return value[key];
  }
  return undefined;
};

const localIsoDate = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export const minimumInformationDate = (walletId, today = new Date()) => {
  if (Number(walletId) === 1) return "2016-01-01";
  const oneYearAgo = new Date(today);
  oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);
  oneYearAgo.setDate(1);
  return localIsoDate(oneYearAgo);
};

export const getExecutiveConsultations = (payload) => {
  const data = payload?.data ?? payload;
  const consultations = readField(data, "consultas", "Consultas");
  return Array.isArray(consultations)
    ? consultations.map((item) => ({
        ...item,
        idConsulta: readField(item, "idConsulta", "IdConsulta"),
        nombreConsulta: readField(item, "nombreConsulta", "NombreConsulta"),
        idCartera: readField(item, "idCartera", "IdCartera"),
        idProducto: readField(item, "idProducto", "IdProducto"),
      }))
    : [];
};

// Igual que el legacy (CambiaCartera): consultas de la cartera o de cualquiera de sus productos.
export const filterExecutiveConsultations = (payload, { walletId } = {}) => {
  const walletProducts = new Set(
    useCatalogStore
      .getState()
      .productos.filter((product) => String(product.idCartera ?? "") === String(walletId ?? ""))
      .map((product) => String(product.idProducto)),
  );
  return getExecutiveConsultations(payload).filter((item) => {
    if (walletId == null) return true;
    const itemWallet = readField(item, "idCartera", "IdCartera");
    const itemProduct = readField(item, "idProducto", "IdProducto");
    return String(itemWallet) === String(walletId) || walletProducts.has(String(itemProduct));
  });
};

export const getConsultationWalletOptions = (payload) => {
  const wallets = new Map();
  getExecutiveConsultations(payload).forEach((item) => {
    const id = readField(item, "idCartera", "IdCartera");
    if (id == null || wallets.has(String(id))) return;
    const name = readField(item, "NombreCartera", "nombreCartera");
    wallets.set(String(id), { id, nombre: name || `Cartera ${id}` });
  });
  return Array.from(wallets.values());
};
