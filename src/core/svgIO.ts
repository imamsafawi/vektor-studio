import {
  buildSvgPathData,
  generateId,
  getObjectBounds,
  getPolygonVertices,
} from './geometry';
import {
  DEFAULT_CANVAS,
  DEFAULT_STYLE,
  GroupObject,
  ObjectStyle,
  PathObject,
  PathPoint,
  StrokeDashStyle,
  VectorDocument,
  VectorObject,
} from './types';

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function unescapeXml(str: string): string {
  return str
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

function dashArrayAttr(dash: StrokeDashStyle, strokeWidth: number): string {
  const sw = Math.max(1, strokeWidth);
  if (dash === 'dashed') return `${sw * 4} ${sw * 2.5}`;
  if (dash === 'dotted') return `${sw} ${sw * 2}`;
  return '';
}

function styleToSvgAttributes(style: ObjectStyle): string {
  const attrs: string[] = [
    `fill="${escapeXml(style.fill)}"`,
    `fill-opacity="${style.fillOpacity}"`,
    `stroke="${escapeXml(style.stroke)}"`,
    `stroke-width="${style.strokeWidth}"`,
    `opacity="${style.opacity}"`,
  ];
  const dash = dashArrayAttr(style.strokeDash, style.strokeWidth);
  if (dash) {
    attrs.push(`stroke-dasharray="${dash}"`);
    if (style.strokeDash === 'dotted') {
      attrs.push(`stroke-linecap="round"`);
    }
  }
  return attrs.join(' ');
}

function renderObjectToSvgString(obj: VectorObject, indent = '  '): string {
  if (!obj.visible) return '';

  const bounds = getObjectBounds(obj);
  const transformAttr = obj.rotation
    ? ` transform="rotate(${obj.rotation} ${bounds.cx.toFixed(2)} ${bounds.cy.toFixed(2)})"`
    : '';
  const nameAttr = ` data-name="${escapeXml(obj.name)}"`;

  switch (obj.type) {
    case 'rect': {
      const rxAttr = obj.cornerRadius > 0 ? ` rx="${obj.cornerRadius}" ry="${obj.cornerRadius}"` : '';
      return `${indent}<rect id="${escapeXml(obj.id)}"${nameAttr} x="${obj.x.toFixed(2)}" y="${obj.y.toFixed(2)}" width="${obj.width.toFixed(2)}" height="${obj.height.toFixed(2)}"${rxAttr} ${styleToSvgAttributes(obj.style)}${transformAttr} />`;
    }
    case 'ellipse': {
      const cx = obj.x + obj.width / 2;
      const cy = obj.y + obj.height / 2;
      const rx = obj.width / 2;
      const ry = obj.height / 2;
      return `${indent}<ellipse id="${escapeXml(obj.id)}"${nameAttr} cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" rx="${rx.toFixed(2)}" ry="${ry.toFixed(2)}" ${styleToSvgAttributes(obj.style)}${transformAttr} />`;
    }
    case 'line': {
      return `${indent}<line id="${escapeXml(obj.id)}"${nameAttr} x1="${obj.x1.toFixed(2)}" y1="${obj.y1.toFixed(2)}" x2="${obj.x2.toFixed(2)}" y2="${obj.y2.toFixed(2)}" ${styleToSvgAttributes(obj.style)}${transformAttr} />`;
    }
    case 'polygon': {
      const pts = getPolygonVertices(obj)
        .map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`)
        .join(' ');
      return `${indent}<polygon id="${escapeXml(obj.id)}"${nameAttr} data-sides="${obj.sides}" data-star="${obj.isStar}" data-inner="${obj.innerRatio}" points="${pts}" ${styleToSvgAttributes(obj.style)}${transformAttr} />`;
    }
    case 'path': {
      const d = buildSvgPathData(obj);
      return `${indent}<path id="${escapeXml(obj.id)}"${nameAttr} d="${d}" stroke-linecap="round" stroke-linejoin="round" ${styleToSvgAttributes(obj.style)}${transformAttr} />`;
    }
    case 'text': {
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
      const baseY = obj.y + obj.fontSize;
      return `${indent}<text id="${escapeXml(obj.id)}"${nameAttr} x="${anchorX.toFixed(2)}" y="${baseY.toFixed(2)}" font-family="${escapeXml(obj.fontFamily)}" font-size="${obj.fontSize}" font-weight="${obj.fontWeight}" font-style="${obj.fontStyle}" text-anchor="${anchor}" ${styleToSvgAttributes(obj.style)}${transformAttr}>${escapeXml(obj.text)}</text>`;
    }
    case 'group': {
      const childrenStr = obj.children
        .map((c) => renderObjectToSvgString(c, indent + '  '))
        .filter(Boolean)
        .join('\n');
      return `${indent}<g id="${escapeXml(obj.id)}"${nameAttr} opacity="${obj.style.opacity}"${transformAttr}>\n${childrenStr}\n${indent}</g>`;
    }
  }
}

/**
 * Mengekspor seluruh dokumen vektor ke dalam string XML SVG standar.
 */
export function exportDocumentToSVG(doc: VectorDocument): string {
  const { width, height, backgroundColor } = doc.canvas;
  const body = doc.objects
    .map((obj) => renderObjectToSvgString(obj, '  '))
    .filter(Boolean)
    .join('\n');

  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
    `  <title>${escapeXml(doc.title)}</title>`,
    `  <rect data-canvas-bg="true" x="0" y="0" width="${width}" height="${height}" fill="${escapeXml(backgroundColor)}" />`,
    body,
    `</svg>`,
  ]
    .filter(Boolean)
    .join('\n');
}

/**
 * Mengekspor dokumen vektor menjadi gambar raster PNG melalui HTML5 Canvas (khusus browser).
 */
export async function exportDocumentToPNG(
  doc: VectorDocument,
  scale = 2
): Promise<Blob> {
  const svgString = exportDocumentToSVG(doc);
  const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () =>
        reject(new Error('Gagal merender SVG ke gambar raster PNG.'));
      image.src = url;
    });

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(doc.canvas.width * scale);
    canvas.height = Math.round(doc.canvas.height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Konteks kanvas 2D tidak tersedia.');
    }
    ctx.scale(scale, scale);
    ctx.drawImage(img, 0, 0, doc.canvas.width, doc.canvas.height);

    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Gagal mengonversi kanvas ke format PNG.'));
      }, 'image/png');
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}

// ============================================================================
// Parser Impor SVG Sederhana (Independen DOM, berjalan di Browser & Node.js)
// ============================================================================

interface XmlNode {
  tag: string;
  attrs: Record<string, string>;
  text: string;
  children: XmlNode[];
}

function parseAttributes(attrText: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const regex = /([a-zA-Z_:][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(attrText)) !== null) {
    attrs[match[1]] = unescapeXml(match[2] ?? match[3] ?? '');
  }
  return attrs;
}

function parseXmlNodes(xml: string): XmlNode[] {
  const cleaned = xml
    .replace(/<\?[\s\S]*?\?>/g, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<!DOCTYPE[\s\S]*?>/gi, '');

  const root: XmlNode = { tag: '__root__', attrs: {}, text: '', children: [] };
  const stack: XmlNode[] = [root];

  const tokenRegex = /<\/?([a-zA-Z_:][\w:.-]*)([^>]*?)(\/?)>|([^<]+)/g;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(cleaned)) !== null) {
    if (match[4] !== undefined) {
      const current = stack[stack.length - 1];
      if (current) {
        current.text += unescapeXml(match[4]);
      }
      continue;
    }

    const fullToken = match[0];
    const tag = match[1].toLowerCase();
    const attrPart = match[2] || '';
    const selfClosing = match[3] === '/';
    const isClosing = fullToken.startsWith('</');

    if (isClosing) {
      for (let i = stack.length - 1; i >= 1; i--) {
        if (stack[i].tag === tag) {
          stack.length = i;
          break;
        }
      }
    } else {
      const node: XmlNode = {
        tag,
        attrs: parseAttributes(attrPart),
        text: '',
        children: [],
      };
      stack[stack.length - 1].children.push(node);
      if (!selfClosing) {
        stack.push(node);
      }
    }
  }

  return root.children;
}

function parseNum(val: string | undefined, fallback = 0): number {
  if (val === undefined || val === '') return fallback;
  const parsed = parseFloat(val);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function parseRotation(transformAttr: string | undefined): number {
  if (!transformAttr) return 0;
  const match = /rotate\(\s*([+-]?\d*\.?\d+)/i.exec(transformAttr);
  return match ? parseNum(match[1], 0) : 0;
}

function parseInlineStyle(styleAttr: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!styleAttr) return result;
  for (const part of styleAttr.split(';')) {
    const idx = part.indexOf(':');
    if (idx > 0) {
      const key = part.slice(0, idx).trim().toLowerCase();
      const value = part.slice(idx + 1).trim();
      result[key] = value;
    }
  }
  return result;
}

function extractStyle(attrs: Record<string, string>): ObjectStyle {
  const inline = parseInlineStyle(attrs.style);
  const get = (k: string) => attrs[k] ?? inline[k];

  const fill = get('fill') ?? DEFAULT_STYLE.fill;
  const stroke = get('stroke') ?? (attrs.fill ? 'none' : DEFAULT_STYLE.stroke);
  const strokeWidth = parseNum(get('stroke-width'), stroke === 'none' ? 0 : 2);
  const fillOpacity = parseNum(get('fill-opacity'), 1);
  const opacity = parseNum(get('opacity'), 1);
  const dashRaw = get('stroke-dasharray');

  let strokeDash: StrokeDashStyle = 'solid';
  if (dashRaw && dashRaw !== 'none') {
    const firstVal = parseNum(dashRaw.split(/[\s,]+/)[0], 0);
    strokeDash = firstVal <= Math.max(2, strokeWidth * 1.5) ? 'dotted' : 'dashed';
  }

  return {
    fill,
    fillOpacity,
    stroke,
    strokeWidth,
    strokeDash,
    opacity,
  };
}

/**
 * Mengurai string atribut `d` pada elemen SVG `<path>` (mendukung M, L, H, V, C, Z).
 */
function parsePathD(d: string): { points: PathPoint[]; closed: boolean } {
  const tokens = d.match(/[a-zA-Z]|[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/g) ?? [];
  const points: PathPoint[] = [];
  let closed = false;
  let idx = 0;
  let curX = 0;
  let curY = 0;
  let cmd = '';

  const nextNum = () => parseFloat(tokens[idx++] ?? '0');

  while (idx < tokens.length) {
    const tok = tokens[idx];
    if (/^[a-zA-Z]$/.test(tok)) {
      cmd = tok;
      idx++;
      if (cmd === 'Z' || cmd === 'z') {
        closed = true;
      }
      continue;
    }

    switch (cmd) {
      case 'M': {
        curX = nextNum();
        curY = nextNum();
        points.push({ x: curX, y: curY });
        cmd = 'L';
        break;
      }
      case 'm': {
        curX += nextNum();
        curY += nextNum();
        points.push({ x: curX, y: curY });
        cmd = 'l';
        break;
      }
      case 'L': {
        curX = nextNum();
        curY = nextNum();
        points.push({ x: curX, y: curY });
        break;
      }
      case 'l': {
        curX += nextNum();
        curY += nextNum();
        points.push({ x: curX, y: curY });
        break;
      }
      case 'H': {
        curX = nextNum();
        points.push({ x: curX, y: curY });
        break;
      }
      case 'h': {
        curX += nextNum();
        points.push({ x: curX, y: curY });
        break;
      }
      case 'V': {
        curY = nextNum();
        points.push({ x: curX, y: curY });
        break;
      }
      case 'v': {
        curY += nextNum();
        points.push({ x: curX, y: curY });
        break;
      }
      case 'C': {
        const c1x = nextNum();
        const c1y = nextNum();
        const c2x = nextNum();
        const c2y = nextNum();
        curX = nextNum();
        curY = nextNum();
        if (points.length > 0) {
          points[points.length - 1].handleOut = { x: c1x, y: c1y };
        }
        points.push({
          x: curX,
          y: curY,
          handleIn: { x: c2x, y: c2y },
        });
        break;
      }
      case 'c': {
        const c1x = curX + nextNum();
        const c1y = curY + nextNum();
        const c2x = curX + nextNum();
        const c2y = curY + nextNum();
        curX += nextNum();
        curY += nextNum();
        if (points.length > 0) {
          points[points.length - 1].handleOut = { x: c1x, y: c1y };
        }
        points.push({
          x: curX,
          y: curY,
          handleIn: { x: c2x, y: c2y },
        });
        break;
      }
      default: {
        // Lewati parameter dari perintah yang belum didukung
        idx++;
        break;
      }
    }
  }

  return { points, closed };
}

function nodeToVectorObject(node: XmlNode): VectorObject | null {
  const a = node.attrs;
  const id = a.id || generateId(node.tag);
  const rotation = parseRotation(a.transform);
  const style = extractStyle(a);

  switch (node.tag) {
    case 'rect': {
      if (a['data-canvas-bg'] === 'true') return null;
      return {
        id,
        name: a['data-name'] || 'Persegi',
        type: 'rect',
        x: parseNum(a.x, 0),
        y: parseNum(a.y, 0),
        width: Math.max(1, parseNum(a.width, 100)),
        height: Math.max(1, parseNum(a.height, 100)),
        cornerRadius: parseNum(a.rx ?? a.ry, 0),
        rotation,
        visible: true,
        locked: false,
        style,
      };
    }
    case 'ellipse': {
      const cx = parseNum(a.cx, 50);
      const cy = parseNum(a.cy, 50);
      const rx = Math.max(1, parseNum(a.rx, 50));
      const ry = Math.max(1, parseNum(a.ry, 50));
      return {
        id,
        name: a['data-name'] || 'Elips',
        type: 'ellipse',
        x: cx - rx,
        y: cy - ry,
        width: rx * 2,
        height: ry * 2,
        rotation,
        visible: true,
        locked: false,
        style,
      };
    }
    case 'circle': {
      const cx = parseNum(a.cx, 50);
      const cy = parseNum(a.cy, 50);
      const r = Math.max(1, parseNum(a.r, 50));
      return {
        id,
        name: a['data-name'] || 'Lingkaran',
        type: 'ellipse',
        x: cx - r,
        y: cy - r,
        width: r * 2,
        height: r * 2,
        rotation,
        visible: true,
        locked: false,
        style,
      };
    }
    case 'line': {
      return {
        id,
        name: a['data-name'] || 'Garis',
        type: 'line',
        x1: parseNum(a.x1, 0),
        y1: parseNum(a.y1, 0),
        x2: parseNum(a.x2, 100),
        y2: parseNum(a.y2, 100),
        rotation,
        visible: true,
        locked: false,
        style: {
          ...style,
          fill: 'none',
          stroke: style.stroke === 'none' ? '#0F172A' : style.stroke,
          strokeWidth: Math.max(1, style.strokeWidth),
        },
      };
    }
    case 'polygon': {
      const rawPairs = (a.points || '').trim().split(/[\s,]+/);
      const pts: { x: number; y: number }[] = [];
      for (let i = 0; i + 1 < rawPairs.length; i += 2) {
        pts.push({
          x: parseNum(rawPairs[i], 0),
          y: parseNum(rawPairs[i + 1], 0),
        });
      }
      if (pts.length < 3) return null;

      if (a['data-sides']) {
        const xs = pts.map((p) => p.x);
        const ys = pts.map((p) => p.y);
        const minX = Math.min(...xs);
        const minY = Math.min(...ys);
        const maxX = Math.max(...xs);
        const maxY = Math.max(...ys);
        return {
          id,
          name: a['data-name'] || 'Poligon',
          type: 'polygon',
          x: minX,
          y: minY,
          width: Math.max(1, maxX - minX),
          height: Math.max(1, maxY - minY),
          sides: Math.max(3, parseInt(a['data-sides'], 10) || pts.length),
          isStar: a['data-star'] === 'true',
          innerRatio: parseNum(a['data-inner'], 0.5),
          rotation,
          visible: true,
          locked: false,
          style,
        };
      }

      const pathObj: PathObject = {
        id,
        name: a['data-name'] || 'Poligon SVG',
        type: 'path',
        points: pts,
        closed: true,
        rotation,
        visible: true,
        locked: false,
        style,
      };
      return pathObj;
    }
    case 'polyline': {
      const rawPairs = (a.points || '').trim().split(/[\s,]+/);
      const pts: { x: number; y: number }[] = [];
      for (let i = 0; i + 1 < rawPairs.length; i += 2) {
        pts.push({
          x: parseNum(rawPairs[i], 0),
          y: parseNum(rawPairs[i + 1], 0),
        });
      }
      if (pts.length < 2) return null;
      return {
        id,
        name: a['data-name'] || 'Garis Jamak',
        type: 'path',
        points: pts,
        closed: false,
        rotation,
        visible: true,
        locked: false,
        style: { ...style, fill: a.fill ?? 'none' },
      };
    }
    case 'path': {
      const { points, closed } = parsePathD(a.d || '');
      if (points.length === 0) return null;
      return {
        id,
        name: a['data-name'] || 'Kurva Pena',
        type: 'path',
        points,
        closed,
        rotation,
        visible: true,
        locked: false,
        style,
      };
    }
    case 'text': {
      const fontSize = parseNum(a['font-size'], 24);
      const textContent = node.text.trim() || 'Teks';
      const estWidth = Math.max(60, textContent.length * fontSize * 0.62);
      const anchor = a['text-anchor'] || 'start';
      const rawX = parseNum(a.x, 40);
      const rawY = parseNum(a.y, 40);
      const x =
        anchor === 'middle'
          ? rawX - estWidth / 2
          : anchor === 'end'
            ? rawX - estWidth
            : rawX;
      return {
        id,
        name: a['data-name'] || 'Teks',
        type: 'text',
        x,
        y: rawY - fontSize,
        width: estWidth,
        height: fontSize * 1.35,
        text: textContent,
        fontSize,
        fontFamily: a['font-family'] || 'Plus Jakarta Sans',
        fontWeight: a['font-weight'] === 'bold' ? 'bold' : 'normal',
        fontStyle: a['font-style'] === 'italic' ? 'italic' : 'normal',
        textAlign:
          anchor === 'middle' ? 'center' : anchor === 'end' ? 'right' : 'left',
        rotation,
        visible: true,
        locked: false,
        style: {
          ...style,
          fill: a.fill ?? '#0F172A',
          stroke: a.stroke ?? 'none',
          strokeWidth: a['stroke-width'] ? parseNum(a['stroke-width'], 0) : 0,
        },
      };
    }
    case 'g': {
      const children = node.children
        .map(nodeToVectorObject)
        .filter((c): c is VectorObject => c !== null);
      if (children.length === 0) return null;
      const group: GroupObject = {
        id,
        name: a['data-name'] || 'Grup Impor',
        type: 'group',
        rotation,
        visible: true,
        locked: false,
        style: {
          ...DEFAULT_STYLE,
          fill: 'none',
          stroke: 'none',
          strokeWidth: 0,
          opacity: style.opacity,
        },
        children,
      };
      return group;
    }
    default:
      return null;
  }
}

/**
 * Mengimpor string XML SVG sederhana menjadi objek VectorDocument.
 */
export function importSVGToDocument(svgString: string): VectorDocument {
  const nodes = parseXmlNodes(svgString);
  const svgNode = nodes.find((n) => n.tag === 'svg');
  if (!svgNode) {
    throw new Error('Berkas SVG tidak valid: elemen akar <svg> tidak ditemukan.');
  }

  let width = parseNum(svgNode.attrs.width, DEFAULT_CANVAS.width);
  let height = parseNum(svgNode.attrs.height, DEFAULT_CANVAS.height);

  if (svgNode.attrs.viewBox) {
    const parts = svgNode.attrs.viewBox.trim().split(/[\s,]+/).map(Number);
    if (parts.length === 4 && parts.every(Number.isFinite)) {
      width = parts[2] || width;
      height = parts[3] || height;
    }
  }

  let title = 'Dokumen Impor SVG';
  let backgroundColor = DEFAULT_CANVAS.backgroundColor;

  for (const child of svgNode.children) {
    if (child.tag === 'title' && child.text.trim()) {
      title = child.text.trim();
    }
    if (child.tag === 'rect' && child.attrs['data-canvas-bg'] === 'true') {
      backgroundColor = child.attrs.fill || backgroundColor;
    }
  }

  const objects = svgNode.children
    .map(nodeToVectorObject)
    .filter((obj): obj is VectorObject => obj !== null);

  return {
    id: generateId('doc'),
    title,
    canvas: {
      ...DEFAULT_CANVAS,
      width: Math.max(100, width),
      height: Math.max(100, height),
      backgroundColor,
    },
    objects,
  };
}
