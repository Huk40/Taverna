import { useMemo, useRef, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  Box,
  Boxes,
  CheckCircle2,
  Circle,
  Copy,
  Crosshair,
  FileDown,
  FolderOpen,
  Palette,
  Plus,
  RefreshCw,
  Ruler,
  Save,
  Settings2,
  Shirt,
  Smile,
  Sword,
  Trash2,
  UploadCloud,
  UserRound,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import CharacterPreview from "./CharacterPreview";
import AssetPreview from "./AssetPreview";
import AssetLibrary, { assetSlotLabels } from "./AssetLibrary";
import { AccountControl, AdminGate } from "./AdminAccess";
import { APIError, exportArtifactURL } from "./api";
import type {
  AssemblyPlacement,
  AssemblyManifest,
  AssemblyPointTarget,
  Catalog,
  CharacterConfig,
  EditorCategory,
  ExportJob,
  GeometryMetadata,
  ModelAsset,
  ModelAssetAssemblyPoint,
  Part,
  PrintReadiness,
  Project,
  ResolvedAssemblyPlacement,
  SlotID,
  Vector3Tuple,
} from "./types";

type EditorShellProps = {
  downloadMessage: string;
  downloadError: string;
  onDownloadSTL: () => void;
  activeCategory: EditorCategory;
  assemblyManifest: AssemblyManifest | null;
  assemblyTargets: AssemblyPointTarget[];
  catalog: Catalog | null;
  config: CharacterConfig;
  editorSlots: SlotID[];
  exportJobs: ExportJob[];
  isExporting: boolean;
  isLoading: boolean;
  isSaving: boolean;
  isUpdatingAsset: boolean;
  isUploadingAsset: boolean;
  lastExport: ExportJob | null;
  modelAssets: ModelAsset[];
  partsBySlot: Record<string, Part[]>;
  printReadiness: PrintReadiness | null;
  projectName: string;
  projects: Project[];
  selectedProject: Project | null;
  selectedProjectId: string | null;
  shareURL: string;
  status: string;
  onAddAssemblyPlacement: (asset: ModelAsset, attachmentPoint?: string) => void;
  onActiveCategoryChange: (category: EditorCategory) => void;
  onColorChange: (zone: string, value: string) => void;
  onCopyShareLink: () => void;
  onCreateExport: () => void;
  onCreateOBJExport: () => void;
  onCreateSTLExport: () => void;
  onDeleteModelAsset: (id: string) => Promise<void>;
  onOpenProject: (id: string) => void;
  onProjectNameChange: (value: string) => void;
  onRefreshAssemblyManifest: () => void;
  onRefreshProjects: () => void;
  onRemoveProject: (id: string) => void;
  onRemoveAssemblyPlacement: (id: string) => void;
  onSave: () => void;
  onSaveCopy: () => void;
  onNew: () => void;
  onScaleChange: (value: number) => void;
  onSlotChange: (slot: SlotID, partID: string) => void;
  onUpdateAssemblyPlacement: (id: string, patch: Partial<AssemblyPlacement>) => void;
  onUpdateModelAsset: (id: string, label: string, assemblyPoints: ModelAssetAssemblyPoint[]) => Promise<void>;
  onUploadAsset: (file: File, label: string, slot: SlotID, attachmentPoint: string, assemblyPoints: ModelAssetAssemblyPoint[]) => Promise<void>;
};

export default function EditorShell({
  downloadMessage,
  downloadError,
  onDownloadSTL,
  activeCategory,
  assemblyManifest,
  assemblyTargets,
  catalog,
  config,
  editorSlots,
  exportJobs,
  isExporting,
  isLoading,
  isSaving,
  isUpdatingAsset,
  isUploadingAsset,
  lastExport,
  modelAssets,
  partsBySlot,
  printReadiness,
  projectName,
  projects,
  selectedProject,
  selectedProjectId,
  shareURL,
  status,
  onAddAssemblyPlacement,
  onActiveCategoryChange,
  onColorChange,
  onCopyShareLink,
  onCreateExport,
  onCreateOBJExport,
  onCreateSTLExport,
  onDeleteModelAsset,
  onOpenProject,
  onProjectNameChange,
  onRefreshAssemblyManifest,
  onRefreshProjects,
  onRemoveProject,
  onRemoveAssemblyPlacement,
  onSave,
  onSaveCopy,
  onNew,
  onScaleChange,
  onSlotChange,
  onUpdateAssemblyPlacement,
  onUpdateModelAsset,
  onUploadAsset,
}: EditorShellProps) {
  const [showAssemblyGuides, setShowAssemblyGuides] = useState(false);
  const currentTargetPart = partsBySlot.product_target?.find((part) => part.id === config.product_target);

  if (activeCategory === "admin") {
    return <main className="admin-page">
      <header className="admin-page-heading"><h1>Управление моделями</h1><a href="/">Вернуться в конструктор</a></header>
      <AdminGate>
        <AssetPanel assemblyTargets={assemblyTargets} isUpdatingAsset={isUpdatingAsset} isUploadingAsset={isUploadingAsset}
          modelAssets={modelAssets} onDeleteModelAsset={onDeleteModelAsset}
          onUpdateModelAsset={onUpdateModelAsset} onUploadAsset={onUploadAsset} />
      </AdminGate>
    </main>;
  }

  const modelCategory = activeCategory === "gear" ? "gear" : activeCategory === "head" ? "head" : "body";
  return (
    <main className="editor-shell minimal-editor">
      <header className="minimal-topbar">
        <strong className="minimal-brand">Taverna</strong>
        <div className="stl-controls">
          <label className="print-height">Высота, мм
            <input aria-label="Высота фигурки в миллиметрах" type="number" min={24} max={printReadiness?.maxScale ?? 54} step={1}
              value={config.scale.mm} disabled={!catalog || isExporting}
              onChange={(event) => onScaleChange(Math.round(Number(event.target.value)))} />
          </label>
          <button className="topbar-button primary-action" type="button" onClick={onDownloadSTL}
            disabled={isExporting || !catalog || config.assembly.placements.length === 0}>
            <FileDown size={18} /> {isExporting ? "Подготовка…" : "Скачать STL"}
          </button>
          <AccountControl projects={projects} selectedProjectId={selectedProjectId} isSaving={isSaving} isLoading={isLoading}
            projectName={projectName} status={status} onProjectNameChange={onProjectNameChange} onNew={onNew} onSaveCopy={onSaveCopy}
            onSave={onSave} onOpenProject={onOpenProject} onRemoveProject={onRemoveProject} />
        </div>
      </header>
      <section className="minimal-workspace">
        <section className="preview-panel" aria-label="3D editor viewport">
          <div className="preview-stage">
            {!catalog && <div className="preview-overlay" role="status">{status.startsWith("Ошибка") ? status : "Загрузка моделей…"}</div>}
            {catalog && config.assembly.placements.length === 0 && <div className="preview-overlay">Выберите тело</div>}
            <CharacterPreview assemblyManifest={assemblyManifest} config={config} modelAssets={modelAssets} showAssemblyGuides={showAssemblyGuides} />
          </div>
        </section>
        <aside className="inspector-panel minimal-inspector">
          <nav className="model-tabs" aria-label="Выбор деталей">
            <button type="button" aria-pressed={modelCategory === "body"} onClick={() => onActiveCategoryChange("body")}>Тело</button>
            <button type="button" aria-pressed={modelCategory === "head"} onClick={() => onActiveCategoryChange("head")}>Голова</button>
            <button type="button" aria-pressed={modelCategory === "gear"} onClick={() => onActiveCategoryChange("gear")}>Предметы</button>
          </nav>
          {catalog && (modelCategory === "gear"
            ? <GearPanel assets={modelAssets} placements={config.assembly.placements} disabled={isExporting}
                onAdd={onAddAssemblyPlacement} onRemove={onRemoveAssemblyPlacement} onUpdate={onUpdateAssemblyPlacement} />
            : <AssetLibrary compact disabled={isExporting} key={modelCategory} assets={modelAssets} slot={modelCategory}
                placements={config.assembly.placements} onAdd={onAddAssemblyPlacement} />)}
          <div className="print-note">
            <label className="assembly-guides-toggle">
              <input type="checkbox" checked={showAssemblyGuides} onChange={(event) => setShowAssemblyGuides(event.target.checked)} />
              Показывать крепления
            </label>
            {showAssemblyGuides && <p className="assembly-guides-legend">Жёлтый — точка крепления, голубой — якорь модели, зелёный — начало координат модели.</p>}
            {status !== "Готово" && <p role="status">{status}</p>}
            <p>Высота — вместе с подставкой. Проверка сетки и поддержек — в слайсере.</p>
            {downloadError ? <p className="download-error" role="alert">{downloadError}</p>
              : <p role="status" aria-live="polite">{downloadMessage}</p>}
          </div>
        </aside>
      </section>
    </main>
  );
}

type GearPanelProps = {
  assets: ModelAsset[];
  placements: AssemblyPlacement[];
  disabled: boolean;
  onAdd: (asset: ModelAsset, attachmentPoint: string) => void;
  onRemove: (id: string) => void;
  onUpdate: (id: string, patch: Partial<AssemblyPlacement>) => void;
};

function GearPanel({ assets, placements, disabled, onAdd, onRemove, onUpdate }: GearPanelProps) {
  const [hand, setHand] = useState<"right_hand" | "left_hand">("right_hand");
  const equipped = placements.filter((placement) => placement.slot === "gear" && placement.attachment_point === hand);
  return <section className="gear-editor" aria-label="Предметы в руках">
    <div className="hand-tabs" role="group" aria-label="Рука для предмета">
      <button type="button" aria-pressed={hand === "right_hand"} onClick={() => setHand("right_hand")}>Правая рука</button>
      <button type="button" aria-pressed={hand === "left_hand"} onClick={() => setHand("left_hand")}>Левая рука</button>
    </div>
    <div className="equipped-items">
      {equipped.length === 0 && <p className="empty-state">В этой руке пока нет предмета.</p>}
      {equipped.map((placement) => {
        const asset = assets.find((item) => item.id === placement.asset_id);
        const updateTransform = (patch: Partial<AssemblyPlacement["transform"]>) =>
          onUpdate(placement.id, { transform: { ...placement.transform, ...patch } });
        return <article className="equipped-item" key={placement.id}>
          <strong>{asset?.label ?? "Недоступный предмет"}</strong>
          <button className="gear-remove" type="button" disabled={disabled} onClick={() => onRemove(placement.id)}>
            <X size={16} /> Убрать из руки
          </button>
          <details className="gear-adjustments">
            <summary>Настроить положение</summary>
            <fieldset className="gear-adjustment-fields" disabled={disabled}>
              {!!asset?.assembly_points.length && <label className="field">
                <span>Место хвата на модели</span>
                <select value={placement.asset_point_id || asset.assembly_points[0].id}
                  onChange={(event) => onUpdate(placement.id, { asset_point_id: event.target.value })}>
                  {asset.assembly_points.map((point) => <option key={point.id} value={point.id}>{point.label || point.id}</option>)}
                </select>
              </label>}
              <VectorControl label="Смещение" step={0.05} min={-20} max={20} value={placement.transform.position}
                onChange={(position) => updateTransform({ position })} />
              <VectorControl label="Поворот, °" step={5} min={-360} max={360} value={placement.transform.rotation}
                onChange={(rotation) => updateTransform({ rotation })} />
              <label className="field">
                <span>Масштаб предмета</span>
                <input type="number" min={0.05} max={10} step={0.05} value={placement.transform.scale}
                  onChange={(event) => {
                    const scale = event.target.valueAsNumber;
                    if (Number.isFinite(scale)) updateTransform({ scale: Math.min(10, Math.max(0.05, scale)) });
                  }} />
              </label>
              <button className="wide-command" type="button" onClick={() => updateTransform({ position: [0, 0, 0], rotation: [0, 0, 0] })}>
                Сбросить смещение и поворот
              </button>
            </fieldset>
          </details>
        </article>;
      })}
    </div>
    <AssetLibrary compact assets={assets} slot="gear" placements={equipped} disabled={disabled}
      onAdd={(asset) => onAdd(asset, hand)} />
  </section>;
}

type InspectorProps = Pick<
  EditorShellProps,
  | "activeCategory"
  | "assemblyManifest"
  | "assemblyTargets"
  | "catalog"
  | "config"
  | "editorSlots"
  | "exportJobs"
  | "isExporting"
  | "isLoading"
  | "isUpdatingAsset"
  | "isUploadingAsset"
  | "lastExport"
  | "modelAssets"
  | "partsBySlot"
  | "printReadiness"
  | "projects"
  | "selectedProject"
  | "selectedProjectId"
  | "shareURL"
  | "onAddAssemblyPlacement"
  | "onActiveCategoryChange"
  | "onColorChange"
  | "onCopyShareLink"
  | "onCreateExport"
  | "onCreateOBJExport"
  | "onCreateSTLExport"
  | "onDeleteModelAsset"
  | "onOpenProject"
  | "onRefreshAssemblyManifest"
  | "onRefreshProjects"
  | "onRemoveProject"
  | "onRemoveAssemblyPlacement"
  | "onScaleChange"
  | "onSlotChange"
  | "onUpdateAssemblyPlacement"
  | "onUpdateModelAsset"
  | "onUploadAsset"
>;

function renderInspector(props: InspectorProps) {
  if (!props.catalog) {
    return <p className="empty-state">Каталог загружается</p>;
  }

  if (isSlotCategory(props.activeCategory)) {
    if (props.activeCategory === "base") {
      return <div className="inspector-content">
        <PanelHeading title="Подставка" subtitle="Размер фигурки и цвет подставки" />
        <ScaleControl config={props.config} maxScale={props.printReadiness?.maxScale ?? 48} onScaleChange={props.onScaleChange} />
        <label className="color-tile"><span>Цвет подставки</span><input type="color" aria-label="Цвет подставки"
          value={props.config.colors.stage} onChange={(event) => props.onColorChange("stage", event.target.value)} /></label>
        {props.modelAssets.some((asset) => asset.slot === "base") && <AssetLibrary assets={props.modelAssets}
          slot="base" placements={props.config.assembly.placements} onAdd={props.onAddAssemblyPlacement} />}
      </div>;
    }
    if (props.activeCategory !== "product_target") {
      return <AssetLibrary key={props.activeCategory} assets={props.modelAssets} slot={props.activeCategory}
        placements={props.config.assembly.placements} onAdd={props.onAddAssemblyPlacement} />;
    }
    return (
      <>
        <PartsPanel
          catalog={props.catalog}
          config={props.config}
          parts={props.partsBySlot[props.activeCategory] ?? []}
          printReadiness={props.printReadiness}
          slot={props.activeCategory}
          onScaleChange={props.onScaleChange}
          onSlotChange={props.onSlotChange}
        />
        {props.modelAssets.some((asset) => asset.slot === props.activeCategory) && <AssetLibrary key={props.activeCategory}
          assets={props.modelAssets} slot={props.activeCategory} placements={props.config.assembly.placements} onAdd={props.onAddAssemblyPlacement} />}
      </>
    );
  }

  switch (props.activeCategory) {
    case "assembly":
      return (
        <AssemblyPanel
          assemblyManifest={props.assemblyManifest}
          assemblyTargets={props.assemblyTargets}
          config={props.config}
          modelAssets={props.modelAssets}
          onAddAssemblyPlacement={props.onAddAssemblyPlacement}
          onRefreshAssemblyManifest={props.onRefreshAssemblyManifest}
          onRemoveAssemblyPlacement={props.onRemoveAssemblyPlacement}
          onUpdateAssemblyPlacement={props.onUpdateAssemblyPlacement}
        />
      );
    case "color":
      return <ColorPanel catalog={props.catalog} config={props.config} onColorChange={props.onColorChange} />;
    case "projects":
      return (
        <ProjectPanel
          isLoading={props.isLoading}
          projects={props.projects}
          selectedProject={props.selectedProject}
          onOpenProject={props.onOpenProject}
          onRefreshProjects={props.onRefreshProjects}
          onRemoveProject={props.onRemoveProject}
        />
      );
    case "export":
      return (
        <ExportPanel
          assemblyManifest={props.assemblyManifest}
          catalog={props.catalog}
          config={props.config}
          exportJobs={props.exportJobs}
          isExporting={props.isExporting}
          lastExport={props.lastExport}
          parts={props.partsBySlot.product_target ?? []}
          printReadiness={props.printReadiness}
          selectedProjectId={props.selectedProjectId}
          shareURL={props.shareURL}
          onCopyShareLink={props.onCopyShareLink}
          onCreateExport={props.onCreateExport}
          onCreateOBJExport={props.onCreateOBJExport}
          onCreateSTLExport={props.onCreateSTLExport}
          onRefreshAssemblyManifest={props.onRefreshAssemblyManifest}
          onSlotChange={props.onSlotChange}
        />
      );
    default:
      return <p className="empty-state">Выберите категорию</p>;
  }
}

type CategoryNavProps = {
  activeCategory: EditorCategory;
  catalog: Catalog | null;
  editorSlots: SlotID[];
  onChange: (category: EditorCategory) => void;
};

function CategoryNav({ activeCategory, catalog, editorSlots, onChange }: CategoryNavProps) {
  const categories: EditorCategory[] = [...editorSlots, "assembly"];

  return (
    <nav className="category-nav" aria-label="Editor categories">
      {categories.map((category) => {
        const Icon = iconForCategory(category);
        return (
          <button
            className={activeCategory === category ? "category-button active" : "category-button"}
            key={category}
            type="button"
            onClick={() => onChange(category)}
            title={categoryTitle(category, catalog)}
          >
            <Icon size={18} />
            <span>{categoryNavLabel(category, catalog)}</span>
          </button>
        );
      })}
      <a className="admin-entry" href="/admin" aria-label="Управление моделями" title="Управление моделями"><Settings2 size={17} /></a>
    </nav>
  );
}

type PartsPanelProps = {
  catalog: Catalog;
  config: CharacterConfig;
  parts: Part[];
  printReadiness: PrintReadiness | null;
  slot: SlotID;
  onScaleChange: (value: number) => void;
  onSlotChange: (slot: SlotID, partID: string) => void;
};

function PartsPanel({ catalog, config, parts, printReadiness, slot, onScaleChange, onSlotChange }: PartsPanelProps) {
  const slotMeta = catalog.slots.find((item) => item.id === slot);

  return (
    <div className="inspector-content">
      <PanelHeading title={slotMeta?.label ?? slot} subtitle={slotMeta?.description ?? "Choose a catalog part"} />
      <PartBrowser catalog={catalog} config={config} parts={parts} slot={slot} onSlotChange={onSlotChange} />
      {slot === "base" && printReadiness && (
        <>
          <ScaleControl config={config} maxScale={printReadiness.maxScale} onScaleChange={onScaleChange} />
          <PrintReadinessPanel readiness={printReadiness} />
        </>
      )}
    </div>
  );
}

type PartBrowserProps = {
  catalog: Catalog;
  config: CharacterConfig;
  parts: Part[];
  slot: SlotID;
  onSlotChange: (slot: SlotID, partID: string) => void;
};

function PartBrowser({ catalog, config, parts, slot, onSlotChange }: PartBrowserProps) {
  return (
    <div className="part-browser">
      {parts.map((part) => {
        const selected = selectionFor(config, slot) === part.id;
        const reason = disabledReason(config, catalog, slot, part.id);
        return (
          <button
            className={selected ? "part-card active" : "part-card"}
            disabled={Boolean(reason)}
            key={part.id}
            type="button"
            onClick={() => onSlotChange(slot, part.id)}
          >
            <span className="part-card-header">
              <strong>{part.label}</strong>
              {selected && <CheckCircle2 size={16} />}
            </span>
            <span className="part-card-assets">{part.preview_asset}</span>
            <span className="part-tags">
              {part.tags.slice(0, 3).map((tag) => (
                <em key={tag}>{tag}</em>
              ))}
            </span>
            <span className="part-meta">
              <span>Max {part.print_constraints.max_scale_mm} mm</span>
              <span>{part.color_zones.length || "no"} zones</span>
            </span>
            {reason && (
              <small className="disabled-reason">
                <AlertTriangle size={14} />
                {reason}
              </small>
            )}
          </button>
        );
      })}
      {parts.length === 0 && <p className="empty-state">В этой категории пока нет parts</p>}
    </div>
  );
}

type AssetPanelProps = {
  assemblyTargets: AssemblyPointTarget[];
  isUpdatingAsset: boolean;
  isUploadingAsset: boolean;
  modelAssets: ModelAsset[];
  onDeleteModelAsset: (id: string) => Promise<void>;
  onUpdateModelAsset: (id: string, label: string, assemblyPoints: ModelAssetAssemblyPoint[]) => Promise<void>;
  onUploadAsset: (file: File, label: string, slot: SlotID, attachmentPoint: string, assemblyPoints: ModelAssetAssemblyPoint[]) => Promise<void>;
};

function AssetPanel({
  assemblyTargets,
  isUpdatingAsset,
  isUploadingAsset,
  modelAssets,
  onDeleteModelAsset,
  onUpdateModelAsset,
  onUploadAsset,
}: AssetPanelProps) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [uploadError, setUploadError] = useState("");
  const [previewReady, setPreviewReady] = useState(false);
  const [uploadNotice, setUploadNotice] = useState("");
  const [previewID, setPreviewID] = useState<string | null>(null);
  const maxUploadBytes = 50 * 1048576;
  const slotOptions = useMemo(() => uniqueSlotsForTargets(assemblyTargets), [assemblyTargets]);
  const [file, setFile] = useState<File | null>(null);
  const [label, setLabel] = useState("");
  const [slot, setSlot] = useState<SlotID>("gear");
  const [attachmentPoint, setAttachmentPoint] = useState("right_hand");
  const [anchors, setAnchors] = useState<ModelAssetAssemblyPoint[]>([]);
  const [editingAssetID, setEditingAssetID] = useState<string | null>(null);
  const [editLabel, setEditLabel] = useState("");
  const [editAnchors, setEditAnchors] = useState<ModelAssetAssemblyPoint[]>(() => [defaultUploadAnchor(1)]);
  const [assetEditNotice, setAssetEditNotice] = useState<AssetEditNotice | null>(null);
  const [assetDeleteNotice, setAssetDeleteNotice] = useState<AssetDeleteNotice | null>(null);
  const [deletingAssetID, setDeletingAssetID] = useState<string | null>(null);
  const targetsForSlot = assemblyTargets.filter((target) => target.slot === slot);
  const selectedAttachmentPoint = targetsForSlot.some((target) => target.id === attachmentPoint)
    ? attachmentPoint
    : targetsForSlot[0]?.id ?? "";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file || !selectedAttachmentPoint) {
      return;
    }
    if (isUploadingAsset || !previewReady) return;
    setUploadError("");
    setUploadNotice("");
    try {
      await onUploadAsset(file, label || stripExtension(file.name), slot, selectedAttachmentPoint, normalizeUploadAnchors(anchors));
      setFile(null);
      setLabel("");
      setAnchors([]);
      setPreviewReady(false);
      if (fileInput.current) fileInput.current.value = "";
      setUploadNotice("Модель загружена и доступна в библиотеке всем пользователям.");
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : "Не удалось загрузить модель");
    }
  }

  function selectFile(nextFile: File | null) {
    setUploadError("");
    setUploadNotice("");
    setPreviewReady(false);
    setFile(null);
    if (!nextFile) return;
    if (!/\.(glb|gltf|obj|stl|3mf)$/i.test(nextFile.name)) {
      setUploadError("Выберите GLB, GLTF, OBJ, STL или 3MF.");
      return;
    }
    if (!nextFile.size || nextFile.size > maxUploadBytes) {
      setUploadError(`Файл должен быть непустым и не больше ${formatBytes(maxUploadBytes)}.`);
      return;
    }
    setFile(nextFile);
    setLabel(stripExtension(nextFile.name));
  }

  function startEditingAsset(asset: ModelAsset) {
    setEditingAssetID(asset.id);
    setEditLabel(asset.label);
    setEditAnchors(asset.assembly_points.length ? cloneAnchors(asset.assembly_points) : [defaultUploadAnchor(1)]);
    setAssetEditNotice(null);
    setAssetDeleteNotice(null);
  }

  function cancelEditingAsset() {
    setEditingAssetID(null);
    setEditLabel("");
    setEditAnchors([defaultUploadAnchor(1)]);
    setAssetEditNotice(null);
    setAssetDeleteNotice(null);
  }

  async function saveEditingAsset(asset: ModelAsset) {
    try {
      await onUpdateModelAsset(asset.id, editLabel || asset.label, normalizeUploadAnchors(editAnchors));
      cancelEditingAsset();
    } catch (error) {
      setAssetEditNotice(assetEditNoticeForError(asset.id, error));
    }
  }

  async function deleteAsset(asset: ModelAsset) {
    setDeletingAssetID(asset.id);
    setAssetDeleteNotice(null);
    try {
      await onDeleteModelAsset(asset.id);
    } catch (error) {
      setAssetDeleteNotice(assetDeleteNoticeForError(asset.id, error));
    } finally {
      setDeletingAssetID((current) => (current === asset.id ? null : current));
    }
  }

  return (
    <div className="inspector-content">
      <PanelHeading title="Загрузить 3D-ассет" subtitle="Добавьте модель в общую библиотеку конструктора" />
      <form className="asset-upload-form" onSubmit={(event) => void handleSubmit(event)}>
        <fieldset className="asset-upload-fields" disabled={isUploadingAsset}>
        <label className="file-drop" onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
          event.preventDefault();
          if (!isUploadingAsset) selectFile(event.dataTransfer.files[0] ?? null);
        }}>
          <UploadCloud size={20} />
          <span>{file ? file.name : "Выберите или перетащите 3D-модель"}</span>
          <small>GLB · GLTF · OBJ · STL · 3MF · до {formatBytes(maxUploadBytes)}</small>
          <input
            ref={fileInput}
            aria-label="Файл 3D-модели"
            accept=".glb,.gltf,.obj,.stl,.3mf"
            type="file"
            onChange={(event) => {
              selectFile(event.target.files?.[0] ?? null);
            }}
          />
        </label>
        <p className="empty-state">GLB сохраняет геометрию и текстуры в одном файле. Для GLTF нужны встроенные ресурсы; OBJ загружается без отдельного MTL.</p>
        {file && <AssetPreview file={file} onReady={setPreviewReady} />}
        <label className="field">
          <span>Название в библиотеке</span>
          <input value={label} onChange={(event) => setLabel(event.target.value)} placeholder={file ? stripExtension(file.name) : "Custom sword"} />
        </label>
        <label className="field">
          <span>Категория</span>
          <select
            value={slot}
            onChange={(event) => {
              const nextSlot = event.target.value as SlotID;
              const nextTarget = assemblyTargets.find((target) => target.slot === nextSlot);
              setSlot(nextSlot);
              setAttachmentPoint(nextTarget?.id ?? "");
            }}
          >
            {slotOptions.map((item) => (
              <option key={item} value={item}>
                {assetSlotLabels[item] ?? item}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Точка крепления на персонаже</span>
          <select value={selectedAttachmentPoint} onChange={(event) => setAttachmentPoint(event.target.value)}>
            {targetsForSlot.map((target) => (
              <option key={target.id} value={target.id}>
                {target.label}
              </option>
            ))}
          </select>
        </label>
        {anchors.length > 0 ? (
          <AssetAnchorEditor anchors={anchors} title="Asset anchors" onChange={setAnchors} />
        ) : (
          <div className="anchor-editor">
            <div className="asset-title-row">
              <strong>Asset anchors</strong>
              <button className="icon-button small" type="button" onClick={() => setAnchors([defaultUploadAnchor(1)])} title="Add custom asset anchor">
                <Plus size={16} />
              </button>
            </div>
            <p className="empty-state">Точки крепления на модели будут рассчитаны автоматически. Их можно настроить после загрузки.</p>
          </div>
        )}
        {uploadError && <p className="asset-edit-notice" role="alert">{uploadError}</p>}
        {uploadNotice && <p className="asset-edit-notice" role="status">{uploadNotice}</p>}
        <button className="wide-command primary-action" type="submit" disabled={!file || !previewReady || !selectedAttachmentPoint || isUploadingAsset}>
          <UploadCloud size={18} />
          {isUploadingAsset ? "Загрузка и проверка модели…" : "Загрузить в библиотеку"}
        </button>
        </fieldset>
      </form>

      <div className="asset-list">
        {modelAssets.map((asset) => (
          <article className="model-asset-card" key={asset.id}>
            <div className="asset-title-row">
              <strong>{asset.label}</strong>
              <span className="mini-badge">{asset.format.toUpperCase()}</span>
            </div>
            <span className="part-card-assets">{asset.file_name}</span>
            <span className="part-meta">
              <span>{asset.slot} / {asset.attachment_point}</span>
              <span>{formatBytes(asset.size_bytes)}</span>
            </span>
            <AssetGeometrySummary metadata={asset.metadata} />
            <button className="wide-command" type="button" onClick={() => setPreviewID(previewID === asset.id ? null : asset.id)}>{previewID === asset.id ? "Скрыть предпросмотр" : "Смотреть в 3D"}</button>
            {previewID === asset.id && <AssetPreview asset={asset} />}
            <span className="part-card-assets">Anchors: {asset.assembly_points.length ? asset.assembly_points.map((point) => point.label || point.id).join(", ") : "origin"}</span>
            {editingAssetID === asset.id ? (
              <div className="asset-edit-panel">
                <label className="field">
                  <span>Label</span>
                  <input
                    value={editLabel}
                    onChange={(event) => {
                      setEditLabel(event.target.value);
                      setAssetEditNotice(null);
                    }}
                    placeholder={asset.label}
                  />
                </label>
                <AssetAnchorEditor
                  anchors={editAnchors}
                  metadata={asset.metadata}
                  title="Asset anchors"
                  onChange={(nextAnchors) => {
                    setEditAnchors(nextAnchors);
                    setAssetEditNotice(null);
                  }}
                />
                {assetEditNotice?.assetID === asset.id && <AssetEditNoticePanel notice={assetEditNotice} />}
                <div className="asset-actions">
                  <button className="wide-command primary-action" type="button" onClick={() => void saveEditingAsset(asset)} disabled={isUpdatingAsset}>
                    <Save size={16} />
                    {isUpdatingAsset ? "Saving..." : "Save asset"}
                  </button>
                  <button className="icon-button" type="button" onClick={cancelEditingAsset} disabled={isUpdatingAsset} title="Cancel asset edit">
                    <X size={16} />
                  </button>
                </div>
              </div>
            ) : (
              <div className="asset-actions">
                <button className="wide-command" type="button" onClick={() => startEditingAsset(asset)}>
                  <Ruler size={16} />
                  Настроить
                </button>
                <button
                  className="delete-button"
                  type="button"
                  onClick={() => void deleteAsset(asset)}
                  disabled={deletingAssetID === asset.id}
                  title="Delete model asset"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            )}
            {assetDeleteNotice?.assetID === asset.id && <AssetDeleteNoticePanel notice={assetDeleteNotice} />}
          </article>
        ))}
        {modelAssets.length === 0 && <p className="empty-state">Загрузите первую модель для библиотеки персонажей.</p>}
      </div>
    </div>
  );
}

type AssetEditNotice = {
  assetID: string;
  title: string;
  detail: string;
  references: AssetAnchorConflictReference[];
};

type AssetAnchorConflictReference = {
  projectID: string;
  projectName: string;
  placementID: string;
  assetPointID: string;
};

type AssetDeleteNotice = {
  assetID: string;
  title: string;
  detail: string;
  projects: AssetProjectReference[];
};

type AssetProjectReference = {
  id: string;
  name: string;
};

type AssetEditNoticePanelProps = {
  notice: AssetEditNotice;
};

function AssetEditNoticePanel({ notice }: AssetEditNoticePanelProps) {
  return (
    <div className="asset-edit-notice" role="alert">
      <div className="readiness-heading">
        <strong>{notice.title}</strong>
        <span className="readiness-warning">Blocked</span>
      </div>
      <small>{notice.detail}</small>
      {notice.references.length > 0 && (
        <ul className="asset-edit-reference-list">
          {notice.references.map((reference) => (
            <li className="asset-edit-reference" key={`${reference.projectID}-${reference.placementID}-${reference.assetPointID}`}>
              <span>{reference.projectName}</span>
              <code>
                {reference.placementID} / {reference.assetPointID}
              </code>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

type AssetDeleteNoticePanelProps = {
  notice: AssetDeleteNotice;
};

function AssetDeleteNoticePanel({ notice }: AssetDeleteNoticePanelProps) {
  return (
    <div className="asset-edit-notice" role="alert">
      <div className="readiness-heading">
        <strong>{notice.title}</strong>
        <span className="readiness-warning">In use</span>
      </div>
      <small>{notice.detail}</small>
      {notice.projects.length > 0 && (
        <ul className="asset-edit-reference-list">
          {notice.projects.map((project) => (
            <li className="asset-edit-reference" key={project.id}>
              <span>{project.name}</span>
              <code>{project.id}</code>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

type AssetGeometrySummaryProps = {
  metadata?: GeometryMetadata;
};

function AssetGeometrySummary({ metadata }: AssetGeometrySummaryProps) {
  const current: GeometryMetadata = metadata ?? { status: "unknown", warnings: [] };
  const bounds = current.status === "parsed" ? current.bounds : undefined;

  return (
    <div className="geometry-summary">
      <div className="readiness-heading">
        <strong>Geometry</strong>
        <span className={metadataStatusClass(current.status)}>{geometryStatusLabel(current)}</span>
      </div>
      {bounds ? (
        <div className="geometry-grid">
          <span>
            Size
            <strong>{formatVector(bounds.size)}</strong>
          </span>
          <span>
            Center
            <strong>{formatVector(bounds.center)}</strong>
          </span>
          <span>
            Vertices
            <strong>{formatCount(current.vertex_count)}</strong>
          </span>
          <span>
            Triangles
            <strong>{formatCount(current.triangle_count)}</strong>
          </span>
        </div>
      ) : (
        <small>{current.warnings?.[0] ?? "Geometry metadata is not available yet"}</small>
      )}
    </div>
  );
}

type AssetAnchorEditorProps = {
  anchors: ModelAssetAssemblyPoint[];
  metadata?: GeometryMetadata;
  title: string;
  onChange: (anchors: ModelAssetAssemblyPoint[]) => void;
};

function AssetAnchorEditor({ anchors, metadata, title, onChange }: AssetAnchorEditorProps) {
  const visibleAnchors = anchors.length ? anchors : [defaultUploadAnchor(1)];
  const anchorPresets = anchorPresetsForMetadata(metadata);

  function updateAnchor(index: number, patch: Partial<ModelAssetAssemblyPoint>) {
    onChange(visibleAnchors.map((anchor, itemIndex) => (itemIndex === index ? { ...anchor, ...patch } : anchor)));
  }

  function addAnchor() {
    onChange([...visibleAnchors, defaultUploadAnchor(nextAnchorIndex(visibleAnchors))]);
  }

  function removeAnchor(index: number) {
    if (visibleAnchors.length === 1) {
      return;
    }
    onChange(visibleAnchors.filter((_, itemIndex) => itemIndex !== index));
  }

  return (
    <div className="anchor-editor">
      <div className="asset-title-row">
        <strong>{title}</strong>
        <button className="icon-button small" type="button" onClick={addAnchor} title="Add asset anchor">
          <Plus size={16} />
        </button>
      </div>
      {visibleAnchors.map((anchor, index) => (
        <div className="anchor-card" key={index}>
          <div className="asset-title-row">
            <strong>{anchor.label || anchor.id || `Anchor ${index + 1}`}</strong>
            <button
              className="delete-button small"
              type="button"
              onClick={() => removeAnchor(index)}
              disabled={visibleAnchors.length === 1}
              title="Remove asset anchor"
            >
              <Trash2 size={15} />
            </button>
          </div>
          <label className="field">
            <span>Asset anchor ID</span>
            <input value={anchor.id} onChange={(event) => updateAnchor(index, { id: event.target.value })} placeholder="origin" />
          </label>
          <label className="field">
            <span>Asset anchor label</span>
            <input value={anchor.label} onChange={(event) => updateAnchor(index, { label: event.target.value })} placeholder="Origin anchor" />
          </label>
          {anchorPresets.length > 0 && (
            <div className="anchor-preset-row">
              {anchorPresets.map((preset) => (
                <button
                  className="topbar-button compact-action"
                  key={preset.label}
                  type="button"
                  onClick={() => updateAnchor(index, { position: preset.position })}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          )}
          <VectorControl label="Anchor position" step={0.05} value={anchor.position} onChange={(position) => updateAnchor(index, { position })} />
          <VectorControl label="Anchor rotation" step={5} value={anchor.rotation} onChange={(rotation) => updateAnchor(index, { rotation })} />
        </div>
      ))}
    </div>
  );
}

type AssemblyPanelProps = {
  assemblyManifest: AssemblyManifest | null;
  assemblyTargets: AssemblyPointTarget[];
  config: CharacterConfig;
  modelAssets: ModelAsset[];
  onAddAssemblyPlacement: (asset: ModelAsset) => void;
  onRefreshAssemblyManifest: () => void;
  onRemoveAssemblyPlacement: (id: string) => void;
  onUpdateAssemblyPlacement: (id: string, patch: Partial<AssemblyPlacement>) => void;
};

function AssemblyPanel({
  assemblyManifest,
  assemblyTargets,
  config,
  modelAssets,
  onAddAssemblyPlacement,
  onRefreshAssemblyManifest,
  onRemoveAssemblyPlacement,
  onUpdateAssemblyPlacement,
}: AssemblyPanelProps) {
  const assetsByID = useMemo(() => new Map(modelAssets.map((asset) => [asset.id, asset])), [modelAssets]);
  const resolvedPlacementsByID = useMemo(
    () => new Map((assemblyManifest?.placements ?? []).map((placement) => [placement.id, placement])),
    [assemblyManifest],
  );

  return (
    <div className="inspector-content">
      <PanelHeading title="Сборка" subtitle="Настройка положения и креплений выбранных деталей" />
      <button className="wide-command" type="button" onClick={onRefreshAssemblyManifest}>
        <RefreshCw size={18} />
        Preview server assembly
      </button>
      <div className="assembly-source-list">
        {modelAssets.map((asset) => (
          <button className="part-card compact" type="button" key={asset.id} onClick={() => onAddAssemblyPlacement(asset)}>
            <span className="part-card-header">
              <strong>{asset.label}</strong>
              <Boxes size={16} />
            </span>
            <span className="part-meta">
              <span>{asset.slot}</span>
              <span>{asset.attachment_point}</span>
            </span>
            <span className="part-card-assets">{geometryCompactSummary(asset.metadata)}</span>
          </button>
        ))}
        {modelAssets.length === 0 && <p className="empty-state">No uploaded models yet</p>}
      </div>

      <div className="placement-list">
        {config.assembly.placements.map((placement) => {
          const asset = assetsByID.get(placement.asset_id);
          const targets = assemblyTargets.filter((target) => target.slot === placement.slot);
          const assetPoints = asset?.assembly_points ?? [];
          const selectedAssetPointID = assetPoints.some((point) => point.id === placement.asset_point_id)
            ? placement.asset_point_id
            : assetPoints[0]?.id ?? "";
          const resolvedPlacement = resolvedPlacementsByID.get(placement.id);
          return (
            <article className="placement-card" key={placement.id}>
              <div className="asset-title-row">
                <strong>{asset?.label ?? "Missing asset"}</strong>
                <div className="placement-actions">
                  <button
                    className="topbar-button compact-action"
                    type="button"
                    onClick={() => onUpdateAssemblyPlacement(placement.id, snapPlacementTransform(placement, selectedAssetPointID))}
                    title="Snap anchor to attachment point"
                  >
                    <Crosshair size={15} />
                    Snap
                  </button>
                  <button className="delete-button small" type="button" onClick={() => onRemoveAssemblyPlacement(placement.id)} title="Remove placement">
                    <X size={15} />
                  </button>
                </div>
              </div>
              {asset && <AssetGeometrySummary metadata={asset.metadata} />}
              <label className="field">
                <span>Asset anchor</span>
                <select
                  value={selectedAssetPointID}
                  onChange={(event) => onUpdateAssemblyPlacement(placement.id, { asset_point_id: event.target.value })}
                  disabled={assetPoints.length === 0}
                >
                  {assetPoints.map((point) => (
                    <option key={point.id} value={point.id}>
                      {point.label || point.id}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Attachment point</span>
                <select
                  value={placement.attachment_point}
                  onChange={(event) => onUpdateAssemblyPlacement(placement.id, { attachment_point: event.target.value })}
                >
                  {targets.map((target) => (
                    <option key={target.id} value={target.id}>
                      {target.label}
                    </option>
                  ))}
                </select>
              </label>
              <VectorControl
                label="Position"
                step={0.05}
                value={placement.transform.position}
                onChange={(position) => onUpdateAssemblyPlacement(placement.id, { transform: { ...placement.transform, position } })}
              />
              <VectorControl
                label="Rotation"
                step={5}
                value={placement.transform.rotation}
                onChange={(rotation) => onUpdateAssemblyPlacement(placement.id, { transform: { ...placement.transform, rotation } })}
              />
              <label className="field">
                <span>Scale</span>
                <input
                  type="number"
                  min="0.05"
                  max="10"
                  step="0.05"
                  value={placement.transform.scale}
                  onChange={(event) =>
                    onUpdateAssemblyPlacement(placement.id, {
                      transform: { ...placement.transform, scale: Number(event.target.value) },
                    })
                  }
                />
              </label>
              {resolvedPlacement && <ResolvedPlacementSummary placement={resolvedPlacement} />}
            </article>
          );
        })}
        {config.assembly.placements.length === 0 && <p className="empty-state">No assembly placements yet</p>}
      </div>
    </div>
  );
}

type ResolvedPlacementSummaryProps = {
  placement: ResolvedAssemblyPlacement;
};

function ResolvedPlacementSummary({ placement }: ResolvedPlacementSummaryProps) {
  return (
    <div className="resolved-placement-summary">
      <div className="readiness-heading">
        <strong>Server resolved</strong>
        <span className="readiness-ok">Preview</span>
      </div>
      <div className="geometry-grid">
        <span>
          Socket
          <strong>{formatVector(placement.socket_transform.position)}</strong>
        </span>
        <span>
          Anchor
          <strong>{placement.asset_point.label || placement.asset_point_id}</strong>
        </span>
        <span>
          World pos
          <strong>{formatVector(placement.world_transform.position)}</strong>
        </span>
        <span>
          World rot
          <strong>{formatVector(placement.world_transform.rotation)}</strong>
        </span>
        <span>
          World scale
          <strong>{formatGeometryNumber(placement.world_transform.scale)}</strong>
        </span>
        <span>
          Bounds
          <strong>{placement.world_bounds ? formatVector(placement.world_bounds.size) : "pending"}</strong>
        </span>
      </div>
    </div>
  );
}

function snapPlacementTransform(placement: AssemblyPlacement, assetPointID: string): Partial<AssemblyPlacement> {
  return {
    asset_point_id: assetPointID || placement.asset_point_id,
    transform: {
      ...placement.transform,
      position: [0, 0, 0],
      rotation: [0, 0, 0],
    },
  };
}

type VectorControlProps = {
  label: string;
  step: number;
  min?: number;
  max?: number;
  value: Vector3Tuple;
  onChange: (value: Vector3Tuple) => void;
};

function VectorControl({ label, step, min, max, value, onChange }: VectorControlProps) {
  const axes = ["x", "y", "z"] as const;
  return (
    <fieldset className="vector-control">
      <legend>{label}</legend>
      {axes.map((axis, index) => (
        <label key={axis}>
          <span>{axis}</span>
          <input
            type="number"
            step={step}
            min={min}
            max={max}
            value={value[index]}
            onChange={(event) => {
              const next = [...value] as Vector3Tuple;
              const number = Number(event.target.value);
              if (!Number.isFinite(number)) return;
              next[index] = Math.min(max ?? Infinity, Math.max(min ?? -Infinity, number));
              onChange(next);
            }}
          />
        </label>
      ))}
    </fieldset>
  );
}

type ColorPanelProps = {
  catalog: Catalog;
  config: CharacterConfig;
  onColorChange: (zone: string, value: string) => void;
};

function ColorPanel({ catalog, config, onColorChange }: ColorPanelProps) {
  return (
    <div className="inspector-content">
      <PanelHeading title="Color" subtitle="Material zones used by the selected catalog parts" />
      <div className="color-editor-grid">
        {catalog.color_zones.map((zone) => (
          <label className="color-tile" key={zone.id}>
            <span>
              <strong>{zone.label}</strong>
              <code>{config.colors[zone.id] ?? zone.default}</code>
            </span>
            <input
              aria-label={zone.label}
              type="color"
              value={config.colors[zone.id] ?? zone.default}
              onChange={(event) => onColorChange(zone.id, event.target.value)}
            />
          </label>
        ))}
      </div>
    </div>
  );
}

type ProjectPanelProps = {
  isLoading: boolean;
  projects: Project[];
  selectedProject: Project | null;
  onOpenProject: (id: string) => void;
  onRefreshProjects: () => void;
  onRemoveProject: (id: string) => void;
};

function ProjectPanel({ isLoading, projects, selectedProject, onOpenProject, onRefreshProjects, onRemoveProject }: ProjectPanelProps) {
  return (
    <div className="inspector-content">
      <PanelHeading title="Projects" subtitle="Saved character configs in PostgreSQL" />
      <button className="wide-command" type="button" onClick={onRefreshProjects} disabled={isLoading}>
        <RefreshCw size={18} />
        Загрузить проекты
      </button>
      <div className="project-list">
        {projects.map((project) => (
          <article className={project.id === selectedProject?.id ? "project-item active" : "project-item"} key={project.id}>
            <button type="button" onClick={() => onOpenProject(project.id)}>
              <span>{project.name}</span>
              <small>{new Date(project.updated_at).toLocaleString()}</small>
            </button>
            <button className="delete-button" type="button" onClick={() => onRemoveProject(project.id)} title="Удалить проект">
              <Trash2 size={16} />
            </button>
          </article>
        ))}
        {projects.length === 0 && <p className="empty-state">Сохраненных проектов пока нет</p>}
      </div>
    </div>
  );
}

type ExportPanelProps = {
  assemblyManifest: AssemblyManifest | null;
  catalog: Catalog;
  config: CharacterConfig;
  exportJobs: ExportJob[];
  isExporting: boolean;
  lastExport: ExportJob | null;
  parts: Part[];
  printReadiness: PrintReadiness | null;
  selectedProjectId: string | null;
  shareURL: string;
  onCopyShareLink: () => void;
  onCreateExport: () => void;
  onCreateOBJExport: () => void;
  onCreateSTLExport: () => void;
  onRefreshAssemblyManifest: () => void;
  onSlotChange: (slot: SlotID, partID: string) => void;
};

function ExportPanel({
  assemblyManifest,
  catalog,
  config,
  exportJobs,
  isExporting,
  lastExport,
  parts,
  printReadiness,
  selectedProjectId,
  shareURL,
  onCopyShareLink,
  onCreateExport,
  onCreateOBJExport,
  onCreateSTLExport,
  onRefreshAssemblyManifest,
  onSlotChange,
}: ExportPanelProps) {
  return (
    <div className="inspector-content">
      <PanelHeading title="Share / Export" subtitle="Target, print readiness, share link, and export jobs" />
      <PartBrowser catalog={catalog} config={config} parts={parts} slot="product_target" onSlotChange={onSlotChange} />
      {printReadiness && <PrintReadinessPanel readiness={printReadiness} />}
      <AssemblyManifestPanel manifest={assemblyManifest} selectedProjectId={selectedProjectId} onRefresh={onRefreshAssemblyManifest} />
      <div className="share-box">
        <label className="field">
          <span>Share link</span>
          <input value={shareURL} placeholder="Сохраните проект, чтобы получить ссылку" readOnly />
        </label>
        <button className="icon-button" type="button" onClick={onCopyShareLink} disabled={!shareURL} title="Скопировать share link">
          <Copy size={18} />
        </button>
      </div>
      <button className="wide-command" type="button" onClick={onCreateExport} disabled={!selectedProjectId || isExporting}>
        <FileDown size={18} />
        {isExporting ? "Создание job..." : "Создать export job"}
      </button>
      <button className="wide-command" type="button" onClick={onCreateOBJExport} disabled={!selectedProjectId || isExporting}>
        <Boxes size={18} />
        Create OBJ assembly
      </button>
      <button className="wide-command" type="button" onClick={onCreateSTLExport} disabled={!selectedProjectId || isExporting}>
        <Box size={18} />
        Create STL assembly
      </button>
      {lastExport && (
        <div className="export-status">
          <strong>{lastExport.status}</strong>
          <span>{lastExport.format.toUpperCase()} · {lastExport.id}</span>
          {lastExport.artifact.artifact_file?.url && (
            <a href={exportArtifactURL(lastExport.artifact.artifact_file.url)} target="_blank" rel="noreferrer">
              {lastExport.artifact.artifact_file.file_name}
            </a>
          )}
        </div>
      )}
      <div className="export-list">
        {exportJobs.map((job) => (
          <article className="export-item" key={job.id}>
            <div>
              <strong>{job.status}</strong>
              <span>{job.format.toUpperCase()} · {job.target}</span>
            </div>
            <small>{new Date(job.updated_at).toLocaleString()}</small>
            {job.artifact.artifact_file?.url && (
              <a href={exportArtifactURL(job.artifact.artifact_file.url)} target="_blank" rel="noreferrer">
                {job.artifact.artifact_file.file_name}
              </a>
            )}
            <code>{job.id}</code>
          </article>
        ))}
        {selectedProjectId && exportJobs.length === 0 && <p className="empty-state">Export jobs пока нет</p>}
        {!selectedProjectId && <p className="empty-state">Сначала сохраните проект</p>}
      </div>
    </div>
  );
}

type ScaleControlProps = {
  config: CharacterConfig;
  maxScale: number;
  onScaleChange: (value: number) => void;
};

type AssemblyManifestPanelProps = {
  manifest: AssemblyManifest | null;
  selectedProjectId: string | null;
  onRefresh: () => void;
};

function AssemblyManifestPanel({ manifest, selectedProjectId, onRefresh }: AssemblyManifestPanelProps) {
  return (
    <div className="manifest-panel">
      <div className="readiness-heading">
        <strong>Server assembly</strong>
        <button className="icon-button small" type="button" onClick={onRefresh} title="Preview current assembly manifest">
          <RefreshCw size={15} />
        </button>
      </div>
      {manifest ? (
        <>
          <div className="readiness-grid">
            <span>
              Placements
              <strong>{manifest.placements.length}</strong>
            </span>
            <span>
              Character scale
              <strong>{manifest.character_scale.toFixed(2)}</strong>
            </span>
            <span>
              Generated
              <strong>{new Date(manifest.generated_at).toLocaleTimeString()}</strong>
            </span>
            <span>
              Bounds
              <strong>{manifest.bounds ? formatVector(manifest.bounds.size) : "pending"}</strong>
            </span>
            <span>
              Center
              <strong>{manifest.bounds ? formatVector(manifest.bounds.center) : "pending"}</strong>
            </span>
            <span>
              Bounded
              <strong>{manifest.placements.filter((placement) => placement.world_bounds).length}</strong>
            </span>
          </div>
          {manifest.warnings.length > 0 && (
            <small className="disabled-reason">
              <AlertTriangle size={14} />
              {manifest.warnings[0]}
            </small>
          )}
          {manifest.placements.length > 0 && (
            <div className="manifest-placement-list">
              {manifest.placements.map((placement) => (
                <article className="manifest-placement-item" key={placement.id}>
                  <div className="manifest-placement-heading">
                    <strong>{placement.asset.label}</strong>
                    <span>
                      {placement.slot} / {placement.asset.format.toUpperCase()}
                    </span>
                  </div>
                  <div className="geometry-grid">
                    <span>
                      Socket
                      <strong>{placement.attachment_point}</strong>
                    </span>
                    <span>
                      Anchor
                      <strong>{placement.asset_point.label || placement.asset_point_id}</strong>
                    </span>
                    <span>
                      World pos
                      <strong>{formatVector(placement.world_transform.position)}</strong>
                    </span>
                    <span>
                      World rot
                      <strong>{formatVector(placement.world_transform.rotation)}</strong>
                    </span>
                    <span>
                      World scale
                      <strong>{formatGeometryNumber(placement.world_transform.scale)}</strong>
                    </span>
                    <span>
                      Bounds
                      <strong>{placement.world_bounds ? formatVector(placement.world_bounds.size) : "pending"}</strong>
                    </span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      ) : (
        <p className="empty-state">{selectedProjectId ? "Save or refresh to build server manifest" : "Refresh to preview current assembly before saving"}</p>
      )}
    </div>
  );
}

function ScaleControl({ config, maxScale, onScaleChange }: ScaleControlProps) {
  return (
    <label className="scale-control">
      <span>scale.mm</span>
      <input type="range" min="24" max={maxScale} value={config.scale.mm} onChange={(event) => onScaleChange(Number(event.target.value))} />
      <strong>
        {config.scale.mm} / {maxScale} mm
      </strong>
    </label>
  );
}

type PrintReadinessPanelProps = {
  readiness: PrintReadiness;
};

function PrintReadinessPanel({ readiness }: PrintReadinessPanelProps) {
  return (
    <div className="readiness-panel">
      <div className="readiness-heading">
        <strong>Print readiness</strong>
        <span className={readiness.supportsSTL ? "readiness-ok" : "readiness-warning"}>
          {readiness.supportsSTL ? "STL ready" : "Needs review"}
        </span>
      </div>
      <div className="readiness-grid">
        <span>
          Max scale
          <strong>{readiness.maxScale} mm</strong>
        </span>
        <span>
          Min thickness
          <strong>{readiness.minThicknessMM.toFixed(1)} mm</strong>
        </span>
        <span>
          Material zones
          <strong>{readiness.activeColorZones.length}</strong>
        </span>
        <span>
          Uploaded assets
          <strong>{readiness.uploadedAssetCount}</strong>
        </span>
      </div>
      <small>
        Constraint: {readiness.constrainedBy} · {readiness.selectedPartCount} selected parts
      </small>
    </div>
  );
}

type PanelHeadingProps = {
  title: string;
  subtitle: string;
};

function PanelHeading({ title, subtitle }: PanelHeadingProps) {
  return (
    <div className="panel-heading-block">
      <p className="eyebrow">Editor mode</p>
      <h2>{title}</h2>
      <span>{subtitle}</span>
    </div>
  );
}

function uniqueSlotsForTargets(targets: AssemblyPointTarget[]): SlotID[] {
  const seen = new Set<string>();
  const slots: SlotID[] = [];
  for (const target of targets) {
    if (target.slot === "product_target" || seen.has(target.slot)) {
      continue;
    }
    seen.add(target.slot);
    slots.push(target.slot);
  }
  return slots;
}

function stripExtension(fileName: string): string {
  return fileName.replace(/\.[^.]+$/, "");
}

function defaultUploadAnchor(index: number): ModelAssetAssemblyPoint {
  const id = index === 1 ? "origin" : `anchor_${index}`;
  return {
    id,
    label: index === 1 ? "Origin anchor" : `Anchor ${index}`,
    position: [0, 0, 0],
    rotation: [0, 0, 0],
  };
}

function cloneAnchors(anchors: ModelAssetAssemblyPoint[]): ModelAssetAssemblyPoint[] {
  return anchors.map((anchor) => ({
    id: anchor.id,
    label: anchor.label,
    position: [...anchor.position] as Vector3Tuple,
    rotation: [...anchor.rotation] as Vector3Tuple,
  }));
}

function anchorPresetsForMetadata(metadata?: GeometryMetadata): Array<{ label: string; position: Vector3Tuple }> {
  const bounds = metadata?.status === "parsed" ? metadata.bounds : undefined;
  if (!bounds) {
    return [];
  }

  const [minX, minY, minZ] = bounds.min;
  const [maxX, maxY, maxZ] = bounds.max;
  const [centerX, centerY, centerZ] = bounds.center;
  return [
    { label: "Center", position: roundVectorForAnchor([centerX, centerY, centerZ]) },
    { label: "Bottom", position: roundVectorForAnchor([centerX, minY, centerZ]) },
    { label: "Top", position: roundVectorForAnchor([centerX, maxY, centerZ]) },
    { label: "Left", position: roundVectorForAnchor([minX, centerY, centerZ]) },
    { label: "Right", position: roundVectorForAnchor([maxX, centerY, centerZ]) },
    { label: "Front", position: roundVectorForAnchor([centerX, centerY, maxZ]) },
    { label: "Back", position: roundVectorForAnchor([centerX, centerY, minZ]) },
  ];
}

function roundVectorForAnchor(value: Vector3Tuple): Vector3Tuple {
  return value.map((item) => Math.round(item * 1000) / 1000) as Vector3Tuple;
}

function nextAnchorIndex(anchors: ModelAssetAssemblyPoint[]): number {
  let index = anchors.length + 1;
  while (anchors.some((anchor) => anchor.id.trim() === `anchor_${index}`)) {
    index += 1;
  }
  return index;
}

function normalizeUploadAnchors(anchors: ModelAssetAssemblyPoint[]): ModelAssetAssemblyPoint[] {
  return anchors.map((anchor, index) => {
    const id = anchor.id.trim() || `anchor_${index + 1}`;
    return {
      id,
      label: anchor.label.trim() || id,
      position: sanitizeVector(anchor.position),
      rotation: sanitizeVector(anchor.rotation),
    };
  });
}

function sanitizeVector(value: Vector3Tuple): Vector3Tuple {
  return value.map((item) => (Number.isFinite(item) ? item : 0)) as Vector3Tuple;
}

function assetEditNoticeForError(assetID: string, error: unknown): AssetEditNotice {
  const references = assetAnchorConflictReferences(error);
  if (error instanceof APIError && error.status === 409) {
    return {
      assetID,
      title: "Anchor edit blocked",
      detail: references.length
        ? "A saved project still uses an anchor ID you removed or renamed."
        : error.message,
      references,
    };
  }

  return {
    assetID,
    title: "Asset update failed",
    detail: error instanceof Error ? error.message : "Unknown asset update error",
    references: [],
  };
}

function assetAnchorConflictReferences(error: unknown): AssetAnchorConflictReference[] {
  if (!(error instanceof APIError) || error.status !== 409 || !isRecord(error.payload)) {
    return [];
  }

  const references = Array.isArray(error.payload.references) ? error.payload.references : [];
  return references
    .filter(isRecord)
    .map((reference) => ({
      projectID: textValue(reference.project_id, "unknown-project"),
      projectName: textValue(reference.project_name, "Saved project"),
      placementID: textValue(reference.placement_id, "unknown-placement"),
      assetPointID: textValue(reference.asset_point_id, "unknown-anchor"),
    }));
}

function assetDeleteNoticeForError(assetID: string, error: unknown): AssetDeleteNotice {
  const projects = assetProjectReferences(error);
  if (error instanceof APIError && error.status === 409) {
    return {
      assetID,
      title: "Asset delete blocked",
      detail: projects.length
        ? "Saved project assemblies still reference this uploaded model."
        : error.message,
      projects,
    };
  }

  return {
    assetID,
    title: "Asset delete failed",
    detail: error instanceof Error ? error.message : "Unknown asset delete error",
    projects: [],
  };
}

function assetProjectReferences(error: unknown): AssetProjectReference[] {
  if (!(error instanceof APIError) || error.status !== 409 || !isRecord(error.payload)) {
    return [];
  }

  const projects = Array.isArray(error.payload.projects) ? error.payload.projects : [];
  return projects
    .filter(isRecord)
    .map((project) => ({
      id: textValue(project.id, "unknown-project"),
      name: textValue(project.name, "Saved project"),
    }));
}

function textValue(value: unknown, fallback: string): string {
  return typeof value === "string" && value.trim() ? value : fallback;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function formatBytes(value: number): string {
  if (value < 1024) {
    return `${value} B`;
  }
  if (value < 1024 * 1024) {
    return `${(value / 1024).toFixed(1)} KB`;
  }
  return `${(value / (1024 * 1024)).toFixed(1)} MB`;
}

function geometryCompactSummary(metadata?: GeometryMetadata): string {
  if (!metadata) {
    return "Geometry metadata pending";
  }
  if (metadata.status === "parsed") {
    const triangles = formatCount(metadata.triangle_count);
    const size = metadata.bounds ? formatVector(metadata.bounds.size) : "bounds pending";
    return `${triangles} triangles / ${size}`;
  }
  return geometryStatusLabel(metadata);
}

function geometryStatusLabel(metadata: GeometryMetadata): string {
  switch (metadata.status) {
    case "parsed":
      return metadata.source ? metadata.source.replace("_", " ").toUpperCase() : "Parsed";
    case "stored":
      return "Stored";
    case "empty":
      return "Empty";
    case "error":
      return "Inspect error";
    default:
      return "Unknown";
  }
}

function metadataStatusClass(status: GeometryMetadata["status"]): string {
  return status === "parsed" ? "readiness-ok" : "readiness-warning";
}

function formatCount(value: number | undefined): string {
  return typeof value === "number" && Number.isFinite(value) ? value.toLocaleString() : "0";
}

function formatVector(value: Vector3Tuple): string {
  return value.map((item) => formatGeometryNumber(item)).join(" x ");
}

function formatGeometryNumber(value: number): string {
  if (!Number.isFinite(value)) {
    return "0";
  }
  if (Math.abs(value) >= 100) {
    return value.toFixed(0);
  }
  if (Math.abs(value) >= 10) {
    return value.toFixed(1);
  }
  return value.toFixed(2);
}

function isSlotCategory(category: EditorCategory): category is SlotID {
  return !["admin", "assembly", "color", "projects", "export"].includes(category);
}

function categoryTitle(category: EditorCategory, catalog: Catalog | null): string {
  if (isSlotCategory(category)) {
    return catalog?.slots.find((slot) => slot.id === category)?.label ?? category;
  }
  switch (category) {
    case "color":
      return "Color";
    case "admin":
      return "Администратор";
    case "assembly":
      return "Сборка";
    case "projects":
      return "Проекты";
    case "export":
      return "Экспорт";
  }
}

function categoryNavLabel(category: EditorCategory, catalog: Catalog | null): string {
  if (category === "export") {
    return "Export";
  }
  return categoryTitle(category, catalog);
}

function iconForCategory(category: EditorCategory): LucideIcon {
  switch (category) {
    case "species":
      return UserRound;
    case "head":
      return Smile;
    case "body":
      return Ruler;
    case "clothing":
      return Shirt;
    case "gear":
      return Sword;
    case "pose":
      return Box;
    case "stage":
      return Box;
    case "base":
      return Circle;
    case "assembly":
      return Boxes;
    case "color":
      return Palette;
    case "projects":
      return FolderOpen;
    case "export":
      return FileDown;
    default:
      return Box;
  }
}

function selectionFor(config: CharacterConfig, slot: SlotID): string {
  return config[slot];
}

function disabledReason(config: CharacterConfig, catalog: Catalog, slot: SlotID, partID: string): string | null {
  for (const rule of catalog.rules) {
    if (selectionFor(config, rule.when.slot) !== rule.when.part_id) {
      continue;
    }
    if (rule.disables.some((disabled) => disabled.slot === slot && disabled.part_id === partID)) {
      return rule.reason;
    }
  }
  return null;
}
