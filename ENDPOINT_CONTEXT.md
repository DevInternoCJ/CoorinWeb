# Contexto de endpoints de CoorinWeb

Documento de referencia para construir peticiones HTTP contra la API. El inventario se obtuvo del grafo y se contrastó con los atributos de los controladores. Las rutas que usan `[controller]` deben resolverse reemplazando el token por el nombre del controlador sin el sufijo `Controller`.

## Reglas generales

- Base URL: la URL del ambiente desplegado; no está fijada en los controladores.
- JSON: `Content-Type: application/json` para `[FromBody]`.
- Archivos: `multipart/form-data` para `[FromForm]`; no establecer manualmente el boundary.
- Consultas: parámetros `[FromQuery]` van en la URL y deben codificarse.
- Autenticación: los controladores/métodos con `[Authorize]` requieren `Authorization: Bearer <JWT>`; los marcados `[AllowAnonymous]` no.
- Nombres JSON: usar los nombres de las propiedades de cada DTO; ASP.NET Core normalmente acepta la variante camelCase.
- Respuestas: la mayoría devuelve `IActionResult`; validar siempre el status HTTP y no asumir un esquema único de respuesta.

## Inventario de endpoints

### Autenticación

| Método | Ruta | Entrada | Auth |
|---|---|---|---|
| POST | `/api/Auth/login` | JSON `AuthRequest` | pública |
| POST | `/api/Auth/renovar-token` | sin cuerpo; responde `{ token }`. 401 si el token venció o la sesión ya no está activa | JWT |
| POST | `/api/Auth/validate-user-retry` | JSON `AuthRequest` | pública |
| POST | `/api/Auth/validar-contrasenia` | JSON `ValidatePasswordEjecutivoRequest` | pública |
| GET | `/api/Auth/validar-sesion?servidor={servidor}&idEjecutivo={id}` | query | pública |
| GET | `/api/Auth/auth-test` | sin cuerpo | revisar atributo del método |
| POST | `/api/Auth/restablecer-contrasenia` | JSON `ReseteaContra` | pública |
| POST | `/api/Auth/logout` | JSON `logout` | pública |

### Consultas y reportes

| Método | Ruta | Entrada | Auth |
|---|---|---|---|
| POST | `/api/Productividad/get-productividad` | JSON `ProductividadRequest` | requerida |
| POST | `/api/reportes/ProductividadInfo/consultar` | JSON `ProductividadRequestDto` | requerida |
| GET | `/api/reportes/calidad/consultar` | sin body; scope de `Servidor` y `Usuario` desde JWT; devuelve filas dinámicas | requerida |
| POST | `/api/reportes/ReporteEjecutivos/consultar` | JSON `ReporteEjecutivosRequestDto` | requerida; existe método anónimo adicional |
| POST | `/api/reportes-cliente/generar` | JSON `GenerarReporteRequestDto` | requerida |
| GET | `/api/reportes-cliente/definiciones` | sin cuerpo | requerida |
| POST | `/api/informacion/PagosReportados/consultar` | JSON `ConsultaPagosRequest` | requerida |
| POST | `/api/informacion/vgp/consultar` | JSON `ConsultaPagosRequest` | requerida; jerarquía mínima 2 |
| POST | `/api/Pagos/consultar-pagos` | JSON `ConsultaPagosRequest` | revisar atributo del controlador |
| POST | `/api/Ofrecimientos/consultar` | JSON `ConsultaPagosRequest` | revisar atributo del controlador |
| POST | `/api/ComentariosInfo/consultar` | JSON `ConsultaPagosRequest` | revisar atributo del controlador |
| POST | `/api/BusquedasInfo/consultar` | JSON `ConsultaPagosRequest` | revisar atributo del controlador |
| POST | `/api/informacion/DatosErroneos/consultar` | JSON `DatosErroneosRequestDto` | requerida |
| GET | `/api/informacion/Domicilios/consultar?idCartera={id}&idConsulta={id}` | query | requerida |
| GET | `/api/informacion/Correos/consultar?idCartera={id}&idConsulta={id}` | query | requerida |
| POST | `/api/Arrepentimientos/arrepentimientos` | parámetros del método | revisar firma |
| POST | `/api/Historico/individual` | JSON `ConsultaIndividualRequest` | revisar atributo |
| POST | `/api/Historico/archivo` | multipart `HistoricoArchivo` | revisar atributo |
| POST | `/api/Cuenta/GenerarReporteExcelPost` | JSON `ReporteRequestModel` | revisar atributo |
| GET | `/api/Cuenta/GenerarReporteExcel` | parámetros del método | revisar firma |

### Búsqueda, catálogos y configuración

| Método | Ruta | Entrada | Auth |
|---|---|---|---|
| GET | `/api/Generales/carga-herramientas?idCartera={id}` | query | revisar atributo |
| GET | `/api/Generales/carga-municipios?idCartera={id}` | query | revisar atributo |
| POST | `/api/Generales/busqueda-general` | JSON `SearchGeneral` | revisar atributo |
| POST | `/api/Busquedas/realizar-busqueda` | JSON `SearchCriteriaDto` | revisar atributo |
| POST | `/api/Busquedas/guardar-consulta` | JSON `GuardarConsultaRequest` | revisar atributo |
| GET | `/api/Catalogo/cargaCatalogos?servidor={servidor}` | query | revisar atributo |
| GET | `/api/Catalogo/ColumnasProducto?servidor={servidor}&idProducto={id}` | query | revisar atributo |
| GET | `/api/Catalogo/UsuariosRH?servidor={servidor}&usuario={usuario}` | query | revisar atributo |
| GET | `/api/Catalogo/Versionamiento?servidor={servidor}` | query | revisar atributo |
| GET | `/api/ListaNegra/lista-negra` | parámetros del método | requerida |

### Campañas, ejecutivos y administración

| Método | Ruta | Entrada | Auth |
|---|---|---|---|
| GET | `/api/Campanias/carteras` | sin cuerpo | revisar atributo |
| GET | `/api/Campanias/get-cuentas-productos` | sin cuerpo | revisar atributo |
| GET | `/api/Campanias/campanias-por-encargado` | query | revisar atributo |
| PATCH | `/api/Campanias/habilitar-deshabilitar-campania` | query + JSON `EncenderApagarDTO` | revisar atributo |
| POST | `/api/Carteras/nueva-campaña` | JSON `CampañaDTO` | revisar atributo |
| DELETE | `/api/Carteras/eliminar-campaña?idCampaña={id}` | query | revisar atributo |
| DELETE | `/api/Carteras/limpiar-campaña?idCampaña={id}` | query | revisar atributo |
| POST/PUT | `/api/Carteras/asigna-ejecutivo-campaña` | query `inserta`, `idCampaña`, `idEjecutivo` | revisar atributo |
| GET | `/api/Carteras/top100-filas?idCampaña={id}` | query | revisar atributo |
| POST | `/api/Carteras/cargar-filas-desde-consulta` | JSON `CargaConsultaRequest` | revisar atributo |
| POST | `/api/Carteras/cargar-filas-desde-archivo` | multipart `CargaArchivoRequest` | revisar atributo |
| GET | `/api/Carteras/ejecutivos-en-campaña?idCampaña={id}` | query | revisar atributo |
| GET | `/api/Encargados/all-encargados` | sin cuerpo | revisar atributo |
| GET | `/api/Encargados/ejecutivos-propios?idEjecutivo={id}` | query | revisar atributo |
| PUT | `/api/Encargados/cambia-encargado-ejecutivo` | JSON `List<CambiaEncargadoDto>` | revisar atributo |
| GET | `/api/Validadores/obtiene-validadores?idProducto={id}` | query | revisar atributo |
| GET | `/api/Validadores/obtiene-validadores-arrepentimientos?idProducto={id}` | query | revisar atributo |
| POST | `/api/Validadores/inserta-elimina-validadores` | JSON `ValidadoresRequest` | revisar atributo |
| POST | `/api/Validadores/inserta-elimina-validadores-arrepentimientos` | JSON `ValidadoresRequest` | revisar atributo |
| GET | `/api/Sesiones/sesiones-ejecutivos?idEjecutivo={id}` | query | revisar atributo |
| POST | `/api/Sesiones/resetear-contrasenia` | JSON `UsuarioRequest` | revisar atributo |
| POST/PUT | `/api/Sesiones/logout-ejecutivo?idEjecutivo={id}` | query | revisar atributo |
| POST/PUT | `/api/Sesiones/unlock-ejecutivo?idEjecutivo={id}` | query | revisar atributo |
| GET | `/api/Metas/obtener-metas-completo` | query | revisar firma |
| POST | `/api/Metas/establecer-metas-ejecutivos` | JSON `EjecutivosMetasDto` | revisar atributo |

### Procesos operativos

| Método | Ruta | Entrada | Auth |
|---|---|---|---|
| GET | `/api/procesos/visitas/captura/buscar-cuenta` | query | requerida |
| POST | `/api/procesos/visitas/captura/guardar` | JSON `CapturaVisitaRequestDto` | requerida |
| POST | `/api/procesos/visitas/carga` | multipart `CargaVisitasRequestDto` | requerida |
| POST | `/api/procesos/visitas/consulta` | JSON `ConsultaVisitasRequestDto` | requerida |
| GET | `/api/procesos/visitas/corregir/buscar` | query `idCartera`, `idCuenta` | requerida |
| PUT | `/api/procesos/visitas/corregir/editar` | JSON `EditarVisitaRequestDto` | requerida |
| POST | `/api/procesos/visitas/eliminar` | multipart `EliminarVisitasRequestDto` | requerida |
| GET | `/api/Supervisores/supervisores?idCartera={id}` | query | requerida |
| GET | `/api/Supervisores/cuentas` | query | requerida |
| POST | `/api/Supervisores/inserta-cuentas` | JSON `InsertarCuentasRequest` | requerida |
| GET | `/api/Gestiones/comentarios?idCartera={id}&cuenta={cuenta}` | query | requerida |
| PUT | `/api/Gestiones/actualiza-comentarios` | JSON `ActualizaComentarioRequest` | requerida |
| POST | `/api/Gestiones/carga-llamadas` | multipart `CargarLlamadas2Request` | requerida |
| GET | `/api/Gestiones/consulta-llamadas` | query `idCartera`, fechas, jerarquía, producto opcional | requerida |
| GET | `/api/Gestiones/gestiones-cuenta` | query `idCartera`, `idCuenta` | requerida |
| PUT | `/api/Gestiones/editar-gestiones` | query `idCartera`, `idCuenta`, `fecha`, `hora`, `comentario` | requerida |
| POST | `/api/Gestiones/cargar-intentos-vicidial` | multipart `CargarIntentosRequest` | requerida |
| GET | `/api/procesos/carteo/buscar-cuenta` | query `idCartera`, `cuentaOrExpediente`, `esExpediente` | requerida |
| POST | `/api/procesos/carteo/guardar-manual` | JSON `GuardarCarteoManualRequestDto` | requerida |
| POST | `/api/procesos/carteo/carga-masiva` | multipart `CargaCarteoRequestDto` | requerida |
| POST | `/api/procesos/accionamientos/carga` | multipart `CargaAccionamientosRequestDto` | requerida |
| POST | `/api/procesos/accionamientos/Informe/consultar` | JSON `InformeRequestDto` | requerida |

### GESPA y scripts

| Método | Ruta | Entrada | Auth |
|---|---|---|---|
| POST | `/api/ArrepentimientosGespa/Buscar` | JSON `DefinicionBusqueda` | pública |
| POST | `/api/ArrepentimientosGespa/Arrepentimiento` | JSON `Arrepentimiento` | pública |
| POST | `/api/BloqueoCuentasGespa/Buscar` | JSON `BloqueoCuentasBusqueda` | pública |
| POST | `/api/BloqueoCuentasGespa/Bloqueo` | JSON `BloqueoCuentasBusqueda` | pública |
| POST | `/api/CargoEnLineaGespa/BusquedaAutorizar` | JSON `CargoEnLineaGespaAutorizarBuscar` | pública |
| POST | `/api/CargoEnLineaGespa/EjecutaAutorizar` | JSON `CargoEnLineaAutorizar` | pública |
| POST | `/api/CargoEnLineaGespa/BusquedaCorregir` | JSON `CargoEnLineaCorregirBuscar` | pública |
| POST | `/api/CargoEnLineaGespa/EjecutaCorregir` | JSON `CargoEnLineaCorregir` | pública |
| POST | `/api/DefinicionGespaBusca/Buscar` | JSON `DefinicionBusqueda` | pública |
| POST | `/api/DefinicionGespaBusca/Define` | JSON `Define` | pública |
| POST | `/api/Comentarios/modificar` | JSON `ComentariosGespacs` | pública |
| POST | `/api/EstadosDeCuentaGespa/EstadosDeCuenta` | JSON `EstadosDeCuenta` | pública |
| POST | `/api/EstadosDeCuentaGespa/EstadosDeCuenta/Modificar` | JSON `EstadosDeCuentaGespaModificar` | pública |
| PUT | `/api/Scripts/update-script` | JSON `actualizarScriptDTO` | revisar atributo |
| POST | `/api/Scripts/create-script` | JSON `guardarScriptsDTO` | revisar atributo |
| DELETE | `/api/Scripts/delete-plantilla` | JSON `eliminarScriptDTO` | revisar atributo |
| POST | `/api/Scripts/cargar-datos-producto` | query + entrada del método | revisar atributo |
| POST | `/api/Frases/guardar-frase` | JSON `FrasesDTO` | revisar atributo |
| GET | `/api/Frases/get-frases?ejecutivo={id}` | query | revisar atributo |
| POST | `/api/Frases/activar-frase` | JSON `ActivarFraseDTO` | revisar atributo |
| GET | `/api/Catalogos/get-catalogos` | sin cuerpo | revisar atributo |
| GET | `/api/Catalogos/get-valores-catalogos` | sin cuerpo | revisar atributo |
| GET | `/api/CamposPantalla/existe-tabla-producto?idProducto={id}` | query | revisar atributo |
| GET | `/api/CamposPantalla/get-campos-pantalla?idProducto={id}` | query | revisar atributo |
| GET | `/api/CamposPantalla/get-product-data?idProducto={id}` | query | revisar atributo |
| GET | `/api/CamposPantalla/grid-producto-sample?idProducto={id}&porcentaje={p}&maximo={n}` | query | revisar atributo |
| POST | `/api/CamposPantalla/guardar-campos-pantalla` | JSON `CampoPantallaRequest` | revisar atributo |

## Plantilla para pedir una operación

```text
Necesito consumir el endpoint:
- Método y ruta: POST /api/...
- Autenticación: Bearer JWT / anónimo
- Content-Type: application/json | multipart/form-data
- Query: [parámetros y tipos]
- Body o formulario: [DTO exacto]
- Objetivo: [qué operación necesito]
- Respuesta esperada: [datos o archivo]
- Caso de error: [qué debe ocurrir]
```

## Ejemplo JSON

```http
POST {BASE_URL}/api/procesos/visitas/consulta
Authorization: Bearer <JWT>
Content-Type: application/json

{ }
```

El objeto `{ }` es deliberadamente un marcador: debe sustituirse por las propiedades declaradas en `ConsultaVisitasRequestDto`. Para obtener el contrato exacto de un endpoint, consultar el DTO correspondiente en `DTOs/` y sus validaciones; no inferir campos únicamente a partir del nombre de la ruta.

## Observaciones

- Hay diferencias entre nombres de acción y nombres de ruta; la ruta efectiva la determina el atributo `[Http...]`, no el nombre del método C#.
- Algunos métodos no declaran explícitamente `[FromQuery]`; ASP.NET puede enlazarlos desde query, route o body según el tipo y la configuración. Conviene verificar la firma antes de integrar.
- El inventario distingue endpoints anónimos y protegidos cuando el atributo está explícito. Los marcados `revisar atributo` requieren validación puntual en el controlador.

## Estructura de parámetros y JSON

### Convenciones de tipos

| C# | JSON esperado |
|---|---|
| `int`, `long`, `short`, `double` | número, por ejemplo `12` o `70.5` |
| `bool` | `true` / `false` |
| `string` | texto |
| `DateTime`, `DateOnly` | fecha ISO, por ejemplo `2026-09-26` o `2026-09-26T00:00:00` |
| `TimeSpan` | duración/hora serializada por la API; usar normalmente `HH:mm:ss` |
| `List<T>` / `IEnumerable<T>` | arreglo JSON `[]` |
| `IFormFile` | campo de archivo en `multipart/form-data`, no JSON |
| nullable (`?`) | puede omitirse o enviarse `null` |

### DTOs de uso frecuente

#### `AuthRequest`

Usado por login y validación de reintento. Consultar `DTOs/AuthDTOs/AuthRequest.cs` para confirmar los nombres exactos antes de integrar.

```json
{
  "usuario": "usuario",
  "contrasenia": "secreto",
  "extension": 101,
  "bloqueo": 0,
  "dominio": "DOMINIO",
  "computadora": "EQUIPO",
  "usuarioWindows": "usuario.windows",
  "ip": "192.168.1.10",
  "aplicacion": "CoorinWeb",
  "version": "1.0.0",
  "servidor": "SERVIDOR"
}
```

#### `ProductividadRequestDto` y `ReporteEjecutivosRequestDto`

```json
{
  "fechaInicial": "2026-09-01T00:00:00",
  "fechaFinal": "2026-09-26T23:59:59"
}
```

#### `ConsultaPagosRequest` y `DatosErroneosRequestDto`

```json
{
  "desde": "2026-09-01T00:00:00",
  "hasta": "2026-09-26T23:59:59"
}
```

#### `SearchCriteriaDto`

```json
{
  "desdeFecha": "2026-09-01T00:00:00",
  "parametros": [],
  "agrupar": []
}
```

Los elementos de `parametros` y `agrupar` deben usar las propiedades de `ParametroDto` y `AgruparDto`, respectivamente; no enviar nombres inventados.

#### `SearchGeneral`

```json
{
  "tipoResultado": 3,
  "desdeFecha": "2026-09-01T00:00:00",
  "parametrosExtra": [],
  "agruparExtra": []
}
```

`TipoResultado`: `1` = contar registros del concepto; `2` = detalle (requiere jerarquía autenticada >1); `3` = contar cuentas distintas (`COUNT(DISTINCT idCuenta)`, equivalente al radio Legacy `rdoCuentas`); `4` = filas de trabajo. El backend conserva estos valores del body y mapea internamente `3` a `Resultado.ContarCuentas`.

#### `ConsultaVisitasRequestDto`

```json
{
  "fechaDesde": "2026-09-01T00:00:00",
  "fechaHasta": "2026-09-26T23:59:59"
}
```

Este DTO también puede contener filtros adicionales; verificar `DTOs/Procesos/Visitas/ConsultaVisitasRequestDto.cs`.

#### `InformeRequestDto`

```json
{
  "fechaDesde": "2026-09-01T00:00:00",
  "fechaHasta": "2026-09-26T23:59:59",
  "conteo": 0
}
```

`conteo` es un enum (`TipoConteoAccionamiento`); usar el valor definido por ese enum.

#### `ActualizaComentarioRequest`

```json
{
  "fechaOriginal": "2026-09-26T00:00:00",
  "fechaNueva": "2026-09-26T00:00:00",
  "comentario": "Nuevo comentario"
}
```

#### `GuardarConsultaRequest`

```json
{
  "desde": "2026-09-01T00:00:00",
  "hasta": "2026-09-26T23:59:59",
  "parametros": [],
  "agrupar": []
}
```

#### `CapturaVisitaRequestDto`

```json
{
  "fechaVisita": "2026-09-26T00:00:00",
  "horaVisita": "10:30:00",
  "fechaPagoNegociacion": null,
  "telefonosCapturados": []
}
```

El DTO contiene más datos de la cuenta, domicilio y resultado de la visita; completar el resto con base en `DTOs/Captura/VisitasDTOs/CapturaVisitaRequestDto.cs`.

#### `EditarVisitaRequestDto`

```json
{
  "fechaVisitaKey": "2026-09-26T00:00:00",
  "horaVisitaKey": "10:30:00",
  "campo": 0,
  "valor": "nuevo valor"
}
```

`campo` es un enum (`CampoEdicionVisita`).

#### `DefinicionBusqueda`, `Define`, `Arrepentimiento`, `BloqueoCuentasBusqueda` y DTOs GESPA

Estos endpoints usan JSON directo con nombres de propiedades específicos y algunos conservan nomenclatura camelCase (`fechaInsert`, `segundoInsert`, `fechaHoraInsert`). La forma correcta es:

```json
{
  "propiedadDelDto": "valor",
  "otraPropiedad": null
}
```

Consultar el archivo del DTO correspondiente antes de enviar la petición. No convertir automáticamente esos nombres a PascalCase.

### Peticiones `multipart/form-data`

Los DTOs que contienen `IFormFile` no se mandan como JSON. Ejemplo para `CargaAccionamientosRequestDto`:

```bash
curl -X POST "{BASE_URL}/api/procesos/accionamientos/carga" \
  -H "Authorization: Bearer <JWT>" \
  -F "archivoExcel=@./archivo.xlsx"
```

Los nombres de archivo detectados son:

| DTO | Campo de archivo |
|---|---|
| `CargaAccionamientosRequestDto` | `archivoExcel` |
| `CargaCarteoRequestDto` | `archivoExcel` |
| `CargaVisitasRequestDto` | `archivoExcel` |
| `EliminarVisitasRequestDto` | `archivoExcel` |
| `HistoricoArchivo` | `archivo` |
| `CargarLlamadas2Request` | `archivo` |
| `CargarIntentosRequest` | `archivo` |
| `CargarMetasRequest` | `archivo` + `fechaMeta` + `datosMetas` |

### Ejemplo completo de consumo JSON

```bash
curl -X POST "{BASE_URL}/api/reportes/ProductividadInfo/consultar" \
  -H "Authorization: Bearer <JWT>" \
  -H "Content-Type: application/json" \
  -d '{
    "fechaInicial": "2026-09-01T00:00:00",
    "fechaFinal": "2026-09-26T23:59:59"
  }'
```

La estructura mostrada es una guía de serialización. Los campos obligatorios y reglas de validación definitivos son los que estén declarados en el DTO y en el servicio/controlador correspondiente.

## Actualización de seguridad: subconsultas por configuración (2026-10-10)

Se reforzó `Global/QueryGeneratorService`, reutilizado por búsquedas, visitas, información y el informe de accionamientos, sin alterar las rutas ni los DTOs de sus endpoints. Los operadores derivados de filtros se validan contra la lista permitida; nombres de columnas configurados se validan antes de insertarse en SQL y se delimitan como identificadores; en los dos constructores de `Conteos`, un campo desconocido ya no se trata como nombre de tabla.

Los valores de filtro permanecen parametrizados por Dapper. El servicio carga la configuración guardada por `IdConsulta`; por tanto, campos legítimos fuera de la convención de letras Unicode/números/espacio/`_`/`%`/guion deben verificarse y agregarse explícitamente, no eliminar la validación. El contrato HTTP no cambia. Build y regresión contra configuraciones guardadas Legacy todavía pendientes.

También se corrigió el parseo de comparadores en filtros numéricos y de fecha: se conserva el texto original para distinguir `>=`/`<=`, mientras que la versión sin signos se sigue usando para valores simples. Esto evita degradar accidentalmente los comparadores inclusivos. Los identificadores numéricos Legacy (por ejemplo, `120`) son aceptados por la validación interna.

## Actualización: paridad de Productividad en Línea (2026-10-10)

`POST /api/Productividad/get-productividad` conserva su contrato actual: `Indicador`, `IdsEjecutivos`, `IdEjecutivoPrincipal` y `EsModoHora`. No se agregó ningún parámetro al JSON.

El backend resuelve la jerarquía desde `fn_EjecutivosPropios` usando el principal y filtra los resultados con `IdsEjecutivos`, validando que cada ID recibido pertenezca a esa jerarquía antes de formar el TVP `PS.tbl_Ejecutivos`. No enviar una subconsulta SQL como texto en el body; el filtrado/subconsulta se compone del lado servidor con IDs tipados.

La interfaz y la implementación del servicio se alinearon para pasar `IdsEjecutivos` sin alterar el contrato HTTP. La compilación `dotnet build Loki.csproj --no-restore` pasó con salida e intermedios aislados fuera del repo, excluyendo los `obj/bin` antiguos; la corrida final terminó con código 0, sin errores ni advertencias reportadas. Se ejecutó con `RunAnalyzers=false`; no hubo pruebas de integración ni acceso a la base de datos.

El Legacy añade resumen después de consultar para los indicadores diarios excepto `Sesiones`; suma enteros/doubles/decimales y promedia `Single` y `TimeSpan`. El backend replica el resumen diario dinámico y conserva el tipo `Double` al sumar valores `Double`. Dapper debe exponer los mismos tipos CLR que el `DataTable` Legacy para asegurar paridad exacta por tipo. No se considera verificada la lógica interna del SP `[PS].[ProductividadEnLínea]` porque su definición no está incluida como fuente en los repositorios disponibles.

### Cotejo Legacy ampliado: jerarquía y hora

La fuente `Forms/Menú/2 Consulta/frmProductividad.cs`, líneas 29–61, 64–110 y 128–148, confirma que el ID principal es el ID real del nodo seleccionado. Si ese nodo tiene hijos, Legacy manda `@idEjecutivo=0`; si es hoja, manda su ID. El TVP contiene `Ejecutivo.Dependientes(idNodo)` y puede estar vacío para una hoja. La vista deshabilita modo hora para una hoja (y si estaba marcado vuelve a día), así que una solicitud horaria válida requiere dependientes. Para hoja, en día solo se ofrecen `Sesiones`, `Contactos` y `Negociaciones`; para jerarquía se habilitan además `Porcentajes`, `Tiempos` y `Tiempo Promedio`. Los textos `Sin Contacto`, `Monto Negociaciones` y `Tiempo Promedio` se envían sin espacios al SP.

El backend ahora obtiene los descendientes antes de elegir la vía: SP para día y pivot para hora en jerarquía; valida los IDs de dependientes recibidos contra la jerarquía del principal, permite vacío en hojas y omite el principal del TVP si venía repetido en `IdsEjecutivos`. El controlador ya no rechaza la lista vacía globalmente. El servicio normaliza los espacios de indicador y rechaza modo hora en hoja e indicadores avanzados de día para hoja, en conformidad con los controles Legacy.

El Legacy aplica `DefaultView.Sort` antes de `Funciones.FilaTotales`: `Encargado, Ejecutivo` cuando está la columna `Encargado`, `Ejecutivo` si no, o `Hora` para resultados en filas por hora. El backend replica ese orden diario y ordena también el pivot por `Encargado, Ejecutivo`; agrega la fila resumen después. El pivot Legacy devuelve columnas 6–22; el relleno de horas faltantes solo aplica a resultados con una columna `Hora`, no al pivot, que ya tiene una columna por hora. El backend mantiene `Hora6`…`Hora22` y agrega una fila `Total` sumando los valores horarios.

No se debe presentar el modo hora individual ni el relleno de horas para una hoja como funcionalidad Legacy: la UI la deshabilita. Los parámetros JSON siguen sin cambios. La lógica interna y las fórmulas del SP `[PS].[ProductividadEnLínea]` siguen pendientes de auditar porque no se encontró su definición SQL.

## Actualización: paridad de carga y catálogo de accionamientos (2026-10-10)

`POST /api/procesos/accionamientos/carga` conserva los campos existentes y agrega `FechaAccionamiento` opcional en `multipart/form-data`; si se omite usa hoy. Además de rechazar fechas futuras, el backend replica el mínimo Legacy por cartera y usuario autenticado, sin confiar en identidad enviada en el formulario.

Legacy verifica `Ejecutivo.Datos["Jerarquía"] >= 2` antes de permitir cualquier carga. El backend ahora consulta la jerarquía actual en `dbCollection..Ejecutivos` usando el usuario autenticado y responde `403` si no cumple. El login tampoco emitía el claim `idEjecutivo` que ya requieren la carga y el catálogo: se añadió al JWT a partir del `idEjecutivo` retornado por `[dbMemory].[PS].[IniciaSesión]`. No cambian parámetros ni body de endpoints; los JWT anteriores deben renovarse mediante un nuevo login.

`EsActualizacion=true` en cartera 1/SMS `1606` representa subir el catálogo Amex, no una carga de accionamientos por tipo: usa `Temp.ACCI_SMS_CATA_{idEjecutivo}` y `[dbCollection].[dbo].[7.2.InsertaCatalogoAcc]` con `Activo=1` y fecha de hoy. El Legacy solo expone esta opción al ejecutivo `21340`; el controller ahora aplica esa restricción. Se corrigieron formatos especiales: carteras 1 con `1605/1618/1619` esperan cinco columnas con `Hora`; cartera 7 con tipo de mensaje espera cuatro columnas para SMS y cinco para Email.

La edición de catálogo se expone separada en `GET` y `PUT /api/procesos/accionamientos/catalogo`, solo para ejecutivo `21340`. El GET lista `Mensaje`, `TipoMensaje`, `Descuento`, `Pagos`, `Activo` de cartera 1. El PUT acepta `Registros[]`, exige `Activo` explícito 0/1 y actualiza de forma transaccional; descuentos/pagos nulos se omiten. A diferencia del SQL Legacy, que filtra solo por Mensaje y puede afectar otras carteras/tipos, el backend actualiza la clave compuesta `IdCartera=1 + TipoMensaje + Mensaje` para limitar el alcance a la fila elegida. Esta diferencia de seguridad debe mantenerse documentada.

El build aislado del backend, incluyendo el claim `idEjecutivo` del login y la validación de jerarquía para la carga, terminó con código 0 y 0 errores. Se ejecutó con `WarningLevel=0` y `RunAnalyzers=false`, por lo que no acredita el análisis de advertencias. No se hicieron pruebas de integración ni se ejecutaron SPs contra SQL.

## Auditoría de paridad: resúmenes de consultas (10-oct-2026)


`frmCuentas.RealizaBúsqueda` (conteo) ordena el resultado, agrega `Cuentas %` y `Saldo %` cuando las columnas son numéricas y agrega una fila de totales. El backend aplica esas transformaciones solo cuando `EsDetalleResultado=false`; detalle y exportación conservan la tabla sin resumen. `frmGenerales.RealizaBúsqueda` aplica porcentaje sobre la primera columna y fila de totales para las salidas agregadas; detalle conserva filas crudas y `FilaDeTrabajo` no recibe estas transformaciones. En el contrato HTTP actual, las salidas agregadas son `TipoResultado=1` (`Contar`) y `TipoResultado=3` (`ContarCuentas`, distinto de `idCuenta`).

El conteo `TotalFilasEncontradas` se captura inmediatamente después de ejecutar SQL y antes de agregar la fila sintética `Total`; por ello no incluye esa fila. `Datos` sí contiene el resumen para las salidas agregadas. Se mantienen todas las rutas, parámetros y DTOs HTTP. La equivalencia debe probarse con resultados reales de cada concepto/cartera; no se ejecutó SQL de negocio en esta revisión.

En esta revisión se corrigió el mapeo web de `SearchGeneral.TipoResultado=3`: Legacy `frmGenerales.rdoCuentas` utiliza `ContarCuentas` y el generador produce `COUNT(DISTINCT idCuenta)`. Antes, el DAO lo traducía a `Resultado.Cuentas`, que produce salida por cuenta/`COUNT(*)`. Ahora el 3 existente mapea a `Resultado.ContarCuentas`; no se cambió el JSON ni se añadió un parámetro. `TipoResultado=4` continúa como `FilaDeTrabajo`.

El modo `TipoResultado=2` requiere jerarquía vigente mayor que 1, tal como la visibilidad de `rdoDetalle` en `frmGenerales` y `frmCuentas`. El controller devuelve 403 si un ejecutivo de jerarquía 1 envía el modo directamente, sin confiar en la propiedad `Jerarquia` del body.

`IdConsulta` solo se resuelve como consulta guardada cuando es positivo. Legacy manda `-1` si el checkbox “Consulta” está desactivado y la lista también usa `0` como fila sintética; ambos valores (igual que `null`) deben tomar los parámetros/agrupaciones dinámicos y el filtro de cartera, no buscar una consulta guardada inexistente.

Build aislado posterior a los tres ajustes de Generales (conteo distinto, autorización del modo detalle y sentinel de `IdConsulta`): correcto, 0 errores y advertencia `NU1900` por falta de acceso al feed de auditoría NuGet; `RunAnalyzers=false`, `WarningLevel=0`. No se ejecutaron pruebas HTTP ni SQL.

Build completo posterior a la corrección: `Loki.csproj` compiló con 0 errores y una advertencia `NU1900` (feed NuGet de auditoría inaccesible), usando `RunAnalyzers=false` y `WarningLevel=0`. No se ejecutó una consulta SQL real; falta validar con registros que repitan `idCuenta` que el modo 3 cuenta cuentas distintas.

La compilación aislada del backend completo, incluyendo agregados de cuentas/generales y validación de fecha mínima de accionamientos, terminó correctamente: `dotnet build Loki.csproj --no-restore`, 0 errores y 0 advertencias reportadas. Se compiló con `WarningLevel=0` y `RunAnalyzers=false`; no acredita advertencias ni análisis estático. No hubo pruebas automatizadas de estos resultados ni ejecución contra SQL. La búsqueda de `[PS].[ProductividadEnLínea]` encontró solo sus llamadas C# y ningún script SQL en los repositorios web/Legacy; las fórmulas del SP requieren obtener la definición desde la base o su repositorio de scripts. Las comprobaciones del grafo Graphify tampoco sustituyen esta revisión: el JSON de backend disponible tenía cero aristas pese a que su reporte anunciaba relaciones.

La revisión del mapeo `Comentarios` en `Global/QueryGeneratorService.cs` detectó que el comentario decía `GestionesTelefónicas`, pero `Global/ClasesCoorinQuery.cs` Legacy deja la tabla como `Comentarios` y cambia únicamente el alias a `M`, tanto en filtro como en agrupación. Solo se corrigió el comentario en ambas ramas del backend; no se alteró SQL ni contrato.

La fecha mínima de accionamientos ahora se valida en servidor contra `FechaAccionamiento`, usando el claim autenticado `Usuario` y el `IdCartera` ya existentes. Replicación de `frmAccionamientos`: cartera 1 permite 200 días para `BELF/ONDR/VBRO/SEJN/FRMI/PLCA/LODR/INTH/RGMD/OSGZ/ROAC`, 15 días para `HAKI` y 2 días para otros; cartera 4 permite 180 días a `BELF/ONDR/VBRO/HESA` y hoy para otros; cartera 47 permite 180 días a `BELF/ONDR/VBRO` y hoy para otros; las demás carteras permiten 365 días. Como el request no expresa si se disparó el evento visual de cambio de checkbox, para `HAKI` se usa el máximo rango Legacy observado (15 días), documentando que el selector puede recalcularlo a 2 días. No se agregaron campos ni se alteró el contrato.

## Reportes: brechas de activación y Calidad (10-oct-2026)

`ProductividadInfoController` inyectaba `IProductividadInfoService`, pero faltaba el registro Scoped en `Program.cs`. Se registró junto con la implementación ya existente. El controller ahora también rechaza `IdCartera <= 0` y fechas requeridas ausentes (`default`); no se cambió `ProductividadRequestDto` ni se añadió propiedad.

La revalidación de `frmProductividadMensual` encontró que Legacy limita productos a la cartera elegida y fija `2016-01-01` como mínimo de fechas en cartera 1. `ProductividadInfo` ahora aplica ambos invariantes en servidor: valida `IdProducto` positivo/perteneciente a `IdCartera` mediante `dbCollection..vw_CarterasProductos`, y rechaza fechas anteriores a 2016-01-01 para cartera 1. `IdProducto=null` conserva la consulta para todos los productos de la cartera. No se cambiaron parámetros. El mínimo dinámico `Catálogo.Calendarios()` para otras carteras sigue pendiente de localizarse.

`frmProductividadMensual` selecciona `rdMes` por defecto y traduce el valor permitido del date picker (máximo ayer) a un rango de mes completo. Por eso el reporte del mes actual puede enviar `FechaFinal` posterior a ayer. La excepción de fecha final futura aplica solamente cuando el rango es el mes en curso y tiene inicio día 1/fin último día del mes; así no se aceptan por API meses futuros que Legacy no permite seleccionar. Consultas diarias y rangos parciales conservan máximo ayer. El request no cambia.

Build aislado posterior a la compatibilidad del mes actual: 0 errores y 1 advertencia `NU1900` (feed NuGet no accesible), con analizadores deshabilitados. No hubo pruebas HTTP/SQL.

Revalidación posterior (10-oct-2026): se limitó la excepción a fecha futura al mes calendario actual; el estado anterior aceptaba cualquier rango completo de mes futuro, aunque el selector Legacy tiene `MaxDate=ayer`. No cambia la ruta ni el DTO. `git diff --check` focalizado sin errores; la compilación de esta última corrección no quedó confirmada (los intentos aislados encontraron CS0579 por atributos assembly duplicados o quedaron sin salida y se detuvieron). Sin pruebas HTTP/SQL.

Build aislado posterior a estas validaciones: 0 errores, 1 advertencia `NU1900` por feed NuGet de auditoría inaccesible; `git diff --check` de los archivos de ProductividadInfo limpio. La validación SQL de pertenencia y el SP `dbo.[3.2.ObtenerProductividad]` aún requieren integración.

## Validaciones de ReporteEjecutivos (10-oct-2026)

`frmReporteEjecutivos` exige cartera; producto y encargado son opcionales. Los productos están filtrados por `idCartera`. Si el perfil Legacy del ejecutivo contiene cartera/producto fijos, los combos se ocultan y se preseleccionan. El backend ahora valida `IdCartera > 0`, fechas no-default, producto positivo si se envía, mínimo `2016-01-01` para cartera 1, y preserva la comprobación de rango/fecha final <= ayer. `ReporteEjecutivosService` consulta el alcance fijo del ejecutivo autenticado en `dbCollection..Ejecutivos`; valida el producto contra `vw_CarterasProductos` y conserva la validación de `Encargado` contra los reportes disponibles de ese ejecutivo.

Se mantienen ruta, verbo, request DTO y todos sus campos. Para carteras distintas de 1, el mínimo dinámico Legacy `Catálogo.Calendarios()` sigue sin validarse porque falta su origen backend. Compilar y probar los casos de cartera/producto fijados, encargado válido/no válido y fechas contra SQL de integración.

Build aislado posterior a estas validaciones: 0 errores, 1 advertencia `NU1900` por feed NuGet inaccesible (`RunAnalyzers=false`, `WarningLevel=0`); `git diff --check` de controller/service limpio. Pruebas HTTP y SQL de integración pendientes.

Se añadió `GET /api/reportes/calidad/consultar`, que reproduce la lectura de `frmReporteCalidad` mediante `dbCollection.dbo.ConsultMonitoreo`, parametrizada con el claim `Usuario`; el servidor usa el claim `Servidor`. No recibe parámetros ni body. Devuelve filas dinámicas (incluida respuesta vacía como `200 []`); para Excel, el frontend debe omitir `idEjecutivo_Insert`, `Ejecutivo_Retroalimentación` y `Usuario`, igual que Legacy. El nuevo Controller/Service/DAO está registrado Scoped.

Se detectó wiring faltante en `AuditoriaController` y `ReportesController`: se registraron `IAuditoriaService`/`IAuditoriaDao` y `TuAplicacion.Services.ReporteGeneradorService` como Scoped; Auditoría ahora inyecta su interfaz existente. Las rutas, DTOs y parámetros no cambiaron.

El build aislado posterior al endpoint de Calidad y wiring de Auditoría/Reporte Excel finalizó con 0 errores y una advertencia `NU1900` (feed de auditoría NuGet no disponible), con `RunAnalyzers=false` y `WarningLevel=0`. La recompilación posterior a la validación de fecha mínima VGP también terminó con 0 errores y `NU1900`; no se probaron endpoints contra SQL. La ruta legacy de exportación HSBC sigue sin endpoint: `baseHSBC` contiene campos potencialmente sensibles y la exportación completa fue retenida hasta confirmar autorización y alcance.

La opción Legacy de `frmExportTxt` está condicionada en `frmMenu.cs` a `idEjecutivo` 28916 o 16341, aunque el formulario no repite esa autorización. No existe ruta web equivalente. La exportación completa de `baseHSBC` (datos de cliente/crédito/mensajes) requiere autorización explícita del usuario sobre replicar esos dos IDs en backend y aclarar si se acepta el volumen sin límite que usa Legacy, o indicar un filtro/límite aprobado. No implementar ni exponer mientras eso no se confirme.

## Auditoría de autorización: Consultas > Información

Los formularios Legacy de pagos reportados, pagos, domicilios, correos, comentarios, ofrecimientos y búsquedas detienen la consulta cuando `Ejecutivo.Datos["Jerarquía"] < 2`. Los siete endpoints web equivalentes requerían JWT pero no repetían ese control. Se agregó `MinimumExecutiveHierarchyFilter`: toma `Servidor` e `idEjecutivo` del JWT, consulta la jerarquía vigente en `dbCollection..Ejecutivos` y responde 403 bajo el nivel 2; tokens sin esos claims reciben 401. El filtro se aplicó a `PagosReportados`, `Pagos`, `Domicilios`, `Correos`, `ComentariosInfo`, `Ofrecimientos` y `BusquedasInfo`. No se modificaron rutas, verbos ni DTOs.

El formulario Legacy `frmVGP` también tiene el control de jerarquía y `Global/ClasesCoorinQuery.QueryVGP` conserva el SQL. En el estado actual sí existe `POST /api/informacion/vgp/consultar`: `VgpController` aplica `MinimumExecutiveHierarchyFilter`, y `VgpService` compone `fn_ConsultaVGP` con las columnas y filtros de la consulta guardada, mediante `QueryGeneratorService`. El parámetro SQL de `fn_ConsultaVGP` está parametrizado; el INNER JOIN sólo se agrega cuando la consulta generada contiene SQL. La ruta recibe el DTO compartido `ConsultaPagosRequest`; no se añade DTO ni propiedad HTTP específica de VGP.

El formulario Legacy limita `MinDate`: para cartera 1 usa `2016-01-01`, para las demás `Catálogo.Calendarios()`. El servicio VGP web valida cartera positiva, fechas no-default y orden, y ahora también rechaza fechas previas a `2016-01-01` para cartera 1. No se encontró en backend el origen de `Catálogo.Calendarios()`; por tanto no se inventa una fecha mínima para otras carteras. Falta validar salida y firma efectiva de `dbHistory.dbo.fn_ConsultaVGP` en integración; el grafo o la compilación no sustituyen esa prueba SQL.

## Normalización de filtro opcional Encargado (10-oct-2026)

`frmReporteEjecutivos` inicia `cmbEncargado` sin selección (`SelectedIndex=-1`); el filtro es opcional. `ReporteEjecutivosService` ahora interpreta `Encargado=null`, cadena vacía o solo espacios como ausencia del filtro y elimina espacios externos de un usuario seleccionado antes de validar su pertenencia a la lista permitida y pasarlo a `dbo.[3.3.ReporteEjecutivos]`. Esto evita que clientes JSON que serializan una selección vacía como `""` generen una búsqueda por usuario vacío en lugar de la consulta sin filtro de Legacy. No cambia DTO, ruta ni JSON; `git diff --check` focalizado pasó. No se ejecutaron build ni pruebas SQL/HTTP para este cambio.

## Corrección de subconsulta guardada en reportes de accionamientos (12-oct-2026)

`ReportesServices` consume `ConsultaGenerador.QueryAccionamientos`. El generador de Cuentas llenaba `SqlQueryData.Query`, pero no `SqlQueryText`; el reporte leía esta segunda propiedad y, al evaluar `null != ""`, incorporaba un `INNER JOIN` vacío. Ahora `QueryAccionamientos` toma `Query`, agrega un JOIN solo si contiene SQL no blanco y evita el JOIN en las ramas que no tienen consulta guardada. `GeneraQueryCuentas` asigna también `SqlQueryText` como alias interno de compatibilidad. Se corrigieron además cinco wrappers hermanos para concatenar `SqlQueryData.Query` en vez del objeto completo y para omitir la subconsulta vacía. No se modificaron parámetros/rutas/DTOs ni Legacy. Build completo aislado pasó con 0 errores; se usó `WarningLevel=0` y no hubo pruebas HTTP/SQL reales.

## Paridad del sufijo de expediente `ServerLetter` (12-oct-2026)

Legacy calcula `DataBaseConn.ServerLetter` desde el `DataSource` real: final `123`/`124` → `A`, `126`/`127` → `E`, cualquier otro → `P`. `InformeService` omitía esa letra y el flujo `GET /api/Reportes/generar-excel` dejaba el literal `ServerLetterPlaceholder` en el SQL. Se centralizó la regla en `Global/ServerLetterResolver`; `POST /api/procesos/accionamientos/informe/consultar` la envía como parámetro Dapper interno derivado de la conexión, y la exportación sustituye el marcador con el valor derivado de su `SqlConnection.DataSource`. No se añadió parámetro HTTP ni se alteró el JSON. Build aislado completo pasó con 0 errores y los casos del helper se probaron en memoria; no hubo ejecución HTTP/SQL real.

## Límite mínimo de fechas del Informe de Accionamientos (12-oct-2026)

`frmInformeAccionamientos` asigna `MinDate` a ambos selectores: cartera 1 usa `2016-01-01`; las demás llaman `Catálogo.Calendarios()`. El cuerpo Legacy de esa función ya fue localizado: calcula `DateTime.Today.AddYears(-1)` y retorna el primer día de ese mes. `AccionamientosReportRules` centraliza la regla y los dos flujos Web (informe POST y exportación Excel GET) rechazan fechas Desde/Hasta previas al mínimo. Legacy no configura un máximo; no se agregó esa restricción. Sin campos nuevos ni cambio de JSON. Build aislado final pasó con 0 errores; cálculo probado con cartera 1, cartera normal y fecha bisiesta. No hubo pruebas HTTP/SQL reales.

## Compatibilidad de consulta “Todas” (`IdConsulta=0`) en exportación (12-oct-2026)

El formulario Legacy de Informe de Accionamientos inserta `idConsulta=0` con nombre “- Todas -”. `QueryCuentas` de Legacy devuelve una subconsulta vacía para IDs no positivos; el cero no representa una consulta guardada que deba validarse. `ReporteGeneradorService` ahora omite `GetConsultaConfigAsync` solo para `IdConsulta=0`; para IDs positivos conserva la verificación por cartera. Se aplica a la guarda común previa de reportes Pagos/Accionamientos y mantiene DTO, rutas y parámetros HTTP. Build aislado pasó con 0 errores (`WarningLevel=0`); no hubo prueba HTTP/SQL del caso cero.

## Consultas: rutas verificadas contra los controladores

Las rutas se derivan de los atributos actuales `[Route("api/[controller]")]` y `[HttpGet/HttpPost]`; esta lista prevalece sobre nombres históricos de versiones anteriores:

- `GET /api/Busquedas/consultas?idCartera={id}` lista las consultas guardadas del ejecutivo autenticado disponibles en la cartera.
- `GET /api/Busquedas/consultas/{idConsulta}?idCartera={id}` recupera su configuración; requiere que la consulta pertenezca al ejecutivo y sea visible para la cartera.
- `POST /api/Busquedas/guardar-consulta` guarda, actualiza o elimina: `idConsulta=0` crea; un id existente actualiza; enviar nombre vacío elimina la consulta propia.
- `POST /api/Busquedas/realizar-busqueda` recibe `SearchCriteriaDto`; `IdProducto=0` representa la cartera general.
- `POST /api/Generales/busqueda-general` recibe `SearchGeneral`; `TipoResultado` acepta 1 (contar), 2 (detalle, jerarquía > 1), 3 (cuentas distintas) y 4 (fila de trabajo).
- `POST /api/Busquedas/carga-filas-trabajo` recibe `CargaFilasTrabajo` para agregar el resultado de criterios a una campaña.
- Los históricos usan `POST /api/Historico/individual` (JSON) y `POST /api/Historico/archivo` (multipart/form-data).
- Los catálogos de consulta usan `GET /api/Catalogo/cargaCatalogos`, `/ColumnasProducto`, `/UsuariosRH` y `/Versionamiento`.

`Servidor`, `idEjecutivo` y la jerarquía efectiva se validan desde los claims del token en los controladores protegidos; los campos homónimos del body se conservan por compatibilidad y no otorgan autorización.

## Registro de errores de la web

Usa la tabla legacy `dbCollection..LogErrorApp`. Los registros web llevan `Dominio='WEB'`, el módulo inicia con `Coorin Web: ` y el error con el folio mostrado al usuario, p. ej. `[W1216-A1B2C] Incorrect syntax...`. Servidor, ejecutivo y usuario salen del token.

- `POST /api/LogError` recibe un arreglo JSON de 1 a 50 `LogErrorRequest` (`folio`, `modulo`, `error`, `query`, `fechaHora`) y responde `{ registrados }`.
- `GET /api/LogError?desde={fecha}&hasta={fecha}&texto={texto}` devuelve hasta 200 errores web propios y de subordinados (`fn_EjecutivosPropios`). Sin fechas usa los últimos 7 días; máximo 31 días.
