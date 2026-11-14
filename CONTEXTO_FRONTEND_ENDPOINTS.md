# Guía y Especificación de Endpoints para Frontend: Coorin Web (Loki API)

Esta documentación técnica contiene el catálogo completo de endpoints de la API de **Coorin Web**, detallando rutas, métodos HTTP, requerimientos de autenticación, parámetros de entrada con sus tipos de datos y las estructuras exactas de respuesta JSON (éxito y error) para su consumo desde el cliente frontend.

---

## 1. Convenciones Globales de Integración

### Autenticación y Headers
- **Header estándar:** `Authorization: Bearer <JWT_TOKEN>`
- **Claim de Servidor:** En los endpoints autenticados con `[Authorize]`, el backend extrae automáticamente el servidor de base de datos desde el claim `"Servidor"` incrustado en el token JWT durante el login.
- **Endpoints Anónimos (`[AllowAnonymous]`):** Algunos endpoints de consulta o definición en Gespa permiten el parámetro `Servidor` (o `servidor`) directamente en el cuerpo del JSON (`string`).

### Respuestas de Error Estándar
- **HTTP 400 Bad Request:** `{ "error": "Descripción detallada del error o validación" }`
- **HTTP 401 Unauthorized:** Token JWT ausente, expirado o claim faltante.
- **HTTP 404 Not Found:** `{ "error": "Recurso no encontrado" }` o mensaje específico.
- **HTTP 500 Internal Server Error:** `{ "error": "Error interno del servidor" }`

---

## 2. Módulo de Autenticación (`Auth`)

### Iniciar Sesión
- **Ruta:** `POST /api/Auth/login`
- **Auth:** Pública (`AllowAnonymous`)
- **Request Body:**
```json
{
  "usuario": "string",
  "contraseña": "string",
  "servidor": "string" // Ej: "Albaz", "Cronoss", "Hades", etc.
}
```
- **Response 200 OK:**
```json
{
  "ejecutivo": {
    "idEjecutivo": 12345,
    "nombre": "string",
    "usuario": "string",
    "idCartera": 1,
    "jerarquia": 2,
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```
- **Response 400 BadRequest:**
```json
{
  "loginResult": {
    "mensaje": "Usuario o contraseña inválida.",
    "expiro": false,
    "sesion": false
  }
}
```

---

## 3. Módulo Procesos - Gespa / Collection App

### 3.1. Definición de Cuentas (`DefinicionGespaBusca`)

#### Búsqueda de Cuenta para Definición
- **Ruta:** `POST /api/DefinicionGespaBusca/Buscar`
- **Auth:** Pública (`AllowAnonymous`)
- **Request Body:**
```json
{
  "idCuenta": "string",
  "idCartera": 1,
  "criterioBusqueda": "string",
  "servidor": "string"
}
```
- **Response 200 OK:**
```json
{
  "cartera": "string",
  "producto": "string",
  "cuenta": "string",
  "expediente": "string",
  "situación": "string",
  "nombreDeudor": "string",
  "rfc": "string",
  "númeroCliente": "string",
  "saldo": 1250.50,
  "sucursal": "string"
}
```

#### Aplicar Definición de Cuenta
- **Ruta:** `POST /api/DefinicionGespaBusca/Define`
- **Auth:** Pública (`AllowAnonymous`)
- **Request Body:**
```json
{
  "idCartera": "string",     // ID de cartera (ej. "1")
  "idCuenta": "string",      // Número de cuenta
  "idEjecutivo": "string",   // ID del ejecutivo
  "idSituacion": "string",   // ID de la nueva situación (ej. "1012")
  "selector": "string|null", // Opcional (null para definición individual)
  "comentario": "string",    // Nota u observación
  "servidor": "string"       // Servidor destino
}
```
- **Response 200 OK:**
```json
{
  "mensaje": "Cuenta definida."
}
```
- **Response 400 BadRequest:**
```json
{
  "error": "Mensaje de validación emitido por la base de datos."
}
```

---

### 3.2. Arrepentimientos (`ArrepentimientosGespa`)

#### Búsqueda de Registros para Arrepentimiento
- **Ruta:** `POST /api/ArrepentimientosGespa/Buscar`
- **Auth:** Pública (`AllowAnonymous`)
- **Request Body:**
```json
{
  "idCuenta": "string",
  "idCartera": 1,
  "criterioBusqueda": "Cuenta", // Opciones: "Cuenta", "Teléfono", "Domicilio", "Negociación", "Correo", "Cargo en línea", "Reporte de pago", "Reestructura", "Titular", "Correo WLP", "Dictaminadas", "Elimina Negociación"
  "servidor": "string"
}
```
- **Response 200 OK:** Array con la lista de elementos encontrados según el criterio:
```json
[
  {
    "cartera": "string",
    "cuenta": "string",
    "expediente": "string",
    "situación": "string",
    "nombreDeudor": "string",
    "saldo": 3400.00
  }
]
```

#### Aplicar Arrepentimiento
- **Ruta:** `POST /api/ArrepentimientosGespa/Arrepentimiento`
- **Auth:** Pública (`AllowAnonymous`)
- **Request Body:**
```json
{
  "idCartera": 1,
  "idCuenta": "string",
  "idEjecutivo": 12345,
  "concepto": "Cuenta", // Mismo criterio de búsqueda
  "dato": "string|null",
  "fechaInsert": "2026-09-10T00:00:00Z",       // ISO 8601 o null
  "segundoInsert": "2026-09-10T00:00:00Z",     // ISO 8601 o null
  "fechaHoraInsert": "2026-09-10T10:30:00Z",   // ISO 8601 o null
  "servidor": "string"
}
```
- **Response 200 OK:** `"Actualizacion de manera correcta."` (string plano)
- **Response 400 BadRequest:**
```json
{
  "error": "No se pudo procesar el arrepentimiento con los parámetros proporcionados."
}
```

---

### 3.3. Bloqueo de Cuentas (`BloqueoCuentasGespa`)

#### Búsqueda de Cuenta para Bloqueo
- **Ruta:** `POST /api/BloqueoCuentasGespa/Buscar`
- **Request Body:**
```json
{
  "idCuenta": "string",
  "idCartera": 1,
  "servidor": "string"
}
```
- **Response 200 OK:**
```json
{
  "cartera": "string",
  "producto": "string",
  "cuenta": "string",
  "expediente": "string",
  "situación": "string",
  "bloqueo": true,
  "nombreDeudor": "string",
  "saldo": 5000.00
}
```

#### Aplicar Bloqueo / Desbloqueo
- **Ruta:** `POST /api/BloqueoCuentasGespa/Bloqueo`
- **Request Body:**
```json
{
  "idCuenta": "string",
  "idCartera": 1,
  "idEjecutivo": "12345",
  "comentarios": "string",
  "bloqueo": true, // true = Bloquear / false = Desbloquear
  "servidor": "string"
}
```
- **Response 200 OK:** Objeto devuelto por el SP de bloqueo.
- **Response 400 BadRequest:**
```json
{
  "error": "No se pudo realizar el bloqueo de la cuenta con los parámetros proporcionados."
}
```

---

### 3.4. Comentarios de Cuenta (`Comentarios`)

#### Guardar / Actualizar Comentario
- **Ruta:** `POST /api/Comentarios/modificar`
- **Request Body:**
```json
{
  "idCartera": 1,
  "idCuenta": "string",
  "idEjecutivo": 12345,
  "idSituacion": 1012,
  "comentario": "string", // Obligatorio
  "servidor": "string"
}
```
- **Response 200 OK:**
```json
{
  "mensaje": "Actualizacion realizada con éxito."
}
```
- **Response 400 BadRequest:**
```json
{
  "mensaje": "La cuenta no existe."
}
```

---

### 3.5. Estados de Cuenta (`EstadosDeCuentaGespa`)

#### Consultar Solicitudes de Estado de Cuenta
- **Ruta:** `POST /api/EstadosDeCuentaGespa/EstadosDeCuenta`
- **Request Body:**
```json
{
  "servidor": "string",
  "idCartera": 1,
  "idCuenta": "string"
}
```
- **Response 200 OK:** Array con las solicitudes de estado de cuenta.

#### Modificar Solicitud de Estado de Cuenta
- **Ruta:** `POST /api/EstadosDeCuentaGespa/EstadosDeCuenta/Modificar`
- **Request Body:**
```json
{
  "servidor": "string",
  "idSolicitud": 123,
  "estatus": 1
}
```
- **Response 200 OK:**
```json
{
  "mensaje": "Se actualizo la informacion de manera correcta."
}
```

---

### 3.6. Cargos en Línea (`CargoEnLineaGespa`)

#### Búsqueda de Autorización
- **Ruta:** `POST /api/CargoEnLineaGespa/BusquedaAutorizar`
- **Request Body:**
```json
{
  "servidor": "string",
  "idCartera": 1,
  "idCuenta": "string"
}
```
- **Response 200 OK:** Datos de la autorización encontrada.

#### Ejecutar Autorización / No Autorización
- **Ruta:** `POST /api/CargoEnLineaGespa/EjecutaAutorizar`
- **Request Body:**
```json
{
  "servidor": "string",
  "idCartera": 1,
  "idCuenta": "string",
  "autorizado": true
}
```
- **Response 200 OK:**
```json
{
  "mensaje": "Proceso correcto"
}
```

---

## 4. Módulo Procesos - Visitas Domiciliarias

### 4.1. Buscar Cuenta y Domicilios para Captura
- **Ruta:** `GET /api/procesos/visitas/captura/buscar-cuenta`
- **Auth:** Requerida (`Bearer JWT`)
- **Query Params:**
  - `idCartera` (`int`, obligatorio): ID de la cartera.
  - `cuentaOrExpediente` (`string`, obligatorio): Número de cuenta o expediente.
  - `esExpediente` (`boolean`, opcional, default `false`).
- **Response 200 OK:**
```json
{
  "cuenta": {
    "idCuenta": "string",
    "nombreDeudor": "string",
    "expediente": "string",
    "saldo": 15000.00
  },
  "domicilios": [
    {
      "idDomicilio": 101,
      "calle": "Av. Principal",
      "numeroExterior": "123",
      "numeroInterior": "A",
      "codigoPostal": "01000",
      "colonia": "Centro",
      "estado": "CDMX"
    }
  ]
}
```

### 4.2. Guardar Captura de Visita
- **Ruta:** `POST /api/procesos/visitas/captura/guardar`
- **Auth:** Requerida (`Bearer JWT`)
- **Request Body:**
```json
{
  "idEjecutivo": 12345,
  "idCartera": 1,
  "idCuenta": "string",
  "idDomicilio": 101,
  "fechaVisita": "2026-09-10T00:00:00Z",
  "horaVisita": "14:30:00",
  "usuarioVisitador": "ABCD",
  "idHabitacion": 1,
  "idContacto": 2,
  "idParentesco": 3,
  "idSituacion": 4,
  "idCausaNoPago": 5,
  "idSucursal": 10,
  "atendio": "string",
  "comentario": "string",
  "colorFachada": "string",
  "colorPuerta": "string",
  "colorHerreria": "string",
  "pisos": 2,
  "idVivienda": 1,
  "idEconomico": 1,
  "nombrePropietario": "string",
  "autoMarca": "string",
  "autoModelo": "string",
  "autoColor": "string",
  "autoPlacas": "string"
}
```
- **Response 200 OK:**
```json
{
  "message": "Visita guardada exitosamente."
}
```

### 4.3. Carga Masiva de Visitas (Excel)
- **Ruta:** `POST /api/procesos/visitas/carga`
- **Auth:** Requerida (`Bearer JWT`)
- **Content-Type:** `multipart/form-data`
- **Form Data:**
  - `archivoExcel`: Archivo binario `.xlsx` o `.xls`.
  - `idCartera`: `int`
  - `complemento`: `boolean`
- **Response 200 OK:**
```json
{
  "totalRegistros": 150,
  "registrosProcesados": 145,
  "registrosConError": 5,
  "errores": [
    {
      "fila": 12,
      "cuenta": "1234567890",
      "motivo": "Formato de fecha inválido."
    }
  ]
}
```

### 4.4. Consulta y Reporte de Visitas
- **Ruta:** `POST /api/procesos/visitas/consulta`
- **Auth:** Requerida (`Bearer JWT`)
- **Request Body:**
```json
{
  "idCartera": 1,
  "fechaInicio": "2026-09-01T00:00:00Z",
  "fechaFin": "2026-09-10T23:59:59Z",
  "idConsulta": 1,
  "complemento": false
}
```
- **Response 200 OK:** Array de objetos dinámicos con los resultados tabulares de visitas.

### 4.5. Corregir Visita Domiciliaria
- **Buscar Visitas por Cuenta:** `GET /api/procesos/visitas/corregir/buscar?idCartera=1&idCuenta=string`
- **Response 200 OK:** Lista de visitas registradas para seleccionar.
- **Actualizar Visita:** `POST /api/procesos/visitas/corregir/actualizar`
- **Response 200 OK:** `{ "mensaje": "Visita corregida exitosamente." }`

### 4.6. Eliminar Visitas Masivamente
- **Ruta:** `POST /api/procesos/visitas/eliminar`
- **Auth:** Requerida (`Bearer JWT`)
- **Content-Type:** `multipart/form-data`
- **Form Data:**
  - `archivoExcel`: Archivo Excel con columnas exactas: `Cuenta`, `FechaVisita`, `HoraVisita`.
  - `idCartera`: `int`
- **Response 200 OK:**
```json
{
  "totalEliminados": 25,
  "mensaje": "Visitas eliminadas correctamente."
}
```

---

## 5. Módulo Administración Gespa

### 5.1. Catálogos
- **Obtener Catálogos:** `GET /api/Catalogos/catalogos`
  - **Response 200 OK:**
  ```json
  [
    {
      "idCatalogo": 1,
      "catálogo": "Carteras",
      "descripción": "Listado general de carteras"
    }
  ]
  ```
- **Obtener Valores de Catálogo:** `GET /api/Catalogos/valores-catalogo`
  - **Response 200 OK:**
  ```json
  [
    {
      "idValor": 101,
      "idCatálogo": 1,
      "valor": "Activa",
      "detalle": "Cartera en operación"
    }
  ]
  ```

### 5.2. Campos por Pantalla
- **Verificar Tabla de Producto:** `GET /api/CamposPantalla/existe-tabla-producto/{idProducto}`
  - **Response 200 OK:** `true` o `false` (boolean).
- **Obtener Campos Configurables:** `GET /api/CamposPantalla/obtener/{idProducto}`
  - **Response 200 OK:** Lista de campos y controles configurados para el formulario de ese producto.

### 5.3. Frases Motivacionales
- **Guardar Frase:** `POST /api/Frases/guardar`
- **Auth:** Requerida (`Bearer JWT`)
- **Request Body:**
```json
{
  "textoFrase": "string"
}
```
- **Response 200 OK:**
```json
{
  "message": "Frase motivacional guardada exitosamente."
}
```

### 5.4. Scripts / Speeches de Cobranza
- **Actualizar Script:** `PUT /api/Scripts/Actualizar - Irene`
- **Auth:** Requerida (`Bearer JWT`)
- **Request Body:**
```json
{
  "idScript": 10,
  "texto": "string",
  "idCartera": 1
}
```
- **Response 200 OK:**
```json
{
  "message": "Script con IdScript 10 actualizado exitosamente.",
  "rowsAffected": 1
}
```

---

## 6. Módulo Administración Campañas y Carteras

### 6.1. Carteras
- **Obtener Carteras:** `GET /api/campañas/carteras`
  - **Response 200 OK:** Array con la lista de carteras asignadas al servidor del JWT.
- **Obtener Carteras con Productos:** `GET /api/campañas/carteras-productos`
  - **Response 200 OK:** Array con relación de carteras y sus productos activos.

---

## 7. Módulo Consulta de Cuentas

### 7.1. Búsqueda Multifactorial
- **Ruta:** `POST /api/busqueda`
- **Auth:** Requerida (`Bearer JWT`)
- **Request Body:**
```json
{
  "idCartera": 1,
  "parametro": "string", // Cuenta, teléfono, RFC o nombre
  "tipoBusqueda": 1      // 1 = Cuenta, 2 = Teléfono, 3 = RFC, etc.
}
```
- **Response 200 OK:** Array con cuentas coincidentes y detalles generales.

---

## 8. Módulo Reportes

- **Día del Ejecutivo:** `POST /api/DiaDelEjecutivo/DiaDelEjecutivo` (JWT requerido). Enviar JSON `{ "idEjecutivo": "12345", "fecha": "2026-09-10", "servidor": "albaz" }`. `servidor` se conserva como campo requerido por compatibilidad, pero backend selecciona la conexión usando el claim `Servidor`; el ejecutivo solicitado debe ser el titular del token o pertenecer a su jerarquía. `fecha` debe ser `yyyy-MM-dd`, entre `2016-06-23` y ayer inclusive. La respuesta 200 es una lista ordenada por `horaInicio`, con las claves `horaInicio`, `horaFin`, `duracion`, `tiempoEnCuenta`, `acción`, `modo`, `resultado`, `cuenta` y `teléfono`; `duracion` y `tiempoEnCuenta` se serializan como texto de duración. No invocar como GET ni enviar esos valores en query string.
- **Reporte Ejecutivos:** `GET /api/reportes/ejecutivos?idCartera=1&idEjecutivo=12345`
- **Reportes al Cliente:** `POST /api/reportes/cliente/generar`
- **Productividad:** `GET /api/reportes/productividad?idCartera=1&fechaInicio=2026-09-01&fechaFin=2026-09-10`

**Fechas de Reportes al Cliente:** para reportes que requieren `FechaHasta`, Legacy permite seleccionar hasta hoy (`dtpHasta.MaxDate = DateTime.Today` al preparar la ventana); el backend también acepta hoy y rechaza fechas futuras. Respeta el mínimo por cartera que entrega/valida la definición backend: cartera 1 desde `2016-01-01`, otras carteras desde el primer día del mes correspondiente a hace un año. No agregues parámetros al body existente.

## 9. Integración de `frmCuentas`: contrato real del payload

### 9.1. Diferencia entre el payload del frontend y el DTO backend

El endpoint `POST /api/Busquedas/realizar-busqueda` recibe `SearchCriteriaDto`. Cada elemento de `Parametros` debe cumplir el contrato de `ParametroDto`:

```csharp
public class ParametroDto
{
    public string Concepto { get; set; }
    public string Campo { get; set; }
    public string Valores { get; set; }
    public string? Parámetros { get; set; }
    public string? Dato { get; set; }
}
```

El frontend estaba enviando un modelo visual distinto:

```json
{
  "concepto": "Producto",
  "campo": "120",
  "signo": ">",
  "tipoValor": "texto",
  "valorTexto": "2"
}
```

Ese objeto no contiene `Valores`, por lo que ASP.NET responde `400` con `Parametros[0].Valores: The Valores field is required.`

### 9.2. Payload correcto

```json
{
  "servidor": "albaz",
  "idCartera": 1,
  "idProducto": 1,
  "esDetalleResultado": true,
  "parametros": [
    {
      "concepto": "Producto",
      "campo": "120",
      "valores": ">2",
      "parámetros": ">2",
      "dato": "int"
    }
  ],
  "agrupar": [
    {
      "campo": "120",
      "concepto": "Producto"
    },
    {
      "campo": "30",
      "concepto": "Producto"
    }
  ],
  "jerarquiaEjecutivo": 4
}
```

Reglas:

- `valores`: expresión completa usada por el generador, por ejemplo `>2`, `=1012`, `<>ABC` o `>=2026-09-01`.
- `parámetros`: expresión interna equivalente; debe conservarse para compatibilidad con consultas guardadas.
- `dato`: `list`, `char`, `int` o `date`.
- Para operadores `>`, `<`, `>=` y `<=`, un valor numérico debe usar `dato: "int"`; una fecha debe usar `dato: "date"`.
- Para campos de catálogo de `Cuenta`, usar el `idValor`, no la etiqueta visible.
- `signo`, `tipoValor` y `valorTexto` pueden existir en el estado interno del frontend, pero deben transformarse antes de enviar el request.

### 9.3. Adaptador frontend obligatorio

```ts
type QueryBuilderRow = {
  concepto: string;
  campo: string;
  signo: "<" | "<=" | "=" | ">=" | ">" | "<>";
  tipoValor: "catalogo" | "texto" | "numero" | "fecha" | "bit";
  valorTexto?: string;
  idValor?: number;
};

function toParametroDto(row: QueryBuilderRow) {
  const rawValue = row.tipoValor === "catalogo"
    ? String(row.idValor)
    : String(row.valorTexto ?? "").trim();

  const dato = row.tipoValor === "numero" ? "int"
    : row.tipoValor === "fecha" ? "date"
    : row.tipoValor === "catalogo" ? "list"
    : row.tipoValor === "bit" ? "int"
    : "char";

  return {
    Concepto: row.concepto,
    Campo: row.campo,
    Valores: `${row.signo}${rawValue}`,
    Parámetros: `${row.signo}${rawValue}`,
    Dato: dato,
  };
}
```

### 9.4. Schema Zod del request

```ts
import * as z from "zod";

const parametroApiSchema = z.object({
  Concepto: z.string().min(1),
  Campo: z.string().min(1),
  Valores: z.string().min(1, "El valor del parámetro es obligatorio."),
  Parámetros: z.string().optional(),
  Dato: z.enum(["list", "char", "int", "date"]).optional(),
});

export const realizarBusquedaRequestSchema = z.object({
  servidor: z.string().min(1),
  idCartera: z.coerce.number().int().positive(),
  idProducto: z.coerce.number().int().nonnegative(), // 0 = consulta general de cartera
  desdeFecha: z.coerce.date().optional(),
  esDetalleResultado: z.boolean(),
  idConsulta: z.coerce.number().int().positive().nullable().optional(),
  parametros: z.array(parametroApiSchema).default([]),
  agrupar: z.array(z.object({
    Campo: z.string().min(1),
    Concepto: z.string().min(1),
  })).default([]),
  jerarquiaEjecutivo: z.coerce.number().int().min(0),
});
```

## 10. Faltantes de endpoints para completar `frmCuentas`

### 10.1. Carga de consultas guardadas

`frmCuentas` necesita una lista con `idConsulta`, `idProducto`, `idCartera`, `NombreConsulta` y `Desde`, y después los detalles de `ConsultaParámetros` y `ConsultaAgrupar`.

Estos endpoints públicos están disponibles para cargar las consultas propias que Legacy muestra en el selector. Ambos requieren JWT y filtran por ejecutivo autenticado; la cartera limita la lista/detalle a consultas vinculadas directamente a ella o a uno de sus productos.

```text
GET /api/Busquedas/consultas?idCartera={idCartera}
GET /api/Busquedas/consultas/{idConsulta}?idCartera={idCartera}
```

La lista responde un arreglo con `idConsulta`, `idProducto`, `idCartera`, `nombreConsulta` y `desde`. El detalle devuelve esos campos más `parametros[]` (`concepto`, `campo`, `valores`, `parametros`, `dato`) y `agrupar[]` (`concepto`, `campo`, `origen`). `idCartera` e `idConsulta` deben ser positivos; si el registro no pertenece al usuario o no está disponible para la cartera, el detalle devuelve 404. Si `idProducto` del detalle es `null`, envíe `IdProducto=0` al ejecutar la búsqueda para representar la consulta general de cartera. Ejemplo de respuesta de detalle:

```json
{
  "idConsulta": 10,
  "idProducto": 1,
  "idCartera": 1,
  "nombreConsulta": "Consulta ejemplo",
  "desde": "2026-09-01T00:00:00Z",
  "parametros": [
    {
      "concepto": "Cuenta",
      "campo": "Situación",
      "valores": "=1012",
      "parámetros": "=1012",
      "dato": "list"
    }
  ],
  "agrupar": []
}
```

### 10.1.1. Consultas del ejecutivo y datos asociados

Además de las rutas de frmCuentas descritas arriba, existe GET /api/info-ejecutivo/consultas/{idEjecutivo}. Requiere JWT; idEjecutivo va en la ruta y debe ser el propio usuario autenticado o alguien de su jerarquía. No lleva body ni query parameters. Ejecuta [dbo].[1.5.ConsultasEjecutivo].

La respuesta es un objeto con tres arreglos planos:

- consultas: { idConsulta, nombreConsulta, idProducto, idCartera, desde }
- parametros: { idParámetro, idConsulta, concepto, campo, valores, parámetros, dato }
- agrupar: { idAgrupar, idConsulta, campo, concepto }

Asocia parámetros y agrupaciones con la consulta elegida filtrando por idConsulta. No esperes que el servidor devuelva esos arreglos anidados. En los filtros conserva valores y parámetros: para dato=list, valores puede ser la etiqueta y parámetros el ID de catálogo; dato=char o int puede llevar una expresión directamente reutilizable. Las claves idParámetro y parámetros llevan tilde en el JSON.

Este endpoint no sustituye GET /api/Busquedas/consultas ni GET /api/Busquedas/consultas/{idConsulta}?idCartera=...: esos dos son para el flujo de frmCuentas y aplican el filtro de cartera; info-ejecutivo entrega consultas, filtros y agrupaciones del ejecutivo solicitado.

### 10.2. Columnas configurables por cartera

Legacy carga `Producto_<idProducto>` cuando hay un producto seleccionado y `Cartera_<idCartera>` en modo general. El mismo endpoint ahora acepta el parámetro opcional `idCartera` para este segundo caso:

```text
GET /api/Catalogo/ColumnasProducto?servidor=...&idProducto=...
GET /api/Catalogo/ColumnasProducto?servidor=...&idProducto=0&idCartera=...
```

En la búsqueda `POST /api/Busquedas/realizar-busqueda`, `IdProducto=0` significa consulta general de la cartera; los valores negativos no son válidos. La respuesta del endpoint de columnas conserva el mismo formato (lista de nombres) y excluye `idCuenta`, como Legacy. El backend valida además que cada campo de concepto `Producto` en filtros y agrupaciones exista en la tabla correspondiente, evitando aceptar columnas arbitrarias enviadas fuera de la UI.

### 10.3. Valores de catálogos filtrables

El frontend necesita `idCatalogo` para resolver `cmbValores`:

```text
GET /api/Catalogos/valores-catalogo
```

La respuesta debe incluir:

```json
{
  "idValor": 1012,
  "idCatalogo": 2,
  "valor": "Situación ejemplo",
  "detalle": "...",
  "activo": true,
  "orden": 1
}
```

El DTO actual no expone `idCatalogo` en todos los contratos. Debe agregarse o habilitarse una ruta filtrada:

```text
GET /api/Catalogos/valores-catalogo/{idCatalogo}
```

### 10.4. Exportación de detalle

El Legacy genera un Excel cuando `esDetalleResultado = true`. El backend tiene activa la descarga autenticada:

```text
GET /api/Busquedas/download-excel?filename={filename}
```

El frontend debe tomar el `filename` devuelto por la búsqueda y descargar el archivo como blob; no debe reconstruirlo desde SQL ni enviar identidad del ejecutivo. El filename esperado es `Cuentas_{GUID}.xlsx`. El backend vincula el archivo al `Servidor` y `idEjecutivo` del token que lo generó y responde 404 si el propietario no coincide. El Excel aplica el enmascaramiento de cuentas según jerarquía antes de entregarse. La descarga conserva el endpoint y el query parameter existentes; el almacenamiento del Excel y su metadato `.owner` debe ser compartido o contar con afinidad en despliegues de varias instancias.

Preferencia acordada: no implementar limpieza automática ni retención/borrado programado de estos archivos Excel. El frontend conserva el filename devuelto y no debe asumir que puede eliminar o regenerar el archivo.

### 10.5. Carga de filas de trabajo

El botón equivalente a `picAddCampaign_Click` genera una consulta dinámica con los filtros actuales y abre la selección de campaña. Para la Web, el endpoint activo carga esos criterios directamente:

```text
POST /api/Busquedas/carga-filas-trabajo
Authorization: Bearer <JWT>
Content-Type: application/json
```

Body basado en `CargaFilasTrabajo`:

```json
{
  "IdCampania": 42,
  "IdConsulta": null,
  "IdCartera": 1,
  "IdProducto": 0,
  "DesdeFecha": "2026-09-13",
  "IncluirCuenta": true,
  "IncluirUsuario": false,
  "IncluirTelefono": false,
  "Parametros": [],
  "Agrupar": []
}
```

`IdProducto` (nuevo campo) es número/ID; `0` significa vista general de cartera. `DesdeFecha` (nuevo campo nullable) es fecha ISO; si se omite, el backend usa un mes antes de hoy. Los demás campos del body ya existían en `CargaFilasTrabajo`. `IdConsulta` debe ir `null` para criterios dinámicos; consultas guardadas usan `POST /api/carteras/cargar-consulta`. `IncluirCuenta` se conserva por compatibilidad, pero la cuenta siempre forma parte de la consulta como en Legacy (`chkCuenta` marcado y deshabilitado). `IncluirUsuario` e `IncluirTelefono` son booleanos que controlan los campos adicionales al cargar filas.

El backend obtiene servidor/ejecutivo del JWT, rechaza campañas fuera de las campañas del ejecutivo, valida que el producto pertenezca a la cartera y que cada columna dinámica de Producto exista, arma la consulta en servidor con los filtros/agrupaciones recibidos y ejecuta la carga. No enviar SQL ni servidor en el body. Respuesta: `{ "mensaje": "...", "resultado": [...] }`; el SQL generado no se devuelve. Errores de validación retornan 400, falta de autenticación 401 y campaña fuera de alcance 403.

## 11. Inconsistencias de seguridad

- `realizar-busqueda` tiene `[Authorize]` en el método, pero el controlador mantiene comentado el `[Authorize]` de clase.
- `guardar-consulta` usa `[AllowAnonymous]` aunque exige el claim `Servidor`; debe protegerse con JWT.
- El frontend no debe enviar libremente `idEjecutivo` ni `jerarquiaEjecutivo`; deben derivarse de la sesión/token o validarse en backend.

## 12. Regla obligatoria: ID vs texto por parámetro

Todos los endpoints deben documentar si cada dato se envía como ID, texto, número, fecha, booleano o expresión. Para `frmCuentas`, la regla depende de `Dato` y del tipo de campo.

### 12.1. Parámetros generales del request

| Propiedad | Tipo de envío | Ejemplo | Regla |
|---|---|---|---|
| `servidor` | texto | `"albaz"` | nombre técnico del servidor, no etiqueta visible |
| `idCartera` | número/ID | `1` | nunca enviar `"BBVA"` o el nombre de cartera |
| `idProducto` | número/ID | `1` | nunca enviar el nombre del producto |
| `idConsulta` | número/ID o `null` | `10` | `null` cuando la consulta se construye manualmente |
| `idEjecutivo` | número/ID | `12345` | debe salir de sesión/token; no del texto del usuario |
| `jerarquiaEjecutivo` | número | `4` | debe validarse en backend |
| `esDetalleResultado` | booleano | `true` | no enviar `"true"` como texto |
| `desdeFecha`/`Desde` | fecha ISO | `"2026-09-11T00:00:00Z"` | normalizar antes del request |

### 12.2. Propiedades de `ParametroDto`

| Propiedad | Tipo | Ejemplo | Qué representa |
|---|---|---|---|
| `Concepto` | texto controlado | `"Cuenta"` | grupo funcional, no ID |
| `Campo` | texto controlado/dinámico | `"Situación"` o `"120"` | nombre de campo o columna; no enviar `idValor` aquí |
| `Valores` | texto con formato de expresión | `"=1012"`, `">2"`, `"=\\\"ABC\\\""` | valor que consume el generador de consultas |
| `Parámetros` | texto con formato de expresión | `"=1012"`, `">2"` | expresión interna compatible con consultas guardadas |
| `Dato` | texto enum | `"list"`, `"char"`, `"int"`, `"date"` | indica cómo interpretar `Valores` |

### 12.3. Regla por tipo de campo

| Tipo de filtro | `Dato` | Qué enviar dentro de `Valores` | Ejemplo |
|---|---|---|---|
| Catálogo de `Cuenta` | `list` | ID numérico del valor, no etiqueta | `"=1012"` |
| Lista de varios valores | `list` | IDs separados según formato soportado | `"=1012,=1015"` |
| Texto/RFC/usuario/comentario | `char` | texto, con el formato de comillas requerido por el generador | `"=\\\"ABC123\\\""` |
| Número/conteo/columna numérica | `int` | número sin comillas | `">2"` |
| Fecha | `date` | fecha normalizada `yyyy-MM-dd`, con comillas si el generador lo requiere | `">'2026-09-01'"` |
| Booleano (`TablaBit`) | `int` o tipo acordado por el backend | `0` o `1`, no `"Sí"`/`"No"` | `"=1"` |
| Columna dinámica de producto | según columna | ID, texto, número o fecha según metadata | `">2"` |

### 12.4. Mapeo de dropdown a request

El dropdown debe mantener dos valores distintos:

```ts
type SelectOption = {
  value: number | string; // ID técnico
  label: string;          // texto visible
};
```

Ejemplo de catálogo:

```json
{
  "value": 1012,
  "label": "Situación activa"
}
```

Al seleccionar esa opción:

```json
{
  "Campo": "Situación",
  "Valores": "=1012",
  "Parámetros": "=1012",
  "Dato": "list"
}
```

No enviar:

```json
{
  "Valores": "=Situación activa"
}
```

### 12.5. Conversión desde el estado visual del frontend

```ts
function toApiParameter(row: {
  concepto: string;
  campo: string;
  signo: string;
  tipoValor: "catalogo" | "texto" | "numero" | "fecha" | "bit";
  valorTexto?: string;
  idValor?: number;
}) {
  const value = row.tipoValor === "catalogo"
    ? String(row.idValor ?? "")
    : String(row.valorTexto ?? "").trim();

  const dato = {
    catalogo: "list",
    texto: "char",
    numero: "int",
    fecha: "date",
    bit: "int",
  }[row.tipoValor];

  return {
    Concepto: row.concepto,
    Campo: row.campo,
    Valores: `${row.signo}${value}`,
    Parámetros: `${row.signo}${value}`,
    Dato: dato,
  };
}
```

### 12.6. Parámetros de catálogos y dropdowns

| Endpoint | Parámetro | Tipo obligatorio |
|---|---|---|
| `/api/Catalogo/cargaCatalogos` | `servidor` | texto |
| `/api/Catalogo/ColumnasProducto` | `servidor` | texto |
| `/api/Catalogo/ColumnasProducto` | `idProducto` | número/ID; `0` selecciona columnas de cartera general |
| `/api/Catalogo/ColumnasProducto` | `idCartera` | número/ID opcional; requerido si `idProducto=0` |
| `/api/Catalogo/UsuariosRH` | `servidor` | texto |
| `/api/Catalogo/UsuariosRH` | `usuario` | texto de usuario |
| `/api/Catalogo/Versionamiento` | `servidor` | texto |
| `/api/CamposPantalla/obtener/{idProducto}` | `idProducto` | número/ID en ruta |
| `/api/CamposPantalla/existe-tabla-producto/{idProducto}` | `idProducto` | número/ID en ruta |
| `/api/campañas/campañas-encargado/{idEncargado}/{idCartera}/{idProducto}` | todos los segmentos | números/IDs |

### 12.7. Validación Zod recomendada

```ts
const id = z.coerce.number().int().positive();

const parametroDtoSchema = z.object({
  Concepto: z.string().min(1),
  Campo: z.string().min(1),
  Valores: z.string().min(1),
  Parámetros: z.string().optional(),
  Dato: z.enum(["list", "char", "int", "date"]).optional(),
});

const searchCriteriaSchema = z.object({
  servidor: z.string().min(1),
  idCartera: id,
  idProducto: id,
  idConsulta: id.nullable().optional(),
  esDetalleResultado: z.boolean(),
  desdeFecha: z.coerce.date().optional(),
  jerarquiaEjecutivo: z.coerce.number().int().min(0),
  parametros: z.array(parametroDtoSchema),
  agrupar: z.array(z.object({
    Campo: z.string().min(1),
    Concepto: z.string().min(1),
  })),
});
```

El principio general es: IDs para identificar entidades y valores de catálogo; texto para nombres, conceptos y campos; expresiones serializadas únicamente dentro de `Valores` y `Parámetros`; fechas en ISO al nivel del request y normalizadas a `yyyy-MM-dd` dentro de la expresión cuando el generador lo exige.

## 13. Reporte mensual de productividad (`ProductividadInfo`)

El formulario Legacy `frmProductividadMensual` usa el procedimiento `dbo.[3.2.ObtenerProductividad]` en `dbHistory`; no calcula las métricas en el formulario, carga el resultset y lo exporta completo a Excel. El endpoint Web equivalente es:

```text
POST /api/reportes/ProductividadInfo/consultar
Authorization: Bearer <JWT>
Content-Type: application/json
```

Body existente (no enviar SQL ni subquery):

```json
{
  "IdCartera": 1,
  "IdProducto": null,
  "FechaInicial": "2026-10-01",
  "FechaFinal": "2026-10-31"
}
```

`IdCartera` es entero/ID positivo. `IdProducto` es entero/ID o `null`; `null` significa todos los productos de esa cartera, igual al `DBNull` del Legacy. Las fechas son fechas ISO, no texto de presentación. Respuesta exitosa: arreglo de objetos `ProductividadDto`; sin filas el endpoint responde 404. El backend obtiene `Servidor` e `idEjecutivo` del JWT, valida el alcance del ejecutivo y la pertenencia del producto a la cartera, el mínimo de fechas por cartera, el orden del rango y el máximo de ayer; solo permite una fecha final futura cuando el request representa el mes en curso completo.

El Legacy calcula el fin mensual con `DateTime.DaysInMonth(DateTime.Now.Year, dtpFin.Value.Month)`, no con el año seleccionado. Esto puede truncar febrero histórico bisiesto o formar un día final incorrecto. La validación Web usa el año de las fechas solicitadas para reconocer un mes completo actual; el formulario Legacy no agrega métricas y no se deben replicar cálculos en frontend. No se recomienda copiar el defecto del año de calendario actual al armar fechas históricas.

**Pendiente de contrato de salida:** el DTO Web solo serializa las propiedades declaradas; el Legacy conserva todas las columnas del resultset. Hasta cotejar nombres/alias con la definición desplegada del procedimiento o un resultado Legacy de prueba, no se puede asegurar que ambas salidas tengan todas las mismas columnas. El campo `TiempoEnCuentaChat` del DTO podría corresponder a un alias de `TiempoEnCuentasChat`; no asumir el mapeo sin esa evidencia.

## 14. Productividad en Línea (`ProductividadEnLínea`)

```text
POST /api/Productividad/get-productividad
Authorization: Bearer <JWT>
Content-Type: application/json
```

El request conserva los campos existentes; no contiene subquery ni SQL:

```json
{
  "Indicador": "Contactos",
  "IdsEjecutivos": [],
  "IdEjecutivoPrincipal": 123,
  "EsModoHora": false
}
```

`IdEjecutivoPrincipal` es el ID del nodo seleccionado. `IdsEjecutivos` es una lista opcional de IDs subordinados permitidos; arreglo vacío significa todos los dependientes de ese nodo. No enviar nombres de usuario en esos campos. `EsModoHora` es booleano y `Indicador` texto de la opción visible, por ejemplo `Monto Negociaciones` (el backend normaliza espacios y casing).

El frontend debe replicar la disponibilidad Legacy según el nodo del árbol:

- Nodo hoja: “Hora” está deshabilitado y, si estaba seleccionado, Legacy cambia a “Día”. En Día se ofrecen `Sesiones`, `Contactos` y `Negociaciones`. No enviar `EsModoHora=true` para una hoja.
- Nodo con dependientes: en Día se ofrecen `Sesiones`, `Contactos`, `Negociaciones`, además de `Porcentajes`, `Tiempos` y `Tiempo Promedio`; en Hora se ofrecen `Cuentas`, `Titulares`, `Conocidos`, `Desconocidos`, `Sin Contacto`, `Negociaciones`, `Monto Negociaciones` y `Saldo Solucionado`.
- La selección y jerarquía se validan/reconstruyen en backend desde el ejecutivo autenticado; el cliente no controla `Servidor` ni debe enviar consultas SQL. Las fórmulas diarias las ejecuta `[PS].[ProductividadEnLínea]`; el modo Hora jerárquico consulta y pivota los campos de `PS.Productividad` en columnas 6–22.

La respuesta contiene `Datos`, `Modo`, `Indicador` y `TotalRegistros`. `TotalRegistros` replica el contador de ejecutivos Legacy, no el número de filas visuales: hoja = 1; jerarquía de `Sesiones` = filas devueltas; otros indicadores jerárquicos = filas menos resumen. En `Sesiones`, el campo actual `idEncargado` es texto con el nombre del encargado, no un ID numérico; mapearlo visualmente como `Encargado` sin cambiar el nombre JSON del contrato vigente.
### Exportación de reportes: identidad, filename y campo Cuenta (13-oct-2026)

`GET /api/Reportes/generar-excel` y `POST /api/Reportes/generar-excel-post` mantienen sus contratos actuales. No se añadió `idEjecutivo` al query ni al JSON: el backend lo obtiene del JWT y lo usa internamente para validar jerarquía. La respuesta es un archivo XLSX inmediato; el nombre `Reporte_{tipoReporte}_{timestamp}.xlsx` lo genera el backend. `sheetName` (GET) / `SheetName` (POST) es únicamente el nombre de la pestaña, no un filename. El cliente debe conservar el nombre enviado en `Content-Disposition`; no envíe ni reconstruya una ruta/filename de descarga.

Si el resultado contiene una columna `Cuenta`, el backend la enmascara antes de exportarla según jerarquía y cartera con la misma regla de la búsqueda de detalle. No es necesario enmascarar otra vez del lado frontend. Si el token no contiene un `idEjecutivo` válido, la petición responde 401. No se modificaron propiedades de query/body ni se requiere nueva configuración frontend.

La asociación al ejecutivo sucede por el JWT autenticado que origina la petición, no mediante un archivo temporal ni `filename` persistente. La compilación y la prueba de descarga siguen pendientes; no asumir verificación de runtime.
### Nota de alcance para `CamposPantalla` (13-oct-2026)

`GET /api/CamposPantalla/grid-producto-sample/{idProducto}/{porcentaje}/{maximo}` requiere JWT y jerarquía >= 3 (la jerarquía procede de `idEjecutivo` del token, no del cliente); devuelve la muestra `TABLESAMPLE` de `Producto_{idProducto}` sin `idCuenta`. Legacy oculta el grid y pone la configuración en solo lectura para jerarquía < 3. `POST /api/CamposPantalla/mostrar/{idProducto}` también requiere jerarquía >= 3 porque evalúa la fila seleccionada desde ese grid. `POST /api/CamposPantalla/guardar` rechaza jerarquía < 3. El backend no comprueba adicionalmente que el producto pertenezca a una cartera del ejecutivo; el contrato de esos endpoints no incluye cartera, y el dropdown se filtra por cartera en la UI. El filtrado del dropdown no sustituye el umbral de jerarquía que aplica el backend. El GET `mostrar` antiguo sigue devolviendo valores de ejemplo.
### Fila de resumen del reporte de ejecutivos (13-oct-2026)

`POST /api/reportes/ReporteEjecutivos/consultar` responde las filas de SQL más una fila sintética al final. En esa fila, `Ejecutivo` vale `Promedio`; las métricas enteras/decimal/double son sumas y las duraciones `TimeSpan` se promedian entre valores no nulos (todo nulo produce cero). El cliente debe renderizar esa fila como resumen y no volver a agregarla; los filtros del grid (Todos, Gestiones, Negociaciones, Búsquedas, Metas, Tiempos) son solo visibilidad/formato y no cambian la consulta.
