using System.Globalization;
using System.Reflection;
using System.Text;
using Dapper;

namespace Loki.Global
{
	/// <summary>
	/// Permite que Dapper asigne columnas con acentos o con "%" (NúmeroTelefónico, %Cuentas)
	/// a propiedades sin ellos (numeroTelefonico, PorcentajeCuentas). Sin este mapeo, Dapper
	/// ignora la columna y la propiedad queda en null o en 0 sin avisar.
	/// </summary>
	public static class MapeoColumnas
	{
		public static void Registrar<T>()
		{
			var propiedades = typeof(T).GetProperties(BindingFlags.Public | BindingFlags.Instance)
				.Where(propiedad => propiedad.CanWrite)
				.ToArray();

			SqlMapper.SetTypeMap(typeof(T), new CustomPropertyTypeMap(typeof(T), (_, columna) =>
				propiedades.FirstOrDefault(p => string.Equals(p.Name, columna, StringComparison.OrdinalIgnoreCase))
				?? propiedades.FirstOrDefault(p => Normalizar(p.Name) == Normalizar(columna))!));
		}

		private static string Normalizar(string nombre)
		{
			var resultado = new StringBuilder();
			foreach (char caracter in nombre.Replace("%", "Porcentaje").Normalize(NormalizationForm.FormD))
				if (CharUnicodeInfo.GetUnicodeCategory(caracter) != UnicodeCategory.NonSpacingMark)
					resultado.Append(char.ToLowerInvariant(caracter));
			return resultado.ToString();
		}
	}
}
