import React, { useState } from 'react';
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignStartHorizontal,
  AlignStartVertical,
  ArrowDown,
  ArrowDownToLine,
  ArrowUp,
  ArrowUpToLine,
  Copy,
  Eye,
  EyeOff,
  Group,
  Lock,
  RotateCcw,
  RotateCw,
  Trash2,
  Ungroup,
  Unlock,
} from 'lucide-react';
import { getObjectBounds } from '../core/geometry';
import {
  AlignAction,
  CanvasSettings,
  ObjectStyle,
  StrokeDashStyle,
  ToolType,
  VectorDocument,
  VectorObject,
  ZOrderAction,
} from '../core/types';

interface PropertyInspectorProps {
  document: VectorDocument;
  activeTool: ToolType;
  selectedIds: string[];
  defaultPolygonSides: number;
  defaultPolygonStar: boolean;
  onDefaultPolygonChange: (sides: number, isStar: boolean) => void;
  onUpdateCanvas: (patch: Partial<CanvasSettings>, label: string) => void;
  onSelectIds: (ids: string[]) => void;
  onUpdateSelectedGeometry: (
    patch: { x?: number; y?: number; width?: number; height?: number; rotation?: number },
    label: string
  ) => void;
  onUpdateSelectedStyle: (patch: Partial<ObjectStyle>, label: string) => void;
  onUpdateSelectedSpecific: (
    updater: (obj: VectorObject) => VectorObject,
    label: string
  ) => void;
  onToggleVisibility: (id: string) => void;
  onToggleLock: (id: string) => void;
  onRenameObject: (id: string, name: string) => void;
  onAlign: (action: AlignAction) => void;
  onZOrder: (action: ZOrderAction, targetIds?: string[]) => void;
  onGroup: () => void;
  onUngroup: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}

const CANVAS_PRESETS: { label: string; width: number; height: number }[] = [
  { label: 'Standar (1000 × 700 px)', width: 1000, height: 700 },
  { label: 'A4 Potret (794 × 1123 px)', width: 794, height: 1123 },
  { label: 'A4 Lanskap (1123 × 794 px)', width: 1123, height: 794 },
  { label: 'Persegi Sosmed (1080 × 1080 px)', width: 1080, height: 1080 },
  { label: 'Layar HD (1920 × 1080 px)', width: 1920, height: 1080 },
];

const FONT_FAMILIES = [
  'Plus Jakarta Sans',
  'JetBrains Mono',
  'Georgia',
  'Arial',
  'Times New Roman',
  'Courier New',
];

function getTypeLabel(type: VectorObject['type']): string {
  switch (type) {
    case 'rect':
      return 'Persegi';
    case 'ellipse':
      return 'Elips';
    case 'line':
      return 'Garis';
    case 'polygon':
      return 'Poligon';
    case 'path':
      return 'Kurva Pena';
    case 'text':
      return 'Teks';
    case 'group':
      return 'Grup';
  }
}

/**
 * Panel inspektor sebelah kanan untuk properti objek terpilih, pengaturan kanvas,
 * dan pengelola lapisan (Object Manager).
 */
export const PropertyInspector: React.FC<PropertyInspectorProps> = ({
  document,
  activeTool,
  selectedIds,
  defaultPolygonSides,
  defaultPolygonStar,
  onDefaultPolygonChange,
  onUpdateCanvas,
  onSelectIds,
  onUpdateSelectedGeometry,
  onUpdateSelectedStyle,
  onUpdateSelectedSpecific,
  onToggleVisibility,
  onToggleLock,
  onRenameObject,
  onAlign,
  onZOrder,
  onGroup,
  onUngroup,
  onDuplicate,
  onDelete,
}) => {
  const [activeTab, setActiveTab] = useState<'properties' | 'layers'>('properties');
  const [editingLayerId, setEditingLayerId] = useState<string | null>(null);
  const [layerNameDraft, setLayerNameDraft] = useState('');

  const selectedObjects = document.objects.filter((o) => selectedIds.includes(o.id));
  const primary = selectedObjects[0] ?? null;
  const primaryBounds = primary ? getObjectBounds(primary) : null;

  // Tampilkan lapisan dari paling atas (depan) ke paling bawah (belakang)
  const layersDesc = [...document.objects].reverse();

  return (
    <aside className="flex w-80 shrink-0 flex-col border-l border-slate-200 bg-white">
      {/* Tab Pemilih Inspektor */}
      <div className="flex border-b border-slate-200 bg-slate-50/60 p-1">
        <button
          type="button"
          onClick={() => setActiveTab('properties')}
          className={`flex-1 rounded-md py-1.5 text-xs font-semibold transition-colors ${
            activeTab === 'properties'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Properti
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('layers')}
          className={`flex-1 rounded-md py-1.5 text-xs font-semibold transition-colors ${
            activeTab === 'layers'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Objek &amp; Lapisan ({document.objects.length})
        </button>
      </div>

      {activeTab === 'properties' ? (
        <div className="flex-1 overflow-y-auto">
          {/* Pengaturan Default Alat Poligon saat Alat Poligon Aktif */}
          {activeTool === 'polygon' && !primary && (
            <section className="border-b border-slate-200 p-4">
              <h2 className="mb-3 text-xs font-semibold text-slate-900">
                Pengaturan Alat Poligon
              </h2>
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs text-slate-600">Jumlah Sisi / Sudut</label>
                  <input
                    type="number"
                    min={3}
                    max={24}
                    value={defaultPolygonSides}
                    onChange={(e) =>
                      onDefaultPolygonChange(
                        Math.min(24, Math.max(3, Number(e.target.value) || 3)),
                        defaultPolygonStar
                      )
                    }
                    className="w-20 rounded border border-slate-300 px-2 py-1 text-right text-xs font-mono-num"
                  />
                </div>
                <label className="flex items-center justify-between text-xs text-slate-700">
                  <span>Bentuk Bintang</span>
                  <input
                    type="checkbox"
                    checked={defaultPolygonStar}
                    onChange={(e) =>
                      onDefaultPolygonChange(defaultPolygonSides, e.target.checked)
                    }
                    className="h-4 w-4 rounded border-slate-300 text-sky-600"
                  />
                </label>
              </div>
            </section>
          )}

          {/* Mode Tanpa Seleksi: Pengaturan Kanvas */}
          {!primary && (
            <div className="divide-y divide-slate-200">
              <section className="p-4">
                <h2 className="mb-3 text-xs font-semibold text-slate-900">
                  Pengaturan Kanvas
                </h2>
                <div className="space-y-3">
                  <div>
                    <label className="mb-1 block text-xs text-slate-600">
                      Ukuran Preset
                    </label>
                    <select
                      value={`${document.canvas.width}x${document.canvas.height}`}
                      onChange={(e) => {
                        const [w, h] = e.target.value.split('x').map(Number);
                        if (w && h) {
                          onUpdateCanvas({ width: w, height: h }, 'Ubah Ukuran Kanvas');
                        }
                      }}
                      className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-sky-500 focus:outline-none"
                    >
                      <option value="custom" disabled>
                        Ukuran Kustom
                      </option>
                      {CANVAS_PRESETS.map((p) => (
                        <option key={p.label} value={`${p.width}x${p.height}`}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="mb-1 block text-xs text-slate-600">
                        Lebar ({document.canvas.unit})
                      </label>
                      <input
                        type="number"
                        min={100}
                        max={5000}
                        value={document.canvas.width}
                        onChange={(e) =>
                          onUpdateCanvas(
                            { width: Math.max(100, Number(e.target.value) || 100) },
                            'Ubah Lebar Kanvas'
                          )
                        }
                        className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs font-mono-num focus:border-sky-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs text-slate-600">
                        Tinggi ({document.canvas.unit})
                      </label>
                      <input
                        type="number"
                        min={100}
                        max={5000}
                        value={document.canvas.height}
                        onChange={(e) =>
                          onUpdateCanvas(
                            { height: Math.max(100, Number(e.target.value) || 100) },
                            'Ubah Tinggi Kanvas'
                          )
                        }
                        className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs font-mono-num focus:border-sky-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs text-slate-600">Satuan Penggaris</label>
                    <div className="flex rounded-md border border-slate-200 bg-slate-50 p-0.5">
                      {(['px', 'mm'] as const).map((unit) => (
                        <button
                          key={unit}
                          type="button"
                          onClick={() => onUpdateCanvas({ unit }, 'Ubah Satuan Kanvas')}
                          className={`rounded px-2.5 py-1 text-xs font-medium ${
                            document.canvas.unit === unit
                              ? 'bg-white text-slate-900 shadow-xs'
                              : 'text-slate-600'
                          }`}
                        >
                          {unit}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs text-slate-600">Warna Latar Kanvas</label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="color"
                        value={document.canvas.backgroundColor}
                        onChange={(e) =>
                          onUpdateCanvas(
                            { backgroundColor: e.target.value },
                            'Ubah Latar Kanvas'
                          )
                        }
                        className="h-7 w-9 cursor-pointer rounded border border-slate-300 bg-white p-0.5"
                      />
                      <span className="w-16 text-xs text-slate-600 font-mono-num">
                        {document.canvas.backgroundColor.toUpperCase()}
                      </span>
                    </div>
                  </div>
                </div>
              </section>

              <section className="p-4">
                <h2 className="mb-3 text-xs font-semibold text-slate-900">
                  Kisi &amp; Penempelan (Grid)
                </h2>
                <div className="space-y-2.5">
                  <label className="flex items-center justify-between text-xs text-slate-700">
                    <span>Tampilkan Garis Kisi</span>
                    <input
                      type="checkbox"
                      checked={document.canvas.showGrid}
                      onChange={(e) =>
                        onUpdateCanvas({ showGrid: e.target.checked }, 'Ubah Tampilan Kisi')
                      }
                      className="h-4 w-4 rounded border-slate-300 text-sky-600"
                    />
                  </label>

                  <label className="flex items-center justify-between text-xs text-slate-700">
                    <span>Tempel ke Kisi (Snap)</span>
                    <input
                      type="checkbox"
                      checked={document.canvas.snapToGrid}
                      onChange={(e) =>
                        onUpdateCanvas({ snapToGrid: e.target.checked }, 'Ubah Snap Kisi')
                      }
                      className="h-4 w-4 rounded border-slate-300 text-sky-600"
                    />
                  </label>

                  <div className="flex items-center justify-between">
                    <label className="text-xs text-slate-600">Jarak Kisi (px)</label>
                    <input
                      type="number"
                      min={5}
                      max={100}
                      step={5}
                      value={document.canvas.gridSize}
                      onChange={(e) =>
                        onUpdateCanvas(
                          { gridSize: Math.max(5, Number(e.target.value) || 20) },
                          'Ubah Jarak Kisi'
                        )
                      }
                      className="w-20 rounded-md border border-slate-300 px-2 py-1 text-right text-xs font-mono-num"
                    />
                  </div>
                </div>
              </section>
            </div>
          )}

          {/* Mode Objek Terpilih */}
          {primary && primaryBounds && (
            <div className="divide-y divide-slate-200">
              {/* Ringkasan Seleksi & Aksi Cepat */}
              <section className="p-4">
                <div className="mb-3 flex items-center justify-between">
                  <div>
                    <h2 className="text-xs font-semibold text-slate-900">
                      {selectedObjects.length > 1
                        ? `${selectedObjects.length} Objek Terpilih`
                        : primary.name}
                    </h2>
                    <p className="text-[11px] text-slate-500">
                      {selectedObjects.length > 1
                        ? 'Seleksi Ganda'
                        : getTypeLabel(primary.type)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    {selectedObjects.length >= 2 && (
                      <button
                        type="button"
                        onClick={onGroup}
                        title="Kelompokkan (Ctrl+G)"
                        className="rounded p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                      >
                        <Group className="h-4 w-4" />
                      </button>
                    )}
                    {selectedObjects.length === 1 && primary.type === 'group' && (
                      <button
                        type="button"
                        onClick={onUngroup}
                        title="Pisahkan Grup (Ctrl+U)"
                        className="rounded p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                      >
                        <Ungroup className="h-4 w-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={onDuplicate}
                      title="Duplikat (Ctrl+D)"
                      className="rounded p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                    >
                      <Copy className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={onDelete}
                      title="Hapus (Del)"
                      className="rounded p-1.5 text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Transformasi Posisi, Dimensi, Rotasi */}
                {selectedObjects.length === 1 && (
                  <div className="space-y-2.5">
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="mb-1 block text-[11px] text-slate-500">
                          Posisi X
                        </label>
                        <input
                          type="number"
                          value={Math.round(primaryBounds.x)}
                          onChange={(e) =>
                            onUpdateSelectedGeometry(
                              { x: Number(e.target.value) },
                              'Ubah Posisi X'
                            )
                          }
                          className="w-full rounded-md border border-slate-300 px-2 py-1 text-xs font-mono-num focus:border-sky-500 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] text-slate-500">
                          Posisi Y
                        </label>
                        <input
                          type="number"
                          value={Math.round(primaryBounds.y)}
                          onChange={(e) =>
                            onUpdateSelectedGeometry(
                              { y: Number(e.target.value) },
                              'Ubah Posisi Y'
                            )
                          }
                          className="w-full rounded-md border border-slate-300 px-2 py-1 text-xs font-mono-num focus:border-sky-500 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] text-slate-500">
                          Lebar (L)
                        </label>
                        <input
                          type="number"
                          min={1}
                          value={Math.round(primaryBounds.width)}
                          onChange={(e) =>
                            onUpdateSelectedGeometry(
                              { width: Math.max(1, Number(e.target.value) || 1) },
                              'Ubah Lebar'
                            )
                          }
                          className="w-full rounded-md border border-slate-300 px-2 py-1 text-xs font-mono-num focus:border-sky-500 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] text-slate-500">
                          Tinggi (T)
                        </label>
                        <input
                          type="number"
                          min={1}
                          value={Math.round(primaryBounds.height)}
                          onChange={(e) =>
                            onUpdateSelectedGeometry(
                              { height: Math.max(1, Number(e.target.value) || 1) },
                              'Ubah Tinggi'
                            )
                          }
                          className="w-full rounded-md border border-slate-300 px-2 py-1 text-xs font-mono-num focus:border-sky-500 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="flex items-end gap-2">
                      <div className="flex-1">
                        <label className="mb-1 block text-[11px] text-slate-500">
                          Rotasi (°)
                        </label>
                        <input
                          type="number"
                          value={Math.round(primary.rotation * 10) / 10}
                          onChange={(e) =>
                            onUpdateSelectedGeometry(
                              { rotation: Number(e.target.value) || 0 },
                              'Putar Objek'
                            )
                          }
                          className="w-full rounded-md border border-slate-300 px-2 py-1 text-xs font-mono-num focus:border-sky-500 focus:outline-none"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateSelectedGeometry(
                            { rotation: primary.rotation - 90 },
                            'Putar -90°'
                          )
                        }
                        title="Putar 90° Berlawanan Jarum Jam"
                        className="rounded-md border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateSelectedGeometry(
                            { rotation: primary.rotation + 90 },
                            'Putar +90°'
                          )
                        }
                        title="Putar 90° Searah Jarum Jam"
                        className="rounded-md border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                      >
                        <RotateCw className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </section>

              {/* Perataan & Urutan Tumpukan */}
              <section className="p-4">
                <h3 className="mb-2 text-xs font-semibold text-slate-900">
                  Perataan &amp; Urutan Objek
                </h3>
                <div className="mb-2.5 grid grid-cols-6 gap-1">
                  <button
                    type="button"
                    onClick={() => onAlign('left')}
                    title="Rata Kiri"
                    className="flex items-center justify-center rounded border border-slate-200 py-1.5 text-slate-600 hover:bg-slate-100"
                  >
                    <AlignStartVertical className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onAlign('centerH')}
                    title="Rata Tengah Horizontal"
                    className="flex items-center justify-center rounded border border-slate-200 py-1.5 text-slate-600 hover:bg-slate-100"
                  >
                    <AlignCenterVertical className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onAlign('right')}
                    title="Rata Kanan"
                    className="flex items-center justify-center rounded border border-slate-200 py-1.5 text-slate-600 hover:bg-slate-100"
                  >
                    <AlignEndVertical className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onAlign('top')}
                    title="Rata Atas"
                    className="flex items-center justify-center rounded border border-slate-200 py-1.5 text-slate-600 hover:bg-slate-100"
                  >
                    <AlignStartHorizontal className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onAlign('centerV')}
                    title="Rata Tengah Vertikal"
                    className="flex items-center justify-center rounded border border-slate-200 py-1.5 text-slate-600 hover:bg-slate-100"
                  >
                    <AlignCenterHorizontal className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onAlign('bottom')}
                    title="Rata Bawah"
                    className="flex items-center justify-center rounded border border-slate-200 py-1.5 text-slate-600 hover:bg-slate-100"
                  >
                    <AlignEndHorizontal className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-4 gap-1">
                  <button
                    type="button"
                    onClick={() => onZOrder('bringToFront')}
                    title="Bawa ke Paling Depan"
                    className="flex items-center justify-center gap-1 rounded border border-slate-200 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                  >
                    <ArrowUpToLine className="h-3 w-3" />
                    <span>Depan</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onZOrder('bringForward')}
                    title="Majukan Satu Tingkat"
                    className="flex items-center justify-center gap-1 rounded border border-slate-200 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                  >
                    <ArrowUp className="h-3 w-3" />
                    <span>Maju</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onZOrder('sendBackward')}
                    title="Mundurkan Satu Tingkat"
                    className="flex items-center justify-center gap-1 rounded border border-slate-200 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                  >
                    <ArrowDown className="h-3 w-3" />
                    <span>Mundur</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onZOrder('sendToBack')}
                    title="Kirim ke Paling Belakang"
                    className="flex items-center justify-center gap-1 rounded border border-slate-200 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                  >
                    <ArrowDownToLine className="h-3 w-3" />
                    <span>Belakang</span>
                  </button>
                </div>
              </section>

              {/* Warna Isi & Garis Tepi */}
              {primary.type !== 'group' && (
                <section className="p-4">
                  <h3 className="mb-3 text-xs font-semibold text-slate-900">
                    Isi &amp; Garis Tepi
                  </h3>
                  <div className="space-y-3">
                    {primary.type !== 'line' && (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <label className="text-xs text-slate-600">Warna Isi (Fill)</label>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateSelectedStyle(
                                {
                                  fill:
                                    primary.style.fill === 'none' ? '#38BDF8' : 'none',
                                },
                                'Ubah Warna Isi'
                              )
                            }
                            className="text-[11px] font-medium text-sky-700 hover:underline"
                          >
                            {primary.style.fill === 'none' ? 'Aktifkan Isi' : 'Tanpa Isi'}
                          </button>
                        </div>
                        {primary.style.fill !== 'none' && (
                          <div className="flex items-center gap-2">
                            <input
                              type="color"
                              value={primary.style.fill}
                              onChange={(e) =>
                                onUpdateSelectedStyle(
                                  { fill: e.target.value },
                                  'Ubah Warna Isi'
                                )
                              }
                              className="h-7 w-9 cursor-pointer rounded border border-slate-300 p-0.5"
                            />
                            <input
                              type="text"
                              value={primary.style.fill.toUpperCase()}
                              onChange={(e) =>
                                onUpdateSelectedStyle(
                                  { fill: e.target.value },
                                  'Ubah Kode Warna Isi'
                                )
                              }
                              className="flex-1 rounded-md border border-slate-300 px-2 py-1 text-xs font-mono-num"
                            />
                          </div>
                        )}
                      </div>
                    )}

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label className="text-xs text-slate-600">
                          Garis Tepi (Stroke)
                        </label>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateSelectedStyle(
                              {
                                stroke:
                                  primary.style.stroke === 'none' ? '#0F172A' : 'none',
                                strokeWidth:
                                  primary.style.stroke === 'none'
                                    ? Math.max(2, primary.style.strokeWidth)
                                    : 0,
                              },
                              'Ubah Garis Tepi'
                            )
                          }
                          className="text-[11px] font-medium text-sky-700 hover:underline"
                        >
                          {primary.style.stroke === 'none'
                            ? 'Aktifkan Garis'
                            : 'Tanpa Garis'}
                        </button>
                      </div>

                      {primary.style.stroke !== 'none' && (
                        <div className="space-y-2">
                          <div className="flex items-center gap-2">
                            <input
                              type="color"
                              value={primary.style.stroke}
                              onChange={(e) =>
                                onUpdateSelectedStyle(
                                  { stroke: e.target.value },
                                  'Ubah Warna Garis'
                                )
                              }
                              className="h-7 w-9 cursor-pointer rounded border border-slate-300 p-0.5"
                            />
                            <input
                              type="number"
                              min={0.5}
                              max={40}
                              step={0.5}
                              value={primary.style.strokeWidth}
                              onChange={(e) =>
                                onUpdateSelectedStyle(
                                  {
                                    strokeWidth: Math.max(
                                      0.5,
                                      Number(e.target.value) || 1
                                    ),
                                  },
                                  'Ubah Tebal Garis'
                                )
                              }
                              title="Ketebalan Garis (px)"
                              className="w-20 rounded-md border border-slate-300 px-2 py-1 text-xs font-mono-num"
                            />
                            <select
                              value={primary.style.strokeDash}
                              onChange={(e) =>
                                onUpdateSelectedStyle(
                                  { strokeDash: e.target.value as StrokeDashStyle },
                                  'Ubah Pola Garis'
                                )
                              }
                              className="flex-1 rounded-md border border-slate-300 bg-white px-2 py-1 text-xs"
                            >
                              <option value="solid">Lurus</option>
                              <option value="dashed">Putus</option>
                              <option value="dotted">Titik</option>
                            </select>
                          </div>
                        </div>
                      )}
                    </div>

                    <div>
                      <div className="mb-1 flex justify-between text-xs text-slate-600">
                        <span>Opasitas</span>
                        <span className="font-mono-num">
                          {Math.round(primary.style.opacity * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.1}
                        max={1}
                        step={0.05}
                        value={primary.style.opacity}
                        onChange={(e) =>
                          onUpdateSelectedStyle(
                            { opacity: Number(e.target.value) },
                            'Ubah Opasitas'
                          )
                        }
                        className="w-full accent-sky-600"
                      />
                    </div>
                  </div>
                </section>
              )}

              {/* Properti Khusus Jenis Objek */}
              {selectedObjects.length === 1 && primary.type === 'rect' && (
                <section className="p-4">
                  <h3 className="mb-2 text-xs font-semibold text-slate-900">
                    Sudut Persegi
                  </h3>
                  <div className="flex items-center justify-between gap-3">
                    <label className="text-xs text-slate-600">Radius Sudut (px)</label>
                    <input
                      type="number"
                      min={0}
                      max={200}
                      value={primary.cornerRadius}
                      onChange={(e) =>
                        onUpdateSelectedSpecific(
                          (o) =>
                            o.type === 'rect'
                              ? {
                                  ...o,
                                  cornerRadius: Math.max(0, Number(e.target.value) || 0),
                                }
                              : o,
                          'Ubah Radius Sudut'
                        )
                      }
                      className="w-20 rounded-md border border-slate-300 px-2 py-1 text-right text-xs font-mono-num"
                    />
                  </div>
                </section>
              )}

              {selectedObjects.length === 1 && primary.type === 'polygon' && (
                <section className="p-4">
                  <h3 className="mb-2.5 text-xs font-semibold text-slate-900">
                    Geometri Poligon
                  </h3>
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <label className="text-xs text-slate-600">Jumlah Sisi</label>
                      <input
                        type="number"
                        min={3}
                        max={24}
                        value={primary.sides}
                        onChange={(e) =>
                          onUpdateSelectedSpecific(
                            (o) =>
                              o.type === 'polygon'
                                ? {
                                    ...o,
                                    sides: Math.min(
                                      24,
                                      Math.max(3, Number(e.target.value) || 3)
                                    ),
                                  }
                                : o,
                            'Ubah Sisi Poligon'
                          )
                        }
                        className="w-20 rounded-md border border-slate-300 px-2 py-1 text-right text-xs font-mono-num"
                      />
                    </div>
                    <label className="flex items-center justify-between text-xs text-slate-700">
                      <span>Mode Bintang</span>
                      <input
                        type="checkbox"
                        checked={primary.isStar}
                        onChange={(e) =>
                          onUpdateSelectedSpecific(
                            (o) =>
                              o.type === 'polygon'
                                ? { ...o, isStar: e.target.checked }
                                : o,
                            'Ubah Mode Bintang'
                          )
                        }
                        className="h-4 w-4 rounded border-slate-300 text-sky-600"
                      />
                    </label>
                    {primary.isStar && (
                      <div>
                        <div className="mb-1 flex justify-between text-xs text-slate-600">
                          <span>Kedalaman Bintang</span>
                          <span className="font-mono-num">
                            {Math.round(primary.innerRatio * 100)}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.2}
                          max={0.85}
                          step={0.05}
                          value={primary.innerRatio}
                          onChange={(e) =>
                            onUpdateSelectedSpecific(
                              (o) =>
                                o.type === 'polygon'
                                  ? { ...o, innerRatio: Number(e.target.value) }
                                  : o,
                              'Ubah Rasio Bintang'
                            )
                          }
                          className="w-full accent-sky-600"
                        />
                      </div>
                    )}
                  </div>
                </section>
              )}

              {selectedObjects.length === 1 && primary.type === 'path' && (
                <section className="p-4">
                  <h3 className="mb-2 text-xs font-semibold text-slate-900">
                    Properti Jalur Pena
                  </h3>
                  <label className="flex items-center justify-between text-xs text-slate-700">
                    <span>Tutup Jalur Kurva</span>
                    <input
                      type="checkbox"
                      checked={primary.closed}
                      onChange={(e) =>
                        onUpdateSelectedSpecific(
                          (o) =>
                            o.type === 'path' ? { ...o, closed: e.target.checked } : o,
                          'Ubah Status Tutup Jalur'
                        )
                      }
                      className="h-4 w-4 rounded border-slate-300 text-sky-600"
                    />
                  </label>
                </section>
              )}

              {selectedObjects.length === 1 && primary.type === 'text' && (
                <section className="p-4">
                  <h3 className="mb-2.5 text-xs font-semibold text-slate-900">
                    Tipografi Teks
                  </h3>
                  <div className="space-y-2.5">
                    <textarea
                      rows={2}
                      value={primary.text}
                      onChange={(e) =>
                        onUpdateSelectedSpecific(
                          (o) =>
                            o.type === 'text' ? { ...o, text: e.target.value } : o,
                          'Ubah Teks'
                        )
                      }
                      className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs focus:border-sky-500 focus:outline-none"
                    />

                    <select
                      value={primary.fontFamily}
                      onChange={(e) =>
                        onUpdateSelectedSpecific(
                          (o) =>
                            o.type === 'text'
                              ? { ...o, fontFamily: e.target.value }
                              : o,
                          'Ubah Jenis Huruf'
                        )
                      }
                      className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs"
                    >
                      {FONT_FAMILIES.map((f) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      ))}
                    </select>

                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={8}
                        max={240}
                        value={primary.fontSize}
                        onChange={(e) =>
                          onUpdateSelectedSpecific(
                            (o) =>
                              o.type === 'text'
                                ? {
                                    ...o,
                                    fontSize: Math.max(8, Number(e.target.value) || 14),
                                  }
                                : o,
                            'Ubah Ukuran Huruf'
                          )
                        }
                        className="w-20 rounded-md border border-slate-300 px-2 py-1 text-xs font-mono-num"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateSelectedSpecific(
                            (o) =>
                              o.type === 'text'
                                ? {
                                    ...o,
                                    fontWeight:
                                      o.fontWeight === 'bold' ? 'normal' : 'bold',
                                  }
                                : o,
                            'Ubah Tebal Huruf'
                          )
                        }
                        className={`rounded border px-2.5 py-1 text-xs font-bold ${
                          primary.fontWeight === 'bold'
                            ? 'border-sky-500 bg-sky-50 text-sky-700'
                            : 'border-slate-200 text-slate-600'
                        }`}
                      >
                        B
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateSelectedSpecific(
                            (o) =>
                              o.type === 'text'
                                ? {
                                    ...o,
                                    fontStyle:
                                      o.fontStyle === 'italic' ? 'normal' : 'italic',
                                  }
                                : o,
                            'Ubah Gaya Miring'
                          )
                        }
                        className={`rounded border px-2.5 py-1 text-xs italic ${
                          primary.fontStyle === 'italic'
                            ? 'border-sky-500 bg-sky-50 text-sky-700'
                            : 'border-slate-200 text-slate-600'
                        }`}
                      >
                        I
                      </button>
                    </div>
                  </div>
                </section>
              )}
            </div>
          )}
        </div>
      ) : (
        /* Tab Lapisan / Pengelola Objek */
        <div className="flex-1 overflow-y-auto p-2">
          {layersDesc.length === 0 ? (
            <div className="px-4 py-10 text-center text-xs text-slate-500">
              Kanvas masih kosong. Gunakan bilah alat di kiri untuk mulai menggambar.
            </div>
          ) : (
            <ul className="space-y-1">
              {layersDesc.map((obj) => {
                const isSelected = selectedIds.includes(obj.id);
                return (
                  <li
                    key={obj.id}
                    onClick={(e) => {
                      if (e.shiftKey) {
                        const next = isSelected
                          ? selectedIds.filter((id) => id !== obj.id)
                          : [...selectedIds, obj.id];
                        onSelectIds(next);
                      } else {
                        onSelectIds([obj.id]);
                      }
                    }}
                    className={`group flex cursor-pointer items-center justify-between gap-2 rounded-md px-2.5 py-2 text-xs transition-colors ${
                      isSelected
                        ? 'bg-sky-50 text-sky-900 ring-1 ring-sky-200'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      {editingLayerId === obj.id ? (
                        <input
                          type="text"
                          autoFocus
                          value={layerNameDraft}
                          onChange={(e) => setLayerNameDraft(e.target.value)}
                          onBlur={() => {
                            if (layerNameDraft.trim()) {
                              onRenameObject(obj.id, layerNameDraft.trim());
                            }
                            setEditingLayerId(null);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              if (layerNameDraft.trim()) {
                                onRenameObject(obj.id, layerNameDraft.trim());
                              }
                              setEditingLayerId(null);
                            }
                          }}
                          onClick={(e) => e.stopPropagation()}
                          className="w-full rounded border border-sky-400 bg-white px-1.5 py-0.5 text-xs outline-none"
                        />
                      ) : (
                        <div
                          onDoubleClick={(e) => {
                            e.stopPropagation();
                            setEditingLayerId(obj.id);
                            setLayerNameDraft(obj.name);
                          }}
                          className="truncate font-medium"
                          title="Klik ganda untuk mengubah nama objek"
                        >
                          {obj.name}
                        </div>
                      )}
                      <div className="text-[10px] text-slate-400">
                        {getTypeLabel(obj.type)}
                        {obj.type === 'group' ? ` · ${obj.children.length} item` : ''}
                      </div>
                    </div>

                    <div
                      className="flex items-center gap-0.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => onZOrder('bringForward', [obj.id])}
                        title="Majukan"
                        className="rounded p-1 text-slate-400 hover:bg-slate-200/60 hover:text-slate-700"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onZOrder('sendBackward', [obj.id])}
                        title="Mundurkan"
                        className="rounded p-1 text-slate-400 hover:bg-slate-200/60 hover:text-slate-700"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleVisibility(obj.id)}
                        title={obj.visible ? 'Sembunyikan' : 'Tampilkan'}
                        className="rounded p-1 text-slate-400 hover:bg-slate-200/60 hover:text-slate-700"
                      >
                        {obj.visible ? (
                          <Eye className="h-3.5 w-3.5" />
                        ) : (
                          <EyeOff className="h-3.5 w-3.5 text-slate-300" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleLock(obj.id)}
                        title={obj.locked ? 'Buka Kunci' : 'Kunci Objek'}
                        className="rounded p-1 text-slate-400 hover:bg-slate-200/60 hover:text-slate-700"
                      >
                        {obj.locked ? (
                          <Lock className="h-3.5 w-3.5 text-amber-600" />
                        ) : (
                          <Unlock className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </aside>
  );
};
