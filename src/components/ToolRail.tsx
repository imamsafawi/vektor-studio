import React from 'react';
import {
  Circle,
  Hand,
  Hexagon,
  Minus,
  MousePointer2,
  PenTool,
  Square,
  Type,
} from 'lucide-react';
import { ToolType } from '../core/types';

interface ToolRailProps {
  activeTool: ToolType;
  onSelectTool: (tool: ToolType) => void;
}

interface ToolItem {
  id: ToolType;
  label: string;
  shortcut: string;
  icon: React.ComponentType<{ className?: string }>;
}

const TOOLS: ToolItem[] = [
  { id: 'select', label: 'Pilih & Transformasi', shortcut: 'V', icon: MousePointer2 },
  { id: 'rect', label: 'Persegi / Kotak', shortcut: 'R', icon: Square },
  { id: 'ellipse', label: 'Elips / Lingkaran', shortcut: 'E', icon: Circle },
  { id: 'line', label: 'Garis Lurus', shortcut: 'L', icon: Minus },
  { id: 'polygon', label: 'Poligon & Bintang', shortcut: 'Y', icon: Hexagon },
  { id: 'pen', label: 'Pena / Kurva Bezier', shortcut: 'P', icon: PenTool },
  { id: 'text', label: 'Alat Teks', shortcut: 'T', icon: Type },
  { id: 'pan', label: 'Geser Kanvas', shortcut: 'H', icon: Hand },
];

/**
 * Bilah alat vertikal sebelah kiri bergaya CorelDraw.
 */
export const ToolRail: React.FC<ToolRailProps> = ({ activeTool, onSelectTool }) => {
  return (
    <aside
      aria-label="Bilah Alat Vektor"
      className="flex w-13 shrink-0 flex-col items-center gap-1 border-r border-slate-200 bg-white py-2.5"
    >
      {TOOLS.map((tool) => {
        const Icon = tool.icon;
        const isActive = activeTool === tool.id;
        return (
          <button
            key={tool.id}
            type="button"
            onClick={() => onSelectTool(tool.id)}
            title={`${tool.label} (${tool.shortcut})`}
            aria-label={tool.label}
            aria-pressed={isActive}
            className={`group relative flex h-10 w-10 items-center justify-center rounded-lg transition-colors ${
              isActive
                ? 'bg-sky-50 text-sky-700 ring-1 ring-sky-200'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <Icon className="h-[18px] w-[18px]" />
            <span className="pointer-events-none absolute right-1 bottom-0.5 text-[9px] font-semibold text-slate-400">
              {tool.shortcut}
            </span>
          </button>
        );
      })}
    </aside>
  );
};
