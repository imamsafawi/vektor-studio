/**
 * Model Data Inti untuk Editor Grafis Vektor (VektorStudio).
 * Seluruh tipe data di file ini independen dari UI/DOM agar mudah diuji secara terpisah.
 */

export type ToolType =
  | 'select'
  | 'rect'
  | 'ellipse'
  | 'line'
  | 'polygon'
  | 'text'
  | 'pen'
  | 'pan';

export type StrokeDashStyle = 'solid' | 'dashed' | 'dotted';

export interface Point {
  x: number;
  y: number;
}

export interface PathPoint {
  x: number;
  y: number;
  /** Titik kontrol Bezier masuk (koordinat absolut dokumen) */
  handleIn?: Point;
  /** Titik kontrol Bezier keluar (koordinat absolut dokumen) */
  handleOut?: Point;
}

export interface BoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
  cx: number;
  cy: number;
}

export interface ObjectStyle {
  /** Warna isi dalam format hex/rgb atau 'none' untuk transparan */
  fill: string;
  /** Opasitas isi (0 - 1) */
  fillOpacity: number;
  /** Warna garis tepi dalam format hex/rgb atau 'none' tanpa garis */
  stroke: string;
  /** Ketebalan garis tepi dalam piksel */
  strokeWidth: number;
  /** Pola garis tepi */
  strokeDash: StrokeDashStyle;
  /** Opasitas keseluruhan objek (0 - 1) */
  opacity: number;
}

export interface BaseVectorObject {
  id: string;
  name: string;
  rotation: number; // dalam derajat (-180..180 atau 0..360)
  visible: boolean;
  locked: boolean;
  style: ObjectStyle;
}

export interface RectObject extends BaseVectorObject {
  type: 'rect';
  x: number;
  y: number;
  width: number;
  height: number;
  cornerRadius: number;
}

export interface EllipseObject extends BaseVectorObject {
  type: 'ellipse';
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface LineObject extends BaseVectorObject {
  type: 'line';
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface PolygonObject extends BaseVectorObject {
  type: 'polygon';
  x: number;
  y: number;
  width: number;
  height: number;
  sides: number;
  isStar: boolean;
  innerRatio: number; // rasio radius dalam untuk bintang (0.2 - 0.9)
}

export interface PathObject extends BaseVectorObject {
  type: 'path';
  points: PathPoint[];
  closed: boolean;
}

export interface TextObject extends BaseVectorObject {
  type: 'text';
  x: number;
  y: number;
  width: number;
  height: number;
  text: string;
  fontSize: number;
  fontFamily: string;
  fontWeight: 'normal' | 'bold';
  fontStyle: 'normal' | 'italic';
  textAlign: 'left' | 'center' | 'right';
}

export interface GroupObject extends BaseVectorObject {
  type: 'group';
  children: VectorObject[];
}

export type VectorObject =
  | RectObject
  | EllipseObject
  | LineObject
  | PolygonObject
  | PathObject
  | TextObject
  | GroupObject;

export type CanvasUnit = 'px' | 'mm';

export interface CanvasSettings {
  width: number;
  height: number;
  backgroundColor: string;
  showGrid: boolean;
  gridSize: number;
  snapToGrid: boolean;
  unit: CanvasUnit;
}

export interface VectorDocument {
  id: string;
  title: string;
  canvas: CanvasSettings;
  objects: VectorObject[];
}

export type ZOrderAction =
  | 'bringToFront'
  | 'sendToBack'
  | 'bringForward'
  | 'sendBackward';

export type AlignAction =
  | 'left'
  | 'centerH'
  | 'right'
  | 'top'
  | 'centerV'
  | 'bottom';

export type ResizeHandle =
  | 'nw'
  | 'n'
  | 'ne'
  | 'e'
  | 'se'
  | 's'
  | 'sw'
  | 'w';

export const DEFAULT_STYLE: ObjectStyle = {
  fill: '#38BDF8',
  fillOpacity: 1,
  stroke: '#0F172A',
  strokeWidth: 2,
  strokeDash: 'solid',
  opacity: 1,
};

export const DEFAULT_CANVAS: CanvasSettings = {
  width: 1000,
  height: 700,
  backgroundColor: '#FFFFFF',
  showGrid: true,
  gridSize: 20,
  snapToGrid: false,
  unit: 'px',
};
