import { VectorDocument } from './types';

export interface HistoryEntry {
  document: VectorDocument;
  label: string;
  timestamp: number;
}

/**
 * Manajer Riwayat (Undo / Redo) berbasis tumpukan snapshot dokumen yang aman & imutabel.
 * Dapat digunakan baik di dalam hook React maupun diuji langsung pada level unit test.
 */
export class HistoryManager {
  private past: HistoryEntry[] = [];
  private present: HistoryEntry;
  private future: HistoryEntry[] = [];
  private readonly maxEntries: number;

  constructor(initialDocument: VectorDocument, maxEntries = 80) {
    this.maxEntries = Math.max(5, maxEntries);
    this.present = {
      document: structuredCloneSafe(initialDocument),
      label: 'Dokumen Awal',
      timestamp: Date.now(),
    };
  }

  /** Mengembalikan dokumen aktif saat ini */
  getCurrent(): VectorDocument {
    return this.present.document;
  }

  /** Mengembalikan label aksi saat ini */
  getCurrentLabel(): string {
    return this.present.label;
  }

  canUndo(): boolean {
    return this.past.length > 0;
  }

  canRedo(): boolean {
    return this.future.length > 0;
  }

  getUndoLabel(): string | null {
    return this.past.length > 0 ? this.present.label : null;
  }

  getRedoLabel(): string | null {
    return this.future.length > 0 ? this.future[0].label : null;
  }

  getCounts(): { undoCount: number; redoCount: number } {
    return {
      undoCount: this.past.length,
      redoCount: this.future.length,
    };
  }

  /**
   * Mencatat keadaan dokumen baru ke dalam riwayat dan menghapus cabang redo.
   */
  push(nextDocument: VectorDocument, label: string): VectorDocument {
    this.past.push(this.present);
    if (this.past.length > this.maxEntries) {
      this.past.shift();
    }
    this.present = {
      document: structuredCloneSafe(nextDocument),
      label,
      timestamp: Date.now(),
    };
    this.future = [];
    return this.present.document;
  }

  /**
   * Mengembalikan dokumen ke keadaan sebelumnya.
   */
  undo(): VectorDocument | null {
    if (!this.canUndo()) return null;
    const previous = this.past.pop()!;
    this.future.unshift(this.present);
    this.present = previous;
    return structuredCloneSafe(this.present.document);
  }

  /**
   * Mengulangi aksi yang sebelumnya di-undo.
   */
  redo(): VectorDocument | null {
    if (!this.canRedo()) return null;
    const next = this.future.shift()!;
    this.past.push(this.present);
    this.present = next;
    return structuredCloneSafe(this.present.document);
  }

  /**
   * Mengatur ulang riwayat dengan dokumen baru (misalnya saat Buka File / Dokumen Baru).
   */
  reset(newDocument: VectorDocument, label = 'Dokumen Baru'): void {
    this.past = [];
    this.future = [];
    this.present = {
      document: structuredCloneSafe(newDocument),
      label,
      timestamp: Date.now(),
    };
  }
}

/**
 * Utilitas kloning mendalam yang bekerja konsisten di Browser maupun Node.js.
 */
export function structuredCloneSafe<T>(data: T): T {
  if (typeof globalThis.structuredClone === 'function') {
    return globalThis.structuredClone(data);
  }
  return JSON.parse(JSON.stringify(data)) as T;
}
