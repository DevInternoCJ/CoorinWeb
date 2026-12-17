using System.ComponentModel.DataAnnotations;

namespace Loki.DTOs.LogErrorDTOs
{
    /// <summary>Error ocurrido en la web. El usuario y el servidor se toman del token.</summary>
    public class LogErrorRequest
    {
        /// <summary>Folio que la web mostró al usuario (p. ej. W1216-A1B2C).</summary>
        [Required, RegularExpression("^[A-Za-z0-9-]{1,20}$", ErrorMessage = "El folio no es válido.")]
        public string Folio { get; set; } = string.Empty;

        [Required, StringLength(200)]
        public string Modulo { get; set; } = string.Empty;

        [Required, StringLength(4000)]
        public string Error { get; set; } = string.Empty;

        /// <summary>Petición o criterios que provocaron el error.</summary>
        [StringLength(12000)]
        public string? Query { get; set; }

        /// <summary>Momento del error; permite conservarlo cuando se envía después de una desconexión.</summary>
        public DateTimeOffset FechaHora { get; set; }
    }

    public class LogErrorConsulta
    {
        public DateTime? Desde { get; set; }
        public DateTime? Hasta { get; set; }

        /// <summary>Texto a buscar en folio, error, módulo, query o usuario.</summary>
        [StringLength(100)]
        public string? Texto { get; set; }
    }

    public class LogErrorDto
    {
        public int IdLogErrorApp { get; set; }
        public DateTime FechaHora { get; set; }
        public int IdEjecutivo { get; set; }
        public string? NombreEjecutivo { get; set; }
        public string Usuario { get; set; } = string.Empty;
        public string Ip { get; set; } = string.Empty;
        public string Modulo { get; set; } = string.Empty;
        public string Error { get; set; } = string.Empty;
        public string? Query { get; set; }
    }
}
