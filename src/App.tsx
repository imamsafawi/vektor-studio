import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PenDraftState, VectorCanvas, ViewportState } from './canvas/VectorCanvas';
import { ColorPaletteStrip } from './components/ColorPaletteStrip';
import { PropertyInspector } from './components/PropertyInspector';
import { ScopeInfoModal } from './components/ScopeInfoModal';
import { StatusBar } from './components/StatusBar';
import { ToolRail } from './components/ToolRail';
import { TopMenuBar } from './components/TopMenuBar';
import {
  alignObjects,
  cloneObjectWithNewIds,
  generateId,
  getObjectBounds,
  groupSelectedObjects,
  mapObjectsByIds,
  moveObject,
  reorderObjects,
  resizeObjectToBox,
  rotateObject,
  ungroupSelectedObject,
} from './core/geometry';
import { HistoryManager, structuredCloneSafe } from './core/history';
import { createSampleDocument } from './core/sampleDocument';
import {
  exportDocumentToPNG,
  exportDocumentToSVG,
  importSVGToDocument,
} from './core/svgIO';
import {
  AlignAction,
  CanvasSettings,
  DEFAULT_CANVAS,
  DEFAULT_STYLE,
  ObjectStyle,
  Point,
  ToolType,
  VectorDocument,
  VectorObject,
  ZOrderAction,
} from './core/types';
import { useCanvasKeyboardShortcuts } from './input/useCanvasInput';

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Komponen utama aplikasi desktop/web VektorStudio yang mengoordinasikan
 * dokumen vektor, manajer riwayat undo/redo, kanvas SVG, dan seluruh panel kontrol.
 */
export default function App() {
  const initialDoc = useMemo(() => createSampleDocument(), []);
  const historyRef = useRef<HistoryManager>(new HistoryManager(initialDoc, 80));

  const [documentState, setDocumentState] = useState<VectorDocument>(initialDoc);
  const [activeTool, setActiveTool] = useState<ToolType>('select');
  const [selectedIds, setSelectedIds] = useState<string[]>(['obj_group_emblem']);
  const [clipboard, setClipboard] = useState<VectorObject[]>([]);
  const [viewport, setViewport] = useState<ViewportState>({
    panX: 80,
    panY: 48,
    zoom: 0.85,
  });
  const [spacePanActive, setSpacePanActive] = useState(false);
  const [cursor, setCursor] = useState<Point>({ x: 0, y: 0 });
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [penDraft, setPenDraft] = useState<PenDraftState | null>(null);
  const [defaultPolygonSides, setDefaultPolygonSides] = useState(6);
  const [defaultPolygonStar, setDefaultPolygonStar] = useState(false);
  const [pngScale, setPngScale] = useState(2);
  const [scopeOpen, setScopeOpen] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'info' | 'error'; text: string } | null>(
    null
  );

  const showNotice = useCallback((kind: 'info' | 'error', text: string) => {
    setNotice({ kind, text });
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(timer);
  }, [notice]);

  /** Mencatat perubahan dokumen baru ke HistoryManager */
  const commitDocument = useCallback((nextDoc: VectorDocument, label: string) => {
    const committed = historyRef.current.push(nextDoc, label);
    setDocumentState(structuredCloneSafe(committed));
  }, []);

  const commitObjects = useCallback(
    (nextObjects: VectorObject[], label: string) => {
      commitDocument({ ...documentState, objects: nextObjects }, label);
    },
    [commitDocument, documentState]
  );

  /** Pembaruan langsung selama drag mouse tanpa membanjiri tumpukan undo */
  const handleLiveObjectsChange = useCallback((nextObjects: VectorObject[]) => {
    setDocumentState((prev) => ({ ...prev, objects: nextObjects }));
  }, []);

  const handleUndo = useCallback(() => {
    const prev = historyRef.current.undo();
    if (prev) {
      setDocumentState(prev);
      setSelectedIds((ids) =>
        ids.filter((id) => prev.objects.some((o) => o.id === id))
      );
      setEditingTextId(null);
    }
  }, []);

  const handleRedo = useCallback(() => {
    const next = historyRef.current.redo();
    if (next) {
      setDocumentState(next);
      setSelectedIds((ids) =>
        ids.filter((id) => next.objects.some((o) => o.id === id))
      );
      setEditingTextId(null);
    }
  }, []);

  const handleNewDocument = useCallback(() => {
    const fresh: VectorDocument = {
      id: generateId('doc'),
      title: 'Dokumen Tanpa Judul',
      canvas: { ...DEFAULT_CANVAS },
      objects: [],
    };
    historyRef.current.reset(fresh, 'Dokumen Baru');
    setDocumentState(fresh);
    setSelectedIds([]);
    setPenDraft(null);
    setEditingTextId(null);
    setViewport({ panX: 80, panY: 48, zoom: 0.85 });
    showNotice('info', 'Dokumen baru siap digunakan.');
  }, [showNotice]);

  const handleImportSVG = useCallback(
    (svgContent: string) => {
      try {
        const imported = importSVGToDocument(svgContent);
        historyRef.current.reset(imported, 'Impor SVG');
        setDocumentState(imported);
        setSelectedIds([]);
        setPenDraft(null);
        setEditingTextId(null);
        setViewport({ panX: 80, panY: 48, zoom: 0.85 });
        showNotice(
          'info',
          `Berhasil mengimpor "${imported.title}" (${imported.objects.length} objek).`
        );
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Gagal mengurai berkas SVG.';
        showNotice('error', msg);
      }
    },
    [showNotice]
  );

  const handleExportSVG = useCallback(() => {
    const svgXml = exportDocumentToSVG(documentState);
    const safeName =
      documentState.title.trim().replace(/[^\w\-]+/g, '_') || 'desain';
    const blob = new Blob([svgXml], { type: 'image/svg+xml;charset=utf-8' });
    triggerDownload(blob, `${safeName}.svg`);
    showNotice('info', `Diekspor sebagai ${safeName}.svg`);
  }, [documentState, showNotice]);

  const handleExportPNG = useCallback(async () => {
    try {
      const pngBlob = await exportDocumentToPNG(documentState, pngScale);
      const safeName =
        documentState.title.trim().replace(/[^\w\-]+/g, '_') || 'desain';
      triggerDownload(pngBlob, `${safeName}_${pngScale}x.png`);
      showNotice('info', `Diekspor sebagai ${safeName}_${pngScale}x.png`);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Gagal mengekspor gambar PNG.';
      showNotice('error', msg);
    }
  }, [documentState, pngScale, showNotice]);

  const handleDelete = useCallback(() => {
    if (selectedIds.length === 0) return;
    const idSet = new Set(selectedIds);
    const remaining = documentState.objects.filter((o) => !idSet.has(o.id));
    commitObjects(remaining, 'Hapus Objek');
    setSelectedIds([]);
  }, [commitObjects, documentState.objects, selectedIds]);

  const handleDuplicate = useCallback(() => {
    if (selectedIds.length === 0) return;
    const selected = documentState.objects.filter((o) =>
      selectedIds.includes(o.id)
    );
    const clones = selected.map((o) => cloneObjectWithNewIds(o, { x: 24, y: 24 }));
    commitObjects([...documentState.objects, ...clones], 'Duplikat Objek');
    setSelectedIds(clones.map((c) => c.id));
  }, [commitObjects, documentState.objects, selectedIds]);

  const handleCopy = useCallback(() => {
    if (selectedIds.length === 0) return;
    const selected = documentState.objects.filter((o) =>
      selectedIds.includes(o.id)
    );
    setClipboard(structuredCloneSafe(selected));
    showNotice('info', `${selected.length} objek disalin ke papan klip.`);
  }, [documentState.objects, selectedIds, showNotice]);

  const handlePaste = useCallback(() => {
    if (clipboard.length === 0) return;
    const clones = clipboard.map((o) => cloneObjectWithNewIds(o, { x: 24, y: 24 }));
    commitObjects([...documentState.objects, ...clones], 'Tempel Objek');
    setSelectedIds(clones.map((c) => c.id));
  }, [clipboard, commitObjects, documentState.objects]);

  const handleGroup = useCallback(() => {
    if (selectedIds.length < 2) return;
    const { objects, groupId } = groupSelectedObjects(
      documentState.objects,
      selectedIds
    );
    if (groupId) {
      commitObjects(objects, 'Kelompokkan Objek');
      setSelectedIds([groupId]);
    }
  }, [commitObjects, documentState.objects, selectedIds]);

  const handleUngroup = useCallback(() => {
    if (selectedIds.length !== 1) return;
    const target = documentState.objects.find((o) => o.id === selectedIds[0]);
    if (!target || target.type !== 'group') return;
    const { objects, releasedIds } = ungroupSelectedObject(
      documentState.objects,
      target.id
    );
    commitObjects(objects, 'Pisahkan Grup');
    setSelectedIds(releasedIds);
  }, [commitObjects, documentState.objects, selectedIds]);

  const handleNudge = useCallback(
    (dx: number, dy: number) => {
      if (selectedIds.length === 0) return;
      const idSet = new Set(selectedIds);
      const next = mapObjectsByIds(documentState.objects, idSet, (o) =>
        o.locked ? o : moveObject(o, dx, dy)
      );
      commitObjects(next, 'Geser Objek');
    },
    [commitObjects, documentState.objects, selectedIds]
  );

  const handleZOrder = useCallback(
    (action: ZOrderAction, overrideIds?: string[]) => {
      const targetIds = overrideIds ?? selectedIds;
      if (targetIds.length === 0) return;
      const next = reorderObjects(documentState.objects, targetIds, action);
      commitObjects(next, 'Ubah Urutan Objek');
    },
    [commitObjects, documentState.objects, selectedIds]
  );

  const handleAlign = useCallback(
    (action: AlignAction) => {
      if (selectedIds.length === 0) return;
      const next = alignObjects(
        documentState.objects,
        selectedIds,
        action,
        documentState.canvas
      );
      commitObjects(next, 'Ratakan Objek');
    },
    [commitObjects, documentState.canvas, documentState.objects, selectedIds]
  );

  const handleFinishOrCancelPen = useCallback(() => {
    if (activeTool === 'pen' && penDraft && penDraft.points.length >= 2) {
      const newPath: VectorObject = {
        id: generateId('path'),
        name: 'Kurva Pena',
        type: 'path',
        points: penDraft.points,
        closed: false,
        rotation: 0,
        visible: true,
        locked: false,
        style: { ...DEFAULT_STYLE, fill: 'none' },
      };
      commitObjects([...documentState.objects, newPath], 'Selesaikan Kurva Pena');
      setSelectedIds([newPath.id]);
      setPenDraft(null);
      return;
    }
    setPenDraft(null);
    setActiveTool('select');
  }, [activeTool, commitObjects, documentState.objects, penDraft]);

  const handleZoomStep = useCallback((delta: number) => {
    setViewport((v) => ({
      ...v,
      zoom: Math.min(6, Math.max(0.15, Math.round((v.zoom + delta) * 100) / 100)),
    }));
  }, []);

  const handleFitToScreen = useCallback(() => {
    setViewport({ panX: 80, panY: 48, zoom: 0.85 });
  }, []);

  const handleSelectTool = useCallback(
    (tool: ToolType) => {
      if (activeTool === 'pen' && tool !== 'pen' && penDraft && penDraft.points.length >= 2) {
        const newPath: VectorObject = {
          id: generateId('path'),
          name: 'Kurva Pena',
          type: 'path',
          points: penDraft.points,
          closed: false,
          rotation: 0,
          visible: true,
          locked: false,
          style: { ...DEFAULT_STYLE, fill: 'none' },
        };
        commitObjects([...documentState.objects, newPath], 'Gambar Kurva Pena');
      }
      if (tool !== 'pen') setPenDraft(null);
      setActiveTool(tool);
    },
    [activeTool, commitObjects, documentState.objects, penDraft]
  );

  useCanvasKeyboardShortcuts({
    disabled: Boolean(editingTextId) || scopeOpen,
    onSelectTool: handleSelectTool,
    onUndo: handleUndo,
    onRedo: handleRedo,
    onDelete: handleDelete,
    onDuplicate: handleDuplicate,
    onCopy: handleCopy,
    onPaste: handlePaste,
    onGroup: handleGroup,
    onUngroup: handleUngroup,
    onSelectAll: () => setSelectedIds(documentState.objects.map((o) => o.id)),
    onNudge: handleNudge,
    onZOrder: (action) => handleZOrder(action),
    onFinishOrCancelPen: handleFinishOrCancelPen,
    onZoomStep: handleZoomStep,
    onResetView: handleFitToScreen,
    onSpacePanChange: setSpacePanActive,
  });

  const handleUpdateCanvas = useCallback(
    (patch: Partial<CanvasSettings>, label: string) => {
      commitDocument(
        {
          ...documentState,
          canvas: { ...documentState.canvas, ...patch },
        },
        label
      );
    },
    [commitDocument, documentState]
  );

  const handleUpdateSelectedGeometry = useCallback(
    (
      patch: {
        x?: number;
        y?: number;
        width?: number;
        height?: number;
        rotation?: number;
      },
      label: string
    ) => {
      if (selectedIds.length !== 1) return;
      const targetId = selectedIds[0];
      const next = mapObjectsByIds(documentState.objects, new Set([targetId]), (o) => {
        if (o.locked) return o;
        let updated = o;
        if (
          patch.x !== undefined ||
          patch.y !== undefined ||
          patch.width !== undefined ||
          patch.height !== undefined
        ) {
          const b = getObjectBounds(o);
          updated = resizeObjectToBox(updated, {
            x: patch.x ?? b.x,
            y: patch.y ?? b.y,
            width: patch.width ?? b.width,
            height: patch.height ?? b.height,
          });
        }
        if (patch.rotation !== undefined) {
          updated = rotateObject(updated, patch.rotation);
        }
        return updated;
      });
      commitObjects(next, label);
    },
    [commitObjects, documentState.objects, selectedIds]
  );

  const handleUpdateSelectedStyle = useCallback(
    (patch: Partial<ObjectStyle>, label: string) => {
      if (selectedIds.length === 0) return;
      const idSet = new Set(selectedIds);
      const next = mapObjectsByIds(documentState.objects, idSet, (o) => {
        if (o.locked) return o;
        if (o.type === 'group') {
          return {
            ...o,
            children: o.children.map((c) => ({
              ...c,
              style: { ...c.style, ...patch },
            })),
          };
        }
        return { ...o, style: { ...o.style, ...patch } };
      });
      commitObjects(next, label);
    },
    [commitObjects, documentState.objects, selectedIds]
  );

  const handleApplyPaletteColor = useCallback(
    (target: 'fill' | 'stroke', color: string) => {
      if (selectedIds.length === 0) return;
      if (target === 'fill') {
        handleUpdateSelectedStyle({ fill: color }, 'Ubah Warna Isi');
      } else {
        handleUpdateSelectedStyle(
          {
            stroke: color,
            strokeWidth: color === 'none' ? 0 : 2,
          },
          'Ubah Warna Garis Tepi'
        );
      }
    },
    [handleUpdateSelectedStyle, selectedIds.length]
  );

  const canGroup = selectedIds.length >= 2;
  const canUngroup =
    selectedIds.length === 1 &&
    documentState.objects.some(
      (o) => o.id === selectedIds[0] && o.type === 'group'
    );

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-slate-100 text-slate-900">
      <TopMenuBar
        title={documentState.title}
        onTitleChange={(title) =>
          setDocumentState((prev) => ({ ...prev, title }))
        }
        canUndo={historyRef.current.canUndo()}
        canRedo={historyRef.current.canRedo()}
        undoLabel={historyRef.current.getUndoLabel()}
        redoLabel={historyRef.current.getRedoLabel()}
        canGroup={canGroup}
        canUngroup={canUngroup}
        zoom={viewport.zoom}
        pngScale={pngScale}
        onPngScaleChange={setPngScale}
        onNewDocument={handleNewDocument}
        onImportSVG={handleImportSVG}
        onExportSVG={handleExportSVG}
        onExportPNG={handleExportPNG}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onGroup={handleGroup}
        onUngroup={handleUngroup}
        onZoomStep={handleZoomStep}
        onFitToScreen={handleFitToScreen}
        onOpenScopeInfo={() => setScopeOpen(true)}
      />

      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        <ToolRail activeTool={activeTool} onSelectTool={handleSelectTool} />

        <div className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
          <VectorCanvas
            document={documentState}
            activeTool={activeTool}
            selectedIds={selectedIds}
            viewport={viewport}
            spacePanActive={spacePanActive}
            defaultPolygonSides={defaultPolygonSides}
            defaultPolygonStar={defaultPolygonStar}
            editingTextId={editingTextId}
            penDraft={penDraft}
            onPenDraftChange={setPenDraft}
            onViewportChange={setViewport}
            onSelectionChange={setSelectedIds}
            onLiveObjectsChange={handleLiveObjectsChange}
            onCommitObjects={commitObjects}
            onCursorMove={setCursor}
            onStartEditText={setEditingTextId}
            onRequestSelectTool={() => setActiveTool('select')}
          />

          {/* Pemberitahuan mengambang non-blokir */}
          {notice && (
            <div
              role="status"
              className={`pointer-events-none absolute top-9 left-1/2 z-40 -translate-x-1/2 rounded-md border px-3.5 py-1.5 text-xs font-medium shadow-sm ${
                notice.kind === 'error'
                  ? 'border-rose-200 bg-rose-50 text-rose-800'
                  : 'border-slate-200 bg-white text-slate-800'
              }`}
            >
              {notice.text}
            </div>
          )}

          <ColorPaletteStrip
            disabled={selectedIds.length === 0}
            onApplyColor={handleApplyPaletteColor}
          />
        </div>

        <PropertyInspector
          document={documentState}
          activeTool={activeTool}
          selectedIds={selectedIds}
          defaultPolygonSides={defaultPolygonSides}
          defaultPolygonStar={defaultPolygonStar}
          onDefaultPolygonChange={(sides, isStar) => {
            setDefaultPolygonSides(sides);
            setDefaultPolygonStar(isStar);
          }}
          onUpdateCanvas={handleUpdateCanvas}
          onSelectIds={setSelectedIds}
          onUpdateSelectedGeometry={handleUpdateSelectedGeometry}
          onUpdateSelectedStyle={handleUpdateSelectedStyle}
          onUpdateSelectedSpecific={(updater, label) => {
            if (selectedIds.length !== 1) return;
            const next = mapObjectsByIds(
              documentState.objects,
              new Set([selectedIds[0]]),
              (o) => (o.locked ? o : updater(o))
            );
            commitObjects(next, label);
          }}
          onToggleVisibility={(id) => {
            const next = mapObjectsByIds(
              documentState.objects,
              new Set([id]),
              (o) => ({ ...o, visible: !o.visible })
            );
            commitObjects(next, 'Ubah Visibilitas Objek');
          }}
          onToggleLock={(id) => {
            const next = mapObjectsByIds(
              documentState.objects,
              new Set([id]),
              (o) => ({ ...o, locked: !o.locked })
            );
            commitObjects(next, 'Ubah Kunci Objek');
          }}
          onRenameObject={(id, name) => {
            const next = mapObjectsByIds(
              documentState.objects,
              new Set([id]),
              (o) => ({ ...o, name })
            );
            commitObjects(next, 'Ubah Nama Objek');
          }}
          onAlign={handleAlign}
          onZOrder={handleZOrder}
          onGroup={handleGroup}
          onUngroup={handleUngroup}
          onDuplicate={handleDuplicate}
          onDelete={handleDelete}
        />
      </div>

      <StatusBar
        cursor={cursor}
        activeTool={activeTool}
        selectedCount={selectedIds.length}
        penPointsCount={penDraft?.points.length ?? 0}
        canvasSize={{
          width: documentState.canvas.width,
          height: documentState.canvas.height,
          unit: documentState.canvas.unit,
        }}
      />

      <ScopeInfoModal open={scopeOpen} onClose={() => setScopeOpen(false)} />
    </div>
  );
}
