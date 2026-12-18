import React, { useState, useCallback } from "react";
import ReusableModal from "../../../../../components/Modal/GlobalModal";
import FloatingSelect from "../../../../../components/Select/FloatingSelect";
import ModalValidadoresContent from "./ModalValidadoresContent";
import { useCatalogOptions } from "../../../../../hooks/useCatalogOptions";
import { useUserStore } from "../../../../../contextGlobal/userStore";
import { IconValidadores } from "../IconesEjecutives";

const ValidadoresModal = ({
    isOpen,
    onClose,
    enableBounce = false,
    enableShakeOnBackdropClick = true,
    enableBounceOnBackdropOrEscape = true,
    closeOnBackdropClick = false,
    ...props
}) => {
    // Legacy (frmValidadores): carteras y productos del catálogo; la cartera del ejecutivo, si la tiene.
    const user = useUserStore((state) => state.user);
    const carteraInicial = user?.idCartera ? String(user.idCartera) : "";
    const [footerData, setFooterData] = useState({
        lastAction: null,
        lastUser: null,
        producto: "",
        arrepentimientos: false,
        isProcessingChange: false,
        cartera: carteraInicial
    });
    const { carteraOptions, productoOptions } = useCatalogOptions({ idCartera: footerData.cartera });
    // Arrepentimientos solo existe para la cartera 1.
    const permiteArrepentimientos = String(footerData.cartera) === "1";

    // Resetear producto y cartera al cerrar el modal
    React.useEffect(() => {
        if (!isOpen) {
            setFooterData({
                lastAction: null,
                lastUser: null,
                producto: "",
                arrepentimientos: false,
                isProcessingChange: false,
                cartera: carteraInicial
            });
        }
    }, [isOpen, carteraInicial]);

    // Función para manejar cambios en los datos del footer
    const handleFooterDataChange = useCallback((data) => {
        setFooterData(data);
    }, []);



    // Selectores para pasar al header
    const carteraSelector = (
        <FloatingSelect
            id="cartera-select-header"
            label="Cartera"
            value={footerData.cartera}
            onChange={e => setFooterData(f => ({ ...f, cartera: e.target.value, producto: "", arrepentimientos: false }))}
            options={carteraOptions}
            disabled={Boolean(user?.idCartera)}
        />
    );
    const productoSelector = (
        <FloatingSelect
            id="producto-select-header"
            label="Producto"
            value={footerData.producto}
            onChange={e => setFooterData(f => ({ ...f, producto: e.target.value }))}
            options={productoOptions}
            disabled={!footerData.cartera}
        />
    );
    // Elementos para el header: contador, nodo ejecutivo y checkbox
    const validadoresCounter = (
        <span>
            {footerData.contadorValidadores
                ? `Validadores (${footerData.contadorValidadores.asignados} / ${footerData.contadorValidadores.total})`
                : 'Validadores (0 / 0)'}
            {footerData.isLoadingValidadores && (
                <span className="ml-2 text-xs text-muted-foreground">
                    (Cargando...)
                </span>
            )}
        </span>
    );
    const nodoEjecutivoHeader = footerData.nodoSesion ? (
        <div className="px-2 text-sm font-semibold text-foreground">
            {footerData.nodoSesion.nombreEjecutivo} - {footerData.nodoSesion.usuario}
        </div>
    ) : null;
    const arrepentimientosCheckbox = permiteArrepentimientos && (
        <div className="flex items-center gap-2" style={{ opacity: !footerData.producto ? 0.5 : 1 }}>
            <input
                type="checkbox"
                id="arrepentimientos"
                checked={footerData.arrepentimientos}
                disabled={!footerData.producto}
                onChange={e => setFooterData(f => ({ ...f, arrepentimientos: e.target.checked }))}
                style={{ width: "1rem", height: "1rem", accentColor: "var(--color-jerarquia1)" }}
            />
            <label
                htmlFor="arrepentimientos"
                style={{ fontSize: "0.875rem", fontWeight: "500", cursor: !footerData.producto ? "not-allowed" : "pointer", color: "var(--color-jerarquia3)" }}
            >
                Arrepentimientos
            </label>
        </div>
    );

    return (
        <ReusableModal
            isOpen={isOpen}
            onClose={onClose}
            size="lg"
            bodyLayout="fill"
            title="Validadores"
            icon={IconValidadores}
            headerProps={{
                carteraSelector,
                productoSelector,
                validadoresCounter,
                nodoEjecutivoHeader,
                arrepentimientosCheckbox
            }}
            enableBounce={enableBounce}
            enableShakeOnBackdropClick={enableShakeOnBackdropClick}
            enableBounceOnBackdropOrEscape={enableBounceOnBackdropOrEscape}
            closeOnBackdropClick={closeOnBackdropClick}
            {...props}
        >
            {/* Contenido principal con filtros */}
            <div className="flex min-w-0 flex-col">
                <ModalValidadoresContent
                    onFooterDataChange={handleFooterDataChange}
                    producto={footerData.producto}
                    cartera={footerData.cartera}
                    arrepentimientos={footerData.arrepentimientos}
                    omitRootNode={true}
                    isOpen={isOpen}
                />
            </div>
        </ReusableModal>
    );
};

export default ValidadoresModal;
