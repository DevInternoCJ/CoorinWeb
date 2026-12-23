using System.Data;
using System.Globalization;
using System.IO.Compression;
using System.Text;
using System.Text.RegularExpressions;

namespace Loki.Global
{
    /// <summary>
    /// Escribe un DataTable grande en un .xlsx repartido en pestañas. La hoja se escribe fila por fila
    /// directo al archivo: ClosedXML mantiene todas las celdas en memoria y no es viable con cientos de miles de filas.
    /// </summary>
    public static class ExcelPorPestanas
    {
        // Excel admite 1,048,576 filas por hoja, incluido el encabezado.
        public const int MaximoFilasPorPestana = 1_048_575;

        private const string Xml = "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\n";
        private const string Ns = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
        private const string Rel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
        private const string Pkg = "http://schemas.openxmlformats.org/package/2006";
        private const string Tipo = "application/vnd.openxmlformats-officedocument.spreadsheetml";
        private const int MaximoTextoCelda = 32767;
        // Filas que se miden para calcular el ancho de cada columna.
        private const int MuestraAncho = 1000;

        // Posición de cada formato en cellXfs.
        private const int General = 0, Monto = 1, Porcentaje = 2, Fecha = 3, FechaHora = 4;

        private static readonly Regex ColumnaMonto = new("^(saldo|monto|sumapagos|pagos_plazo)", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant);

        /// <param name="transformar">Ajusta cada valor antes de escribirlo (p. ej. para enmascarar la cuenta).</param>
        /// <returns>Número de pestañas creadas.</returns>
        public static int Exportar(DataTable datos, string rutaArchivo, string nombrePestana, int filasPorPestana,
            Func<DataColumn, object, object>? transformar = null)
        {
            if (datos.Rows.Count == 0 || datos.Columns.Count == 0)
                throw new ArgumentException("No hay datos para exportar.", nameof(datos));
            if (filasPorPestana is < 1 or > MaximoFilasPorPestana)
                throw new ArgumentOutOfRangeException(nameof(filasPorPestana));

            var columnas = datos.Columns.Cast<DataColumn>().ToArray();
            var encabezados = EncabezadosUnicos(columnas);
            var letras = Enumerable.Range(0, columnas.Length).Select(LetraColumna).ToArray();
            var formatos = columnas.Select(c => FormatoNumero(c.ColumnName)).ToArray();
            var pestanas = (datos.Rows.Count + filasPorPestana - 1) / filasPorPestana;
            var anchos = AnchosColumnas(datos, columnas, encabezados);

            using var archivo = new FileStream(rutaArchivo, FileMode.CreateNew, FileAccess.ReadWrite, FileShare.None, 1 << 16);
            using var zip = new ZipArchive(archivo, ZipArchiveMode.Create);

            for (var pestana = 0; pestana < pestanas; pestana++)
            {
                var numero = pestana + 1;
                var desde = pestana * filasPorPestana;
                var hasta = Math.Min(desde + filasPorPestana, datos.Rows.Count);
                var rango = $"A1:{letras[^1]}{hasta - desde + 1}";

                using (var hoja = Abrir(zip, $"xl/worksheets/sheet{numero}.xml"))
                {
                    hoja.Write($"{Xml}<worksheet xmlns=\"{Ns}\" xmlns:r=\"{Rel}\"><dimension ref=\"{rango}\"/><cols>{anchos}</cols><sheetData><row r=\"1\">");
                    for (var c = 0; c < letras.Length; c++)
                        hoja.Write($"<c r=\"{letras[c]}1\" t=\"s\"><v>{c}</v></c>");
                    hoja.Write("</row>");

                    for (var i = desde; i < hasta; i++)
                    {
                        var fila = (i - desde + 2).ToString(CultureInfo.InvariantCulture);
                        var registro = datos.Rows[i];
                        hoja.Write("<row r=\"");
                        hoja.Write(fila);
                        hoja.Write("\">");
                        for (var c = 0; c < columnas.Length; c++)
                        {
                            var valor = registro[columnas[c]];
                            if (transformar != null) valor = transformar(columnas[c], valor);
                            EscribirCelda(hoja, letras[c], fila, formatos[c], valor);
                        }
                        hoja.Write("</row>");
                    }
                    hoja.Write("</sheetData><tableParts count=\"1\"><tablePart r:id=\"rId1\"/></tableParts></worksheet>");
                }

                var columnasTabla = string.Concat(encabezados.Select((nombre, c) => $"<tableColumn id=\"{c + 1}\" name=\"{Escapar(nombre)}\"/>"));
                Agregar(zip, $"xl/tables/table{numero}.xml",
                    $"<table xmlns=\"{Ns}\" id=\"{numero}\" name=\"Table{numero}\" displayName=\"Table{numero}\" ref=\"{rango}\" totalsRowShown=\"0\"><autoFilter ref=\"{rango}\"/>" +
                    $"<tableColumns count=\"{columnas.Length}\">{columnasTabla}</tableColumns><tableStyleInfo name=\"TableStyleMedium2\" showFirstColumn=\"0\" showLastColumn=\"0\" showRowStripes=\"1\" showColumnStripes=\"0\"/></table>");
                Agregar(zip, $"xl/worksheets/_rels/sheet{numero}.xml.rels",
                    $"<Relationships xmlns=\"{Pkg}/relationships\"><Relationship Id=\"rId1\" Type=\"{Rel}/table\" Target=\"../tables/table{numero}.xml\"/></Relationships>");
            }

            AgregarLibro(zip, nombrePestana, pestanas, encabezados);
            return pestanas;
        }

        private static void AgregarLibro(ZipArchive zip, string nombrePestana, int pestanas, string[] encabezados)
        {
            var numeros = Enumerable.Range(1, pestanas).ToArray();
            string Nombre(int n) => pestanas == 1 ? nombrePestana : $"{nombrePestana} {n}";

            // Los encabezados de una tabla deben ser textos compartidos iguales al nombre de sus columnas.
            Agregar(zip, "xl/sharedStrings.xml",
                $"<sst xmlns=\"{Ns}\" count=\"{encabezados.Length * pestanas}\" uniqueCount=\"{encabezados.Length}\">" +
                string.Concat(encabezados.Select(e => $"<si><t xml:space=\"preserve\">{Escapar(e)}</t></si>")) + "</sst>");
            Agregar(zip, "xl/styles.xml",
                $"<styleSheet xmlns=\"{Ns}\"><numFmts count=\"3\"><numFmt numFmtId=\"164\" formatCode=\"0.00&quot;%&quot;\"/><numFmt numFmtId=\"165\" formatCode=\"dd/mm/yyyy\"/><numFmt numFmtId=\"166\" formatCode=\"dd/mm/yyyy\\ hh:mm:ss\"/></numFmts>" +
                "<fonts count=\"1\"><font><sz val=\"11\"/><name val=\"Calibri\"/><family val=\"2\"/></font></fonts>" +
                "<fills count=\"2\"><fill><patternFill patternType=\"none\"/></fill><fill><patternFill patternType=\"gray125\"/></fill></fills>" +
                "<borders count=\"1\"><border><left/><right/><top/><bottom/><diagonal/></border></borders>" +
                "<cellStyleXfs count=\"1\"><xf numFmtId=\"0\" fontId=\"0\" fillId=\"0\" borderId=\"0\"/></cellStyleXfs><cellXfs count=\"5\">" +
                string.Concat(new[] { 0, 4, 164, 165, 166 }.Select(id => $"<xf numFmtId=\"{id}\" fontId=\"0\" fillId=\"0\" borderId=\"0\" xfId=\"0\" applyNumberFormat=\"1\"/>")) +
                "</cellXfs><cellStyles count=\"1\"><cellStyle name=\"Normal\" xfId=\"0\" builtinId=\"0\"/></cellStyles></styleSheet>");
            Agregar(zip, "xl/workbook.xml",
                $"<workbook xmlns=\"{Ns}\" xmlns:r=\"{Rel}\"><sheets>" +
                string.Concat(numeros.Select(n => $"<sheet name=\"{Escapar(Nombre(n))}\" sheetId=\"{n}\" r:id=\"rId{n}\"/>")) + "</sheets></workbook>");
            Agregar(zip, "xl/_rels/workbook.xml.rels",
                $"<Relationships xmlns=\"{Pkg}/relationships\">" +
                string.Concat(numeros.Select(n => $"<Relationship Id=\"rId{n}\" Type=\"{Rel}/worksheet\" Target=\"worksheets/sheet{n}.xml\"/>")) +
                $"<Relationship Id=\"rId{pestanas + 1}\" Type=\"{Rel}/styles\" Target=\"styles.xml\"/><Relationship Id=\"rId{pestanas + 2}\" Type=\"{Rel}/sharedStrings\" Target=\"sharedStrings.xml\"/></Relationships>");
            Agregar(zip, "_rels/.rels",
                $"<Relationships xmlns=\"{Pkg}/relationships\"><Relationship Id=\"rId1\" Type=\"{Rel}/officeDocument\" Target=\"xl/workbook.xml\"/></Relationships>");
            Agregar(zip, "[Content_Types].xml",
                $"<Types xmlns=\"{Pkg}/content-types\"><Default Extension=\"rels\" ContentType=\"application/vnd.openxmlformats-package.relationships+xml\"/><Default Extension=\"xml\" ContentType=\"application/xml\"/>" +
                $"<Override PartName=\"/xl/workbook.xml\" ContentType=\"{Tipo}.sheet.main+xml\"/><Override PartName=\"/xl/styles.xml\" ContentType=\"{Tipo}.styles+xml\"/><Override PartName=\"/xl/sharedStrings.xml\" ContentType=\"{Tipo}.sharedStrings+xml\"/>" +
                string.Concat(numeros.Select(n => $"<Override PartName=\"/xl/worksheets/sheet{n}.xml\" ContentType=\"{Tipo}.worksheet+xml\"/><Override PartName=\"/xl/tables/table{n}.xml\" ContentType=\"{Tipo}.table+xml\"/>")) + "</Types>");
        }

        private static void EscribirCelda(StreamWriter hoja, string letra, string fila, int formato, object? valor)
        {
            if (valor is null or DBNull) return;

            string? numero = null;
            switch (valor)
            {
                case decimal d:
                    numero = d.ToString(CultureInfo.InvariantCulture);
                    break;
                case double or float:
                    var real = Convert.ToDouble(valor, CultureInfo.InvariantCulture);
                    if (double.IsFinite(real)) numero = real.ToString("R", CultureInfo.InvariantCulture);
                    break;
                case byte or short or int:
                    numero = Convert.ToString(valor, CultureInfo.InvariantCulture);
                    break;
                // Excel solo conserva 15 dígitos: un identificador más largo se escribe como texto.
                case long l when Math.Abs((double)l) < 1e15:
                    numero = l.ToString(CultureInfo.InvariantCulture);
                    break;
                // Excel no representa fechas anteriores a 1900: esas se conservan como texto.
                case DateTime f when f.Year > 1900:
                    numero = f.ToOADate().ToString("R", CultureInfo.InvariantCulture);
                    formato = f.TimeOfDay == TimeSpan.Zero ? Fecha : FechaHora;
                    break;
            }

            hoja.Write("<c r=\"");
            hoja.Write(letra);
            hoja.Write(fila);
            if (numero != null)
            {
                hoja.Write("\" s=\"");
                hoja.Write(formato);
                hoja.Write("\"><v>");
                hoja.Write(numero);
                hoja.Write("</v></c>");
            }
            else if (valor is bool b)
            {
                hoja.Write(b ? "\" t=\"b\"><v>1</v></c>" : "\" t=\"b\"><v>0</v></c>");
            }
            else
            {
                var texto = Texto(valor);
                hoja.Write("\" t=\"inlineStr\"><is><t xml:space=\"preserve\">");
                hoja.Write(Escapar(texto.Length > MaximoTextoCelda ? texto[..MaximoTextoCelda] : texto));
                hoja.Write("</t></is></c>");
            }
        }

        private static string Texto(object valor) => valor switch
        {
            DateTime f => f.ToString("yyyy-MM-dd HH:mm:ss", CultureInfo.InvariantCulture),
            TimeSpan t => t.ToString(@"hh\:mm\:ss", CultureInfo.InvariantCulture),
            _ => Convert.ToString(valor, CultureInfo.InvariantCulture) ?? ""
        };

        private static int FormatoNumero(string columna)
        {
            if (columna.Trim().EndsWith('%')) return Porcentaje;
            return ColumnaMonto.IsMatch(columna) ? Monto : General;
        }

        private static string AnchosColumnas(DataTable datos, DataColumn[] columnas, string[] encabezados)
        {
            var muestra = Math.Min(MuestraAncho, datos.Rows.Count);
            return string.Concat(columnas.Select((columna, c) =>
            {
                var ancho = encabezados[c].Length + 3; // espacio para el botón de filtro
                for (var i = 0; i < muestra; i++)
                {
                    var valor = datos.Rows[i][columna];
                    if (valor is DBNull) continue;
                    ancho = Math.Max(ancho, valor switch { DateTime => 19, bool => 12, _ => Texto(valor).Length });
                }
                return $"<col min=\"{c + 1}\" max=\"{c + 1}\" width=\"{Math.Min(ancho + 2, 60)}\" customWidth=\"1\"/>";
            }));
        }

        // Excel exige nombres de columna únicos sin distinguir mayúsculas.
        private static string[] EncabezadosUnicos(DataColumn[] columnas)
        {
            var usados = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            return columnas.Select((columna, i) =>
            {
                var nombreBase = string.IsNullOrWhiteSpace(columna.ColumnName) ? $"Columna{i + 1}" : columna.ColumnName.Trim();
                var nombre = nombreBase;
                for (var n = 2; !usados.Add(nombre); n++) nombre = $"{nombreBase} {n}";
                return nombre;
            }).ToArray();
        }

        private static string LetraColumna(int indice)
        {
            var letra = "";
            for (var n = indice + 1; n > 0; n = (n - 1) / 26) letra = (char)('A' + (n - 1) % 26) + letra;
            return letra;
        }

        /// <summary>Escapa el texto y quita los caracteres de control, que harían que Excel marque el archivo como dañado.</summary>
        private static string Escapar(string texto)
        {
            var requiere = false;
            foreach (var ch in texto)
            {
                if (ch is '&' or '<' or '>' or '"' or '\r' or '\uFFFE' or '\uFFFF' || (ch < ' ' && ch is not ('\n' or '\t')))
                {
                    requiere = true;
                    break;
                }
            }
            if (!requiere) return texto;

            var limpio = new StringBuilder(texto.Length + 16);
            foreach (var ch in texto)
            {
                switch (ch)
                {
                    case '&': limpio.Append("&amp;"); break;
                    case '<': limpio.Append("&lt;"); break;
                    case '>': limpio.Append("&gt;"); break;
                    case '"': limpio.Append("&quot;"); break;
                    case '\r': limpio.Append("&#13;"); break;
                    case '\n' or '\t': limpio.Append(ch); break;
                    case '\uFFFE' or '\uFFFF': break;
                    default: if (ch >= ' ') limpio.Append(ch); break;
                }
            }
            return limpio.ToString();
        }

        private static StreamWriter Abrir(ZipArchive zip, string ruta) =>
            new(zip.CreateEntry(ruta, CompressionLevel.Fastest).Open(), new UTF8Encoding(false), 1 << 16);

        private static void Agregar(ZipArchive zip, string ruta, string contenido)
        {
            using var parte = Abrir(zip, ruta);
            parte.Write(Xml);
            parte.Write(contenido);
        }
    }
}
