import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  boxesIntersect,
  buildSvgPathData,
  degToRad,
  generateId,
  getObjectBounds,
  getPolygonVertices,
  getRotatedAABB,
  getSelectionBounds,
  hitTestObject,
  mapObjectsByIds,
  moveObject,
  normalizeAngle,
  resizeObjectToBox,
  rotateObject,
  rotatePointAround,
  snapValue,
} from '../core/geometry';
import {
  BoundingBox,
  DEFAULT_STYLE,
  PathPoint,
  Point,
  ResizeHandle,
  StrokeDashStyle,
  ToolType,
  VectorDocument,
  VectorObject,
} from '../core/types';

export interface ViewportState {
  panX: number;
  panY: number;
  zoom: number;
}

export interface PenDraftState {
  points: PathPoint[];
  previewPoint: Point | null;
  draggingHandle: boolean;
}

interface VectorCanvasProps {
  document: VectorDocument;
  activeTool: ToolType;
  selectedIds: string[];
  viewport: ViewportState;
  spacePanActive: boolean;
  defaultPolygonSides: number;
  defaultPolygonStar: boolean;
  editingTextId: string | null;
  penDraft: PenDraftState | null;
  onPenDraftChange: (draft: PenDraftState | null) => void;
  onViewportChange: (next: ViewportState) => void;
  onSelectionChange: (ids: string[]) => void;
  onLiveObjectsChange: (objects: VectorObject[]) => void;
  onCommitObjects: (objects: VectorObject[], actionLabel: string) => void;
  onCursorMove: (pt: Point) => void;
  onStartEditText: (id: string | null) => void;
  onRequestSelectTool: () => void;
}

type DragSession =
  | {
      kind: 'pan';
      startScreen: Point;
      startPan: Point;
    }
  | {
      kind: 'marquee';
      startDoc: Point;
      currentDoc: Point;
      additive: boolean;
    }
  | {
      kind: 'move';
      startDoc: Point;
      initialObjects: VectorObject[];
      movingIds: string[];
      hasMoved: boolean;
    }
  | {
      kind: 'resize';
      handle: ResizeHandle;
      objectId: string;
      initialObjects: VectorObject[];
      initialBox: BoundingBox;
      rotation: number;
      startDoc: Point;
      hasMoved: boolean;
    }
  | {
      kind: 'rotate';
      objectId: string;
      initialObjects: VectorObject[];
      center: Point;
      startAngle: number;
      initialRotation: number;
      hasMoved: boolean;
    }
  | {
      kind: 'draw-shape';
      shapeTool: 'rect' | 'ellipse' | 'line' | 'polygon';
      startDoc: Point;
      currentDoc: Point;
    };

function getStrokeDashArray(dash: StrokeDashStyle, sw: number): string | undefined {
  const w = Math.max(1, sw);
  if (dash === 'dashed') return `${w * 4} ${w * 2.5}`;
  if (dash === 'dotted') return `${w} ${w * 2}`;
  return undefined;
}

/**
 * Merender satu objek vektor (rekursif untuk GroupObject) menjadi elemen SVG React.
 */
function renderVectorElement(
  obj: VectorObject,
  isSelected: boolean,
  editingTextId: string | null
): React.ReactNode {
  if (!obj.visible) return null;

  const bounds = getObjectBounds(obj);
  const transform = obj.rotation
    ? `rotate(${obj.rotation} ${bounds.cx} ${bounds.cy})`
    : undefined;

  const commonProps = {
    fill: obj.style.fill,
    fillOpacity: obj.style.fillOpacity,
    stroke: obj.style.stroke,
    strokeWidth: obj.style.strokeWidth,
    strokeDasharray: getStrokeDashArray(obj.style.strokeDash, obj.style.strokeWidth),
    strokeLinecap: (obj.style.strokeDash === 'dotted' ? 'round' : undefined) as
      | 'round'
      | undefined,
    opacity: obj.style.opacity,
    transform,
  };

  switch (obj.type) {
    case 'rect':
      return (
        <rect
          key={obj.id}
          x={obj.x}
          y={obj.y}
          width={obj.width}
          height={obj.height}
          rx={obj.cornerRadius}
          ry={obj.cornerRadius}
          {...commonProps}
        />
      );

    case 'ellipse':
      return (
        <ellipse
          key={obj.id}
          cx={obj.x + obj.width / 2}
          cy={obj.y + obj.height / 2}
          rx={obj.width / 2}
          ry={obj.height / 2}
          {...commonProps}
        />
      );

    case 'line':
      return (
        <line
          key={obj.id}
          x1={obj.x1}
          y1={obj.y1}
          x2={obj.x2}
          y2={obj.y2}
          {...commonProps}
          fill="none"
        />
      );

    case 'polygon': {
      const pts = getPolygonVertices(obj)
        .map((p) => `${p.x},${p.y}`)
        .join(' ');
      return <polygon key={obj.id} points={pts} {...commonProps} />;
    }

    case 'path': {
      const d = buildSvgPathData(obj);
      return (
        <path
          key={obj.id}
          d={d}
          {...commonProps}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      );
    }

    case 'text': {
      if (editingTextId === obj.id) {
        return null;
      }
      const anchor =
        obj.textAlign === 'center'
          ? 'middle'
          : obj.textAlign === 'right'
            ? 'end'
            : 'start';
      const anchorX =
        obj.textAlign === 'center'
          ? obj.x + obj.width / 2
          : obj.textAlign === 'right'
            ? obj.x + obj.width
            : obj.x;
      const lines = obj.text.split('\n');
      return (
        <text
          key={obj.id}
          x={anchorX}
          y={obj.y + obj.fontSize}
          fontFamily={obj.fontFamily}
          fontSize={obj.fontSize}
          fontWeight={obj.fontWeight}
          fontStyle={obj.fontStyle}
          textAnchor={anchor}
          {...commonProps}
          style={{ userSelect: 'none' }}
        >
          {lines.map((line, idx) => (
            <tspan key={idx} x={anchorX} dy={idx === 0 ? 0 : obj.fontSize * 1.25}>
              {line || ' '}
            </tspan>
          ))}
        </text>
      );
    }

    case 'group':
      return (
        <g
          key={obj.id}
          opacity={obj.style.opacity}
          transform={transform}
          data-selected={isSelected ? 'true' : undefined}
        >
          {obj.children.map((child) =>
            renderVectorElement(child, false, editingTextId)
          )}
        </g>
      );
  }
}

/**
 * Komponen kanvas rendering vektor SVG interaktif lengkap dengan penggaris,
 * grid, pegangan transformasi (resize & rotasi), marquee selection, dan editor teks/pena.
 */
export const VectorCanvas: React.FC<VectorCanvasProps> = ({
  document,
  activeTool,
  selectedIds,
  viewport,
  spacePanActive,
  defaultPolygonSides,
  defaultPolygonStar,
  editingTextId,
  penDraft,
  onPenDraftChange,
  onViewportChange,
  onSelectionChange,
  onLiveObjectsChange,
  onCommitObjects,
  onCursorMove,
  onStartEditText,
  onRequestSelectTool,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [dragSession, setDragSession] = useState<DragSession | null>(null);
  const [textDraftValue, setTextDraftValue] = useState('');
  const textAreaRef = useRef<HTMLTextAreaElement>(null);

  const editingTextObj = useMemo(() => {
    if (!editingTextId) return null;
    const found = document.objects.find((o) => o.id === editingTextId);
    return found && found.type === 'text' ? found : null;
  }, [document.objects, editingTextId]);

  useEffect(() => {
    if (editingTextObj) {
      setTextDraftValue(editingTextObj.text);
      setTimeout(() => {
        textAreaRef.current?.focus();
        textAreaRef.current?.select();
      }, 10);
    }
  }, [editingTextObj]);

  const commitInlineText = useCallback(() => {
    if (!editingTextObj) return;
    const cleanText = textDraftValue.trimEnd() || 'Teks';
    const lineCount = Math.max(1, cleanText.split('\n').length);
    const estWidth = Math.max(
      editingTextObj.width,
      ...cleanText.split('\n').map((l) => l.length * editingTextObj.fontSize * 0.62 + 16)
    );
    const estHeight = Math.max(
      editingTextObj.fontSize * 1.35,
      lineCount * editingTextObj.fontSize * 1.25 + 6
    );
    const updated = mapObjectsByIds(
      document.objects,
      new Set([editingTextObj.id]),
      (o) =>
        o.type === 'text'
          ? { ...o, text: cleanText, width: estWidth, height: estHeight }
          : o
    );
    onCommitObjects(updated, 'Ubah Isi Teks');
    onStartEditText(null);
  }, [document.objects, editingTextObj, onCommitObjects, onStartEditText, textDraftValue]);

  /** Mengonversi posisi pointer browser menjadi koordinat dokumen vektor */
  const screenToDoc = useCallback(
    (clientX: number, clientY: number): Point => {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return { x: 0, y: 0 };
      const sx = clientX - rect.left;
      const sy = clientY - rect.top;
      return {
        x: (sx - viewport.panX) / viewport.zoom,
        y: (sy - viewport.panY) / viewport.zoom,
      };
    },
    [viewport]
  );

  const maybeSnap = useCallback(
    (pt: Point): Point => ({
      x: snapValue(pt.x, document.canvas.gridSize, document.canvas.snapToGrid),
      y: snapValue(pt.y, document.canvas.gridSize, document.canvas.snapToGrid),
    }),
    [document.canvas.gridSize, document.canvas.snapToGrid]
  );

  /** Zoom dengan roda mouse/trackpad menuju posisi kursor */
  const handleWheel = useCallback(
    (e: React.WheelEvent<HTMLDivElement>) => {
      e.preventDefault();
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return;

      if (e.ctrlKey || e.metaKey || Math.abs(e.deltaY) > 0 && !e.shiftKey && activeTool !== 'pan') {
        // Zoom halus saat Ctrl ditekan, atau geser saat tanpa Ctrl
        if (e.ctrlKey || e.metaKey) {
          const factor = e.deltaY < 0 ? 1.12 : 0.89;
          const nextZoom = Math.min(6, Math.max(0.15, viewport.zoom * factor));
          const sx = e.clientX - rect.left;
          const sy = e.clientY - rect.top;
          const docX = (sx - viewport.panX) / viewport.zoom;
          const docY = (sy - viewport.panY) / viewport.zoom;
          onViewportChange({
            zoom: nextZoom,
            panX: sx - docX * nextZoom,
            panY: sy - docY * nextZoom,
          });
          return;
        }
      }

      onViewportChange({
        ...viewport,
        panX: viewport.panX - (e.shiftKey ? e.deltaY : e.deltaX),
        panY: viewport.panY - (e.shiftKey ? 0 : e.deltaY),
      });
    },
    [activeTool, onViewportChange, viewport]
  );

  /** Menentukan objek paling atas yang berada di bawah koordinat dokumen */
  const findTopObjectAt = useCallback(
    (pt: Point): VectorObject | null => {
      const tol = Math.max(5, 6 / viewport.zoom);
      for (let i = document.objects.length - 1; i >= 0; i--) {
        const obj = document.objects[i];
        if (hitTestObject(obj, pt.x, pt.y, tol)) {
          return obj;
        }
      }
      return null;
    },
    [document.objects, viewport.zoom]
  );

  const selectedObjects = useMemo(
    () => document.objects.filter((o) => selectedIds.includes(o.id)),
    [document.objects, selectedIds]
  );

  const singleSelected = selectedObjects.length === 1 ? selectedObjects[0] : null;
  const multiBounds = useMemo(
    () => (selectedObjects.length > 1 ? getSelectionBounds(selectedObjects) : null),
    [selectedObjects]
  );

  const handleMouseDownCanvas = (e: React.MouseEvent<HTMLDivElement>) => {
    if (editingTextObj) {
      commitInlineText();
      return;
    }

    const docPt = screenToDoc(e.clientX, e.clientY);

    // Geser kanvas (Space + klik, Middle Click, atau Alat Pan)
    if (spacePanActive || activeTool === 'pan' || e.button === 1) {
      e.preventDefault();
      setDragSession({
        kind: 'pan',
        startScreen: { x: e.clientX, y: e.clientY },
        startPan: { x: viewport.panX, y: viewport.panY },
      });
      return;
    }

    if (e.button !== 0) return;

    // Alat Teks: klik langsung membuat teks baru atau mengedit yang ada
    if (activeTool === 'text') {
      const hit = findTopObjectAt(docPt);
      if (hit && hit.type === 'text') {
        onSelectionChange([hit.id]);
        onStartEditText(hit.id);
        return;
      }
      const snapped = maybeSnap(docPt);
      const newTextId = generateId('text');
      const newTextObj: VectorObject = {
        id: newTextId,
        name: 'Teks Baru',
        type: 'text',
        x: snapped.x,
        y: snapped.y,
        width: 180,
        height: 36,
        text: 'Teks Baru',
        fontSize: 28,
        fontFamily: 'Plus Jakarta Sans',
        fontWeight: 'bold',
        fontStyle: 'normal',
        textAlign: 'left',
        rotation: 0,
        visible: true,
        locked: false,
        style: {
          ...DEFAULT_STYLE,
          fill: '#0F172A',
          stroke: 'none',
          strokeWidth: 0,
        },
      };
      onCommitObjects([...document.objects, newTextObj], 'Tambah Teks');
      onSelectionChange([newTextId]);
      onStartEditText(newTextId);
      onRequestSelectTool();
      return;
    }

    // Alat Pena: tambah titik atau tutup jalur jika mengklik titik pertama
    if (activeTool === 'pen') {
      const snapped = maybeSnap(docPt);
      if (penDraft && penDraft.points.length >= 3) {
        const first = penDraft.points[0];
        const dist = Math.hypot(snapped.x - first.x, snapped.y - first.y);
        if (dist <= 10 / viewport.zoom) {
          const newPath: VectorObject = {
            id: generateId('path'),
            name: 'Bentuk Pena',
            type: 'path',
            points: penDraft.points,
            closed: true,
            rotation: 0,
            visible: true,
            locked: false,
            style: { ...DEFAULT_STYLE },
          };
          onCommitObjects([...document.objects, newPath], 'Gambar Jalur Pena');
          onSelectionChange([newPath.id]);
          onPenDraftChange(null);
          return;
        }
      }

      const nextPoints: PathPoint[] = [
        ...(penDraft?.points ?? []),
        { x: snapped.x, y: snapped.y },
      ];
      onPenDraftChange({
        points: nextPoints,
        previewPoint: snapped,
        draggingHandle: true,
      });
      return;
    }

    // Alat Bentuk
    if (
      activeTool === 'rect' ||
      activeTool === 'ellipse' ||
      activeTool === 'line' ||
      activeTool === 'polygon'
    ) {
      const snapped = maybeSnap(docPt);
      setDragSession({
        kind: 'draw-shape',
        shapeTool: activeTool,
        startDoc: snapped,
        currentDoc: snapped,
      });
      return;
    }

    // Alat Seleksi
    if (activeTool === 'select') {
      const hit = findTopObjectAt(docPt);
      if (hit) {
        let nextSelected = selectedIds;
        if (e.shiftKey) {
          nextSelected = selectedIds.includes(hit.id)
            ? selectedIds.filter((id) => id !== hit.id)
            : [...selectedIds, hit.id];
          onSelectionChange(nextSelected);
        } else if (!selectedIds.includes(hit.id)) {
          nextSelected = [hit.id];
          onSelectionChange(nextSelected);
        }

        const movingIds = e.shiftKey ? nextSelected : selectedIds.includes(hit.id) ? selectedIds : [hit.id];
        setDragSession({
          kind: 'move',
          startDoc: docPt,
          initialObjects: document.objects,
          movingIds,
          hasMoved: false,
        });
      } else {
        if (!e.shiftKey) {
          onSelectionChange([]);
        }
        setDragSession({
          kind: 'marquee',
          startDoc: docPt,
          currentDoc: docPt,
          additive: e.shiftKey,
        });
      }
    }
  };

  const handleStartResize = (e: React.MouseEvent, handle: ResizeHandle) => {
    e.stopPropagation();
    if (!singleSelected || singleSelected.locked) return;
    const docPt = screenToDoc(e.clientX, e.clientY);
    const box = getObjectBounds(singleSelected);
    setDragSession({
      kind: 'resize',
      handle,
      objectId: singleSelected.id,
      initialObjects: document.objects,
      initialBox: box,
      rotation: singleSelected.rotation,
      startDoc: docPt,
      hasMoved: false,
    });
  };

  const handleStartRotate = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!singleSelected || singleSelected.locked) return;
    const docPt = screenToDoc(e.clientX, e.clientY);
    const box = getObjectBounds(singleSelected);
    const startAngle = Math.atan2(docPt.y - box.cy, docPt.x - box.cx) * (180 / Math.PI);
    setDragSession({
      kind: 'rotate',
      objectId: singleSelected.id,
      initialObjects: document.objects,
      center: { x: box.cx, y: box.cy },
      startAngle,
      initialRotation: singleSelected.rotation,
      hasMoved: false,
    });
  };

  const handleDoubleClickCanvas = (e: React.MouseEvent<HTMLDivElement>) => {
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
      onCommitObjects([...document.objects, newPath], 'Gambar Kurva Pena');
      onSelectionChange([newPath.id]);
      onPenDraftChange(null);
      return;
    }

    if (activeTool === 'select') {
      const docPt = screenToDoc(e.clientX, e.clientY);
      const hit = findTopObjectAt(docPt);
      if (hit && hit.type === 'text') {
        onSelectionChange([hit.id]);
        onStartEditText(hit.id);
      }
    }
  };

  useEffect(() => {
    const handleWindowMouseMove = (e: MouseEvent) => {
      const docPt = screenToDoc(e.clientX, e.clientY);
      onCursorMove(docPt);

      // Tarik pegangan kurva Bezier pada alat pena
      if (activeTool === 'pen' && penDraft) {
        if (penDraft.draggingHandle && penDraft.points.length > 0) {
          const idx = penDraft.points.length - 1;
          const anchor = penDraft.points[idx];
          const dx = docPt.x - anchor.x;
          const dy = docPt.y - anchor.y;
          if (Math.hypot(dx, dy) > 4) {
            const nextPts = [...penDraft.points];
            nextPts[idx] = {
              ...anchor,
              handleOut: { x: docPt.x, y: docPt.y },
              handleIn: { x: anchor.x - dx, y: anchor.y - dy },
            };
            onPenDraftChange({ ...penDraft, points: nextPts, previewPoint: docPt });
            return;
          }
        }
        onPenDraftChange({ ...penDraft, previewPoint: maybeSnap(docPt) });
      }

      if (!dragSession) return;

      switch (dragSession.kind) {
        case 'pan': {
          const dx = e.clientX - dragSession.startScreen.x;
          const dy = e.clientY - dragSession.startScreen.y;
          onViewportChange({
            ...viewport,
            panX: dragSession.startPan.x + dx,
            panY: dragSession.startPan.y + dy,
          });
          break;
        }
        case 'marquee': {
          setDragSession({ ...dragSession, currentDoc: docPt });
          break;
        }
        case 'move': {
          let dx = docPt.x - dragSession.startDoc.x;
          let dy = docPt.y - dragSession.startDoc.y;
          if (e.shiftKey) {
            if (Math.abs(dx) > Math.abs(dy)) dy = 0;
            else dx = 0;
          }
          if (document.canvas.snapToGrid) {
            dx = snapValue(dx, document.canvas.gridSize, true);
            dy = snapValue(dy, document.canvas.gridSize, true);
          }
          if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
            const idSet = new Set(dragSession.movingIds);
            const updated = mapObjectsByIds(dragSession.initialObjects, idSet, (o) =>
              o.locked ? o : moveObject(o, dx, dy)
            );
            onLiveObjectsChange(updated);
            if (!dragSession.hasMoved) {
              setDragSession({ ...dragSession, hasMoved: true });
            }
          }
          break;
        }
        case 'resize': {
          const { initialBox, rotation, handle, startDoc } = dragSession;
          const worldDx = docPt.x - startDoc.x;
          const worldDy = docPt.y - startDoc.y;
          // Konversi pergeseran mouse ke sistem koordinat lokal objek
          const rad = degToRad(-rotation);
          const localDx = worldDx * Math.cos(rad) - worldDy * Math.sin(rad);
          const localDy = worldDx * Math.sin(rad) + worldDy * Math.cos(rad);

          let nx = initialBox.x;
          let ny = initialBox.y;
          let nw = initialBox.width;
          let nh = initialBox.height;

          if (handle.includes('e')) nw = initialBox.width + localDx;
          if (handle.includes('s')) nh = initialBox.height + localDy;
          if (handle.includes('w')) {
            nw = initialBox.width - localDx;
            nx = initialBox.x + localDx;
          }
          if (handle.includes('n')) {
            nh = initialBox.height - localDy;
            ny = initialBox.y + localDy;
          }

          if (nw < 6) {
            if (handle.includes('w')) nx = initialBox.x + initialBox.width - 6;
            nw = 6;
          }
          if (nh < 6) {
            if (handle.includes('n')) ny = initialBox.y + initialBox.height - 6;
            nh = 6;
          }

          if (e.shiftKey && initialBox.width > 0 && initialBox.height > 0) {
            const ratio = initialBox.width / initialBox.height;
            if (nw / nh > ratio) nw = nh * ratio;
            else nh = nw / ratio;
          }

          if (document.canvas.snapToGrid && rotation === 0) {
            nw = Math.max(6, snapValue(nw, document.canvas.gridSize, true));
            nh = Math.max(6, snapValue(nh, document.canvas.gridSize, true));
          }

          // Kompensasi pergeseran titik pusat saat diputar agar jangkar berlawanan tetap diam
          if (rotation !== 0) {
            const oldCx = initialBox.cx;
            const oldCy = initialBox.cy;
            const localCenterDeltaX = nx + nw / 2 - oldCx;
            const localCenterDeltaY = ny + nh / 2 - oldCy;
            const rotRad = degToRad(rotation);
            const worldCenterDx =
              localCenterDeltaX * Math.cos(rotRad) -
              localCenterDeltaY * Math.sin(rotRad);
            const worldCenterDy =
              localCenterDeltaX * Math.sin(rotRad) +
              localCenterDeltaY * Math.cos(rotRad);
            const newCx = oldCx + worldCenterDx;
            const newCy = oldCy + worldCenterDy;
            nx = newCx - nw / 2;
            ny = newCy - nh / 2;
          }

          const updated = mapObjectsByIds(
            dragSession.initialObjects,
            new Set([dragSession.objectId]),
            (o) => resizeObjectToBox(o, { x: nx, y: ny, width: nw, height: nh })
          );
          onLiveObjectsChange(updated);
          if (!dragSession.hasMoved) {
            setDragSession({ ...dragSession, hasMoved: true });
          }
          break;
        }
        case 'rotate': {
          const curAngle =
            Math.atan2(docPt.y - dragSession.center.y, docPt.x - dragSession.center.x) *
            (180 / Math.PI);
          let nextRot = dragSession.initialRotation + (curAngle - dragSession.startAngle);
          if (e.shiftKey) {
            nextRot = Math.round(nextRot / 15) * 15;
          }
          nextRot = normalizeAngle(nextRot);
          const updated = mapObjectsByIds(
            dragSession.initialObjects,
            new Set([dragSession.objectId]),
            (o) => rotateObject(o, nextRot)
          );
          onLiveObjectsChange(updated);
          if (!dragSession.hasMoved) {
            setDragSession({ ...dragSession, hasMoved: true });
          }
          break;
        }
        case 'draw-shape': {
          let target = maybeSnap(docPt);
          if (e.shiftKey) {
            const dx = target.x - dragSession.startDoc.x;
            const dy = target.y - dragSession.startDoc.y;
            if (dragSession.shapeTool === 'line') {
              const angle = Math.atan2(dy, dx);
              const snapAngle = Math.round(angle / (Math.PI / 4)) * (Math.PI / 4);
              const len = Math.hypot(dx, dy);
              target = {
                x: dragSession.startDoc.x + len * Math.cos(snapAngle),
                y: dragSession.startDoc.y + len * Math.sin(snapAngle),
              };
            } else {
              const side = Math.max(Math.abs(dx), Math.abs(dy));
              target = {
                x: dragSession.startDoc.x + Math.sign(dx || 1) * side,
                y: dragSession.startDoc.y + Math.sign(dy || 1) * side,
              };
            }
          }
          setDragSession({ ...dragSession, currentDoc: target });
          break;
        }
      }
    };

    const handleWindowMouseUp = () => {
      if (activeTool === 'pen' && penDraft?.draggingHandle) {
        onPenDraftChange({ ...penDraft, draggingHandle: false });
      }

      if (!dragSession) return;

      switch (dragSession.kind) {
        case 'marquee': {
          const mx = Math.min(dragSession.startDoc.x, dragSession.currentDoc.x);
          const my = Math.min(dragSession.startDoc.y, dragSession.currentDoc.y);
          const mw = Math.abs(dragSession.currentDoc.x - dragSession.startDoc.x);
          const mh = Math.abs(dragSession.currentDoc.y - dragSession.startDoc.y);
          if (mw > 4 || mh > 4) {
            const hits = document.objects
              .filter((o) => o.visible && !o.locked && boxesIntersect({ x: mx, y: my, width: mw, height: mh }, getRotatedAABB(o)))
              .map((o) => o.id);
            if (dragSession.additive) {
              const merged = Array.from(new Set([...selectedIds, ...hits]));
              onSelectionChange(merged);
            } else {
              onSelectionChange(hits);
            }
          }
          break;
        }
        case 'move': {
          if (dragSession.hasMoved) {
            onCommitObjects(document.objects, 'Pindahkan Objek');
          }
          break;
        }
        case 'resize': {
          if (dragSession.hasMoved) {
            onCommitObjects(document.objects, 'Ubah Ukuran Objek');
          }
          break;
        }
        case 'rotate': {
          if (dragSession.hasMoved) {
            onCommitObjects(document.objects, 'Putar Objek');
          }
          break;
        }
        case 'draw-shape': {
          const { startDoc, currentDoc, shapeTool } = dragSession;
          const x = Math.min(startDoc.x, currentDoc.x);
          const y = Math.min(startDoc.y, currentDoc.y);
          const w = Math.abs(currentDoc.x - startDoc.x);
          const h = Math.abs(currentDoc.y - startDoc.y);

          if (shapeTool === 'line') {
            if (Math.hypot(currentDoc.x - startDoc.x, currentDoc.y - startDoc.y) >= 6) {
              const lineObj: VectorObject = {
                id: generateId('line'),
                name: 'Garis',
                type: 'line',
                x1: startDoc.x,
                y1: startDoc.y,
                x2: currentDoc.x,
                y2: currentDoc.y,
                rotation: 0,
                visible: true,
                locked: false,
                style: { ...DEFAULT_STYLE, fill: 'none', strokeWidth: 3 },
              };
              onCommitObjects([...document.objects, lineObj], 'Buat Garis');
              onSelectionChange([lineObj.id]);
            }
          } else if (w >= 6 && h >= 6) {
            let newObj: VectorObject;
            if (shapeTool === 'rect') {
              newObj = {
                id: generateId('rect'),
                name: 'Persegi',
                type: 'rect',
                x,
                y,
                width: w,
                height: h,
                cornerRadius: 0,
                rotation: 0,
                visible: true,
                locked: false,
                style: { ...DEFAULT_STYLE },
              };
              onCommitObjects([...document.objects, newObj], 'Buat Persegi');
            } else if (shapeTool === 'ellipse') {
              newObj = {
                id: generateId('ellipse'),
                name: 'Elips',
                type: 'ellipse',
                x,
                y,
                width: w,
                height: h,
                rotation: 0,
                visible: true,
                locked: false,
                style: { ...DEFAULT_STYLE, fill: '#FDE68A' },
              };
              onCommitObjects([...document.objects, newObj], 'Buat Elips');
            } else {
              newObj = {
                id: generateId('poly'),
                name: defaultPolygonStar ? 'Bintang' : 'Poligon',
                type: 'polygon',
                x,
                y,
                width: w,
                height: h,
                sides: defaultPolygonSides,
                isStar: defaultPolygonStar,
                innerRatio: 0.48,
                rotation: 0,
                visible: true,
                locked: false,
                style: { ...DEFAULT_STYLE, fill: '#A7F3D0' },
              };
              onCommitObjects([...document.objects, newObj], 'Buat Poligon');
            }
            onSelectionChange([newObj.id]);
          }
          break;
        }
      }

      setDragSession(null);
    };

    window.addEventListener('mousemove', handleWindowMouseMove);
    window.addEventListener('mouseup', handleWindowMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleWindowMouseMove);
      window.removeEventListener('mouseup', handleWindowMouseUp);
    };
  }, [
    activeTool,
    defaultPolygonSides,
    defaultPolygonStar,
    document.canvas.gridSize,
    document.canvas.snapToGrid,
    document.objects,
    dragSession,
    maybeSnap,
    onCommitObjects,
    onCursorMove,
    onLiveObjectsChange,
    onPenDraftChange,
    onSelectionChange,
    onViewportChange,
    penDraft,
    screenToDoc,
    selectedIds,
    viewport,
  ]);

  // Pratinjau bentuk yang sedang ditarik
  const shapePreview = useMemo(() => {
    if (dragSession?.kind !== 'draw-shape') return null;
    const { startDoc, currentDoc, shapeTool } = dragSession;
    const x = Math.min(startDoc.x, currentDoc.x);
    const y = Math.min(startDoc.y, currentDoc.y);
    const w = Math.abs(currentDoc.x - startDoc.x);
    const h = Math.abs(currentDoc.y - startDoc.y);
    if (shapeTool === 'line') {
      return (
        <line
          x1={startDoc.x}
          y1={startDoc.y}
          x2={currentDoc.x}
          y2={currentDoc.y}
          stroke="#0284C7"
          strokeWidth={2 / viewport.zoom}
          strokeDasharray={`${5 / viewport.zoom} ${4 / viewport.zoom}`}
        />
      );
    }
    if (shapeTool === 'ellipse') {
      return (
        <ellipse
          cx={x + w / 2}
          cy={y + h / 2}
          rx={w / 2}
          ry={h / 2}
          fill="rgba(56, 189, 248, 0.18)"
          stroke="#0284C7"
          strokeWidth={1.5 / viewport.zoom}
          strokeDasharray={`${5 / viewport.zoom} ${4 / viewport.zoom}`}
        />
      );
    }
    return (
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        fill="rgba(56, 189, 248, 0.18)"
        stroke="#0284C7"
        strokeWidth={1.5 / viewport.zoom}
        strokeDasharray={`${5 / viewport.zoom} ${4 / viewport.zoom}`}
      />
    );
  }, [dragSession, viewport.zoom]);

  const handleSize = 8 / viewport.zoom;
  const strokeThin = 1.5 / viewport.zoom;
  const cursorClass =
    spacePanActive || activeTool === 'pan' || dragSession?.kind === 'pan'
      ? 'cursor-grab active:cursor-grabbing'
      : activeTool === 'select'
        ? 'cursor-default'
        : activeTool === 'text'
          ? 'cursor-text'
          : 'cursor-crosshair';

  // Penanda penggaris atas & kiri (dinamis terhadap viewport)
  const rulerStep = viewport.zoom >= 1.5 ? 50 : viewport.zoom >= 0.6 ? 100 : 200;
  const horizontalTicks = useMemo(() => {
    const start = Math.floor(-viewport.panX / viewport.zoom / rulerStep) * rulerStep;
    const end = start + Math.ceil(1800 / viewport.zoom / rulerStep) * rulerStep;
    const ticks: number[] = [];
    for (let v = start; v <= end; v += rulerStep) ticks.push(v);
    return ticks;
  }, [rulerStep, viewport.panX, viewport.zoom]);

  const verticalTicks = useMemo(() => {
    const start = Math.floor(-viewport.panY / viewport.zoom / rulerStep) * rulerStep;
    const end = start + Math.ceil(1200 / viewport.zoom / rulerStep) * rulerStep;
    const ticks: number[] = [];
    for (let v = start; v <= end; v += rulerStep) ticks.push(v);
    return ticks;
  }, [rulerStep, viewport.panY, viewport.zoom]);

  return (
    <div className="relative flex-1 overflow-hidden bg-slate-200/80 select-none">
      {/* Sudut penggaris */}
      <div className="absolute top-0 left-0 z-20 flex h-6 w-6 items-center justify-center border-r border-b border-slate-300 bg-slate-100 text-[9px] font-medium text-slate-500">
        {document.canvas.unit}
      </div>

      {/* Penggaris Horizontal */}
      <div className="pointer-events-none absolute top-0 right-0 left-6 z-10 h-6 overflow-hidden border-b border-slate-300 bg-slate-100">
        {horizontalTicks.map((val) => {
          const left = val * viewport.zoom + viewport.panX - 24;
          return (
            <div
              key={val}
              className="absolute top-0 bottom-0 border-l border-slate-300 pl-1 text-[10px] leading-6 text-slate-500 font-mono-num"
              style={{ left }}
            >
              {val}
            </div>
          );
        })}
      </div>

      {/* Penggaris Vertikal */}
      <div className="pointer-events-none absolute top-6 bottom-0 left-0 z-10 w-6 overflow-hidden border-r border-slate-300 bg-slate-100">
        {verticalTicks.map((val) => {
          const top = val * viewport.zoom + viewport.panY - 24;
          return (
            <div
              key={val}
              className="absolute right-0 left-0 border-t border-slate-300 pt-0.5 text-center text-[9px] text-slate-500 font-mono-num"
              style={{ top }}
            >
              {val}
            </div>
          );
        })}
      </div>

      {/* Area Kanvas Interaktif */}
      <div
        ref={containerRef}
        onMouseDown={handleMouseDownCanvas}
        onDoubleClick={handleDoubleClickCanvas}
        onWheel={handleWheel}
        className={`absolute inset-0 ${cursorClass}`}
      >
        <svg className="h-full w-full" aria-label="Kanvas Editor Vektor">
          <defs>
            <pattern
              id="canvas-grid-pattern"
              width={document.canvas.gridSize}
              height={document.canvas.gridSize}
              patternUnits="userSpaceOnUse"
            >
              <path
                d={`M ${document.canvas.gridSize} 0 L 0 0 0 ${document.canvas.gridSize}`}
                fill="none"
                stroke="#E2E8F0"
                strokeWidth={0.8}
              />
            </pattern>
            <filter id="artboard-shadow" x="-10%" y="-10%" width="120%" height="120%">
              <feDropShadow dx="0" dy="4" stdDeviation="10" floodColor="#0F172A" floodOpacity="0.10" />
            </filter>
          </defs>

          <g transform={`translate(${viewport.panX}, ${viewport.panY}) scale(${viewport.zoom})`}>
            {/* Lembar Kanvas / Artboard */}
            <rect
              x={0}
              y={0}
              width={document.canvas.width}
              height={document.canvas.height}
              fill={document.canvas.backgroundColor}
              filter="url(#artboard-shadow)"
              stroke="#CBD5E1"
              strokeWidth={1 / viewport.zoom}
            />

            {/* Grid Kanvas Opsional */}
            {document.canvas.showGrid && (
              <rect
                x={0}
                y={0}
                width={document.canvas.width}
                height={document.canvas.height}
                fill="url(#canvas-grid-pattern)"
                pointerEvents="none"
              />
            )}

            {/* Lapisan Objek Vektor */}
            {document.objects.map((obj) =>
              renderVectorElement(obj, selectedIds.includes(obj.id), editingTextId)
            )}

            {/* Pratinjau Gambar Bentuk */}
            {shapePreview}

            {/* Pratinjau Jalur Pena Aktif */}
            {penDraft && penDraft.points.length > 0 && (
              <g pointerEvents="none">
                <path
                  d={buildSvgPathData({
                    id: 'draft',
                    name: 'draft',
                    type: 'path',
                    points: penDraft.previewPoint
                      ? [...penDraft.points, penDraft.previewPoint]
                      : penDraft.points,
                    closed: false,
                    rotation: 0,
                    visible: true,
                    locked: false,
                    style: DEFAULT_STYLE,
                  })}
                  fill="none"
                  stroke="#0284C7"
                  strokeWidth={2 / viewport.zoom}
                  strokeDasharray={`${4 / viewport.zoom} ${3 / viewport.zoom}`}
                />
                {penDraft.points.map((pt, idx) => (
                  <g key={idx}>
                    {pt.handleIn && (
                      <>
                        <line
                          x1={pt.x}
                          y1={pt.y}
                          x2={pt.handleIn.x}
                          y2={pt.handleIn.y}
                          stroke="#38BDF8"
                          strokeWidth={1 / viewport.zoom}
                        />
                        <circle
                          cx={pt.handleIn.x}
                          cy={pt.handleIn.y}
                          r={3.2 / viewport.zoom}
                          fill="#FFFFFF"
                          stroke="#0284C7"
                          strokeWidth={1.2 / viewport.zoom}
                        />
                      </>
                    )}
                    {pt.handleOut && (
                      <>
                        <line
                          x1={pt.x}
                          y1={pt.y}
                          x2={pt.handleOut.x}
                          y2={pt.handleOut.y}
                          stroke="#38BDF8"
                          strokeWidth={1 / viewport.zoom}
                        />
                        <circle
                          cx={pt.handleOut.x}
                          cy={pt.handleOut.y}
                          r={3.2 / viewport.zoom}
                          fill="#FFFFFF"
                          stroke="#0284C7"
                          strokeWidth={1.2 / viewport.zoom}
                        />
                      </>
                    )}
                    <rect
                      x={pt.x - (idx === 0 ? 4.5 : 3.5) / viewport.zoom}
                      y={pt.y - (idx === 0 ? 4.5 : 3.5) / viewport.zoom}
                      width={(idx === 0 ? 9 : 7) / viewport.zoom}
                      height={(idx === 0 ? 9 : 7) / viewport.zoom}
                      fill={idx === 0 ? '#0284C7' : '#FFFFFF'}
                      stroke="#0284C7"
                      strokeWidth={1.5 / viewport.zoom}
                    />
                  </g>
                ))}
              </g>
            )}

            {/* Kotak Seleksi Marquee */}
            {dragSession?.kind === 'marquee' && (
              <rect
                x={Math.min(dragSession.startDoc.x, dragSession.currentDoc.x)}
                y={Math.min(dragSession.startDoc.y, dragSession.currentDoc.y)}
                width={Math.abs(dragSession.currentDoc.x - dragSession.startDoc.x)}
                height={Math.abs(dragSession.currentDoc.y - dragSession.startDoc.y)}
                fill="rgba(2, 132, 199, 0.1)"
                stroke="#0284C7"
                strokeWidth={strokeThin}
                strokeDasharray={`${4 / viewport.zoom} ${3 / viewport.zoom}`}
              />
            )}

            {/* Overlay Pegangan Transformasi untuk 1 Objek Terpilih */}
            {singleSelected && activeTool === 'select' && editingTextId !== singleSelected.id && (() => {
              const b = getObjectBounds(singleSelected);
              const rot = singleSelected.rotation;
              const handles: { id: ResizeHandle; x: number; y: number; cursor: string }[] = [
                { id: 'nw', x: b.x, y: b.y, cursor: 'nwse-resize' },
                { id: 'n', x: b.cx, y: b.y, cursor: 'ns-resize' },
                { id: 'ne', x: b.x + b.width, y: b.y, cursor: 'nesw-resize' },
                { id: 'e', x: b.x + b.width, y: b.cy, cursor: 'ew-resize' },
                { id: 'se', x: b.x + b.width, y: b.y + b.height, cursor: 'nwse-resize' },
                { id: 's', x: b.cx, y: b.y + b.height, cursor: 'ns-resize' },
                { id: 'sw', x: b.x, y: b.y + b.height, cursor: 'nesw-resize' },
                { id: 'w', x: b.x, y: b.cy, cursor: 'ew-resize' },
              ];
              const rotHandleY = b.y - 26 / viewport.zoom;

              return (
                <g transform={rot ? `rotate(${rot} ${b.cx} ${b.cy})` : undefined}>
                  <rect
                    x={b.x}
                    y={b.y}
                    width={b.width}
                    height={b.height}
                    fill="none"
                    stroke="#0284C7"
                    strokeWidth={strokeThin}
                    pointerEvents="none"
                  />
                  {/* Tangkai & pegangan rotasi */}
                  <line
                    x1={b.cx}
                    y1={b.y}
                    x2={b.cx}
                    y2={rotHandleY}
                    stroke="#0284C7"
                    strokeWidth={strokeThin}
                    pointerEvents="none"
                  />
                  <circle
                    cx={b.cx}
                    cy={rotHandleY}
                    r={5.5 / viewport.zoom}
                    fill="#FFFFFF"
                    stroke="#0284C7"
                    strokeWidth={strokeThin}
                    style={{ cursor: 'grab' }}
                    onMouseDown={handleStartRotate}
                  />
                  {/* 8 Pegangan Ubah Ukuran */}
                  {handles.map((h) => (
                    <rect
                      key={h.id}
                      x={h.x - handleSize / 2}
                      y={h.y - handleSize / 2}
                      width={handleSize}
                      height={handleSize}
                      fill="#FFFFFF"
                      stroke="#0284C7"
                      strokeWidth={strokeThin}
                      style={{ cursor: h.cursor }}
                      onMouseDown={(e) => handleStartResize(e, h.id)}
                    />
                  ))}
                </g>
              );
            })()}

            {/* Overlay Kotak Gabungan untuk Multi-Seleksi */}
            {multiBounds && activeTool === 'select' && (
              <g pointerEvents="none">
                {selectedObjects.map((o) => {
                  const ab = getRotatedAABB(o);
                  return (
                    <rect
                      key={o.id}
                      x={ab.x}
                      y={ab.y}
                      width={ab.width}
                      height={ab.height}
                      fill="none"
                      stroke="#38BDF8"
                      strokeWidth={1 / viewport.zoom}
                    />
                  );
                })}
                <rect
                  x={multiBounds.x}
                  y={multiBounds.y}
                  width={multiBounds.width}
                  height={multiBounds.height}
                  fill="none"
                  stroke="#0284C7"
                  strokeWidth={strokeThin}
                  strokeDasharray={`${5 / viewport.zoom} ${3 / viewport.zoom}`}
                />
              </g>
            )}
          </g>
        </svg>

        {/* Editor Teks Inline di atas Kanvas */}
        {editingTextObj && (
          <textarea
            ref={textAreaRef}
            value={textDraftValue}
            onChange={(e) => setTextDraftValue(e.target.value)}
            onBlur={commitInlineText}
            onKeyDown={(e) => {
              if (e.key === 'Escape' || (e.key === 'Enter' && (e.ctrlKey || e.metaKey))) {
                e.preventDefault();
                commitInlineText();
              }
            }}
            style={{
              position: 'absolute',
              left: editingTextObj.x * viewport.zoom + viewport.panX,
              top: editingTextObj.y * viewport.zoom + viewport.panY,
              minWidth: Math.max(120, editingTextObj.width * viewport.zoom),
              minHeight: Math.max(40, editingTextObj.height * viewport.zoom),
              fontSize: editingTextObj.fontSize * viewport.zoom,
              fontFamily: editingTextObj.fontFamily,
              fontWeight: editingTextObj.fontWeight,
              fontStyle: editingTextObj.fontStyle,
              textAlign: editingTextObj.textAlign,
              color:
                editingTextObj.style.fill === 'none'
                  ? '#0F172A'
                  : editingTextObj.style.fill,
              lineHeight: 1.25,
            }}
            className="z-30 resize rounded border border-sky-500 bg-white/95 px-1 py-0.5 shadow-sm outline-none"
          />
        )}
      </div>
    </div>
  );
};
