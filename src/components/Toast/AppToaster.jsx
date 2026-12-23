import React from "react";
import { Toaster } from "sonner";
import { ArrowPathIcon } from "@heroicons/react/24/outline";
import {
    CheckCircleIcon,
    ExclamationTriangleIcon,
    InformationCircleIcon,
    XCircleIcon,
} from "@heroicons/react/24/solid";
import { useThemeStore } from "../../contextGlobal/themeStore";

const ICONOS = {
    success: <CheckCircleIcon aria-hidden="true" />,
    info: <InformationCircleIcon aria-hidden="true" />,
    warning: <ExclamationTriangleIcon aria-hidden="true" />,
    error: <XCircleIcon aria-hidden="true" />,
    loading: <ArrowPathIcon className="animate-spin" aria-hidden="true" />,
};

/** Contenedor único de avisos. El color de cada tipo vive en index.css (`.coorin-toaster`). */
const AppToaster = () => {
    const isDark = useThemeStore((state) => state.isDark);

    return (
        <Toaster
            position="top-right"
            theme={isDark ? "dark" : "light"}
            className="coorin-toaster"
            icons={ICONOS}
            closeButton
            toastOptions={{ closeButtonAriaLabel: "Cerrar aviso" }}
            style={{ "--width": "310px" }}
        />
    );
};

export default AppToaster;
