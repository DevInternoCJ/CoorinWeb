# Contexto consolidado de endpoints para Coorin Web

Fecha de revisión: 2026-09-10.

Fuente: controladores reales de `D:\CésarRdz\Coorin Web\CoorinWeb\Mark` y documentación frontend existente. Las rutas marcadas como `api/[controller]` se muestran abajo con su expansión real.

## Contrato transversal

- Base URL: configurable por ambiente; no debe quedar hardcodeada en componentes.
- Autenticación: `Authorization: Bearer <JWT>` para rutas protegidas.
- El JWT contiene el servidor y la identidad del ejecutivo; el frontend no debe enviar esos valores si el backend los obtiene del claim.
- `GET`: query/path parameters.
- `POST`, `PUT`: JSON salvo endpoints de carga, que usan `multipart/form-data`.
- Archivos: `archivoExcel` u otro nombre definido por el controlador; enviar `File` y campos auxiliares en `FormData`.
- Error normalizado recomendado: `{ status, message, details?, validation? }`.
- Estados de cliente: `idle`, `loading`, `success`, `error`; cancelar consultas anteriores cuando cambie cartera, producto, cuenta o rango.

```ts
import * as z from "zod";

export const apiErrorSchema = z.object({
  error: z.string().optional(),
  mensaje: z.string().optional(),
  message: z.string().optional(),
  details: z.unknown().optional(),
}).passthrough();

export const idSchema = z.coerce.number().int().positive();
export const accountContextSchema = z.object({
  idCartera: idSchema,
  idCuenta: z.string().trim().min(1),
});
```

## Autenticación

| Método | Ruta | Uso |
|---|---|---|
| POST | `/api/Auth/login` | iniciar sesión |
| POST | `/api/Auth/reintentar-login` | reintentar sesión |
| POST | `/api/Auth/validar-contrasenia` | validar contraseña |
| GET | `/api/Auth/validar-sesion` | validar JWT/sesión |
| GET | `/api/Auth/auth-tester` | prueba de autenticación |
| POST | `/api/Auth/restablecer-contrasenia` | restablecer contraseña |
| PUT | `/api/Auth/cerrar-sesion` | cerrar sesión |

## Administración

| Módulo | Método y ruta |
|---|---|
| Campañas | GET `/api/campañas/carteras`, GET `/api/campañas/carteras-productos`, GET `/api/campañas/campañas-encargado/{idEncargado}/{idCartera}/{idProducto}` |
| Campañas/carteras | POST `/api/carteras/nueva-campania`, DELETE `/api/carteras/eliminar-campania`, PUT `/api/carteras/limpiar-campania`, POST `/api/carteras/asigna-ejecutivos-campaña`, GET `/api/carteras/FilasRestantesPorCampaña`, GET `/api/carteras/Top100Filas`, POST `/api/carteras/cargar-consulta`, POST `/api/carteras/cargar-archivo`, GET `/api/carteras/ejecutivos-campaña` |
| Ejecutivo | GET `/api/info-ejecutivo/consultas/{idEjecutivo}` |
| Encargados | GET `/api/Encargados/encargados`, GET `/api/Encargados/ejecutivos-propios/{idEjecutivo}` |
| Metas | POST `/api/carteras/metas-productividad`, POST `/api/carteras/establecer-metasproductividad` |
| Sesiones | GET `/api/Sesiones/get-sesiones-ejecutivos/{idEjecutivo}`, POST `/api/Sesiones/reset-password-ejecutivo` |
| Validadores | GET `/api/ejecutivos/validadores`, GET `/api/ejecutivos/validadores-arrepentimientos`, POST `/api/ejecutivos/inserta-elimina-validador`, POST `/api/ejecutivos/inserta-elimina-validadores-arrepentimientos` |
| Campos pantalla | GET `/api/CamposPantalla/existe-tabla-producto/{idProducto}`, GET `/api/CamposPantalla/obtener/{idProducto}`, GET `/api/CamposPantalla/mostrar/{idProducto}`, POST `/api/CamposPantalla/mostrar/{idProducto}` (fila seleccionada en `DatosProducto`), GET `/api/CamposPantalla/grid-producto-sample/{idProducto}/{porcentaje}/{maximo}`, POST `/api/CamposPantalla/guardar` |

| Catálogos | GET `/api/Catalogos/catalogos`, GET `/api/Catalogos/valores-catalogo` |
| Frases | POST `/api/Frases/guardar`, GET `/api/Frases/frases`, PUT `/api/Frases/activar-frase` |
| Scripts | PUT `/api/Scripts/Actualizar - Irene`, POST `/api/Scripts/Guardar`, DELETE `/api/Scripts/Eliminar`, POST `/api/Scripts/carga-datos-producto` |
| Plantillas | PUT `/api/PlantillasCorreo/actualizar-plantillas`, POST `/api/PlantillasCorreo/crear-plantilla`, DELETE `/api/PlantillasCorreo/eliminar-plantillas`, POST `/api/PlantillasCorreo/carga-datos` |
| Auditoría | POST `/api/Auditoria/consulta-auditoria` |

#### Consultas guardadas de un ejecutivo

GET /api/info-ejecutivo/consultas/{idEjecutivo} requiere JWT. idEjecutivo es un entero positivo en la ruta; no lleva body ni query parameters. El backend obtiene Servidor e identidad autenticada del token y permite consultar al propio ejecutivo o a alguien de su jerarquía. Respuestas relevantes: 200 con datos, 400 con ID inválido, 401 si el JWT no tiene los claims requeridos, 403 si el ejecutivo está fuera de la jerarquía y 404 si no hay consultas guardadas.

El endpoint ejecuta [dbo].[1.5.ConsultasEjecutivo] y devuelve tres arreglos planos relacionados por idConsulta:

Tipo de respuesta:

    interface ConsultasEjecutivoResponse {
      consultas: ConsultaEjecutivo[];
      parametros: ParametroConsultaEjecutivo[];
      agrupar: AgruparConsultaEjecutivo[];
    }
    interface ConsultaEjecutivo {
      idConsulta: number;
      nombreConsulta: string;
      idProducto: number;
      idCartera: number;
      desde: string; // DateTime serializado como ISO
    }
    interface ParametroConsultaEjecutivo {
      "idParámetro": number;
      idConsulta: number;
      concepto: string;
      campo: string;
      valores: string;
      "parámetros": string;
      dato: string; // por ejemplo char, list, int
    }
    interface AgruparConsultaEjecutivo {
      idAgrupar: number;
      idConsulta: number;
      campo: string;
      concepto: string;
    }

Las listas no vienen anidadas dentro de cada consulta. Selecciona una consulta de consultas y filtra las listas restantes por su id:

    const consulta = data.consultas.find(x => x.idConsulta === idSeleccionado);
    const filtros = data.parametros.filter(x => x.idConsulta === idSeleccionado);
    const agrupaciones = data.agrupar.filter(x => x.idConsulta === idSeleccionado);

concepto indica el grupo funcional (por ejemplo Cuenta o Producto); campo identifica la columna/campo guardado. En filtros, dato indica la interpretación: para list, valores puede contener la etiqueta y parámetros el ID de catálogo; en char e int, parámetros conserva la expresión/valor que se reutiliza para reconstruir el criterio. Conserva literalmente las claves JSON acentuadas "idParámetro" y "parámetros". Este endpoint es distinto de /api/Busquedas/consultas: aquel lista/detalla consultas propias de frmCuentas filtradas por cartera; este devuelve en una respuesta consultas del ejecutivo solicitado junto con sus filtros y agrupaciones.

#### Vista previa de CamposPantalla con fila elegida

Para replicar `frmCamposPantalla`, carga `GET /api/CamposPantalla/grid-producto-sample/{idProducto}/70/5`, deja que la persona seleccione una fila y envía esa misma fila a `POST /api/CamposPantalla/mostrar/{idProducto}`:

```json
{
  "datosProducto": {
    "NombreColumnaA": 123.45,
    "NombreColumnaB": "valor"
  }
}
```

El POST usa los nombres y valores de la fila para evaluar los campos configurados y responde el diccionario por alias con `Valor`, `FontWeight` y `Color`. El backend no persiste esos valores ni los incorpora a SQL. La muestra excluye `idCuenta`, como hace Legacy. El GET `/mostrar/{idProducto}` se mantiene por compatibilidad y devuelve valores de ejemplo; no usarlo para renderizar la vista previa de una fila seleccionada.

## Consulta

| Módulo | Método y ruta |
|---|---|
| Arrepentimientos | GET `/api/arrepentimientos/get-arrepentimientos` |
| Búsqueda de cuentas | POST `/api/Busqueda/realizar-busqueda`, POST `/api/Busqueda/guardar-consulta` |
| Catálogos consulta | GET `/api/Catalogo/cargaCatalogos`, GET `/api/Catalogo/ColumnasProducto`, GET `/api/Catalogo/UsuariosRH`, GET `/api/Catalogo/Versionamiento` |
| Reportes consulta | GET `/api/Reportes/generar-excel`, POST `/api/Reportes/generar-excel-post` |
| Generales | GET `/api/Generales/carga-herramientas`, GET `/api/Generales/carga-municipios`, POST `/api/Generales/busqueda-general` |
| Histórico | POST `/api/Historico/individual`, POST `/api/Historico/archivo` |
| Búsquedas información | POST `/api/informacion/BusquedasInfo/consultar` |
| Comentarios información | POST `/api/informacion/comentarios-info/consultar` |
| Correos | GET `/api/informacion/Correos/consultar` |
| Datos erróneos | POST `/api/informacion/DatosErroneos/consultar` |
| Domicilios | GET `/api/informacion/Domicilios/consultar` |
| Ofrecimientos | POST `/api/informacion/Ofrecimientos/consultar` |
| Pagos | POST `/api/informacion/Pagos/consultar` |
| Pagos reportados | POST `/api/informacion/PagosReportados/consultar` |
| Lista negra | GET `/api/ListaNegra/lista-negra` |
| Productividad | POST `/api/Productividad/get-productividad` |

#### Request de Productividad

Mantén las propiedades actuales `Indicador`, `IdsEjecutivos`, `IdEjecutivoPrincipal` y `EsModoHora`. Incluye `IdsEjecutivos` en todos los requests: para un ejecutivo hoja envía explícitamente `[]`; no omitas la propiedad ni mandes `null`, porque el DTO Web la declara no anulable y `[ApiController]` puede responder 400 antes de ejecutar la consulta. Ejemplo de hoja:

```json
{
  "Indicador": "Sesiones",
  "IdsEjecutivos": [],
  "IdEjecutivoPrincipal": 123,
  "EsModoHora": false
}
```

Autenticación de descarga Excel: `GET /api/Reportes/generar-excel` y `POST /api/Reportes/generar-excel-post` requieren ahora `Authorization: Bearer <JWT>` mediante `[Authorize]` en `ReportesController`. No cambiaron query params, body ni respuesta binaria.

## Procesos

### Gespa y Collection App

| Método | Ruta | Operación |
|---|---|---|
| POST | `/api/DefinicionGespaBusca/Buscar` | buscar cuenta para definir |
| POST | `/api/DefinicionGespaBusca/Define` | aplicar definición |
| POST | `/api/ArrepentimientosGespa/Buscar` | buscar arrepentimiento |
| POST | `/api/ArrepentimientosGespa/Arrepentimiento` | aplicar arrepentimiento |
| POST | `/api/BloqueoCuentasGespa/Buscar` | consultar bloqueo |
| POST | `/api/BloqueoCuentasGespa/Bloqueo` | bloquear/desbloquear |
| POST | `/api/CargoEnLineaGespa/BusquedaAutorizar` | buscar autorización |
| POST | `/api/CargoEnLineaGespa/EjecutaAutorizar` | autorizar/no autorizar |
| POST | `/api/CargoEnLineaGespa/BusquedaCorregir` | buscar corrección |
| POST | `/api/CargoEnLineaGespa/EjecutaCorregir` | ejecutar corrección |
| POST | `/api/Comentarios/modificar` | guardar comentario |
| POST | `/api/EstadosDeCuentaGespa/EstadosDeCuenta` | consultar solicitudes |
| POST | `/api/EstadosDeCuentaGespa/EstadosDeCuenta/Modificar` | modificar solicitud |
| GET | `/api/Gestiones/comentarios` | consultar comentarios |
| PUT | `/api/Gestiones/actualiza-comentarios` | actualizar comentarios |
| POST | `/api/Gestiones/carga-llamadas` | carga masiva |
| GET | `/api/Gestiones/consulta-llamadas` | consultar llamadas |
| GET | `/api/Gestiones/gestiones-cuenta` | gestiones por cuenta |
| PUT | `/api/Gestiones/editar-gestiones` | editar gestiones |
| POST | `/api/Gestiones/cargar-intentos-vicidial` | cargar intentos |
| GET | `/api/Supervisores/supervisores` | supervisores |
| GET | `/api/Supervisores/cuentas` | cuentas supervisables |
| POST | `/api/Supervisores/inserta-cuentas` | asignar cuentas |

### Visitas

| Método | Ruta | Payload |
|---|---|---|
| GET | `/api/procesos/visitas/captura/buscar-cuenta` | query: `idCartera`, `cuentaOrExpediente`, `esExpediente?` |
| POST | `/api/procesos/visitas/captura/guardar` | JSON de captura de visita |
| POST | `/api/procesos/visitas/carga` | multipart de archivo/cartera/complemento |
| POST | `/api/procesos/visitas/consulta` | JSON de cartera, fechas, consulta y complemento |
| GET | `/api/procesos/visitas/corregir/buscar` | query: cartera y cuenta |
| PUT | `/api/procesos/visitas/corregir/editar` | JSON de visita editada |
| POST | `/api/procesos/visitas/eliminar` | multipart de archivo/cartera |

### Accionamientos

| Método | Ruta |
|---|---|
| POST | `/api/procesos/accionamientos/carga` |
| GET | `/api/procesos/carteo/buscar-cuenta` |
| POST | `/api/procesos/carteo/guardar-manual` |
| POST | `/api/procesos/carteo/carga-masiva` |
| POST | `/api/procesos/accionamientos/Informe/consultar` |

### Carga de accionamientos: contrato frontend

POST /api/procesos/accionamientos/carga requiere JWT y recibe multipart/form-data mediante CargaAccionamientosRequestDto. Conserva los nombres de los campos existentes:

| Campo | Tipo | Uso |
|---|---|---|
| IdCartera | entero | Requerido; cartera seleccionada. |
| IdAcercamiento | entero | Requerido; idValor del catálogo 8, filtrado por Legacy a 1604, 1605, 1607, 1606, 1608, 1609, 1614, 1618 y 1619. |
| NombrePaquete | texto | Requerido por DTO; vacío permitido funcionalmente para cartera 1 y actualización del catálogo SMS Amex. |
| Descripcion | texto | Mismas condiciones que NombrePaquete. |
| UsarComplemento | booleano | Requerido; selecciona la base de destino en carga normal. |
| EsActualizacion | booleano | Opcional; activa el alta del catálogo SMS Amex (cartera 1, acercamiento 1606). |
| TieneTipoMensaje | booleano | Opcional; representa chkTipoM en cartera 7 para carga por tipo SMS/Email/Carteo. |
| FechaAccionamiento | fecha ISO | Campo opcional agregado para representar la fecha elegida en Legacy. Omitido significa hoy; no se aceptan fechas futuras. El catálogo SMS Amex usa hoy. |
| ArchivoExcel | archivo | Requerido; el servidor procesa la primera hoja. |

Legacy selecciona el formato Excel por cantidad y posición de columnas, no por el texto de encabezados. Esquemas observados: SMS/WhatsApp genérico 4 columnas; SMS Amex normal 5; Email/Carteo de cartera 1, 6; Email/Carteo de otras carteras, 5; TieneTipoMensaje=true en cartera 7: SMS 4 y Email/Carteo 5. La columna Resultados corresponde a estado/previsualización y no es dato de entrada. El backend revisado aún exige encabezados internos y no cubre todos los formatos; por ello no renombres ni elimines columnas desde el frontend para compensarlo. La corrección backend sigue pendiente. No se añade un selector Agregar/Modificar al contrato de carga.

La respuesta vigente entrega TotalRegistrosLeidos, TotalRegistrosCargados, TotalErrores, Mensaje y RegistrosConError. Mostrar el resumen y permitir revisar/exportar las filas erróneas; evitar cargas duplicadas mientras una operación está en curso.

Excel y limpieza: la descarga de detalle de búsquedas reutiliza el filename devuelto por la búsqueda y requiere el JWT del ejecutivo propietario. No implementar limpieza automática ni retención/borrado programado por edad. La exportación genérica de reportes se devuelve inmediatamente como archivo y no requiere guardar un Excel temporal para el cliente.

## Reportes

| Método | Ruta |
|---|---|
| GET | `/api/reportes-cliente/definiciones` |
| POST | `/api/reportes-cliente/generar` |
| POST | `/api/DiaDelEjecutivo/DiaDelEjecutivo` |
| POST | `/api/reportes/ReporteEjecutivos/consultar` |
| POST | `/api/reportes/ProductividadInfo/consultar` |

## Schemas base para servicios frontend

```ts
export const visitasBuscarQuerySchema = z.object({
  idCartera: idSchema,
  cuentaOrExpediente: z.string().trim().min(1),
  esExpediente: z.coerce.boolean().default(false),
});

export const visitasConsultaSchema = z.object({
  idCartera: idSchema,
  fechaInicio: z.coerce.date(),
  fechaFin: z.coerce.date(),
  idConsulta: idSchema,
  complemento: z.boolean().default(false),
}).refine((v) => v.fechaFin >= v.fechaInicio, {
  path: ["fechaFin"], message: "La fecha final no puede ser anterior a la inicial."
});

export const reporteClienteSchema = z.object({
  idReporte: idSchema,
  idCartera: idSchema.optional(),
  idProducto: idSchema.optional(),
  fechaDesde: z.coerce.date().optional(),
  fechaHasta: z.coerce.date().optional(),
  idSegmento: idSchema.optional(),
});

export const endpointRequestSchema = z.object({
  method: z.enum(["GET", "POST", "PUT", "DELETE"]),
  path: z.string().startsWith("/api/"),
  auth: z.boolean().default(true),
  contentType: z.enum(["application/json", "multipart/form-data"]).default("application/json"),
});
```

## Pendientes y precauciones

- Los controladores especiales BBVA, AMEX, HSBC, Santander, Toyota y Daimler no aparecen en el inventario actual de controladores de `CoorinWeb`; deben marcarse `pending-audit` y no recibir rutas inventadas.
- La documentación anterior usaba algunas rutas que no coinciden con el código actual, por ejemplo `/api/busqueda` frente a `/api/Busqueda/realizar-busqueda`, y `PUT .../corregir/actualizar` frente a `PUT .../corregir/editar`. El frontend debe usar las rutas verificadas en este documento.
- Confirmar los DTOs y respuestas leyendo cada método del controlador antes de tipar respuestas específicas.
- Mantener una capa `apiClient` única para token, serialización de fechas, `FormData`, manejo de 401/403 y normalización de errores.
