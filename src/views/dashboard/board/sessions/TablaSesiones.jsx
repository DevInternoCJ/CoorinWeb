import { useErrorToast } from "../../../../hooks/useErrorToast";
import { obtenerMensajeError } from "../../../../utils/mensajeError";
import React, { useState, useEffect, useMemo } from "react";
import {
  getSessions,
  patchLogoutEjecutive,
  patchUnlockedEjecutive,
  ResetPassword,
} from "../../../../services/mark/orochi/LokiServices";
import { toast } from "sonner";
import { useUserStore } from "../../../../contextGlobal/userStore";

const COLUMNAS = [
  { label: "Ejecutivo", className: "text-left" },
  { label: "Bloqueo", className: "w-28 text-center" },
  { label: "Sesión", className: "w-20 text-center" },
  { label: "Contraseña", className: "w-26 text-center" },
];

const TONOS = {
  alerta: "border-red-500/60 bg-red-500/15 hover:bg-red-500/30",
  activo: "border-jerarquia2 bg-jerarquia2/20 hover:bg-jerarquia2/40",
  neutro: "border-border bg-surface-secondary hover:border-jerarquia2 hover:bg-jerarquia2/15",
};

/** El primer clic pide confirmación en el mismo botón y el segundo ejecuta la acción. */
const BotonConfirmar = ({ texto, confirmar, descripcion, tono, ocupado, onConfirm }) => {
  const [armado, setArmado] = useState(false);

  useEffect(() => {
    if (!armado) return undefined;
    const espera = setTimeout(() => setArmado(false), 4000);
    return () => clearTimeout(espera);
  }, [armado]);

  return (
    <button
      type="button"
      disabled={ocupado}
      title={descripcion}
      aria-label={armado ? `Confirmar: ${descripcion}` : descripcion}
      onBlur={() => setArmado(false)}
      onClick={() => {
        setArmado(!armado);
        if (armado) onConfirm();
      }}
      className={`w-full truncate rounded border px-1 text-[11px] font-medium leading-4 text-foreground transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-jerarquia2 disabled:opacity-50 ${
        armado ? "border-amber-500 bg-amber-500/25" : TONOS[tono]
      }`}
    >
      {ocupado ? "Espera…" : armado ? confirmar : texto}
    </button>
  );
};

// Tabla de sesiones
const TablaSesiones = ({ selectedExecutiveId }) => {
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useErrorToast();
  const [loggingOut, setLoggingOut] = useState(null); // Para mostrar estado de logout por ejecutivo
  const [unlocking, setUnlocking] = useState(null); // Para mostrar estado de desbloqueo por ejecutivo
  const [resettingPassword, setResettingPassword] = useState(null); // Para mostrar estado de reset de contraseña
  const [passwordReset, setPasswordReset] = useState(() => new Set()); // inicializador lazy — evita crear Set en cada render
  const [retryCount, setRetryCount] = useState(0);
  // Función para manejar el desbloqueo del ejecutivo
  const handleUnlockExecutive = async (rowIdEjecutivo) => {
    try {
      setUnlocking(rowIdEjecutivo);
      const response = await patchUnlockedEjecutive(rowIdEjecutivo);
      console.log("Desbloqueo exitoso:", response);
      setSessions((prevSessions) =>
        prevSessions.map((session) =>
          session.idEjecutivo === rowIdEjecutivo
            ? { ...session, bloqueado: false }
            : session,
        ),
      );
      toast.success(`Ejecutivo desbloqueado: ${rowIdEjecutivo}`);
    } catch (error) {
      console.error("Error al desbloquear ejecutivo:", error);
      toast.error(
        `Error al desbloquear ejecutivo ID: ${rowIdEjecutivo}. ${obtenerMensajeError(error, "Inténtalo de nuevo.")}`,
      );
    } finally {
      setUnlocking(null);
    }
  };

  // Obtener el idEjecutivo del usuario logueado: preferir el store (sessionStorage),
  // fallback a sessionStorage y luego a localStorage para compatibilidad.
  const storeUser = useUserStore((state) => state.user);
  // Memoizado para evitar que sea una dependencia inestable del useEffect
  // (sin useMemo, se recalcula leyendo storage en cada render y causa bucle infinito de fetches)
  const idEjecutivoSesion = useMemo(() => {
    const persisted =
      storeUser ||
      JSON.parse(sessionStorage.getItem("userData") || "null") ||
      JSON.parse(localStorage.getItem("userData") || "null");
    return (
      persisted?.idEjecutivo || persisted?.idejecutivo || persisted?.id || null
    );
  }, [storeUser]); // solo recalcula cuando cambia el store

  // Función para manejar el logout del ejecutivo
  const handleLogoutExecutive = async (rowIdEjecutivo) => {
    try {
      setLoggingOut(rowIdEjecutivo);

      const response = await patchLogoutEjecutive(rowIdEjecutivo);
      console.log("Logout exitoso:", response);

      // Actualizar la tabla de sesiones después del logout exitoso
      setSessions((prevSessions) =>
        prevSessions.map((session) =>
          session.idEjecutivo === rowIdEjecutivo
            ? { ...session, sesionAbierta: false }
            : session,
        ),
      );

      toast.success(`Cierre exitoso para Ejecutivo: ${rowIdEjecutivo}`);
    } catch (error) {
      console.error("Error al cerrar sesión:", error);
      toast.error(
        `Error al cerrar sesión del ejecutivo ID: ${rowIdEjecutivo}. ${obtenerMensajeError(error, "Inténtalo de nuevo.")}`,
      );
    } finally {
      setLoggingOut(null);
    }
  };

  // Función para manejar el reset de contraseña del ejecutivo
  const handleResetPassword = async (usuario) => {
    try {
      setResettingPassword(usuario);

      const body = { usuario };
      const response = await ResetPassword(body);
      console.log("Reset de contraseña exitoso:", response);

      // Agregar el usuario al Set de contraseñas reestablecidas
      setPasswordReset((prevSet) => new Set(prevSet).add(usuario));

      toast.success(`Contraseña reestablecida para usuario ${usuario}`);
    } catch (error) {
      toast.error(
        `Error al restablecer contraseña para usuario ${usuario}. ${obtenerMensajeError(error, "Inténtalo de nuevo.")}`,
      );
    } finally {
      setResettingPassword(null);
    }
  };

  // Efecto para cargar las sesiones cuando cambia el ejecutivo seleccionado
  useEffect(() => {
    const fetchSessions = async () => {
      setLoading(true);
      setError(null);
      try {
        // Usar selectedExecutiveId si existe, sino usar idEjecutivoSesion por defecto
        const idToUse = selectedExecutiveId || idEjecutivoSesion;

        if (!idToUse) {
          setSessions([]);
          setLoading(false);
          return;
        }

        const data = await getSessions({ idEjecutivo: idToUse });
        console.log("Respuesta de getSessions:", data);

        // Obtener solo los subordinados directos, excluyendo el usuario actual
        let directSubordinates = [];

        if (Array.isArray(data)) {
          data.forEach((session) => {
            // Solo agregar subordinados directos, no el nodo padre ni subordinados de subordinados
            if (
              Array.isArray(session.subordinados) &&
              session.subordinados.length > 0
            ) {
              session.subordinados.forEach((subordinado) => {
                // Verificar que no sea el usuario actual
                if (subordinado.idEjecutivo !== idEjecutivoSesion) {
                  directSubordinates.push({
                    usuario: subordinado.usuario,
                    nombreEjecutivo: subordinado.nombreEjecutivo,
                    idEjecutivo: subordinado.idEjecutivo,
                    idEncargado: subordinado.idEncargado,
                    sesionAbierta: subordinado.sesionAbierta,
                    bloqueado: subordinado.bloqueado,
                  });
                }
              });
            }
          });
        }

        console.log("Subordinados directos:", directSubordinates);
        setSessions(directSubordinates);
      } catch (e) {
        console.error("Error al obtener las sesiones:", e);
        setError("No se pudieron cargar las sesiones.", e);
        setSessions([]);
      } finally {
        setLoading(false);
      }
    };

    fetchSessions();
  }, [selectedExecutiveId, idEjecutivoSesion, retryCount, setError]);

  let mensaje = "";
  if (loading) mensaje = "Cargando sesiones...";
  else if (error) mensaje = "No se pudieron cargar las sesiones.";
  else if (!sessions.length) mensaje = selectedExecutiveId ? "No hay sesiones para este ejecutivo" : "No hay sesiones disponibles";

  return (
    <div className="flex h-auto min-h-64 w-full flex-col rounded-2xl border border-dashed border-jerarquia1 bg-surface px-4 py-3 transition-colors duration-300 lg:h-82 lg:px-6">
      <div className="mb-2 flex items-center justify-between border-b border-border pb-2">
        <h3 className="flex items-center gap-2 text-base font-semibold text-foreground">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            strokeWidth="1.5"
            stroke="currentColor"
            aria-hidden="true"
            className="size-5 text-muted-foreground"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M8.25 9V5.25A2.25 2.25 0 0 1 10.5 3h6a2.25 2.25 0 0 1 2.25 2.25v13.5A2.25 2.25 0 0 1 16.5 21h-6a2.25 2.25 0 0 1-2.25-2.25V15M12 9l3 3m0 0-3 3m3-3H2.25"
            />
          </svg>
          Sesiones
          {!mensaje && (
            <span className="rounded-full bg-jerarquia2/20 px-2 text-xs font-medium leading-5" title="Ejecutivos en la lista">
              {sessions.length}
            </span>
          )}
        </h3>

        <button
          type="button"
          onClick={() => setRetryCount((c) => c + 1)}
          className="rounded-md p-1 text-jerarquia3 transition-colors hover:bg-surface-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-jerarquia2"
          title="Recargar sesiones"
          aria-label="Recargar sesiones"
          disabled={loading}
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            strokeWidth="2"
            stroke="currentColor"
            aria-hidden="true"
            className={`size-5 ${loading ? "animate-spin" : ""}`}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99"
            />
          </svg>
        </button>
      </div>

      <div className="scrollbar-gray max-h-[50vh] min-h-0 flex-1 overflow-auto rounded-lg border border-border lg:max-h-none">
        <table className="w-full min-w-96 table-fixed text-xs text-foreground">
          <thead className="sticky top-0 z-10 bg-[var(--color-surface-sidebar)]">
            <tr>
              {COLUMNAS.map(({ label, className }) => (
                <th key={label} scope="col" className={`border-b border-border px-2 py-1 font-semibold ${className}`}>
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {mensaje ? (
              <tr>
                <td colSpan={COLUMNAS.length} role="status" className="px-3 py-8 text-center text-muted-foreground">
                  {mensaje}
                </td>
              </tr>
            ) : sessions.map((session, i) => {
              const usuario = session.usuario || "---";
              const nombre = session.nombreEjecutivo || "---";
              return (
                <tr
                  key={session.idEjecutivo ?? i}
                  className="border-b border-border transition-colors duration-150 last:border-b-0 even:bg-surface-secondary hover:bg-jerarquia2/10"
                >
                  <td className="truncate px-2 py-0.5" title={`${usuario} - ${nombre}`}>
                    <span className="font-semibold">{usuario}</span> - {nombre}
                  </td>
                  <td className="px-1 py-0.5 text-center">
                    {session.bloqueado ? (
                      <BotonConfirmar
                        texto="Bloqueado"
                        confirmar="¿Desbloquear?"
                        descripcion={`Desbloquear a ${usuario}`}
                        tono="alerta"
                        ocupado={unlocking === session.idEjecutivo}
                        onConfirm={() => handleUnlockExecutive(session.idEjecutivo)}
                      />
                    ) : (
                      <span className="text-muted-foreground">{session.bloqueado == null ? "---" : "No"}</span>
                    )}
                  </td>
                  <td className="px-1 py-0.5 text-center">
                    {session.sesionAbierta ? (
                      <BotonConfirmar
                        texto="Abierta"
                        confirmar="¿Cerrar?"
                        descripcion={`Cerrar la sesión de ${usuario}`}
                        tono="activo"
                        ocupado={loggingOut === session.idEjecutivo}
                        onConfirm={() => handleLogoutExecutive(session.idEjecutivo)}
                      />
                    ) : (
                      <span className="text-muted-foreground">{session.sesionAbierta == null ? "---" : "Cerrada"}</span>
                    )}
                  </td>
                  <td className="px-1 py-0.5 text-center">
                    {passwordReset.has(session.usuario) ? (
                      <span className="text-muted-foreground">Restablecida</span>
                    ) : (
                      <BotonConfirmar
                        texto="Restablecer"
                        confirmar="¿Confirmar?"
                        descripcion={`Restablecer la contraseña de ${usuario}`}
                        tono="neutro"
                        ocupado={resettingPassword === session.usuario}
                        onConfirm={() => handleResetPassword(session.usuario)}
                      />
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default TablaSesiones;
