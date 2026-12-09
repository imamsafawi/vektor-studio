import {
  AlignAction,
  BoundingBox,
  GroupObject,
  PathObject,
  PathPoint,
  Point,
  PolygonObject,
  VectorObject,
  ZOrderAction,
} from './types';

/**
 * Menghasilkan ID unik sederhana untuk objek dan dokumen vektor.
 */
export function generateId(prefix = 'obj'): string {
  const rand = Math.random().toString(36).slice(2, 8);
  const time = Date.now().toString(36).slice(-4);
  return `${prefix}_${time}${rand}`;
}

/**
 * Mengonversi derajat ke radian.
 */
export function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Menormalkan sudut rotasi ke rentang (-180, 180] atau [0, 360).
 */
export function normalizeAngle(deg: number): number {
  let a = deg % 360;
  if (a > 180) a -= 360;
  if (a <= -180) a += 360;
  return Math.round(a * 100) / 100;
}

/**
 * Membulatkan nilai ke kelipatan grid terdekat jika snap aktif.
 */
export function snapValue(value: number, gridSize: number, enabled: boolean): number {
  if (!enabled || gridSize <= 0) return value;
  return Math.round(value / gridSize) * gridSize;
}

/**
 * Menghitung daftar titik sudut untuk Poligon atau Bintang berdasarkan kotak pembatasnya.
 */
export function getPolygonVertices(poly: PolygonObject): Point[] {
  const cx = poly.x + poly.width / 2;
  const cy = poly.y + poly.height / 2;
  const rx = Math.max(1, poly.width / 2);
  const ry = Math.max(1, poly.height / 2);
  const sides = Math.max(3, Math.floor(poly.sides));
  const points: Point[] = [];

  if (!poly.isStar) {
    for (let i = 0; i < sides; i++) {
      const angle = (i * 2 * Math.PI) / sides - Math.PI / 2;
      points.push({
        x: cx + rx * Math.cos(angle),
        y: cy + ry * Math.sin(angle),
      });
    }
  } else {
    const totalPoints = sides * 2;
    const inner = Math.min(0.95, Math.max(0.15, poly.innerRatio));
    for (let i = 0; i < totalPoints; i++) {
      const angle = (i * Math.PI) / sides - Math.PI / 2;
      const factor = i % 2 === 0 ? 1 : inner;
      points.push({
        x: cx + rx * factor * Math.cos(angle),
        y: cy + ry * factor * Math.sin(angle),
      });
    }
  }

  return points;
}

/**
 * Menghasilkan atribut SVG path `d` dari titik-titik PathObject (mendukung kurva Bezier kubik & garis lurus).
 */
export function buildSvgPathData(pathObj: PathObject): string {
  const { points, closed } = pathObj;
  if (points.length === 0) return '';

  const parts: string[] = [`M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`];

  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    if (prev.handleOut || curr.handleIn) {
      const c1 = prev.handleOut ?? { x: prev.x, y: prev.y };
      const c2 = curr.handleIn ?? { x: curr.x, y: curr.y };
      parts.push(
        `C ${c1.x.toFixed(2)} ${c1.y.toFixed(2)}, ${c2.x.toFixed(2)} ${c2.y.toFixed(2)}, ${curr.x.toFixed(2)} ${curr.y.toFixed(2)}`
      );
    } else {
      parts.push(`L ${curr.x.toFixed(2)} ${curr.y.toFixed(2)}`);
    }
  }

  if (closed && points.length > 2) {
    const last = points[points.length - 1];
    const first = points[0];
    if (last.handleOut || first.handleIn) {
      const c1 = last.handleOut ?? { x: last.x, y: last.y };
      const c2 = first.handleIn ?? { x: first.x, y: first.y };
      parts.push(
        `C ${c1.x.toFixed(2)} ${c1.y.toFixed(2)}, ${c2.x.toFixed(2)} ${c2.y.toFixed(2)}, ${first.x.toFixed(2)} ${first.y.toFixed(2)}`
      );
    }
    parts.push('Z');
  }

  return parts.join(' ');
}

/**
 * Menghitung kotak pembatas lokal (sebelum rotasi objek itu sendiri) untuk setiap jenis VectorObject.
 */
export function getObjectBounds(obj: VectorObject): BoundingBox {
  switch (obj.type) {
    case 'rect':
    case 'ellipse':
    case 'polygon':
    case 'text': {
      const x = obj.x;
      const y = obj.y;
      const width = Math.max(0, obj.width);
      const height = Math.max(0, obj.height);
      return { x, y, width, height, cx: x + width / 2, cy: y + height / 2 };
    }
    case 'line': {
      const minX = Math.min(obj.x1, obj.x2);
      const minY = Math.min(obj.y1, obj.y2);
      const maxX = Math.max(obj.x1, obj.x2);
      const maxY = Math.max(obj.y1, obj.y2);
      const width = maxX - minX;
      const height = maxY - minY;
      return {
        x: minX,
        y: minY,
        width,
        height,
        cx: minX + width / 2,
        cy: minY + height / 2,
      };
    }
    case 'path': {
      if (obj.points.length === 0) {
        return { x: 0, y: 0, width: 0, height: 0, cx: 0, cy: 0 };
      }
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;

      const expand = (p: Point) => {
        if (p.x < minX) minX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.x > maxX) maxX = p.x;
        if (p.y > maxY) maxY = p.y;
      };

      for (const pt of obj.points) {
        expand(pt);
        if (pt.handleIn) expand(pt.handleIn);
        if (pt.handleOut) expand(pt.handleOut);
      }

      const width = maxX - minX;
      const height = maxY - minY;
      return {
        x: minX,
        y: minY,
        width,
        height,
        cx: minX + width / 2,
        cy: minY + height / 2,
      };
    }
    case 'group': {
      if (obj.children.length === 0) {
        return { x: 0, y: 0, width: 0, height: 0, cx: 0, cy: 0 };
      }
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;

      for (const child of obj.children) {
        const cb = getRotatedAABB(child);
        if (cb.x < minX) minX = cb.x;
        if (cb.y < minY) minY = cb.y;
        if (cb.x + cb.width > maxX) maxX = cb.x + cb.width;
        if (cb.y + cb.height > maxY) maxY = cb.y + cb.height;
      }

      const width = maxX - minX;
      const height = maxY - minY;
      return {
        x: minX,
        y: minY,
        width,
        height,
        cx: minX + width / 2,
        cy: minY + height / 2,
      };
    }
  }
}

/**
 * Memutar sebuah titik mengelilingi titik pusat (cx, cy) sebesar sudut `angleDeg`.
 */
export function rotatePointAround(pt: Point, cx: number, cy: number, angleDeg: number): Point {
  if (!angleDeg) return pt;
  const rad = degToRad(angleDeg);
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const dx = pt.x - cx;
  const dy = pt.y - cy;
  return {
    x: cx + dx * cos - dy * sin,
    y: cy + dx * sin + dy * cos,
  };
}

/**
 * Menghitung Axis-Aligned Bounding Box (AABB) setelah mempertimbangkan rotasi objek.
 */
export function getRotatedAABB(obj: VectorObject): BoundingBox {
  const b = getObjectBounds(obj);
  if (!obj.rotation) return b;

  const corners: Point[] = [
    { x: b.x, y: b.y },
    { x: b.x + b.width, y: b.y },
    { x: b.x + b.width, y: b.y + b.height },
    { x: b.x, y: b.y + b.height },
  ].map((p) => rotatePointAround(p, b.cx, b.cy, obj.rotation));

  const xs = corners.map((c) => c.x);
  const ys = corners.map((c) => c.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);

  return {
    x: minX,
    y: minY,
    width: maxX - minX,
    height: maxY - minY,
    cx: (minX + maxX) / 2,
    cy: (minY + maxY) / 2,
  };
}

/**
 * Menghitung kotak pembatas gabungan dari beberapa objek.
 */
export function getSelectionBounds(objects: VectorObject[]): BoundingBox | null {
  if (objects.length === 0) return null;
  if (objects.length === 1) return getObjectBounds(objects[0]);

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const obj of objects) {
    const b = getRotatedAABB(obj);
    if (b.x < minX) minX = b.x;
    if (b.y < minY) minY = b.y;
    if (b.x + b.width > maxX) maxX = b.x + b.width;
    if (b.y + b.height > maxY) maxY = b.y + b.height;
  }

  return {
    x: minX,
    y: minY,
    width: maxX - minX,
    height: maxY - minY,
    cx: (minX + maxX) / 2,
    cy: (minY + maxY) / 2,
  };
}

/**
 * Memindahkan objek sebesar (dx, dy) secara rekursif (termasuk isi grup).
 */
export function moveObject(obj: VectorObject, dx: number, dy: number): VectorObject {
  if (dx === 0 && dy === 0) return obj;

  switch (obj.type) {
    case 'rect':
    case 'ellipse':
    case 'polygon':
    case 'text':
      return { ...obj, x: obj.x + dx, y: obj.y + dy };
    case 'line':
      return {
        ...obj,
        x1: obj.x1 + dx,
        y1: obj.y1 + dy,
        x2: obj.x2 + dx,
        y2: obj.y2 + dy,
      };
    case 'path':
      return {
        ...obj,
        points: obj.points.map((pt) => ({
          x: pt.x + dx,
          y: pt.y + dy,
          handleIn: pt.handleIn
            ? { x: pt.handleIn.x + dx, y: pt.handleIn.y + dy }
            : undefined,
          handleOut: pt.handleOut
            ? { x: pt.handleOut.x + dx, y: pt.handleOut.y + dy }
            : undefined,
        })),
      };
    case 'group':
      return {
        ...obj,
        children: obj.children.map((child) => moveObject(child, dx, dy)),
      };
  }
}

/**
 * Mengubah ukuran objek dari kotak pembatas lama ke kotak pembatas baru.
 * Digunakan saat menarik handle resize atau mengubah dimensi dari panel inspektor.
 */
export function resizeObjectToBox(
  obj: VectorObject,
  targetBox: { x: number; y: number; width: number; height: number }
): VectorObject {
  const oldBox = getObjectBounds(obj);
  const newW = Math.max(1, targetBox.width);
  const newH = Math.max(1, targetBox.height);

  switch (obj.type) {
    case 'rect':
    case 'ellipse':
    case 'polygon':
      return {
        ...obj,
        x: targetBox.x,
        y: targetBox.y,
        width: newW,
        height: newH,
      };
    case 'text':
      return {
        ...obj,
        x: targetBox.x,
        y: targetBox.y,
        width: newW,
        height: newH,
      };
    case 'line': {
      const oldW = oldBox.width || 1;
      const oldH = oldBox.height || 1;
      const mapX = (val: number) =>
        oldBox.width === 0
          ? targetBox.x + newW / 2
          : targetBox.x + ((val - oldBox.x) / oldW) * newW;
      const mapY = (val: number) =>
        oldBox.height === 0
          ? targetBox.y + newH / 2
          : targetBox.y + ((val - oldBox.y) / oldH) * newH;
      return {
        ...obj,
        x1: mapX(obj.x1),
        y1: mapY(obj.y1),
        x2: mapX(obj.x2),
        y2: mapY(obj.y2),
      };
    }
    case 'path': {
      const oldW = oldBox.width || 1;
      const oldH = oldBox.height || 1;
      const scalePt = (p: Point): Point => ({
        x:
          oldBox.width === 0
            ? targetBox.x
            : targetBox.x + ((p.x - oldBox.x) / oldW) * newW,
        y:
          oldBox.height === 0
            ? targetBox.y
            : targetBox.y + ((p.y - oldBox.y) / oldH) * newH,
      });
      const newPoints: PathPoint[] = obj.points.map((pt) => {
        const main = scalePt(pt);
        return {
          x: main.x,
          y: main.y,
          handleIn: pt.handleIn ? scalePt(pt.handleIn) : undefined,
          handleOut: pt.handleOut ? scalePt(pt.handleOut) : undefined,
        };
      });
      return { ...obj, points: newPoints };
    }
    case 'group': {
      const oldW = oldBox.width || 1;
      const oldH = oldBox.height || 1;
      const scaleX = newW / oldW;
      const scaleY = newH / oldH;
      return {
        ...obj,
        children: obj.children.map((child) => {
          const cb = getObjectBounds(child);
          const relX = cb.x - oldBox.x;
          const relY = cb.y - oldBox.y;
          return resizeObjectToBox(child, {
            x: targetBox.x + relX * scaleX,
            y: targetBox.y + relY * scaleY,
            width: Math.max(1, cb.width * scaleX),
            height: Math.max(1, cb.height * scaleY),
          });
        }),
      };
    }
  }
}

/**
 * Mengatur sudut rotasi absolut sebuah objek.
 */
export function rotateObject(obj: VectorObject, angleDeg: number): VectorObject {
  return {
    ...obj,
    rotation: normalizeAngle(angleDeg),
  };
}

/**
 * Mencari objek berdasarkan ID dalam daftar objek (mendukung pencarian bersarang).
 */
export function findObjectById(
  objects: VectorObject[],
  id: string
): VectorObject | undefined {
  for (const obj of objects) {
    if (obj.id === id) return obj;
    if (obj.type === 'group') {
      const found = findObjectById(obj.children, id);
      if (found) return found;
    }
  }
  return undefined;
}

/**
 * Memperbarui objek pada tingkat akar atau di dalam grup secara immutable.
 */
export function mapObjectsByIds(
  objects: VectorObject[],
  ids: Set<string>,
  updater: (obj: VectorObject) => VectorObject
): VectorObject[] {
  return objects.map((obj) => {
    if (ids.has(obj.id)) {
      return updater(obj);
    }
    if (obj.type === 'group') {
      return {
        ...obj,
        children: mapObjectsByIds(obj.children, ids, updater),
      };
    }
    return obj;
  });
}

/**
 * Menggandakan objek secara mendalam (deep clone) dan memberi ID baru agar aman untuk Duplikat/Tempel.
 */
export function cloneObjectWithNewIds(
  obj: VectorObject,
  offset = { x: 20, y: 20 }
): VectorObject {
  const newId = generateId(obj.type);
  const moved = moveObject(obj, offset.x, offset.y);

  if (moved.type === 'group') {
    return {
      ...moved,
      id: newId,
      name: `${obj.name} (Salinan)`,
      children: moved.children.map((c) => cloneObjectWithNewIds(c, { x: 0, y: 0 })),
    };
  }

  return {
    ...moved,
    id: newId,
    name: `${obj.name} (Salinan)`,
  };
}

/**
 * Mengelompokkan beberapa objek terpilih di tingkat akar menjadi satu GroupObject.
 * Urutan grup ditempatkan di posisi objek teratas yang dipilih.
 */
export function groupSelectedObjects(
  objects: VectorObject[],
  selectedIds: string[]
): { objects: VectorObject[]; groupId: string | null } {
  const idSet = new Set(selectedIds);
  const selected = objects.filter((o) => idSet.has(o.id));
  if (selected.length < 2) {
    return { objects, groupId: null };
  }

  const lastIndex = objects.reduce(
    (acc, o, idx) => (idSet.has(o.id) ? idx : acc),
    0
  );
  const groupId = generateId('group');
  const groupObj: GroupObject = {
    id: groupId,
    name: 'Grup Objek',
    type: 'group',
    rotation: 0,
    visible: true,
    locked: false,
    style: {
      fill: 'none',
      fillOpacity: 1,
      stroke: 'none',
      strokeWidth: 0,
      strokeDash: 'solid',
      opacity: 1,
    },
    children: selected,
  };

  const remaining = objects.filter((o) => !idSet.has(o.id));
  // Hitung indeks sisipan setelah elemen sebelumnya dihapus
  const removedBeforeLast = objects
    .slice(0, lastIndex + 1)
    .filter((o) => idSet.has(o.id)).length;
  const insertAt = Math.max(0, lastIndex + 1 - removedBeforeLast);

  const next = [
    ...remaining.slice(0, insertAt),
    groupObj,
    ...remaining.slice(insertAt),
  ];

  return { objects: next, groupId };
}

/**
 * Memisahkan GroupObject menjadi objek-objek penyusunnya kembali ke tingkat akar.
 * Jika grup memiliki rotasi, anak-anaknya dipertahankan pada posisi relatif yang sudah disesuaikan.
 */
export function ungroupSelectedObject(
  objects: VectorObject[],
  groupId: string
): { objects: VectorObject[]; releasedIds: string[] } {
  const idx = objects.findIndex((o) => o.id === groupId && o.type === 'group');
  if (idx === -1) return { objects, releasedIds: [] };

  const group = objects[idx] as GroupObject;
  const groupBounds = getObjectBounds(group);

  const releasedChildren = group.children.map((child) => {
    if (!group.rotation) return child;
    // Jika grup diputar, sesuaikan posisi pusat anak dan tambahkan rotasi grup
    const cb = getObjectBounds(child);
    const rotatedCenter = rotatePointAround(
      { x: cb.cx, y: cb.cy },
      groupBounds.cx,
      groupBounds.cy,
      group.rotation
    );
    const dx = rotatedCenter.x - cb.cx;
    const dy = rotatedCenter.y - cb.cy;
    const moved = moveObject(child, dx, dy);
    return rotateObject(moved, moved.rotation + group.rotation);
  });

  const next = [
    ...objects.slice(0, idx),
    ...releasedChildren,
    ...objects.slice(idx + 1),
  ];

  return {
    objects: next,
    releasedIds: releasedChildren.map((c) => c.id),
  };
}

/**
 * Mengatur urutan tumpukan (Z-Order) objek-objek yang dipilih pada daftar tingkat akar.
 */
export function reorderObjects(
  objects: VectorObject[],
  selectedIds: string[],
  action: ZOrderAction
): VectorObject[] {
  if (selectedIds.length === 0 || objects.length <= 1) return objects;
  const idSet = new Set(selectedIds);
  const result = [...objects];

  switch (action) {
    case 'bringToFront': {
      const unselected = result.filter((o) => !idSet.has(o.id));
      const selected = result.filter((o) => idSet.has(o.id));
      return [...unselected, ...selected];
    }
    case 'sendToBack': {
      const selected = result.filter((o) => idSet.has(o.id));
      const unselected = result.filter((o) => !idSet.has(o.id));
      return [...selected, ...unselected];
    }
    case 'bringForward': {
      for (let i = result.length - 2; i >= 0; i--) {
        if (idSet.has(result[i].id) && !idSet.has(result[i + 1].id)) {
          const temp = result[i];
          result[i] = result[i + 1];
          result[i + 1] = temp;
        }
      }
      return result;
    }
    case 'sendBackward': {
      for (let i = 1; i < result.length; i++) {
        if (idSet.has(result[i].id) && !idSet.has(result[i - 1].id)) {
          const temp = result[i];
          result[i] = result[i - 1];
          result[i - 1] = temp;
        }
      }
      return result;
    }
  }
}

/**
 * Meratakan beberapa objek terpilih relatif terhadap seleksi gabungan (atau terhadap kanvas jika hanya 1 objek).
 */
export function alignObjects(
  objects: VectorObject[],
  selectedIds: string[],
  action: AlignAction,
  canvasSize: { width: number; height: number }
): VectorObject[] {
  const idSet = new Set(selectedIds);
  const selected = objects.filter((o) => idSet.has(o.id) && !o.locked);
  if (selected.length === 0) return objects;

  const refBounds: BoundingBox =
    selected.length === 1
      ? {
          x: 0,
          y: 0,
          width: canvasSize.width,
          height: canvasSize.height,
          cx: canvasSize.width / 2,
          cy: canvasSize.height / 2,
        }
      : (getSelectionBounds(selected) as BoundingBox);

  return objects.map((obj) => {
    if (!idSet.has(obj.id) || obj.locked) return obj;
    const b = getRotatedAABB(obj);
    let dx = 0;
    let dy = 0;

    switch (action) {
      case 'left':
        dx = refBounds.x - b.x;
        break;
      case 'centerH':
        dx = refBounds.cx - b.cx;
        break;
      case 'right':
        dx = refBounds.x + refBounds.width - (b.x + b.width);
        break;
      case 'top':
        dy = refBounds.y - b.y;
        break;
      case 'centerV':
        dy = refBounds.cy - b.cy;
        break;
      case 'bottom':
        dy = refBounds.y + refBounds.height - (b.y + b.height);
        break;
    }

    return moveObject(obj, dx, dy);
  });
}

/**
 * Menguji apakah titik (px, py) berada di dalam kotak pembatas objek (memperhitungkan rotasi).
 */
export function hitTestObject(obj: VectorObject, px: number, py: number, tolerance = 6): boolean {
  if (!obj.visible || obj.locked) return false;
  const b = getObjectBounds(obj);
  // Putar titik uji secara berlawanan terhadap pusat objek
  const localPt = obj.rotation
    ? rotatePointAround({ x: px, y: py }, b.cx, b.cy, -obj.rotation)
    : { x: px, y: py };

  return (
    localPt.x >= b.x - tolerance &&
    localPt.x <= b.x + b.width + tolerance &&
    localPt.y >= b.y - tolerance &&
    localPt.y <= b.y + b.height + tolerance
  );
}

/**
 * Menguji apakah dua kotak pembatas saling beririsan (untuk seleksi marquee).
 */
export function boxesIntersect(
  a: { x: number; y: number; width: number; height: number },
  b: { x: number; y: number; width: number; height: number }
): boolean {
  return (
    a.x <= b.x + b.width &&
    a.x + a.width >= b.x &&
    a.y <= b.y + b.height &&
    a.y + a.height >= b.y
  );
}
