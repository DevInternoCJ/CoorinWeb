using Microsoft.AspNetCore.Http;

namespace Loki.DTOs.GespaDTOs
{
    /// <summary>Datos comunes de las cargas masivas de Gespa.</summary>
    public class CargaGespaRequest
    {
        public IFormFile? Archivo { get; set; }
        public int IdCartera { get; set; }
        /// <summary>Lee y valida el archivo sin tocar la base de datos.</summary>
        public bool SoloValidar { get; set; }
    }

    public class CargaDefinicionRequest : CargaGespaRequest
    {
        public int IdSituacion { get; set; }
        public bool TieneEncabezado { get; set; } = true;
    }

    public class CargaBloqueoRequest : CargaGespaRequest
    {
        public bool? Bloquear { get; set; }
        public bool TieneEncabezado { get; set; } = true;
    }

    public class CargaArrepentimientoRequest : CargaGespaRequest
    {
        /// <summary>Teléfono o Correo.</summary>
        public string? Concepto { get; set; }
    }

    public class CargaGespaResponse
    {
        public string Mensaje { get; set; } = string.Empty;
        public int Total { get; set; }
        public List<string> Columnas { get; set; } = new();
        /// <summary>Primeras filas del archivo, solo al validar.</summary>
        public List<string?[]> VistaPrevia { get; set; } = new();
        /// <summary>Filas que devolvió el procedimiento: resultado de la definición o comentarios rechazados.</summary>
        public List<IDictionary<string, object?>> Resultado { get; set; } = new();
    }
}
