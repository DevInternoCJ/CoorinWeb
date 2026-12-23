import React, { useState } from "react";
import GlobalModal from "../../../../../components/Modal/GlobalModal";
import { useSalidaProtegida } from "../../../../../components/Modal/cierreProtegido";
import CargaGespa from "../../../../../components/CargaArchivo/CargaGespa";
import { FORMATOS } from "../../../../../config/formatosCarga";
import { useUserStore } from "../../../../../contextGlobal/userStore";
import SelectWallet from "../../../board/screenFields/SelectWallet";
import CatalogSelect from "../../../../../components/Select/CatalogSelect";
import SaveButton from "../../Administration/gespa/ButtonSave";
import { IconComment } from "./IconsComments";
import {
  useViewManager,
  useCommentForm,
  useSituationCatalog,
  useSaveComment,
  VIEW_TYPES,
} from "./useCommentsLogic";

/* Con qué dato se busca la cuenta */
const IDENTIFICADORES = [
  { value: "numero de cuenta", label: "Numero de cuenta" },
  { value: "expediente", label: "Expediente" },
];

// Componentes pequeños
const CheckboxGroup = ({ options, childrenBelow }) => {
  const salir = useSalidaProtegida();

  return (
  <div className="w-full min-w-0 flex flex-col justify-between items-start gap-3 md:flex-1">
    {options.map((opt) => (
      <label
        key={opt.id}
        htmlFor={opt.id}
        className="flex items-center gap-3 cursor-pointer group"
      >
        <input
          id={opt.id}
          type="checkbox"
          checked={opt.checked}
          onChange={() => salir(opt.onChange)}
          className="modal-checkbox"
        />
        <span className="text-sm font-medium text-[var(--color-text-secondary)] group-hover:text-[var(--color-text-primary)] transition-colors">
          {opt.label}
        </span>
      </label>
    ))}
    {childrenBelow}
  </div>
  );
};

const FloatingInput = ({ id, label, value, onChange, type = "text" }) => (
  <div className="relative">
    <input
      id={id}
      type={type}
      value={value}
      onChange={onChange}
      placeholder={label}
      className="peer px-5 pt-4 pb-1 block w-full bg-[var(--color-surface-secondary)] border-2 border-[var(--color-border)] text-[var(--color-text-primary)] rounded-lg text-sm placeholder:text-transparent focus:outline-none focus:border-jerarquia2 focus:ring-jerarquia2 disabled:opacity-50"
    />
    <label
      htmlFor={id}
      className="absolute top-0 left-0 px-5 p-2 h-full text-sm truncate pointer-events-none transition ease-in-out duration-100 origin-[0_0] peer-focus:text-xs peer-focus:-translate-y-1.5 peer-focus:text-[var(--color-text-muted)] peer-not-placeholder-shown:text-xs peer-not-placeholder-shown:-translate-y-1.5 peer-not-placeholder-shown:text-[var(--color-text-muted)] text-[var(--color-text-muted)]"
    >
      {label}
    </label>
  </div>
);

const FloatingTextarea = ({ id, label, value, onChange }) => (
  <div className="relative">
    <textarea
      id={id}
      value={value}
      onChange={onChange}
      placeholder={label}
      className="peer px-5 pt-5 pb-1 block w-full min-h-40 bg-[var(--color-surface-secondary)] border-2 border-[var(--color-border)] text-[var(--color-text-primary)] transition-colors focus:pt-4 duration-200 focus:border-jerarquia3 rounded-lg text-sm placeholder:text-transparent"
    />
    <label
      htmlFor={id}
      className="absolute top-0 left-0 px-5 p-2 h-full text-sm truncate pointer-events-none transition ease-in-out duration-100 peer-focus:text-xs peer-focus:-translate-y-1.5 peer-focus:text-[var(--color-text-muted)] peer-not-placeholder-shown:text-xs peer-not-placeholder-shown:-translate-y-1.5 peer-not-placeholder-shown:text-[var(--color-text-muted)] text-[var(--color-text-muted)]"
    >
      {label}
    </label>
  </div>
);

const SituationSelectSection = ({
  situationOptions,
  loading,
  selectedSituation,
  onSituationChange,
}) => (
  <div className="w-full min-w-0 space-y-3 md:flex-1">
    {loading ? (
      <div className="text-sm text-[var(--color-text-muted)]">Cargando situaciones...</div>
    ) : (
      <SelectWallet
        options={situationOptions}
        value={selectedSituation}
        onChange={onSituationChange}
        label="Seleccionar Situación"
        id="situation-select"
      />
    )}
  </div>
);

const CommentForm = ({
  commentText,
  onCommentChange,
  onSave,
  commentError,
  showTextarea = true,
}) => (
  <div>
    <div className="pt-4">
      {showTextarea ? (
        <>
          <FloatingTextarea
            id="comment-textarea"
            label="Comentario"
            value={commentText}
            onChange={(e) => onCommentChange(e.target.value)}
          />
          <div className="flex justify-end mt-3">
            <SaveButton className="btn-success" onClick={onSave} />
          </div>
        </>
      ) : null}
      {commentError ? (
        <p className="mt-2 text-sm text-red-600 dark:text-red-400">{commentError}</p>
      ) : null}
    </div>
  </div>
);

const ACCIONES_ARCHIVO = [
  { label: "Cargar", pregunta: (total) => `¿Está seguro(a) que desea insertar ${total} comentarios?` },
];

// --- Componente principal ---
const Comments = ({ onClose, onSaveComment }) => {
  const { activeView, toggleView } = useViewManager();
  const { situationOptions, loading } = useSituationCatalog();
  const form = useCommentForm();
  const carteraFija = useUserStore((state) => state.user?.idCartera);
  const [cartera, setCartera] = useState(carteraFija ? String(carteraFija) : "");
  // Legacy: cargar comentarios por archivo requiere jerarquía 2 o superior.
  const puedeCargar = Number(useUserStore((state) => state.user?.["Jerarquía"] ?? state.user?.jerarquia ?? 0)) >= 2;

  // Hook para guardar comentario normal (sin archivo)
  const { handleSave } = useSaveComment({
    form: form,
    idCartera: cartera,
    situationOptions,
    onSaveComment,
    changeSituationActive: activeView === VIEW_TYPES.ADD,
  });

  const checkboxOptions = [
    {
      id: "add-checkbox",
      label: "Cambiar situacion",
      view: VIEW_TYPES.ADD,
      checked: activeView === VIEW_TYPES.ADD,
      onChange: () => toggleView(VIEW_TYPES.ADD),
    },
    {
      id: "list-checkbox",
      label: "Insertar comentarios",
      view: VIEW_TYPES.LIST,
      checked: activeView === VIEW_TYPES.LIST,
      onChange: () => toggleView(VIEW_TYPES.LIST),
    },
    ...(puedeCargar ? [{
      id: "file-checkbox",
      label: "Insertar por archivo",
      view: VIEW_TYPES.FILE,
      checked: activeView === VIEW_TYPES.FILE,
      onChange: () => toggleView(VIEW_TYPES.FILE),
    }] : []),
  ];

  return (
    <GlobalModal isOpen onClose={onClose} title="Comentarios" ayuda="gespa:comentarios" icon={IconComment} size="lg">
      <section className="flex w-full flex-col justify-center items-stretch gap-4 rounded-lg border border-border bg-surface px-3 py-4 sm:px-4 md:flex-row md:items-start md:gap-6">
        <CheckboxGroup
          options={checkboxOptions}
          childrenBelow={
            activeView === VIEW_TYPES.ADD ? (
              <SituationSelectSection
                situationOptions={situationOptions}
                loading={loading}
                selectedSituation={form.selectedSituation}
                onSituationChange={form.setSelectedSituation}
              />
            ) : null
          }
        />

        {/* Right column */}
        {activeView === VIEW_TYPES.FILE ? null : activeView === VIEW_TYPES.ADD ? (
          <div className="w-full min-w-0 space-y-3 md:flex-1">
            <CatalogSelect
              id="comentarios-cartera"
              label="Cartera"
              value={cartera}
              onChange={(e) => setCartera(e.target.value)}
              disabled={Boolean(carteraFija)}
              required
            />
            <SelectWallet
              options={IDENTIFICADORES}
              value={form.selectedWallet}
              onChange={form.setSelectedWallet}
              label="Seleccionar"
              id="wallet-select"
            />
            <FloatingInput
              id="search-input"
              label="Ingresar"
              value={form.searchValue}
              onChange={(e) => form.setSearchValue(e.target.value)}
            />
          </div>
        ) : (
          <div className="w-full min-w-0 space-y-3 md:flex-1">
            <CatalogSelect
              id="comentarios-cartera"
              label="Cartera"
              value={cartera}
              onChange={(e) => setCartera(e.target.value)}
              disabled={Boolean(carteraFija)}
              required
            />
            <SelectWallet
              options={IDENTIFICADORES}
              value={form.selectedWallet}
              onChange={form.setSelectedWallet}
              label="Seleccionar"
              id="wallet-select"
            />
            <FloatingInput
              id="search-input"
              label="Ingresar"
              value={form.searchValue}
              onChange={(e) => form.setSearchValue(e.target.value)}
            />
          </div>
        )}
      </section>

      {activeView === VIEW_TYPES.FILE ? (
        <div className="mt-4 flex h-[55dvh] min-h-80 flex-col">
          <CargaGespa
            ruta="comentarios"
            columnas={FORMATOS.comentarios.columnas}
            nombreResultado="xIncorrectas"
            resultadoRechazado
            acciones={ACCIONES_ARCHIVO}
          />
        </div>
      ) : (
        <CommentForm
          commentText={form.commentText}
          onCommentChange={(val) => form.setCommentText(val)}
          onSave={handleSave}
          showTextarea
        />
      )}
    </GlobalModal>
  );
};

export default Comments;
