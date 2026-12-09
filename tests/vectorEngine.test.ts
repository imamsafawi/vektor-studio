import assert from 'node:assert/strict';
import test from 'node:test';
import {
  alignObjects,
  buildSvgPathData,
  getObjectBounds,
  getPolygonVertices,
  getRotatedAABB,
  groupSelectedObjects,
  hitTestObject,
  moveObject,
  reorderObjects,
  resizeObjectToBox,
  rotateObject,
  ungroupSelectedObject,
} from '../src/core/geometry';
import { HistoryManager } from '../src/core/history';
import { exportDocumentToSVG, importSVGToDocument } from '../src/core/svgIO';
import {
  DEFAULT_CANVAS,
  DEFAULT_STYLE,
  EllipseObject,
  LineObject,
  PathObject,
  PolygonObject,
  RectObject,
  TextObject,
  VectorDocument,
} from '../src/core/types';

function makeRect(id: string, x = 10, y = 20, width = 100, height = 60): RectObject {
  return {
    id,
    name: `Persegi ${id}`,
    type: 'rect',
    x,
    y,
    width,
    height,
    cornerRadius: 4,
    rotation: 0,
    visible: true,
    locked: false,
    style: { ...DEFAULT_STYLE },
  };
}

function makeEllipse(id: string, x = 50, y = 50, width = 80, height = 40): EllipseObject {
  return {
    id,
    name: `Elips ${id}`,
    type: 'ellipse',
    x,
    y,
    width,
    height,
    rotation: 0,
    visible: true,
    locked: false,
    style: { ...DEFAULT_STYLE, fill: '#FDE68A' },
  };
}

test('Geometri: perhitungan bounding box, titik poligon, dan kurva SVG path', () => {
  const rect = makeRect('r1', 100, 50, 200, 100);
  const b = getObjectBounds(rect);
  assert.equal(b.x, 100);
  assert.equal(b.y, 50);
  assert.equal(b.cx, 200);
  assert.equal(b.cy, 100);

  const poly: PolygonObject = {
    id: 'p1',
    name: 'Segienam',
    type: 'polygon',
    x: 0,
    y: 0,
    width: 100,
    height: 100,
    sides: 6,
    isStar: false,
    innerRatio: 0.5,
    rotation: 0,
    visible: true,
    locked: false,
    style: { ...DEFAULT_STYLE },
  };
  assert.equal(getPolygonVertices(poly).length, 6);

  const star: PolygonObject = { ...poly, isStar: true, sides: 5 };
  assert.equal(getPolygonVertices(star).length, 10);

  const path: PathObject = {
    id: 'path1',
    name: 'Kurva',
    type: 'path',
    points: [
      { x: 0, y: 0, handleOut: { x: 20, y: 0 } },
      { x: 50, y: 50, handleIn: { x: 30, y: 50 } },
    ],
    closed: false,
    rotation: 0,
    visible: true,
    locked: false,
    style: { ...DEFAULT_STYLE, fill: 'none' },
  };
  const d = buildSvgPathData(path);
  assert.ok(d.startsWith('M 0.00 0.00'));
  assert.ok(d.includes('C 20.00 0.00, 30.00 50.00, 50.00 50.00'));
});

test('Transformasi: memindahkan, mengubah ukuran, dan memutar objek', () => {
  const rect = makeRect('r1', 10, 20, 100, 50);

  const moved = moveObject(rect, 30, -10) as RectObject;
  assert.equal(moved.x, 40);
  assert.equal(moved.y, 10);

  const resized = resizeObjectToBox(moved, { x: 50, y: 50, width: 200, height: 100 }) as RectObject;
  assert.equal(resized.x, 50);
  assert.equal(resized.y, 50);
  assert.equal(resized.width, 200);
  assert.equal(resized.height, 100);

  const rotated = rotateObject(resized, 90);
  assert.equal(rotated.rotation, 90);
  const aabb = getRotatedAABB(rotated);
  // Persegi 200x100 yang diputar 90° memiliki AABB 100x200
  assert.ok(Math.abs(aabb.width - 100) < 0.01);
  assert.ok(Math.abs(aabb.height - 200) < 0.01);

  assert.equal(hitTestObject(rotated, aabb.cx, aabb.cy), true);
  assert.equal(hitTestObject(rotated, 500, 500), false);
});

test('Transformasi Grup & Ungroup mempertahankan posisi dan skala anak', () => {
  const r1 = makeRect('r1', 0, 0, 50, 50);
  const e1 = makeEllipse('e1', 50, 50, 50, 50);

  const { objects: grouped, groupId } = groupSelectedObjects([r1, e1], ['r1', 'e1']);
  assert.ok(groupId);
  assert.equal(grouped.length, 1);
  assert.equal(grouped[0].type, 'group');

  // Skala grup dari (0,0,100,100) menjadi (100,100,200,200) -> 2x lipat
  const scaledGroup = resizeObjectToBox(grouped[0], {
    x: 100,
    y: 100,
    width: 200,
    height: 200,
  });
  const rotatedGroup = rotateObject(scaledGroup, 45);
  const { objects: ungrouped, releasedIds } = ungroupSelectedObject([rotatedGroup], groupId);
  assert.equal(ungrouped.length, 2);
  assert.deepEqual(releasedIds, ['r1', 'e1']);
  assert.equal(ungrouped[0].rotation, 45);
});

test('Urutan Tumpukan (Z-Order) & Perataan Objek', () => {
  const r1 = makeRect('r1', 10, 10, 40, 40);
  const r2 = makeRect('r2', 100, 60, 40, 40);
  const r3 = makeRect('r3', 200, 120, 40, 40);

  const front = reorderObjects([r1, r2, r3], ['r1'], 'bringToFront');
  assert.deepEqual(front.map((o) => o.id), ['r2', 'r3', 'r1']);

  const back = reorderObjects(front, ['r1'], 'sendToBack');
  assert.deepEqual(back.map((o) => o.id), ['r1', 'r2', 'r3']);

  const forward = reorderObjects([r1, r2, r3], ['r1'], 'bringForward');
  assert.deepEqual(forward.map((o) => o.id), ['r2', 'r1', 'r3']);

  const aligned = alignObjects([r1, r2, r3], ['r1', 'r2'], 'left', {
    width: 1000,
    height: 700,
  });
  assert.equal((aligned[1] as RectObject).x, 10);
});

test('HistoryManager: undo, redo, dan pembersihan cabang redo saat push baru', () => {
  const initialDoc: VectorDocument = {
    id: 'doc1',
    title: 'Uji Riwayat',
    canvas: { ...DEFAULT_CANVAS },
    objects: [makeRect('r1', 0, 0, 100, 100)],
  };

  const history = new HistoryManager(initialDoc, 10);
  assert.equal(history.canUndo(), false);
  assert.equal(history.canRedo(), false);

  const step1Doc: VectorDocument = {
    ...initialDoc,
    objects: [makeRect('r1', 50, 0, 100, 100)],
  };
  history.push(step1Doc, 'Geser X=50');
  assert.equal(history.canUndo(), true);

  const step2Doc: VectorDocument = {
    ...initialDoc,
    objects: [makeRect('r1', 120, 0, 100, 100)],
  };
  history.push(step2Doc, 'Geser X=120');

  const undone1 = history.undo()!;
  assert.equal((undone1.objects[0] as RectObject).x, 50);
  assert.equal(history.canRedo(), true);

  const redone = history.redo()!;
  assert.equal((redone.objects[0] as RectObject).x, 120);

  history.undo();
  // Push cabang baru harus menghapus future redo
  history.push(
    { ...initialDoc, objects: [makeRect('r1', 80, 0, 100, 100)] },
    'Cabang Baru'
  );
  assert.equal(history.canRedo(), false);
  assert.equal((history.getCurrent().objects[0] as RectObject).x, 80);
});

test('SVG IO: ekspor dan impor kembali menjaga bentuk, teks, garis, dan grup', () => {
  const line: LineObject = {
    id: 'l1',
    name: 'Garis Uji',
    type: 'line',
    x1: 10,
    y1: 20,
    x2: 210,
    y2: 20,
    rotation: 0,
    visible: true,
    locked: false,
    style: { ...DEFAULT_STYLE, fill: 'none', strokeWidth: 3 },
  };
  const text: TextObject = {
    id: 't1',
    name: 'Judul Uji',
    type: 'text',
    x: 40,
    y: 80,
    width: 150,
    height: 36,
    text: 'Halo Vektor',
    fontSize: 24,
    fontFamily: 'Plus Jakarta Sans',
    fontWeight: 'bold',
    fontStyle: 'normal',
    textAlign: 'left',
    rotation: 0,
    visible: true,
    locked: false,
    style: { ...DEFAULT_STYLE, fill: '#0F172A', stroke: 'none', strokeWidth: 0 },
  };
  const { objects: grouped } = groupSelectedObjects(
    [makeRect('r1', 10, 10, 80, 40), makeEllipse('e1', 100, 10, 60, 60)],
    ['r1', 'e1']
  );

  const doc: VectorDocument = {
    id: 'doc_svg',
    title: 'Uji Ekspor Impor',
    canvas: { ...DEFAULT_CANVAS, width: 800, height: 600, backgroundColor: '#F8FAFC' },
    objects: [...grouped, line, text],
  };

  const svgXml = exportDocumentToSVG(doc);
  assert.ok(svgXml.includes('<svg'));
  assert.ok(svgXml.includes('<g '));
  assert.ok(svgXml.includes('<rect '));
  assert.ok(svgXml.includes('<ellipse '));
  assert.ok(svgXml.includes('<line '));
  assert.ok(svgXml.includes('Halo Vektor'));

  const reimported = importSVGToDocument(svgXml);
  assert.equal(reimported.title, 'Uji Ekspor Impor');
  assert.equal(reimported.canvas.width, 800);
  assert.equal(reimported.canvas.height, 600);
  assert.equal(reimported.canvas.backgroundColor, '#F8FAFC');
  assert.equal(reimported.objects.length, 3);
  assert.equal(reimported.objects[0].type, 'group');
  assert.equal(reimported.objects[1].type, 'line');
  assert.equal(reimported.objects[2].type, 'text');
  assert.equal((reimported.objects[2] as TextObject).text, 'Halo Vektor');
});
