import { useEffect } from 'react';
import { ToolType, ZOrderAction } from '../core/types';

export interface KeyboardShortcutHandlers {
  disabled: boolean;
  onSelectTool: (tool: ToolType) => void;
  onUndo: () => void;
  onRedo: () => void;
  onDelete: () => void;
  onDuplicate: () => void;
  onCopy: () => void;
  onPaste: () => void;
  onGroup: () => void;
  onUngroup: () => void;
  onSelectAll: () => void;
  onNudge: (dx: number, dy: number) => void;
  onZOrder: (action: ZOrderAction) => void;
  onFinishOrCancelPen: () => void;
  onZoomStep: (delta: number) => void;
  onResetView: () => void;
  onSpacePanChange: (active: boolean) => void;
}

/**
 * Hook penanganan input keyboard global untuk pintasan editor vektor
 * (alat, undo/redo, clipboard, grup, nudge panah, zoom, dan pan sementara).
 */
export function useCanvasKeyboardShortcuts(handlers: KeyboardShortcutHandlers): void {
  useEffect(() => {
    const isInputFocused = (target: EventTarget | null): boolean => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName.toLowerCase();
      return (
        tag === 'input' ||
        tag === 'textarea' ||
        tag === 'select' ||
        target.isContentEditable
      );
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (handlers.disabled || isInputFocused(e.target)) return;

      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();

      if (e.code === 'Space') {
        e.preventDefault();
        handlers.onSpacePanChange(true);
        return;
      }

      if (mod) {
        if (key === 'z' && !e.shiftKey) {
          e.preventDefault();
          handlers.onUndo();
          return;
        }
        if ((key === 'z' && e.shiftKey) || key === 'y') {
          e.preventDefault();
          handlers.onRedo();
          return;
        }
        if (key === 'd') {
          e.preventDefault();
          handlers.onDuplicate();
          return;
        }
        if (key === 'c') {
          e.preventDefault();
          handlers.onCopy();
          return;
        }
        if (key === 'v') {
          e.preventDefault();
          handlers.onPaste();
          return;
        }
        if (key === 'g' && !e.shiftKey) {
          e.preventDefault();
          handlers.onGroup();
          return;
        }
        if ((key === 'g' && e.shiftKey) || key === 'u') {
          e.preventDefault();
          handlers.onUngroup();
          return;
        }
        if (key === 'a') {
          e.preventDefault();
          handlers.onSelectAll();
          return;
        }
        if (key === ']') {
          e.preventDefault();
          handlers.onZOrder(e.shiftKey ? 'bringToFront' : 'bringForward');
          return;
        }
        if (key === '[') {
          e.preventDefault();
          handlers.onZOrder(e.shiftKey ? 'sendToBack' : 'sendBackward');
          return;
        }
        if (key === '=' || key === '+') {
          e.preventDefault();
          handlers.onZoomStep(0.15);
          return;
        }
        if (key === '-') {
          e.preventDefault();
          handlers.onZoomStep(-0.15);
          return;
        }
        if (key === '0') {
          e.preventDefault();
          handlers.onResetView();
          return;
        }
        return;
      }

      // Pintasan satu tombol tanpa modifier
      switch (key) {
        case 'v':
          handlers.onSelectTool('select');
          break;
        case 'r':
          handlers.onSelectTool('rect');
          break;
        case 'e':
          handlers.onSelectTool('ellipse');
          break;
        case 'l':
          handlers.onSelectTool('line');
          break;
        case 'y':
          handlers.onSelectTool('polygon');
          break;
        case 't':
          handlers.onSelectTool('text');
          break;
        case 'p':
          handlers.onSelectTool('pen');
          break;
        case 'h':
          handlers.onSelectTool('pan');
          break;
        case 'delete':
        case 'backspace':
          e.preventDefault();
          handlers.onDelete();
          break;
        case 'enter':
        case 'escape':
          handlers.onFinishOrCancelPen();
          break;
        case 'arrowup':
          e.preventDefault();
          handlers.onNudge(0, e.shiftKey ? -10 : -1);
          break;
        case 'arrowdown':
          e.preventDefault();
          handlers.onNudge(0, e.shiftKey ? 10 : 1);
          break;
        case 'arrowleft':
          e.preventDefault();
          handlers.onNudge(e.shiftKey ? -10 : -1, 0);
          break;
        case 'arrowright':
          e.preventDefault();
          handlers.onNudge(e.shiftKey ? 10 : 1, 0);
          break;
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        handlers.onSpacePanChange(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [handlers]);
}
