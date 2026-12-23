import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { createPortal } from "react-dom";
import { QuestionMarkCircleIcon } from "@heroicons/react/24/outline";
import DefaultModalHeader from "./DefaultModalHeader";
import DefaultModalFooter from "./DefaultModalFooter";
import ModalCloseButton from "./ModalCloseButton";
import { CierreProtegidoContext } from "./cierreProtegido";
import ContenidoAyuda from "../Ayuda/ContenidoAyuda";
import { ayudaDe } from "../../config/ayudaModulos";
import { MODAL_HEIGHTS, MODAL_SIZES, modalButton } from "./modalStyles";

const openModalStack = [];
let bodyLockCount = 0;
let previousBodyOverflow = "";

const ReusableModal = ({
    isOpen,
    onClose,
    title,
    icon,
    // Llave de `config/ayudaModulos.js`; por defecto se busca por el título.
    ayuda = title,
    // Motivo que devuelve `useCargaPendiente` cuando lo llama quien dibuja este modal.
    cargaPendiente = "",
    size = "lg",
    height = "stable",
    mode = "standard",
    // "scroll": todo el cuerpo se desplaza. "fill": en escritorio el contenido ocupa el alto
    // disponible y maneja su propio scroll; en pantallas pequeñas vuelve a desplazarse completo.
    bodyLayout = "scroll",
    children,
    // Header personalizado
    showHeader = true,
    showCloseButton = true,
    headerComponent: CustomHeader,
    headerProps = {},
    headerControls,
    headerTabs,
    customHeaderHasCloseButton = false,
    // Footer personalizado o por defecto
    footer,
    footerComponent: CustomFooter,
    footerProps = {},
    // Props específicas del footer por defecto
    onSave,
    saveText = "Guardar",
    cancelText = "Cancelar", 
    showSave = true,
    showCancel = true,
    saveDisabled = false,
    saveLoading = false,
    saveTone = "primary",
    // Estilos y clases
    contentClassName = "",
    modalClassName = "",
    overlayClassName = "",
    // Animaciones y efectos
    enableBounce = false,
    enableShakeOnBackdropClick = false,
    enableBounceOnBackdropOrEscape = false,
    // Configuración del backdrop
    closeOnBackdropClick = true,
    closeOnEscape = true,
    onBackdropClick,
    backdropBlur = true,
    // Props adicionales
    ...props
}) => {
    // Estados para animaciones
    const [bounce, setBounce] = useState(false);
    const [shakeAnimation, setShakeAnimation] = useState(false);
    const modalRef = useRef(null);
    const textoAyuda = ayudaDe(ayuda);
    const [ayudaAbierta, setAyudaAbierta] = useState(false);
    const botonAyudaRef = useRef(null);
    const cerrarAyuda = () => {
        setAyudaAbierta(false);
        botonAyudaRef.current?.focus();
    };
    const propsAyuda = textoAyuda ? { onAyuda: () => setAyudaAbierta(true), ayudaRef: botonAyudaRef } : {};
    const motionTimerRef = useRef({});

    // Cargas sin terminar de este modal: antes de salir se pregunta.
    const pendientesRef = useRef(new Map());
    const cargaPendienteRef = useRef(cargaPendiente);
    useEffect(() => { cargaPendienteRef.current = cargaPendiente; }, [cargaPendiente]);
    const [salida, setSalida] = useState(null);
    const cierre = useMemo(() => ({
        registrar: (id, motivo) => {
            if (motivo) pendientesRef.current.set(id, motivo);
            else pendientesRef.current.delete(id);
        },
        salir: (accion) => {
            const motivo = cargaPendienteRef.current || [...pendientesRef.current.values()][0];
            if (motivo) setSalida({ motivo, accion });
            else accion();
        },
    }), []);
    const cerrar = () => cierre.salir(() => onClose?.());

    const triggerMotion = useCallback((key, setMotion) => {
        if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
        clearTimeout(motionTimerRef.current[key]);
        setMotion(true);
        motionTimerRef.current[key] = setTimeout(() => setMotion(false), 300);
    }, []);

    useEffect(() => () => Object.values(motionTimerRef.current).forEach(clearTimeout), []);

    // Effect para animación de bounce al abrir
    useEffect(() => {
        if (enableBounce && isOpen) {
            triggerMotion("bounce", setBounce);
        }
    }, [enableBounce, isOpen, triggerMotion]);

    // El listener lee los valores vigentes sin volver a registrarse: si se registrara en cada
    // render, el modal padre pasaría al frente de la pila y Escape lo cerraría antes que al hijo.
    const escapeRef = useRef(null);
    useEffect(() => {
        escapeRef.current = () => {
            if (enableBounceOnBackdropOrEscape) triggerMotion("bounce", setBounce);
            if (closeOnEscape) cerrar();
        };
    });

    // Cerrar con Escape por defecto; las animaciones antiguas siguen siendo opcionales.
    useEffect(() => {
        if (!isOpen) return;
        const modalInstance = Symbol("modal");
        openModalStack.push(modalInstance);
        const handler = (e) => {
            if (e.key === "Escape" && openModalStack.at(-1) === modalInstance) escapeRef.current?.();
        };
        window.addEventListener("keydown", handler);
        return () => {
            window.removeEventListener("keydown", handler);
            const index = openModalStack.indexOf(modalInstance);
            if (index !== -1) openModalStack.splice(index, 1);
        };
    }, [isOpen]);

    useEffect(() => {
        if (!isOpen) return undefined;
        if (bodyLockCount === 0) previousBodyOverflow = document.body.style.overflow;
        bodyLockCount += 1;
        document.body.style.overflow = "hidden";
        return () => {
            bodyLockCount = Math.max(0, bodyLockCount - 1);
            if (bodyLockCount === 0) document.body.style.overflow = previousBodyOverflow;
        };
    }, [isOpen]);

    // Si no está abierto, no renderizar nada
    if (!isOpen) return null;

    // Obtener la clase de tamaño correspondiente
    const sizeClass = MODAL_SIZES[size] || MODAL_SIZES.lg;
    const needsFloatingCloseButton = !showHeader || Boolean(CustomHeader && !customHeaderHasCloseButton && CustomHeader !== DefaultModalHeader);

    // Handler para click en el backdrop
    const handleBackdropClick = (e) => {
        // Solo el propio fondo: los clics de un modal anidado también burbujean por el portal.
        if (e.target === e.currentTarget) {
            onBackdropClick?.(e);
            if (enableShakeOnBackdropClick) {
                triggerMotion("shake", setShakeAnimation);
            }
            if (enableBounceOnBackdropOrEscape) {
                triggerMotion("bounce", setBounce);
            }
            if (closeOnBackdropClick && !enableShakeOnBackdropClick && !enableBounceOnBackdropOrEscape) {
                cerrar();
            }
        }
    };

    const modal = createPortal(
        <div
            className={`fixed inset-0 flex min-w-0 items-center justify-center z-[1000]
                       coorin-modal-backdrop-enter p-2 sm:p-4 ${overlayClassName || ''}`}
            role="presentation"
            style={{
                backgroundColor: "var(--color-modal-backdrop, rgb(15 23 42 / 0.38))",
                backdropFilter: backdropBlur ? "blur(5px)" : "none",
                WebkitBackdropFilter: backdropBlur ? "blur(5px)" : "none",
            }}
            onClick={handleBackdropClick}
            {...props}
        >
            {/* Modal Container con Grid Layout */}
            <div
                ref={modalRef}
                role="dialog"
                aria-modal="true"
                aria-label={typeof title === "string" ? title : "Ventana de diálogo"}
                className={mode === "content" ? `coorin-modal-enter relative inline-flex min-h-0 min-w-0 max-h-[calc(100dvh-1rem)] max-w-[calc(100vw-1rem)] items-center justify-center overflow-x-hidden overflow-y-auto overscroll-contain rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-modal)] text-[var(--color-text-primary)] shadow-2xl sm:rounded-xl ${bounce ? 'animate-bounce-modal' : ''} ${shakeAnimation ? 'animate-shake-modal' : ''} ${modalClassName}` : `coorin-modal-enter modal-container relative flex flex-col overflow-hidden
                           rounded-lg sm:rounded-xl border border-border bg-surface-modal text-foreground shadow-2xl
                           ${sizeClass}
                           ${MODAL_HEIGHTS[height] || MODAL_HEIGHTS.stable}
                           ${bounce ? 'animate-bounce-modal' : ''}
                           ${shakeAnimation ? 'animate-shake-modal' : ''}
                           ${modalClassName}`}
            >
                {showHeader && (
                    CustomHeader ? (
                        <CustomHeader onClose={cerrar} {...propsAyuda} {...headerProps} />
                    ) : (
                        <DefaultModalHeader
                            icon={icon}
                            title={title}
                            onClose={cerrar}
                            showCloseButton={showCloseButton}
                            tabs={headerTabs}
                            {...propsAyuda}
                            {...headerProps}
                        >
                            {headerControls}
                        </DefaultModalHeader>
                    )
                )}

                {showCloseButton && needsFloatingCloseButton && (
                    <ModalCloseButton onClose={cerrar} label="Cerrar modal" className="absolute right-2 top-2 z-10" />
                )}

                {mode === "content" ? children : (
                    <div className={`${bodyLayout === "fill" ? "modal-fill-body" : "modal-scroll-body"} scrollbar-gray px-3 py-3 sm:px-4 md:px-6 md:py-4 ${contentClassName}`}>
                        {bodyLayout === "fill" ? children : <div className="modal-content-grid">{children}</div>}
                    </div>
                )}

                {mode !== "content" && (
                    CustomFooter ? (
                        <CustomFooter {...footerProps} />
                    ) : (
                        <DefaultModalFooter
                            onClose={cerrar}
                            onSave={onSave}
                            saveText={saveText}
                            cancelText={cancelText}
                            showSave={showSave}
                            showCancel={showCancel}
                            saveDisabled={saveDisabled}
                            saveLoading={saveLoading}
                            saveTone={saveTone}
                            {...footerProps}
                        >
                            {footer}
                        </DefaultModalFooter>
                    )
                )}
            </div>
        </div>,
        document.body,
    );

    return (
        <>
            <CierreProtegidoContext.Provider value={cierre}>{modal}</CierreProtegidoContext.Provider>
            {salida && (
                <ReusableModal
                    isOpen
                    onClose={() => setSalida(null)}
                    title="¿Salir sin terminar?"
                    size="sm"
                    height="auto"
                    cancelText="Seguir aquí"
                    saveText="Salir"
                    onSave={() => {
                        setSalida(null);
                        salida.accion();
                    }}
                >
                    <p className="text-sm text-foreground">{salida.motivo}</p>
                </ReusableModal>
            )}
            {textoAyuda && <ReusableModal
                isOpen={ayudaAbierta}
                onClose={cerrarAyuda}
                title="Ayuda del módulo"
                icon={QuestionMarkCircleIcon}
                size="sm"
                height="auto"
                footer={(
                    <div className="flex justify-end">
                        <button type="button" autoFocus onClick={cerrarAyuda} className={modalButton.primary}>Entendido</button>
                    </div>
                )}
            >
                <ContenidoAyuda {...textoAyuda} />
            </ReusableModal>}
        </>
    );
};

export default ReusableModal;

