# Contexto de diseño consistente para formularios — CoorinWeb

## Propósito

Este documento define los componentes, estados visuales y reglas de interacción que deben reutilizarse al crear o ajustar formularios y modales. Su objetivo es preservar una experiencia consistente en modo claro y oscuro, evitando implementar controles nativos o estilos aislados cuando ya existe un componente compartido.

## Base de interfaz

- Usar Preline como base para botones, controles y accesibilidad.
- Usar únicamente tokens semánticos existentes: `bg-surface`, `bg-layer`, `bg-background`, `text-foreground`, `text-muted-foreground`, `border-border`, `bg-primary` y `text-destructive`.
- No aplicar colores fijos para resolver modo claro/oscuro. Los valores de tema viven en `src/themes/coorin.css`.
- Los modales deben usar `GlobalModal` (ver «Modales»). Cada modal incluye título, icono y cierre accesible. Mantener dimensiones estables durante carga, resultados y cambios de pestaña; adaptar el tamaño únicamente al viewport. El cuerpo usa `modal-scroll-body` con scroll interno y cabecera/footer sin contracción. En móvil, respetar el alto dinámico `dvh` y los márgenes del viewport.

## Controles obligatorios

| Necesidad | Componente | Regla |
|---|---|---|
| Cartera | `CatalogSelect` con `type="cartera"` | El valor enviado es el `id` de la opción. Es requerido cuando el endpoint necesita `IdCartera`. |
| Producto dependiente | `CatalogSelect` con `type="producto"` e `idCartera` | Se deshabilita sin cartera y se limpia cuando ésta cambia. El valor es `idProducto`; puede ser opcional según contrato. |
| Catálogo general | `CatalogSelect` con `catalogId` | Enviar `idValor`, no la etiqueta, salvo que el DTO declare explícitamente texto. |
| Select estático | `FloatingSelect` | Las opciones tienen forma `{ value, label }`; validar `value`. |
| Texto, cuenta, número | `FloatingInput` | Usar el tipo HTML adecuado y helper/error del componente. |
| Fecha | `DatePicker` | Guarda y envía ISO `YYYY-MM-DD`; no sustituirlo por un `input type="date"` aislado. Definir `min`/`max` cuando aplique. |

## Modales

Todas las piezas viven en `src/components/Modal/`. No crear encabezados, botones de cierre ni marcos propios dentro de un modal.

| Necesidad | Uso |
|---|---|
| Modal | `GlobalModal` con `title` e `icon` (componente que acepte `className`) |
| Ancho | `size`: `sm` (28rem), `md` (48rem), `lg` (64rem), `xl` (80rem) |
| Alto | `height`: `stable` (por defecto), `tall`, `auto` para avisos breves |
| Tabla o árbol que llena el modal | `bodyLayout="fill"` con un solo hijo y `modal-fill-pane` en el área desplazable; en pantallas pequeñas se desplaza todo el cuerpo |
| Filtros en el encabezado | `headerControls` |
| Pestañas | `headerTabs` con `ModalTabs` (`orientation="vertical"` para columna lateral) |
| Pie | `footer`, u `onSave` para Cancelar/Guardar |
| Confirmación | `ConfirmModal` (`tone="danger"` si elimina) |
| Aviso inicial | `ModalEmptyState` |

## Manejo de errores

- El interceptor de `src/loki/apiConfig.js` registra el detalle técnico en el log y deja en el error un mensaje legible. No mostrar estatus HTTP, textos de axios, SQL ni excepciones.
- El diseño de los toasts vive en `src/components/Toast/AppToaster.jsx` y en `.coorin-toaster` de `src/index.css`; no pasar colores ni clases por toast. Las confirmaciones con `toast.custom` usan `ToastConfirmacion` (`tono="warning"` o `"error"`).
- En las vistas usar `const [error, setError] = useErrorToast()` (`src/hooks/useErrorToast.js`): `setError("No se pudo guardar.", causa)` avisa una falla, `setError("Selecciona una cartera.")` una validación y `setError("")` limpia.
- Fuera de un estado usar `notificarError(mensaje, causa)` de `src/utils/avisarError.js`, siempre con la causa cuando exista.
- `error` solo indica si hubo falla. En el área de datos mostrar un texto neutro («No se pudo cargar la información»), nunca el mensaje del error.

## Patrón de formularios de reporte

1. Panel de filtros en `bg-surface` con borde `border-border`.
2. Controles en grid adaptable: una columna en móvil, dos en tamaño medio y cuatro cuando haya espacio.
3. Botón principal `bg-primary`, deshabilitado mientras se procesa la consulta.
4. Errores y validaciones de formulario por toast (ver «Manejo de errores»). Solo la validación de un campo puntual va junto a él con `FieldError`.
5. Área de resultados en `bg-layer`: encabezado, contador de registros y tabla con scroll interno.
6. Estados explícitos: inicial, cargando, vacío y error. Nunca mostrar una tabla vacía sin explicación.

## Controles en filas y columnas

- Los grupos de radios y controles cortos deben usar `grid` con columnas explícitas, nunca depender sólo de `flex-1` para distribuirlos.
- En pantallas compactas mantener cada opción dentro de su celda con `min-w-0` y texto truncable; el campo de captura debe ocupar una fila independiente debajo del grupo de opciones.

## Dependencias entre filtros

- Cartera es la fuente de productos y debe resolverse antes de habilitar Producto.
- Al cambiar un filtro padre se limpian los filtros dependientes y los resultados anteriores.
- No mostrar errores auxiliares de carga si ya existen opciones válidas en el catálogo.
- Validar ids numéricos y fechas antes de construir el body del endpoint.

## Integración y datos

- La etiqueta sirve exclusivamente para presentar información; los requests envían el `value`/id.
- Respetar el método y DTO documentados en `CONTEXTO_ENDPOINTS_BACKEND_COORINWEB.md`.
- Para fechas, normalizar siempre a ISO de fecha antes de enviar JSON: `YYYY-MM-DD` (por ejemplo, `2026-09-15`). No enviar horas, zonas horarias ni el texto mostrado por el datepicker.
- No inventar parámetros ni endpoints: si el contrato no está confirmado, dejar el flujo estático o marcarlo como pendiente de auditoría.

### Reportes con metadatos

- Para `frmReportesAlCliente`, cargar primero `/api/reportes-cliente/definiciones`.
- Producto es un control esencial y permanece siempre visible. `requiereProducto` sólo controla si es obligatorio. Los flags `requiereDesde` y `requiereHasta` controlan la visibilidad de fechas. Tomar `idCartera` de la definición como valor inicial de Cartera.
- El selector de reportes muestra el campo `reporte`; una vez seleccionado, presentar `descripcion` debajo de los filtros como texto de ayuda, sin usarlo como valor del select.
- El botón de descarga debe permanecer dentro del panel de filtros, deshabilitado mientras falten requeridos o haya una descarga en curso. La respuesta binaria se descarga usando el nombre de `Content-Disposition` cuando exista.

## Referencias de implementación

- Catálogos: `src/components/Select/CatalogSelect.jsx`
- Fechas: `src/components/Select/DatePicker.jsx`
- Modal: `src/components/Modal/GlobalModal.jsx`
- Patrón Día del Ejecutivo: `src/views/dashboard/board/consultations/DayExecutive/ModalDayExecutive.jsx`
- Patrón Lista Negra: `src/views/dashboard/sideBar/consultations/DarkList.jsx`
