import React from 'react';
import { X } from 'lucide-react';

interface ScopeInfoModalProps {
  open: boolean;
  onClose: () => void;
}

/**
 * Dialog informasi cakupan fitur inti, pintasan keyboard, dan batasan rilis.
 */
export const ScopeInfoModal: React.FC<ScopeInfoModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="scope-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-xl border border-slate-200 bg-white shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <h2 id="scope-modal-title" className="text-sm font-bold text-slate-900">
            Cakupan Fitur &amp; Pintasan VektorStudio
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[75vh] space-y-5 overflow-y-auto p-5 text-xs text-slate-700">
          <section>
            <h3 className="mb-2 font-semibold text-slate-900">
              Pintasan Keyboard Utama
            </h3>
            <div className="grid grid-cols-2 gap-x-6 gap-y-1.5 text-slate-600">
              <div className="flex justify-between">
                <span>Alat Pilih / Persegi / Elips</span>
                <span className="font-mono-num font-semibold text-slate-800">V / R / E</span>
              </div>
              <div className="flex justify-between">
                <span>Garis / Poligon / Pena / Teks</span>
                <span className="font-mono-num font-semibold text-slate-800">L / Y / P / T</span>
              </div>
              <div className="flex justify-between">
                <span>Urungkan / Ulangi</span>
                <span className="font-mono-num font-semibold text-slate-800">Ctrl+Z / Ctrl+Y</span>
              </div>
              <div className="flex justify-between">
                <span>Kelompokkan / Pisah Grup</span>
                <span className="font-mono-num font-semibold text-slate-800">Ctrl+G / Ctrl+U</span>
              </div>
              <div className="flex justify-between">
                <span>Salin / Tempel / Duplikat</span>
                <span className="font-mono-num font-semibold text-slate-800">Ctrl+C / V / D</span>
              </div>
              <div className="flex justify-between">
                <span>Geser Kanvas Sementara</span>
                <span className="font-mono-num font-semibold text-slate-800">Spasi + Seret</span>
              </div>
              <div className="flex justify-between">
                <span>Naik / Turun Urutan Objek</span>
                <span className="font-mono-num font-semibold text-slate-800">Ctrl+] / Ctrl+[</span>
              </div>
              <div className="flex justify-between">
                <span>Geser Halus (1px / 10px)</span>
                <span className="font-mono-num font-semibold text-slate-800">Panah / Shift+Panah</span>
              </div>
            </div>
          </section>

          <section className="border-t border-slate-200 pt-4">
            <h3 className="mb-1.5 font-semibold text-slate-900">
              Batasan Rilis (Tidak Termasuk)
            </h3>
            <p className="mb-2 text-slate-600 leading-relaxed">
              Rilis ini berfokus pada fondasi editor vektor yang stabil dan akurat. Fitur
              CorelDraw lanjutan berikut sengaja tidak disertakan:
            </p>
            <ul className="list-disc space-y-1 pl-4 text-slate-600">
              <li>
                Format berkas biner propietari <code className="font-mono-num">.CDR</code>{' '}
                (menggunakan standar terbuka SVG untuk impor/ekspor vektor dan PNG untuk raster).
              </li>
              <li>
                Efek lanjutan seperti <em>Mesh Fill</em>, <em>Blend</em>, <em>Extrude</em>,{' '}
                <em>PowerClip</em>, atau <em>Drop Shadow</em> non-destruktif.
              </li>
              <li>
                Pengolahan citra bitmap/raster dan filter piksel (blur, sharpen, penelusuran
                otomatis bitmap ke vektor).
              </li>
              <li>
                Operasi Boolean path kompleks (Weld/Trim/Intersect) dan manajemen warna CMYK
                khusus cetak offset.
              </li>
            </ul>
          </section>
        </div>

        <div className="flex justify-end border-t border-slate-200 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md bg-slate-900 px-4 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
          >
            Mengerti
          </button>
        </div>
      </div>
    </div>
  );
};
