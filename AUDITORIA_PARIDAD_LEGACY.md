# Auditoría de paridad funcional legacy → web

Fecha: 2026-12-17. Fuente de verdad: `Desktop\General\Coorin_Piso_v02` (C# WinForms) y el backend NORI (`Desktop\NORI\CoorinWeb`). Se compararon las ~40 pantallas web con su formulario legacy y su controlador NORI.

Leyenda: **FRONT** se arregla solo en React; **BACKEND** necesita cambio o endpoint en NORI; *dudoso* = falta confirmar contra la BD o el SP.

## Corregido en esta revisión (front)

| Pantalla | Cambio |
|---|---|
| Menú lateral | Visibilidad como `frmMenu`: Jerarquía 1 no ve Información, Visitas, Gestiones, Accionamientos, Cargos en línea, Reportes al cliente ni Productividad; Auditoría solo áreas 1201/1202/1206/1207/1210; Corregir visitas, Editar gestión y Editar comentarios ocultos en cartera 5 y en cartera 1 salvo los ejecutivos autorizados (`src/utils/permisosMenu.js`). |
| Login / Cambio de contraseña | Ya no se imprime la contraseña (actual ni nueva) en la consola. |
| Información (todas) | Consultas filtradas como el legacy (cartera **o** producto de la cartera); la consulta se reinicia al cambiar de cartera; la cartera del ejecutivo se fija y bloquea. |
| Búsquedas | Ruta corregida a `/informacion/BusquedasInfo/consultar` (antes siempre 404). |
| Pagos reportados | La segunda búsqueda usaba los filtros anteriores. |
| Datos erróneos | Busca al primer clic y tiene botón Exportar. |
| Búsquedas, Ofrecimientos, Comentarios, Datos erróneos | "Sin registros" ya no depende de `statusText` (HTTP/2 lo manda vacío). |
| Día del ejecutivo | El 400 "No se encontró información…" de NORI se muestra como "Sin entradas del ejecutivo en el día." (aviso, no error). |
| Reporte de ejecutivos | Indicador Metas mostraba solo los %; Exportar oculto para Jerarquía 1. |
| Comentarios Gespa | Teléfonos de 10+ dígitos se guardan como `XXXX-1234` (`validaComentario`); mínimo de 10 caracteres solo al cambiar situación; situación obligatoria si se marca el cambio. |
| Definición | Excluye las situaciones 1012 y 1014. |
| Bloqueo de cuentas | `idCartera` numérico (el DTO es `int?`; antes 400). |
| Cargos en línea | Selector fijo `Consulta`/`ConsultaCorregir`; se captura el número de autorización (3–9); "No autorizar" manda 0; fechas nulas al ejecutar; columnas `Autorización`/`MontoCargo`; `recurrente` como 1/0. |
| Informe de accionamientos | "Usar complemento" desmarcado por defecto. |
| Campañas | La ventana de filas recibía la cartera vacía; la vista previa del archivo tronaba (`header.safeToString`). |
| Frases, Plantillas, Scripts, Campos de pantalla | Usan el producto elegido en el encabezado, no el primero del usuario (`src/hooks/useProductoActivo.js`). |
| Campos de pantalla | Elegir una fila de muestra ya no sobrescribe la definición `[Campo]`; se muestra como vista previa. |
| Metas | Guardar sin filas marcadas ya no graba a todos: "No se seleccionó ningún ejecutivo." |
| Cuentas | Filtro de Producto con = / ≠ se compara como texto (lista IN); número/fecha solo con <, >, ≤, ≥. |
| Generales | Contacto de Chats usa el catálogo 5 completo; ÚltimaMarcación admite los 6 signos. |
| Visitas: servicio | Consulta (`fechaDesde`, `fechaHasta`, `incluirComplemento`), Carga (`archivoExcel`, `usarComplemento`) y Eliminar (`archivoExcel`) con los nombres del DTO; un 403 ya no cierra la sesión. |
| Visitas: Captura | Rutas `/procesos/visitas/captura/*` (antes 404); se quitó el código "TEMPORAL" que aplicaba reglas de cartera 7 a la cartera 1; clave de visitador exacta de 4. |
| Visitas: Consulta | Exporta `.xlsx` sin borrar comas; "sin registros" como aviso. |
| Visitas: Carga | 36 columnas (42 para cartera 24) y columnas extra permitidas; sin validaciones por celda que rechazaban Excel válidos; muestra "Visitas cargadas: X de N" y exporta las rechazadas a `xIncorrectas_*`. |
| Editar comentario | Ya no cambia la fecha del comentario a la de hoy. |
| Supervisor | Consultas filtradas por la cartera elegida. |

### Segunda ronda (2026-12-18)

| Pantalla | Cambio |
|---|---|
| Generales | La consulta base arranca en `0` ("- Ejecutivos -"; "- Todas -" en Teléfonos/Correos), que limita a los ejecutivos propios como el legacy; `-1` ("Sin consulta base") queda como opción explícita. Consultas listadas por cartera **o** producto de la cartera; los conceptos de Cuentas ya no se mezclan con los de Generales; fecha Desde = hoy; se puede consultar y cargar a filas sin filtros. |
| Cuentas | Opción "General (toda la cartera)" (`idProducto = 0`, vista `Cartera_X`) cuando la cartera la tiene; en carteras 4 y 31 se puede elegir entre General y un producto. Consultas guardadas filtradas por el producto elegido (o sin producto en modo General). |
| Cambio de encargado | El botón Cambiar usa la cartera, producto y encargado del encabezado y la versión vigente del handler; se quitó el respaldo que simulaba éxito sin guardar; no permite que un ejecutivo sea su propio encargado. |
| Validadores | Carteras y productos del catálogo (antes fijos en Amex); Arrepentimientos solo en cartera 1; la casilla se revierte si falla el guardado; las marcas se limpian al cambiar de lista. |
| Plantillas de correo | Opción "-- Nuevo --"; al cargar se llenan los campos de la plantilla mostrada; mensaje multilínea de hasta 8000; nombre, asunto (mín. 6) y mensaje obligatorios. |
| Auditoría | Exporta el resultado completo (no solo la página); bloqueo para Jerarquía < 2; cartera del ejecutivo fija; fechas entre 2023-01-01 y hoy. |
| Reportes al cliente | Primero cartera (fija si el ejecutivo la tiene) y la lista de reportes se filtra por ella; producto fijo del ejecutivo; Desde = día 1 del mes, Hasta = ayer, con mínimo y máximo; 404 como "Reporte sin registros." |
| Reporte de ejecutivos | Casilla "Porcentajes" en Gestiones (columnas 6-10 sobre GestionesTelefónicas y 13-15 sobre GestionesChat); el indicador Gestiones vuelve a mostrar las columnas del ejecutivo (0-3). |
| Campañas | La lista de ejecutivos incluye todos los niveles en plano, así que Asignado/Restantes llega a subordinados de cualquier nivel. |
| Campos de pantalla | Siempre 18 posiciones; las vacías que se llenan se dan de alta (`editar: false`); las existentes se actualizan. |
| Corregir visitas | Reescrita contra `EditarVisitaRequestDto`: grid de visitas, dato a corregir (Fecha de los últimos 30 días, clave de ejecutivo de 4 letras, sucursal del catálogo 1, comentario de hasta 8000) y confirmación. |
| Arrepentimientos (Procesos Gespa) | Reescrita: concepto (Cuenta, Negociación, Teléfono, Correo, Domicilio, Datos Erróneos, Cargo en línea, Reporte de pago, Titular, más Correo WLP/Dictaminadas para los ejecutivos del legacy), tabla de resultados, botón por fila con el dato y las fechas del registro, confirmación con el texto del legacy y el ejecutivo de la sesión. |

## Pendiente — FRONT

- Reporte de ejecutivos: opciones de encargado que NORI rechaza con 403 *(dudoso, depende de `/Encargados/ejecutivos-propios`)*.

## Pendiente — FRONT (media/baja)

- Lista negra: `selector` en minúsculas sin acento (`telefono`) vs legacy `Teléfono` *(dudoso, depende del SP/collation)*; cuentas alfanuméricas en Lista negra/Arrepentimientos/Histórico *(dudoso)*.
- Pagos reportados: columnas dinámicas de la consulta en tabla y Excel; fecha por defecto = ayer.
- Domicilios/Correos: carteras salen solo de las consultas del ejecutivo *(dudoso)*.
- Productividad en línea: un ejecutivo sin dependientes ve "Hora" habilitado al abrir *(dudoso)*.
- Productividad mensual, Reportes al cliente, Auditoría: fechas por defecto y mínimos del legacy.
- Calidad: reconsultar al abrir y encabezados amigables.
- Metas: permitir actualizar solo algunos campos; reglas de horario (salida 12–22).
- Campañas: nombre máx. 20 sin mínimo; eliminar solo el creador; limpiar campaña seleccionada; refresco de avance cada 17 s.
- Comentarios Gespa: selector de cartera para usuarios sin cartera fija; catálogo de situaciones del nivel 3101.
- Definición, Bloqueo: confirmación antes de ejecutar; limpiar tras éxito; Bloqueo exige búsqueda previa.
- Accionamientos: confirmación con fecha anterior/complemento; radios Accionamientos/Cuentas/Detalle en Informe con exportación y totales; datos de ejemplo en `TwoTablesAccionamientos.jsx`; carga masiva de carteo solo para usuarios autorizados.
- Visitas: checkbox Complemento en Consulta y Carga; Captura debe usar la `URL` del domicilio en lugar de geocodificar en OpenStreetMap (hoy la dirección del deudor sale a un tercero); sucursal opcional.
- Gestiones: validaciones por celda en Carga complemento que rechazan archivos válidos; exportar rechazadas; confirmaciones en Editar gestión/comentario.
- Supervisor: botón Exportar en Consultar (Jerarquía ≠ 1).
- Sesiones: desmarcar Bloqueado tras restablecer contraseña.

## Pendiente — BACKEND (NORI)

- Arrepentimientos: no existe la búsqueda "Reestructura"; "Elimina Negociación" mapea al DTO de Cuenta (`ResultadoDefinicionBusqueda`) y pierde las columnas; falta `RestaNegociación` tras cancelar una negociación.
- Campos de pantalla: confirmar qué `formatoCampo` guarda una posición nueva si no se elige formato.

- Día del ejecutivo: responder 200 con lista vacía en lugar de 400 cuando no hay registros.
- Auditoría: `AuditoriaDao` usa `@iCartera/@iProducto` pero pasa `IdCartera/IdProducto` → error SQL en toda consulta.
- Editar comentario: `Segundo_Insert = GETDATE()` cambia la hora del comentario.
- Metas (carga): faltan `Calidad*100`, `Cumplimiento*100`, `Promesas` a texto y fecha `dd/MM/yyyy` (estilo 103); `Bloqueo()` lee la primera columna con `SELECT *`.
- Captura de visitas: jerarquía mínima 2 (legacy 1).
- Búsquedas: el DTO tipado pierde las columnas dinámicas de la consulta.
- Cambio de encargado: reporta éxito aunque el SP devuelva error *(dudoso)*.
- Campañas: devolver filas cargadas; las filas con cuenta/teléfono inválidos se descartan sin aviso; `.xls` no se lee con ClosedXML *(dudoso)*.
- Endpoints inexistentes: carga masiva de comentarios, Definición/Bloqueo por archivo, Sucursales, Negociaciones complemento, consulta de paquetes de accionamientos, Auditoría > Calidad (`InsertaCalidad`), exportación de Cargos en línea por periodo, `RestaNegociación` en Arrepentimientos.
- Cargos en línea: el DTO de búsqueda no recibe fechas (carteras 8, 9, 13).
- Visitas: Consulta lee `Visitas` en vez de `fn_Visitas` y sin `TipoVisita` *(dudoso)*.
- Gestiones: `carga-llamadas` toma `IdEjecutivo` del formulario en vez del token y no exige Jerarquía ≥ 3.
- Catálogos: no devuelve `Orden`.
- Validación de alcance de cartera/jerarquía en endpoints de consulta (hoy solo el front lo limita).
