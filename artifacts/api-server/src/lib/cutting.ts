export type CutPart = {
  id: string;
  name: string;
  widthMm: number;
  heightMm: number;
  quantity: number;
  grainDirection: "horizontal" | "vertical" | "none";
  canRotate: boolean;
};

type FreeRect = { x: number; y: number; width: number; height: number };
export type CutPlacement = {
  partId: string;
  name: string;
  sheet: number;
  x: number;
  y: number;
  widthMm: number;
  heightMm: number;
  rotated: boolean;
};

const SHEET_WIDTH_MM = 2800;
const SHEET_HEIGHT_MM = 2070;
const EDGE_TRIM_MM = 10;
const SAW_KERF_MM = 4;

function intersects(a: FreeRect, b: FreeRect) {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

function contains(a: FreeRect, b: FreeRect) {
  return (
    b.x >= a.x &&
    b.y >= a.y &&
    b.x + b.width <= a.x + a.width &&
    b.y + b.height <= a.y + a.height
  );
}

function splitFreeRects(freeRects: FreeRect[], used: FreeRect): FreeRect[] {
  const next: FreeRect[] = [];
  for (const free of freeRects) {
    if (!intersects(free, used)) {
      next.push(free);
      continue;
    }
    if (used.x > free.x) {
      next.push({ x: free.x, y: free.y, width: used.x - free.x, height: free.height });
    }
    if (used.x + used.width < free.x + free.width) {
      next.push({
        x: used.x + used.width,
        y: free.y,
        width: free.x + free.width - (used.x + used.width),
        height: free.height,
      });
    }
    if (used.y > free.y) {
      next.push({ x: free.x, y: free.y, width: free.width, height: used.y - free.y });
    }
    if (used.y + used.height < free.y + free.height) {
      next.push({
        x: free.x,
        y: used.y + used.height,
        width: free.width,
        height: free.y + free.height - (used.y + used.height),
      });
    }
  }
  const valid = next.filter((rect) => rect.width > 0 && rect.height > 0);
  return valid.filter(
    (candidate, index) =>
      !valid.some((other, otherIndex) => otherIndex !== index && contains(other, candidate)),
  );
}

export function calculateCutPlan(parts: CutPart[]) {
  const expanded = parts.flatMap((part) => {
    if (
      !Number.isInteger(part.widthMm) ||
      !Number.isInteger(part.heightMm) ||
      !Number.isInteger(part.quantity) ||
      part.widthMm < 1 ||
      part.heightMm < 1 ||
      part.quantity < 1
    ) {
      throw new Error("Размеры и количество деталей должны быть положительными целыми числами.");
    }
    return Array.from({ length: part.quantity }, (_, index) => ({
      ...part,
      instanceId: `${part.id}-${index + 1}`,
    }));
  });

  const sorted = expanded.sort(
    (a, b) =>
      b.widthMm * b.heightMm - a.widthMm * a.heightMm ||
      Math.max(b.widthMm, b.heightMm) - Math.max(a.widthMm, a.heightMm),
  );
  const sheets: FreeRect[][] = [];
  const placements: CutPlacement[] = [];
  const usableWidth = SHEET_WIDTH_MM - EDGE_TRIM_MM * 2;
  const usableHeight = SHEET_HEIGHT_MM - EDGE_TRIM_MM * 2;

  for (const part of sorted) {
    let best:
      | {
          sheetIndex: number;
          freeIndex: number;
          width: number;
          height: number;
          displayWidth: number;
          displayHeight: number;
          rotated: boolean;
          shortFit: number;
          longFit: number;
        }
      | undefined;
    const orientations = [
      { width: part.widthMm + SAW_KERF_MM, height: part.heightMm + SAW_KERF_MM, rotated: false },
      ...(part.canRotate && part.grainDirection === "none"
        ? [{ width: part.heightMm + SAW_KERF_MM, height: part.widthMm + SAW_KERF_MM, rotated: true }]
        : []),
    ];

    sheets.forEach((sheet, sheetIndex) =>
      sheet.forEach((free, freeIndex) =>
        orientations.forEach((orientation) => {
          if (orientation.width > free.width || orientation.height > free.height) return;
          const leftoverWidth = free.width - orientation.width;
          const leftoverHeight = free.height - orientation.height;
          const shortFit = Math.min(leftoverWidth, leftoverHeight);
          const longFit = Math.max(leftoverWidth, leftoverHeight);
          if (
            !best ||
            shortFit < best.shortFit ||
            (shortFit === best.shortFit && longFit < best.longFit)
          ) {
            best = {
              sheetIndex,
              freeIndex,
              width: orientation.width,
              height: orientation.height,
              displayWidth: orientation.rotated ? part.heightMm : part.widthMm,
              displayHeight: orientation.rotated ? part.widthMm : part.heightMm,
              rotated: orientation.rotated,
              shortFit,
              longFit,
            };
          }
        }),
      ),
    );

    if (!best) {
      const options = orientations.filter(
        (orientation) => orientation.width <= usableWidth && orientation.height <= usableHeight,
      );
      if (!options.length) {
        throw new Error(`Деталь «${part.name}» не помещается на лист 2800 × 2070 мм.`);
      }
      const orientation = options[0]!;
      sheets.push([{ x: EDGE_TRIM_MM, y: EDGE_TRIM_MM, width: usableWidth, height: usableHeight }]);
      best = {
        sheetIndex: sheets.length - 1,
        freeIndex: 0,
        width: orientation.width,
        height: orientation.height,
        displayWidth: orientation.rotated ? part.heightMm : part.widthMm,
        displayHeight: orientation.rotated ? part.widthMm : part.heightMm,
        rotated: orientation.rotated,
        shortFit: 0,
        longFit: 0,
      };
    }

    const free = sheets[best.sheetIndex]![best.freeIndex]!;
    const used = { x: free.x, y: free.y, width: best.width, height: best.height };
    sheets[best.sheetIndex] = splitFreeRects(sheets[best.sheetIndex]!, used);
    placements.push({
      partId: part.instanceId,
      name: part.name,
      sheet: best.sheetIndex + 1,
      x: used.x,
      y: used.y,
      widthMm: best.displayWidth,
      heightMm: best.displayHeight,
      rotated: best.rotated,
    });
  }

  const partAreaMm2 = expanded.reduce(
    (sum, part) => sum + part.widthMm * part.heightMm,
    0,
  );
  const sheetAreaMm2 = SHEET_WIDTH_MM * SHEET_HEIGHT_MM * sheets.length;
  return {
    sheetWidthMm: SHEET_WIDTH_MM,
    sheetHeightMm: SHEET_HEIGHT_MM,
    sheetCount: sheets.length,
    partAreaMm2,
    wasteAreaMm2: Math.max(0, sheetAreaMm2 - partAreaMm2),
    utilizationPercent: sheetAreaMm2
      ? Number(((partAreaMm2 / sheetAreaMm2) * 100).toFixed(2))
      : 0,
    placements,
  };
}

export const demoPartTemplates = (widthMm: number, depthMm: number): CutPart[] => {
  const width = Math.max(180, Math.min(widthMm, 1200));
  const depth = Math.max(180, Math.min(depthMm, 800));
  return [
    { id: "side-panel", name: "Боковина корпуса", widthMm: depth, heightMm: 720, quantity: 2, grainDirection: "vertical", canRotate: false },
    { id: "shelf", name: "Полка", widthMm: width, heightMm: depth, quantity: 2, grainDirection: "horizontal", canRotate: false },
    { id: "door", name: "Фасад", widthMm: Math.min(600, Math.round(width / 2)), heightMm: 716, quantity: 2, grainDirection: "vertical", canRotate: false },
    { id: "bottom", name: "Дно корпуса", widthMm: width, heightMm: depth, quantity: 1, grainDirection: "horizontal", canRotate: false },
    { id: "back", name: "Задняя стенка", widthMm: width, heightMm: 720, quantity: 1, grainDirection: "none", canRotate: true },
  ];
};
