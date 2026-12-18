import React from "react";

/**
 * Componente para descargar archivos Excel desde un blob.
 * @param {Blob} blob - El blob del archivo Excel.
 * @param {string} fileName - El nombre del archivo a descargar.
 * @param {Function} onDownloadComplete - Se llama tras iniciar la descarga para liberar el blob.
 */
const ExcelDownloader = ({ blob, fileName = "historico_individual.xlsx", onDownloadComplete }) => {
  const onCompleteRef = React.useRef(onDownloadComplete);
  onCompleteRef.current = onDownloadComplete;

  React.useEffect(() => {
    if (!blob) return undefined;
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", fileName);
    document.body.appendChild(link);
    link.click();
    link.remove();
    // Revocar de inmediato puede cancelar la descarga en Firefox/Safari.
    window.setTimeout(() => window.URL.revokeObjectURL(url), 1000);
    onCompleteRef.current?.();
    return undefined;
  }, [blob, fileName]);

  return null; // No renderiza nada, solo descarga
};

export default ExcelDownloader;
