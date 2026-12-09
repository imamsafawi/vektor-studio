import React from 'react';
import { Point, ToolType } from '../core/types';

interface StatusBarProps {
  cursor: Point;
  activeTool: ToolType;
  selectedCount: number;
  penPointsCount: number;
  canvasSize: { width: number; height: number; unit: string };
}

function getToolHint(tool: ToolType, penPointsCount: number): string {
  switch (tool) {
    case 'select':
      return 'Klik untuk memilih · Seret area kosong untuk seleksi kotak · Ganda klik teks untuk mengedit';
    case 'rect':
      return 'Seret untuk membuat persegi · Tahan Shift untuk bujur sangkar 1:1';
    case 'ellipse':
      return 'Seret untuk membuat elips · Tahan Shift untuk lingkaran sempurna';
    case 'line':
      return 'Seret untuk membuat garis · Tahan Shift untuk sudut kelipatan 45°';
    case 'polygon':
      return 'Seret untuk membuat poligon/bintang · Atur jumlah sisi di panel kanan';
    case 'pen':
      return penPointsCount > 0
        ? `Titik aktif: ${penPointsCount} · Klik titik awal untuk menutup, atau tekan Enter/Klik Ganda untuk selesai`
        : 'Klik untuk titik sudut · Seret saat klik untuk kurva Bezier · Enter untuk selesai';
    case 'text':
      return 'Klik di kanvas untuk menambahkan objek teks baru';
    case 'pan':
      return 'Seret kanvas untuk menggeser tampilan · Gunakan Ctrl+Scroll untuk zoom';
  }
}

/**
 * Bilah status informasi koordinat kursor, panduan alat aktif, dan ukuran kanvas.
 */
export const StatusBar: React.FC<StatusBarProps> = ({
  cursor,
  activeTool,
  selectedCount,
  penPointsCount,
  canvasSize,
}) => {
  return (
    <footer className="flex h-7 shrink-0 items-center justify-between gap-4 border-t border-slate-200 bg-slate-50 px-4 text-[11px] text-slate-600">
      <div className="flex min-w-0 items-center gap-3">
        <span className="shrink-0 font-medium text-slate-700 font-mono-num">
          X: {Math.round(cursor.x)} · Y: {Math.round(cursor.y)} {canvasSize.unit}
        </span>
        <span className="h-3 w-px bg-slate-300" aria-hidden="true" />
        <span className="truncate text-slate-500">
          {getToolHint(activeTool, penPointsCount)}
        </span>
      </div>

      <div className="flex shrink-0 items-center gap-3 text-slate-500">
        <span>
          {selectedCount > 0 ? `${selectedCount} objek dipilih` : 'Tidak ada seleksi'}
        </span>
        <span aria-hidden="true">·</span>
        <span className="font-mono-num">
          Kanvas {canvasSize.width} × {canvasSize.height} {canvasSize.unit}
        </span>
      </div>
    </footer>
  );
};
