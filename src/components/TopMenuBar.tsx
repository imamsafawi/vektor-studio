import React, { useRef } from 'react';
import {
  Download,
  FilePlus2,
  FolderOpen,
  Group,
  ImageDown,
  Info,
  Maximize2,
  Redo2,
  Undo2,
  Ungroup,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

interface TopMenuBarProps {
  title: string;
  onTitleChange: (title: string) => void;
  canUndo: boolean;
  canRedo: boolean;
  undoLabel: string | null;
  redoLabel: string | null;
  canGroup: boolean;
  canUngroup: boolean;
  zoom: number;
  pngScale: number;
  onPngScaleChange: (scale: number) => void;
  onNewDocument: () => void;
  onImportSVG: (svgContent: string) => void;
  onExportSVG: () => void;
  onExportPNG: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onGroup: () => void;
  onUngroup: () => void;
  onZoomStep: (delta: number) => void;
  onFitToScreen: () => void;
  onOpenScopeInfo: () => void;
}

/**
 * Bilah menu dan aksi utama di bagian atas ruang kerja editor vektor.
 */
export const TopMenuBar: React.FC<TopMenuBarProps> = ({
  title,
  onTitleChange,
  canUndo,
  canRedo,
  undoLabel,
  redoLabel,
  canGroup,
  canUngroup,
  zoom,
  pngScale,
  onPngScaleChange,
  onNewDocument,
  onImportSVG,
  onExportSVG,
  onExportPNG,
  onUndo,
  onRedo,
  onGroup,
  onUngroup,
  onZoomStep,
  onFitToScreen,
  onOpenScopeInfo,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onImportSVG(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <header className="flex h-12 shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4">
      {/* Zona Kiri: Identitas & Nama Dokumen */}
      <div className="flex min-w-0 items-center gap-3">
        <div className="flex items-center gap-2 whitespace-nowrap shrink-0">
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className="text-sky-600"
          >
            <path
              d="M4 18L12 4L20 18H4Z"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <circle cx="12" cy="14" r="2.2" fill="currentColor" />
          </svg>
          <span className="text-base font-bold tracking-tight text-slate-900">
            VektorStudio
          </span>
        </div>

        <span className="h-4 w-px bg-slate-200" aria-hidden="true" />

        <input
          type="text"
          value={title}
          onChange={(e) => onTitleChange(e.target.value)}
          aria-label="Judul Dokumen"
          className="w-48 truncate rounded px-2 py-1 text-sm font-medium text-slate-700 hover:bg-slate-50 focus:bg-slate-50 focus:ring-1 focus:ring-sky-500 focus:outline-none"
        />
      </div>

      {/* Zona Tengah: Operasi Berkas, Riwayat & Pengelompokan */}
      <div className="flex items-center gap-1 overflow-x-auto">
        <button
          type="button"
          onClick={onNewDocument}
          title="Dokumen Baru"
          className="flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0 transition-colors"
        >
          <FilePlus2 className="h-4 w-4 text-slate-500" />
          <span>Baru</span>
        </button>

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          title="Impor Berkas SVG"
          className="flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0 transition-colors"
        >
          <FolderOpen className="h-4 w-4 text-slate-500" />
          <span>Impor SVG</span>
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".svg,image/svg+xml"
          onChange={handleFileChange}
          className="hidden"
        />

        <span className="mx-1 h-4 w-px bg-slate-200" aria-hidden="true" />

        <button
          type="button"
          onClick={onUndo}
          disabled={!canUndo}
          title={undoLabel ? `Urungkan: ${undoLabel} (Ctrl+Z)` : 'Urungkan (Ctrl+Z)'}
          className="flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:pointer-events-none whitespace-nowrap shrink-0 transition-colors"
        >
          <Undo2 className="h-4 w-4" />
          <span className="hidden xl:inline">Urungkan</span>
        </button>

        <button
          type="button"
          onClick={onRedo}
          disabled={!canRedo}
          title={redoLabel ? `Ulangi: ${redoLabel} (Ctrl+Y)` : 'Ulangi (Ctrl+Y)'}
          className="flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:pointer-events-none whitespace-nowrap shrink-0 transition-colors"
        >
          <Redo2 className="h-4 w-4" />
          <span className="hidden xl:inline">Ulangi</span>
        </button>

        <span className="mx-1 h-4 w-px bg-slate-200" aria-hidden="true" />

        <button
          type="button"
          onClick={onGroup}
          disabled={!canGroup}
          title="Kelompokkan Objek Terpilih (Ctrl+G)"
          className="flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:pointer-events-none whitespace-nowrap shrink-0 transition-colors"
        >
          <Group className="h-4 w-4" />
          <span className="hidden lg:inline">Grup</span>
        </button>

        <button
          type="button"
          onClick={onUngroup}
          disabled={!canUngroup}
          title="Pisahkan Grup (Ctrl+U)"
          className="flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:pointer-events-none whitespace-nowrap shrink-0 transition-colors"
        >
          <Ungroup className="h-4 w-4" />
          <span className="hidden lg:inline">Pisah Grup</span>
        </button>

        <span className="mx-1 h-4 w-px bg-slate-200" aria-hidden="true" />

        {/* Kontrol Zoom */}
        <div className="flex items-center rounded-md border border-slate-200 bg-slate-50 p-0.5">
          <button
            type="button"
            onClick={() => onZoomStep(-0.15)}
            title="Perkecil (Ctrl+-)"
            className="rounded p-1 text-slate-600 hover:bg-white hover:text-slate-900"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <span className="min-w-[46px] text-center text-xs font-medium text-slate-700 font-mono-num">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => onZoomStep(0.15)}
            title="Perbesar (Ctrl+=)"
            className="rounded p-1 text-slate-600 hover:bg-white hover:text-slate-900"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onFitToScreen}
            title="Sesuaikan Layar (Ctrl+0)"
            className="rounded p-1 text-slate-600 hover:bg-white hover:text-slate-900"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Zona Kanan: Ekspor & Cakupan Rilis */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenScopeInfo}
          title="Informasi Cakupan & Pintasan"
          className="flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap shrink-0 transition-colors"
        >
          <Info className="h-3.5 w-3.5" />
          <span className="hidden md:inline">Cakupan</span>
        </button>

        <button
          type="button"
          onClick={onExportSVG}
          title="Ekspor sebagai file vektor SVG"
          className="flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0 transition-colors"
        >
          <Download className="h-3.5 w-3.5 text-slate-600" />
          <span>Ekspor SVG</span>
        </button>

        <div className="flex items-center rounded-md bg-sky-600 text-white shadow-xs">
          <button
            type="button"
            onClick={onExportPNG}
            title="Ekspor sebagai gambar raster PNG"
            className="flex items-center gap-1.5 rounded-l-md px-3 py-1.5 text-xs font-semibold hover:bg-sky-700 whitespace-nowrap shrink-0 transition-colors"
          >
            <ImageDown className="h-3.5 w-3.5" />
            <span>Ekspor PNG</span>
          </button>
          <select
            aria-label="Skala Ekspor PNG"
            value={pngScale}
            onChange={(e) => onPngScaleChange(Number(e.target.value))}
            className="rounded-r-md border-l border-sky-500 bg-sky-600 py-1.5 pr-1.5 pl-1 text-[11px] font-medium text-white hover:bg-sky-700 focus:outline-none"
          >
            <option value={1}>1x</option>
            <option value={2}>2x</option>
            <option value={3}>3x</option>
          </select>
        </div>
      </div>
    </header>
  );
};
