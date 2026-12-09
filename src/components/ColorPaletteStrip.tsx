import React, { useState } from 'react';

interface ColorPaletteStripProps {
  disabled: boolean;
  onApplyColor: (target: 'fill' | 'stroke', color: string) => void;
}

const SWATCHES = [
  '#0F172A',
  '#334155',
  '#64748B',
  '#CBD5E1',
  '#FFFFFF',
  '#DC2626',
  '#EA580C',
  '#D97706',
  '#FACC15',
  '#16A34A',
  '#0D9488',
  '#0284C7',
  '#38BDF8',
  '#2563EB',
  '#4F46E5',
  '#9333EA',
  '#DB2777',
  '#FDE68A',
  '#A7F3D0',
  '#E0F2FE',
];

/**
 * Strip palet warna cepat bergaya CorelDraw:
 * Klik kiri menerapkan ke target aktif (Isi/Garis), klik kanan langsung menerapkan Garis Tepi.
 */
export const ColorPaletteStrip: React.FC<ColorPaletteStripProps> = ({
  disabled,
  onApplyColor,
}) => {
  const [target, setTarget] = useState<'fill' | 'stroke'>('fill');

  return (
    <div className="flex h-9 shrink-0 items-center justify-between gap-3 border-t border-slate-200 bg-white px-4">
      <div className="flex items-center gap-2">
        <div className="flex rounded border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-medium">
          <button
            type="button"
            onClick={() => setTarget('fill')}
            className={`rounded px-2 py-0.5 ${
              target === 'fill'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            Isi
          </button>
          <button
            type="button"
            onClick={() => setTarget('stroke')}
            className={`rounded px-2 py-0.5 ${
              target === 'stroke'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            Garis
          </button>
        </div>

        <div className="flex items-center gap-1 overflow-x-auto py-1">
          {/* Swatch Tanpa Warna */}
          <button
            type="button"
            disabled={disabled}
            onClick={() => onApplyColor(target, 'none')}
            onContextMenu={(e) => {
              e.preventDefault();
              if (!disabled) onApplyColor('stroke', 'none');
            }}
            title="Tanpa Warna (Klik Kanan = Tanpa Garis)"
            className="relative flex h-5 w-5 shrink-0 items-center justify-center rounded border border-slate-300 bg-white text-[11px] font-bold text-rose-600 hover:scale-110 disabled:opacity-40 transition-transform"
          >
            ×
          </button>

          {SWATCHES.map((color) => (
            <button
              key={color}
              type="button"
              disabled={disabled}
              onClick={() => onApplyColor(target, color)}
              onContextMenu={(e) => {
                e.preventDefault();
                if (!disabled) onApplyColor('stroke', color);
              }}
              title={`${color} (Klik Kiri: ${target === 'fill' ? 'Isi' : 'Garis'} · Klik Kanan: Garis Tepi)`}
              style={{ backgroundColor: color }}
              className="h-5 w-5 shrink-0 rounded border border-slate-300/80 hover:scale-110 disabled:opacity-40 transition-transform"
            />
          ))}
        </div>
      </div>

      <span className="hidden text-[11px] text-slate-400 lg:inline whitespace-nowrap">
        Klik kiri: {target === 'fill' ? 'Isi' : 'Garis'} · Klik kanan: Garis Tepi
      </span>
    </div>
  );
};
