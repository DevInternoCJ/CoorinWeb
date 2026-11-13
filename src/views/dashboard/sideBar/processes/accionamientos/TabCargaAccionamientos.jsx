import React, { useState, useEffect } from 'react';
import * as XLSX from 'xlsx';
import CatalogSelect from "../../../../../components/Select/CatalogSelect";
import { getCatalogoAccionamientos, postAccionamientosCarga, putCatalogoAccionamientos } from "../../../../../services/mark/orochi/LokiServices";
import { useUserStore } from "../../../../../contextGlobal/userStore";

const acercamientosPermitidos = [1604, 1605, 1606, 1607, 1608, 1609, 1614, 1618, 1619];
const fechaLocalIso = (date = new Date()) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const fechaMinimaCarga = (cartera, userData) => {
    const hoy = new Date();
    const usuario = String(userData?.Usuario ?? userData?.usuario ?? '').trim().toUpperCase();
    if (Number(cartera) === 1) {
        if (['BELF', 'ONDR', 'VBRO', 'SEJN', 'FRMI', 'PLCA', 'LODR', 'INTH', 'RGMD', 'OSGZ', 'ROAC'].includes(usuario)) {
            hoy.setDate(hoy.getDate() - 200);
            return fechaLocalIso(hoy);
        }
        hoy.setDate(hoy.getDate() - (usuario === 'HAKI' ? 15 : 2));
        return fechaLocalIso(hoy);
    }
    if ([4, 47].includes(Number(cartera))) {
        const permitidos = Number(cartera) === 4 ? ['BELF', 'ONDR', 'VBRO', 'HESA'] : ['BELF', 'ONDR', 'VBRO'];
        if (permitidos.includes(usuario)) {
            hoy.setDate(hoy.getDate() - 180);
            return fechaLocalIso(hoy);
        }
        return fechaLocalIso();
    }
    hoy.setDate(hoy.getDate() - 365);
    return fechaLocalIso(hoy);
};

// Componente para los radio buttons de tipo de carga
const TipoCargaRadios = ({ tipoCarga, setTipoCarga }) => {
    const options = [
        { value: 'Carga', label: 'Carga' },
        { value: 'Consulta', label: 'Consulta' }
    ];

    return (
        <div className="flex items-center space-x-4">
            {options.map(option => (
                <label key={option.value} className="flex items-center">
                    <div className="w-4 h-4 border-2 border-gray-400 rounded-full flex items-center justify-center mr-2">
                        <div className={`w-2 h-2 bg-jerarquia3 rounded-full ${tipoCarga === option.value ? 'opacity-100' : 'opacity-0'}`}></div>
                    </div>
                    <input
                        type="radio"
                        name="tipoCarga"
                        value={option.value}
                        checked={tipoCarga === option.value}
                        onChange={(e) => setTipoCarga(e.target.value)}
                        className="sr-only"
                    />
                    <span className={`text-sm ${tipoCarga === option.value ? 'text-jerarquia3 font-semibold' : 'text-foreground'}`}>
                        {option.label}
                    </span>
                </label>
            ))}
        </div>
    );
};

const CargaContent = ({ setMostrarTabla } = {}) => {
    const [tipoCarga, setTipoCarga] = useState('Carga');
    const [acercamiento, setAcercamiento] = useState('');
    const [cartera, setCartera] = useState('');
    const [fecha, setFecha] = useState(() => fechaLocalIso());
    const [archivoNombre, setArchivoNombre] = useState('');
    const [nombre, setNombre] = useState('');
    const [descripcion, setDescripcion] = useState('');
    const [archivo, setArchivo] = useState(null);
    const [estado, setEstado] = useState('');
    const [loading, setLoading] = useState(false);
    const [resultado, setResultado] = useState(null);
    const [usarComplemento, setUsarComplemento] = useState(false);
    const [tieneTipoMensaje, setTieneTipoMensaje] = useState(false);
    const [catalogoSms, setCatalogoSms] = useState([]);
    const [cargandoCatalogo, setCargandoCatalogo] = useState(false);
    const [guardandoCatalogo, setGuardandoCatalogo] = useState(false);
    const [catalogoError, setCatalogoError] = useState('');
    const userData = useUserStore((state) => state.user);
    const minFecha = fechaMinimaCarga(cartera, userData);
    const maxFecha = fechaLocalIso();
    const puedeEditarCatalogo = Number(userData?.idEjecutivo ?? userData?.IdEjecutivo) === 21340 && Number(cartera) === 1 && Number(acercamiento) === 1606;

    useEffect(() => {
        if (!puedeEditarCatalogo) return;
        let active = true;
        setCargandoCatalogo(true);
        setCatalogoError('');
        getCatalogoAccionamientos()
            .then((data) => { if (active) setCatalogoSms(Array.isArray(data) ? data : []); })
            .catch((error) => { if (active) setCatalogoError(error?.response?.data?.error || error?.message || 'No fue posible consultar el catálogo SMS.'); })
            .finally(() => { if (active) setCargandoCatalogo(false); });
        return () => { active = false; };
    }, [puedeEditarCatalogo]);

    const iniciarDescargaErrores = () => {
        const registros = resultado?.registrosConError ?? resultado?.RegistrosConError ?? [];
        if (!registros.length) return;
        const hoja = XLSX.utils.json_to_sheet(registros);
        const libro = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(libro, hoja, 'Errores');
        XLSX.writeFile(libro, `errores_accionamientos_${fechaLocalIso()}.xlsx`);
    };

    const actualizarCatalogo = async () => {
        const invalidRow = catalogoSms.some((item) => {
            const tipo = String(item.tipoMensaje ?? item.TipoMensaje ?? '').trim();
            const mensaje = String(item.mensaje ?? item.Mensaje ?? '').trim();
            return !tipo || tipo.length > 100 || !mensaje || mensaje.length > 255 || ![0, 1].includes(Number(item.activo ?? item.Activo ?? 0));
        });
        if (invalidRow) {
            setCatalogoError('Cada registro requiere tipo de mensaje y mensaje (máximo 100 y 255 caracteres).');
            return;
        }
        setGuardandoCatalogo(true);
        setCatalogoError('');
        try {
            await putCatalogoAccionamientos(catalogoSms.map((item) => ({
                tipoMensaje: String(item.tipoMensaje ?? item.TipoMensaje ?? '').trim(),
                mensaje: String(item.mensaje ?? item.Mensaje ?? '').trim(),
                descuento: item.descuento ?? item.Descuento ?? null,
                pagos: item.pagos ?? item.Pagos ?? null,
                activo: Number(item.activo ?? item.Activo ?? 0),
            })));
            setEstado('Catálogo SMS actualizado correctamente.');
        } catch (error) {
            setCatalogoError(error?.response?.data?.error || error?.message || 'No fue posible guardar el catálogo SMS.');
        } finally {
            setGuardandoCatalogo(false);
        }
    };

    const actualizarFilaCatalogo = (index, key, value) => {
        setCatalogoSms((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, [key]: value } : row));
    };

    const handleCarga = async () => {
        if (!cartera || !acercamiento || !archivo) {
            setEstado('Selecciona una cartera, un acercamiento y un archivo de accionamientos.');
            return;
        }
        if (Number(cartera) !== 1 && (!nombre.trim() || !descripcion.trim())) {
            setEstado('El nombre y la descripción del paquete son obligatorios para esta cartera.');
            return;
        }
        if (!fecha || fecha < minFecha || fecha > maxFecha) {
            setEstado(`Selecciona una fecha entre ${minFecha} y ${maxFecha}.`);
            return;
        }
        setLoading(true);
        setEstado('');
        setResultado(null);
        try {
            const response = await postAccionamientosCarga({
                idCartera: cartera,
                idAcercamiento: acercamiento,
                nombrePaquete: nombre.trim(),
                descripcion: descripcion.trim(),
                usarComplemento,
                tieneTipoMensaje,
                fechaAccionamiento: fecha,
                archivo,
            });
            setResultado(response);
            setEstado(response?.mensaje || response?.Mensaje || 'Carga procesada.');
            setArchivo(null);
            setArchivoNombre('');
            const fileInput = document.getElementById('archivo-file-input');
            if (fileInput) fileInput.value = '';
        } catch (error) {
            setEstado(error?.response?.data?.error || error?.response?.data?.message || error.message || 'No fue posible cargar el archivo.');
        } finally {
            setLoading(false);
        }
    };

    // Función para truncar el path del archivo si es demasiado largo, asegurando que el nombre del archivo se vea completo al final
    const truncatePath = (fullPath, maxLength = 100) => {
        const fileName = fullPath.split('\\').pop() || fullPath.split('/').pop();
        const pathWithoutName = fullPath.slice(0, -fileName.length);
        if (fullPath.length <= maxLength) {
            return fullPath;
        }
        const availableLength = maxLength - fileName.length - 3; // 3 for "..."
        if (availableLength <= 0) {
            return "..." + fileName.slice(- (maxLength - 3));
        }
        const truncatedPath = pathWithoutName.slice(-availableLength);
        return "..." + truncatedPath + fileName;
    };

    return (
        <div className="p-6 flex flex-col h-full space-y-4">
            {/* Primer row: Select Acercamiento, Radiobuttons Carga/Consulta, Calendarios condicionales */}
            <div className="flex gap-4 items-end flex-wrap pt-4">
                <div className="flex-1">
                    <CatalogSelect id="cartera-carga-select" label="Cartera" value={cartera} onChange={(e) => setCartera(e.target.value)} required />
                </div>
                <div className="flex-1">
                    <CatalogSelect
                        id="acercamiento-carga-select"
                        label="Acercamiento"
                        catalogId={8}
                        filter={{ includeValues: acercamientosPermitidos }}
                        value={acercamiento}
                        onChange={(e) => setAcercamiento(e.target.value)}
                    />
                </div>

                <div className="flex-shrink-0 self-center">
                    <TipoCargaRadios tipoCarga={tipoCarga} setTipoCarga={setTipoCarga} />
                </div>

                {tipoCarga === 'Carga' ? (
                    <div className="relative flex-1">
                        <input
                            type="date"
                            value={fecha}
                            onChange={(e) => setFecha(e.target.value)}
                            min={minFecha}
                            max={maxFecha}
                            disabled={tipoCarga === 'Consulta'}
                            className="peer p-4 block w-full bg-surface-secondary border-transparent rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-jerarquia1 focus:border-jerarquia1 focus:pt-6 focus:pb-2 not-placeholder-shown:pt-6 not-placeholder-shown:pb-2 autofill:pt-6 autofill:pb-2 disabled:bg-surface-secondary disabled:text-muted-foreground"
                            id="fecha-carga"
                            placeholder=" "
                        />
                        <label
                            htmlFor="fecha-carga"
                            className="absolute top-0 start-0 p-4 h-full truncate pointer-events-none transition ease-in-out duration-100 border border-transparent text-xs peer-focus:-translate-y-3 peer-focus:text-muted-foreground peer-[:not(:placeholder-shown)]:-translate-y-3 peer-[:not(:placeholder-shown)]:text-muted-foreground"
                        >
                            Fecha de accionamiento
                        </label>
                    </div>
                ) : (
                    <div className="flex flex-1 flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface px-3 py-2">
                        <p className="text-sm text-secondary">El informe de accionamientos permite consultar por cartera, consulta y periodo.</p>
                        <button type="button" onClick={() => setMostrarTabla?.('consulta')} className="btn-success whitespace-nowrap px-3 py-2 text-sm">Ir a Informe</button>
                    </div>
                )}
            </div>

            {tipoCarga === 'Carga' && <fieldset className="flex flex-wrap gap-x-5 gap-y-3 rounded-lg border border-border bg-surface px-4 py-3">
                <legend className="px-1 text-xs text-secondary">Opciones de carga</legend>
                <label className="flex items-center gap-2 text-sm text-primary">
                    <input type="checkbox" checked={usarComplemento} onChange={(event) => setUsarComplemento(event.target.checked)} className="size-4 rounded border-border text-accent focus:ring-accent" />
                    Guardar en complemento
                </label>
                {Number(cartera) === 7 && [1606, 1607].includes(Number(acercamiento)) && (
                    <label className="flex items-center gap-2 text-sm text-primary">
                        <input type="checkbox" checked={tieneTipoMensaje} onChange={(event) => setTieneTipoMensaje(event.target.checked)} className="size-4 rounded border-border text-accent focus:ring-accent" />
                        El archivo incluye tipo de mensaje
                    </label>
                )}
            </fieldset>}

            {/* Segundo row: Input readonly para archivo seleccionado y botón Archivo */}
            <div className="flex flex-col sm:flex-row gap-4 items-center">
                <div className="relative w-full sm:flex-1">
                    <input
                        type="text"
                        value={archivoNombre}
                        readOnly
                        disabled={tipoCarga === 'Consulta'}
                        className="peer p-4 block w-full bg-surface-secondary border-transparent rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-jerarquia1 focus:border-jerarquia1 focus:pt-6 focus:pb-2 not-placeholder-shown:pt-6 not-placeholder-shown:pb-2 autofill:pt-6 autofill:pb-2 disabled:bg-surface-secondary disabled:text-muted-foreground"
                        id="archivo-seleccionado-input"
                        placeholder=" "
                        style={{ direction: 'rtl', textAlign: 'left' }}
                    />
                    <label
                        htmlFor="archivo-seleccionado-input"
                        className="absolute top-0 start-0 p-4 h-full truncate pointer-events-none transition ease-in-out duration-100 border border-transparent text-sm peer-disabled:opacity-50 peer-disabled:pointer-events-none peer-focus:text-xs peer-focus:-translate-y-1.5 peer-focus:text-muted-foreground peer-not-placeholder-shown:text-xs peer-not-placeholder-shown:-translate-y-1.5 peer-not-placeholder-shown:text-muted-foreground"
                    >
                        U. Archivo
                    </label>
                </div>

                <input
                    type="file"
                    id="archivo-file-input"
                    className="hidden"
                    accept=".xls,.xlsx"
                    disabled={tipoCarga === 'Consulta'}
                    onChange={(e) => {
                        const file = e.target.files[0];
                        if (file) {
                            setArchivo(file);
                            setArchivoNombre(truncatePath(file.name));
                        }
                    }}
                />

                <label
                    htmlFor="archivo-file-input"
                    className={`btn-success w-full sm:w-auto px-4 py-2.5 text-base font-medium rounded-lg shadow-sm flex justify-center items-center whitespace-nowrap ${tipoCarga === 'Consulta' ? 'opacity-50 cursor-not-allowed pointer-events-none' : 'cursor-pointer'}`}
                >
                    Archivo
                </label>
            </div>

            {tipoCarga === 'Carga' && (
                <div className="flex justify-end">
                    <button type="button" onClick={handleCarga} disabled={loading} className="btn-success px-4 py-2.5 rounded-lg">
                        {loading ? 'Cargando...' : 'Cargar archivo'}
                    </button>
                </div>
            )}
            {estado && <p className="text-sm text-secondary" role="status">{estado}</p>}
            {resultado && (
                <section className="space-y-2 rounded-lg border border-border bg-surface p-3 text-sm" aria-live="polite">
                    <p>Registros leídos: {resultado.totalRegistrosLeidos ?? resultado.TotalRegistrosLeidos ?? 0} · Cargados: {resultado.totalRegistrosCargados ?? resultado.TotalRegistrosCargados ?? 0} · Errores: {resultado.totalErrores ?? resultado.TotalErrores ?? 0}</p>
                    {(resultado.registrosConError ?? resultado.RegistrosConError ?? []).length > 0 && (
                        <button type="button" onClick={iniciarDescargaErrores} className="btn-secondary px-3 py-2 text-sm">Descargar errores</button>
                    )}
                </section>
            )}

            {puedeEditarCatalogo && (
                <section className="space-y-3 rounded-lg border border-border bg-surface p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                            <h3 className="text-sm font-semibold text-primary">Catálogo SMS de Amex</h3>
                            <p className="text-xs text-secondary">Administra los mensajes y su estado de disponibilidad.</p>
                        </div>
                        <button type="button" onClick={() => setCatalogoSms((current) => [...current, { tipoMensaje: '', mensaje: '', descuento: null, pagos: null, activo: 1 }])} className="btn-secondary px-3 py-2 text-sm">Agregar registro</button>
                    </div>
                    {cargandoCatalogo ? <p className="text-sm text-secondary">Cargando catálogo…</p> : (
                        <div className="max-h-72 overflow-auto rounded-lg border border-border">
                            <table className="min-w-full text-left text-sm">
                                <thead className="sticky top-0 bg-layer text-xs text-secondary"><tr>{['Tipo de mensaje', 'Mensaje', 'Descuento', 'Pagos', 'Activo'].map((title) => <th key={title} className="px-3 py-2">{title}</th>)}</tr></thead>
                                <tbody className="divide-y divide-border">
                                    {catalogoSms.map((row, index) => <tr key={`${row.tipoMensaje ?? row.TipoMensaje}-${index}`}>
                                        <td className="p-2"><input aria-label="Tipo de mensaje" maxLength={100} value={row.tipoMensaje ?? row.TipoMensaje ?? ''} onChange={(event) => actualizarFilaCatalogo(index, 'tipoMensaje', event.target.value)} className="w-36 rounded-md border border-border bg-surface px-2 py-1" /></td>
                                        <td className="p-2"><input aria-label="Mensaje SMS" maxLength={255} value={row.mensaje ?? row.Mensaje ?? ''} onChange={(event) => actualizarFilaCatalogo(index, 'mensaje', event.target.value)} className="w-72 rounded-md border border-border bg-surface px-2 py-1" /></td>
                                        <td className="p-2"><input aria-label="Descuento" type="number" step="1" value={row.descuento ?? row.Descuento ?? ''} onChange={(event) => actualizarFilaCatalogo(index, 'descuento', event.target.value === '' ? null : Number(event.target.value))} className="w-20 rounded-md border border-border bg-surface px-2 py-1" /></td>
                                        <td className="p-2"><input aria-label="Pagos" type="number" step="1" value={row.pagos ?? row.Pagos ?? ''} onChange={(event) => actualizarFilaCatalogo(index, 'pagos', event.target.value === '' ? null : Number(event.target.value))} className="w-20 rounded-md border border-border bg-surface px-2 py-1" /></td>
                                        <td className="p-2"><input aria-label="Activo" type="checkbox" checked={Number(row.activo ?? row.Activo ?? 0) === 1} onChange={(event) => actualizarFilaCatalogo(index, 'activo', event.target.checked ? 1 : 0)} className="size-4 rounded border-border text-accent focus:ring-accent" /></td>
                                    </tr>)}
                                </tbody>
                            </table>
                        </div>
                    )}
                    {catalogoError && <p role="alert" className="text-sm text-danger">{catalogoError}</p>}
                    <div className="flex justify-end"><button type="button" onClick={actualizarCatalogo} disabled={guardandoCatalogo || cargandoCatalogo || catalogoSms.length === 0} className="btn-success px-3 py-2 text-sm disabled:opacity-50">{guardandoCatalogo ? 'Guardando…' : 'Guardar catálogo'}</button></div>
                </section>
            )}

            {/* Tercer row: Inputs Nombre y Descripción */}
            <div className="flex flex-col sm:flex-row gap-4">
                <div className="relative w-full sm:flex-[1]">
                    <input
                        type="text"
                        value={nombre}
                        onChange={(e) => setNombre(e.target.value)}
                        disabled={tipoCarga === 'Consulta'}
                        className="peer p-4 block w-full bg-surface-secondary border-transparent rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-jerarquia1 focus:border-jerarquia1 focus:pt-6 focus:pb-2 not-placeholder-shown:pt-6 not-placeholder-shown:pb-2 autofill:pt-6 autofill:pb-2 disabled:bg-surface-secondary disabled:text-muted-foreground"
                        id="nombre-input"
                        placeholder=" "
                    />
                    <label
                        htmlFor="nombre-input"
                        className="absolute top-0 start-0 p-4 h-full truncate pointer-events-none transition ease-in-out duration-100 border border-transparent text-sm peer-disabled:opacity-50 peer-disabled:pointer-events-none peer-focus:text-xs peer-focus:-translate-y-1.5 peer-focus:text-muted-foreground peer-not-placeholder-shown:text-xs peer-not-placeholder-shown:-translate-y-1.5 peer-not-placeholder-shown:text-muted-foreground"
                    >
                        Nombre
                    </label>
                </div>

                <div className="relative w-full sm:flex-[2]">
                    <input
                        type="text"
                        value={descripcion}
                        onChange={(e) => setDescripcion(e.target.value)}
                        disabled={tipoCarga === 'Consulta'}
                        className="peer p-4 block w-full bg-surface-secondary border-transparent rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-jerarquia1 focus:border-jerarquia1 focus:pt-6 focus:pb-2 not-placeholder-shown:pt-6 not-placeholder-shown:pb-2 autofill:pt-6 autofill:pb-2 disabled:bg-surface-secondary disabled:text-muted-foreground"
                        id="descripcion-input"
                        placeholder=" "
                    />
                    <label
                        htmlFor="descripcion-input"
                        className="absolute top-0 start-0 p-4 h-full truncate pointer-events-none transition ease-in-out duration-100 border border-transparent text-sm peer-disabled:opacity-50 peer-disabled:pointer-events-none peer-focus:text-xs peer-focus:-translate-y-1.5 peer-focus:text-muted-foreground peer-not-placeholder-shown:text-xs peer-not-placeholder-shown:-translate-y-1.5 peer-not-placeholder-shown:text-muted-foreground"
                    >
                        Descripción
                    </label>
                </div>
            </div>

        </div>
    );
};

export default CargaContent;
