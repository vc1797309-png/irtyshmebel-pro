import { createHash, randomUUID } from "node:crypto";
import {
  asc,
  and,
  desc,
  eq,
  ilike,
  inArray,
} from "drizzle-orm";
import bwipjs from "bwip-js/node";
import {
  CreateFurnitureClaimBody,
  CreateFurnitureClaimParams,
  CreateFurnitureClaimResponse,
  CreateFurnitureSupplierRequestBody,
  CreateFurnitureSupplierRequestResponse,
  CreateFurnitureOffcutBody,
  CreateFurnitureOffcutResponse,
  GetFurnitureOffcutsResponse,
  GetFurnitureOrderMaterialStatusParams,
  GetFurnitureOrderMaterialStatusResponse,
  GetFurniturePurchaseListResponse,
  GetFurnitureAnalyticsResponse,
  GetFurnitureCutPlanParams,
  GetFurnitureCutPlanResponse,
  GetFurnitureLaborRatesResponse,
  GetFurnitureMeasurementParams,
  GetFurnitureMeasurementResponse,
  RequestFurnitureMeasurementPhotoUploadBody,
  RequestFurnitureMeasurementPhotoUploadParams,
  RequestFurnitureMeasurementPhotoUploadResponse,
  AttachFurnitureMeasurementPhotoBody,
  AttachFurnitureMeasurementPhotoParams,
  AttachFurnitureMeasurementPhotoResponse,
  GetFurnitureMeasurementPhotoParams,
  GetFurnitureInstallationChecklistParams,
  GetFurnitureInstallationChecklistResponse,
  SaveFurnitureInstallationChecklistBody,
  SaveFurnitureInstallationChecklistParams,
  SaveFurnitureInstallationChecklistResponse,
  GetFurnitureOrderLaborParams,
  GetFurnitureOrderLaborResponse,
  GetFurnitureOrderPartsParams,
  GetFurnitureOrderPartsResponse,
  GetFurnitureProductionParams,
  GetFurnitureProductionResponse,
  GetFurnitureRuntimeResponse,
  GetFurnitureSupplierRequestsResponse,
  SaveFurnitureMeasurementBody,
  SaveFurnitureMeasurementParams,
  SaveFurnitureMeasurementResponse,
  SaveFurnitureOrderPartsBody,
  SaveFurnitureOrderPartsParams,
  SaveFurnitureOrderPartsResponse,
  GetFurnitureAnalyticsQueryParams,
  TrackFurnitureOrderQueryParams,
  TrackFurnitureOrderResponse,
  UpdateFurnitureLaborRateBody,
  UpdateFurnitureLaborRateParams,
  UpdateFurnitureLaborRateResponse,
  UpdateFurnitureProductionBody,
  UpdateFurnitureProductionParams,
  UpdateFurnitureProductionResponse,
} from "@workspace/api-zod";
import {
  databaseMode,
  db,
  furnitureLaborRatesTable,
  furnitureMaterialsTable,
  furnitureMaterialReservationsTable,
  furnitureOffcutsTable,
  furnitureOrdersTable,
  furnitureSupplierRequestsTable,
  type FurnitureClaim,
  type FurnitureLaborLine,
  type FurnitureMeasurement,
  type FurnitureInstallationChecklist,
  type FurnitureOrder,
  type FurnitureOrderPart,
} from "@workspace/db";
import { Router, type IRouter } from "express";
import { calculateCutPlan, demoPartTemplates } from "../lib/cutting";
import { buildPartsCsv } from "../lib/production-exports";
import { auditFurnitureMutation } from "../middlewares/furnitureAudit";
import { requireFurnitureRoles } from "../middlewares/furnitureAuth";
import { ObjectStorageService, ObjectNotFoundError } from "../lib/objectStorage";
import { sendFurnitureTelegramNotification } from "../lib/furnitureNotifications";
import {
  ensureFurnitureSeeds,
  quantityForMaterial,
  StockShortageError,
  updateFurnitureOrderStage,
} from "./furniture";

const router: IRouter = Router();
const objectStorage = new ObjectStorageService();
const trackerAttempts = new Map<string, { count: number; resetAt: number }>();

function defaultParts(order: FurnitureOrder): FurnitureOrderPart[] {
  return demoPartTemplates(
    order.configuration.widthMm,
    order.configuration.depthMm,
  ).map((part) => ({ ...part, edgeMm: 0.4 }));
}

function partsWithMaterial(parts: FurnitureOrderPart[], order: FurnitureOrder, materials: Array<{ id: number; category: string }>) {
  const selected = materials.filter((material) => order.configuration.materialIds.includes(material.id));
  const boardId = selected.find((material) => material.category === "board")?.id ?? selected[0]?.id;
  const facadeId = selected.find((material) => material.category === "facade")?.id ?? boardId;
  return parts.map((part) => ({
    ...part,
    ...(part.materialId
      ? {}
      : { materialId: /фасад|дверь/i.test(part.name) ? facadeId : boardId }),
  }));
}

function htmlText(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[char]!);
}

async function orderById(orderId: number) {
  const [order] = await db
    .select()
    .from(furnitureOrdersTable)
    .where(eq(furnitureOrdersTable.id, orderId))
    .limit(1);
  return order ?? null;
}

function rateLimitTracker(ip: string) {
  const now = Date.now();
  for (const [key, value] of trackerAttempts) {
    if (value.resetAt <= now) trackerAttempts.delete(key);
  }
  const current = trackerAttempts.get(ip);
  if (!current || current.resetAt <= now) {
    trackerAttempts.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  current.count += 1;
  return current.count <= 12;
}

function serializeProduction(
  order: FurnitureOrder,
  notificationStatus?: "disabled" | "sent" | "failed",
) {
  return {
    orderId: order.id,
    productionStage: order.productionStage,
    plannedInstallDate: order.plannedInstallDate,
    prepaymentAmount: order.prepaymentAmount,
    balanceAmount: Math.max(0, order.totalPrice - order.prepaymentAmount),
    technicianComment: order.technicianComment,
    ...(notificationStatus ? { notificationStatus } : {}),
  };
}

const defaultInstallationItems = [
  { id: "level", label: "Проверить уровень и устойчивость мебели" },
  { id: "gaps", label: "Проверить зазоры и выравнивание фасадов" },
  { id: "hardware", label: "Проверить петли, направляющие и доводчики" },
  { id: "worktop", label: "Проверить стыки и герметизацию столешницы" },
  { id: "utilities", label: "Проверить подключение техники и коммуникаций" },
  { id: "cleanup", label: "Убрать упаковку и показать работу механизмов" },
].map((item) => ({ ...item, checked: false, checkedAt: null }));

function getInstallationChecklist(order: FurnitureOrder): FurnitureInstallationChecklist {
  return order.installationChecklist?.items?.length
    ? order.installationChecklist
    : { items: defaultInstallationItems };
}

async function laborLines(order: FurnitureOrder): Promise<FurnitureLaborLine[]> {
  const parts = order.parts.length ? order.parts : defaultParts(order);
  const [rates] = await Promise.all([
    db.select().from(furnitureLaborRatesTable),
  ]);
  const area = parts.reduce(
    (sum, part) => sum + (part.widthMm * part.heightMm * part.quantity) / 1_000_000,
    0,
  );
  const edgingMeters = parts.reduce(
    (sum, part) =>
      sum +
      (part.edgeMm > 0
        ? (2 * (part.widthMm + part.heightMm) * part.quantity) / 1000
        : 0),
    0,
  );
  const assemblyOperations = Math.max(1, Math.ceil(order.configuration.widthMm / 600));
  const quantities: Record<FurnitureLaborLine["stage"], number> = {
    measurement: 1,
    cutting: Number(area.toFixed(2)),
    edging: Number(edgingMeters.toFixed(2)),
    assembly: assemblyOperations,
    installation: 1,
  };
  return rates.map((rate) => {
    const quantity = quantities[rate.stage];
    return {
      id: `${order.id}-${rate.stage}`,
      stage: rate.stage,
      master: rate.master,
      quantity,
      ratePerUnit: rate.ratePerUnit,
      amount: Math.round(quantity * rate.ratePerUnit),
    };
  });
}

router.get("/furniture/runtime", async (_req, res): Promise<void> => {
  await ensureFurnitureSeeds();
  const response = GetFurnitureRuntimeResponse.parse({
    storageMode: databaseMode,
    persistent: databaseMode === "postgres",
    message:
      databaseMode === "postgres"
        ? "Данные сохраняются в PostgreSQL."
        : "Демо-режим: данные хранятся только в памяти и исчезнут после перезапуска.",
  });
  res.json(response);
});

router.get("/furniture/track", async (req, res): Promise<void> => {
  await ensureFurnitureSeeds();
  const parsed = TrackFurnitureOrderQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  if (!rateLimitTracker(req.ip || "unknown")) {
    res.status(429).json({ error: "Слишком много запросов. Попробуйте позже." });
    return;
  }
  const token = parsed.data.token?.trim();
  const contractNumber = parsed.data.contractNumber
    ?.trim()
    .toLocaleUpperCase("ru-RU");
  if (!token && !contractNumber) {
    res.status(400).json({ error: "Укажите безопасную ссылку для отслеживания." });
    return;
  }
  if (!token && process.env.FURNITURE_PUBLIC_DEMO !== "true") {
    res.status(400).json({
      error: "Для заказа используется персональная ссылка, не номер договора.",
    });
    return;
  }
  const demoOrderNumbers = new Set([
    "ИМ-2026-038",
    "ИМ-2026-039",
    "ИМ-2026-040",
    "ИМ-2026-041",
    "ИМ-2026-042",
    "ИМ-2026-043",
  ]);
  if (!token && contractNumber && !demoOrderNumbers.has(contractNumber)) {
    res.status(404).json({ error: "Демо-заказ не найден." });
    return;
  }
  const [order] = await db
    .select()
    .from(furnitureOrdersTable)
    .where(
      token
        ? eq(
            furnitureOrdersTable.trackingTokenHash,
            createHash("sha256").update(token).digest("hex"),
          )
        : ilike(furnitureOrdersTable.orderNumber, contractNumber!),
    )
    .limit(1);
  if (!order || order.status === "cancelled") {
    res.status(404).json({ error: "Заказ не найден. Проверьте номер договора." });
    return;
  }
  res.json(
    TrackFurnitureOrderResponse.parse({
      orderNumber: order.orderNumber,
      productName: order.productName,
      summary: order.summary,
      totalPrice: order.totalPrice,
      status: order.status,
      productionStage: order.productionStage,
      plannedInstallDate: order.plannedInstallDate,
      prepaymentAmount: order.prepaymentAmount,
      balanceAmount: Math.max(0, order.totalPrice - order.prepaymentAmount),
      technicianComment: order.technicianComment,
      updatedAt: order.updatedAt,
    }),
  );
});

function dateRange(period: "current-month" | "quarter" | "year", now: Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Omsk",
    year: "numeric",
    month: "numeric",
  }).formatToParts(now);
  const year = Number(parts.find((part) => part.type === "year")?.value);
  const month = Number(parts.find((part) => part.type === "month")?.value) - 1;
  const span = period === "year" ? 12 : period === "quarter" ? 3 : 1;
  const startMonth = period === "year" ? 0 : period === "quarter" ? Math.floor(month / 3) * 3 : month;
  const start = Date.UTC(year, startMonth, 1) - 6 * 60 * 60 * 1000;
  const end = Date.UTC(year, startMonth + span, 1) - 6 * 60 * 60 * 1000;
  return { start: new Date(start), end: new Date(end), previousStart: new Date(start - (end - start)), span };
}

function inRange(order: FurnitureOrder, start: Date, end: Date) {
  const created = order.createdAt.getTime();
  return created >= start.getTime() && created < end.getTime() && order.status !== "cancelled";
}

function safePercent(value: number, total: number) {
  return total ? Number(((value / total) * 100).toFixed(1)) : 0;
}

function productCategory(order: FurnitureOrder) {
  if (order.kind === "store") return "Готовая мебель из интернет-магазина";
  if (order.configuration.layout === "corner") return "Угловые кухни";
  if (order.productName.toLocaleLowerCase("ru-RU").includes("кух")) return "Прямые кухни";
  if (/шкаф|гардероб/i.test(order.productName)) return "Шкафы-купе и гардеробные";
  return "Готовая мебель из интернет-магазина";
}

function claimCategory(reason: string) {
  if (/замер|размер/i.test(reason)) return "Ошибка замера";
  if (/скол|распил|рез/i.test(reason)) return "Скол при распиле";
  if (/фурнитур|петл|направляющ/i.test(reason)) return "Недопоставка фурнитуры";
  return reason.trim().slice(0, 60) || "Другая причина";
}

router.get(
  "/furniture/analytics",
  requireFurnitureRoles("owner"),
  async (req, res): Promise<void> => {
  await ensureFurnitureSeeds();
  const query = GetFurnitureAnalyticsQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }
  const period = query.data.period ?? "current-month";
  const [orders, materials, reservations] = await Promise.all([
    db.select().from(furnitureOrdersTable),
    db.select().from(furnitureMaterialsTable),
    db.select().from(furnitureMaterialReservationsTable)
      .where(eq(furnitureMaterialReservationsTable.state, "reserved")),
  ]);
  const now = new Date();
  const range = dateRange(period, now);
  const liveOrders = orders.filter((order) => order.status !== "cancelled");
  const periodOrders = liveOrders.filter((order) => inRange(order, range.start, range.end));
  const previousOrders = liveOrders.filter((order) => inRange(order, range.previousStart, range.start));
  const byMaterialId = new Map(materials.map((material) => [material.id, material]));
  const reservedByMaterial = new Map<number, number>();
  for (const reservation of reservations) {
    reservedByMaterial.set(
      reservation.materialId,
      (reservedByMaterial.get(reservation.materialId) ?? 0) + reservation.quantity,
    );
  }
  const reservedStockValue = Math.round(reservations.reduce((sum, reservation) => {
    const material = byMaterialId.get(reservation.materialId);
    return sum + (material ? reservation.quantity * material.pricePerUnit : 0);
  }, 0));

  const allCosts = await Promise.all(liveOrders.map(async (order) => {
    const selectedMaterials = materials.filter((material) =>
      order.configuration.materialIds.includes(material.id),
    );
    const materialsCost = Math.round(selectedMaterials
      .filter((material) => material.category !== "hardware")
      .reduce((sum, material) => sum + material.pricePerUnit * quantityForMaterial(order, material), 0));
    const hardwareCost = Math.round(selectedMaterials
      .filter((material) => material.category === "hardware")
      .reduce((sum, material) => sum + material.pricePerUnit * quantityForMaterial(order, material), 0));
    const lines = await laborLines(order);
    const piecework = lines.reduce((sum, line) => sum + line.amount, 0);
    const estimatedDefectLoss = order.claims.reduce((sum, claim) => sum + (claim.estimatedLoss ?? 0), 0);
    const cost = materialsCost + hardwareCost + piecework;
    const profit = order.totalPrice - cost - estimatedDefectLoss;
    return {
      order,
      materials: materialsCost,
      hardware: hardwareCost,
      piecework,
      cost,
      profit,
      defectLoss: estimatedDefectLoss,
      marginPercent: safePercent(profit, order.totalPrice),
      lines,
    };
  }));
  const costByOrderId = new Map(allCosts.map((row) => [row.order.id, row]));
  const periodCosts = periodOrders.map((order) => costByOrderId.get(order.id)!).filter(Boolean);
  const previousCosts = previousOrders.map((order) => costByOrderId.get(order.id)!).filter(Boolean);
  const sumRevenue = (rows: FurnitureOrder[]) => rows.reduce((sum, order) => sum + order.totalPrice, 0);
  const sumProfit = (rows: typeof periodCosts) => rows.reduce((sum, row) => sum + row.profit, 0);
  const revenue = sumRevenue(periodOrders);
  const previousRevenue = sumRevenue(previousOrders);
  const profit = sumProfit(periodCosts);
  const previousProfit = sumProfit(previousCosts);
  const totalDefectLoss = periodCosts.reduce((sum, row) => sum + row.defectLoss, 0);
  const averageMarginPercent = periodCosts.length
    ? Number((periodCosts.reduce((sum, row) => sum + row.marginPercent, 0) / periodCosts.length).toFixed(1))
    : 0;
  const completed = periodOrders.filter((order) => order.status === "completed");
  const averageCycleDays = completed.length
    ? Number((completed.reduce((sum, order) => {
        const finished = order.completedAt ?? order.updatedAt;
        return sum + Math.max(0, (finished.getTime() - order.createdAt.getTime()) / 86_400_000);
      }, 0) / completed.length).toFixed(1))
    : 0;
  const receivables = periodOrders
    .reduce((sum, order) => sum + Math.max(0, order.totalPrice - order.prepaymentAmount), 0);
  const percentChange = (current: number, previous: number) =>
    previous ? Number((((current - previous) / previous) * 100).toFixed(1)) : null;

  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5, 1));
  const monthlyTrend = Array.from({ length: 6 }, (_, index) => {
    const start = new Date(Date.UTC(monthStart.getUTCFullYear(), monthStart.getUTCMonth() + index, 1));
    const end = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1));
    const monthOrders = liveOrders.filter((order) =>
      order.createdAt.getTime() >= start.getTime() && order.createdAt.getTime() < end.getTime(),
    );
    const monthCosts = monthOrders.map((order) => costByOrderId.get(order.id)!).filter(Boolean);
    const monthRevenue = sumRevenue(monthOrders);
    const cost = monthCosts.reduce((sum, row) => sum + row.cost + row.defectLoss, 0);
    return {
      month: new Intl.DateTimeFormat("ru-RU", { month: "short", timeZone: "Asia/Omsk" }).format(start),
      revenue: monthRevenue,
      cost,
      profit: monthRevenue - cost,
    };
  });

  const categoryNames = ["Угловые кухни", "Прямые кухни", "Шкафы-купе и гардеробные", "Готовая мебель из интернет-магазина"];
  const productMix = categoryNames.map((category) => {
    const rows = periodOrders.filter((order) => productCategory(order) === category);
    const categoryRevenue = sumRevenue(rows);
    return {
      category,
      revenue: categoryRevenue,
      sharePercent: safePercent(categoryRevenue, revenue),
      averageCheck: rows.length ? Math.round(categoryRevenue / rows.length) : 0,
    };
  });
  const customOrders = periodOrders.filter((order) => order.kind === "custom");
  const funnelCounts = [
    { stage: "Калькулятор на сайте", count: customOrders.length },
    { stage: "Замер", count: customOrders.filter((order) => order.status !== "new").length },
    { stage: "Договор", count: customOrders.filter((order) => ["workshop", "assembly", "delivery", "completed"].includes(order.status)).length },
    { stage: "Сдача акта", count: customOrders.filter((order) => order.status === "completed").length },
  ];
  const funnel = funnelCounts.map((step) => ({
    ...step,
    conversionPercent: safePercent(step.count, funnelCounts[0]?.count ?? 0),
  }));
  const sourceCounts = new Map<string, number>();
  for (const order of periodOrders) {
    const source = order.leadSource || (order.kind === "store" ? "Интернет-магазин" : "Сайт");
    sourceCounts.set(source, (sourceCounts.get(source) ?? 0) + 1);
  }
  const leadSources = ["Яндекс.Директ", "2ГИС", "Сарафанное радио", "Авито", "Сайт", "Интернет-магазин"]
    .map((source) => ({ source, count: sourceCounts.get(source) ?? 0 }));

  const activeOrders = liveOrders.filter((order) => !["new", "measure"].includes(order.status));
  const centerDefinitions = [
    { name: "Распил ЧПУ", stages: ["cutting"], capacity: 5 },
    { name: "Кромкооблицовка", stages: ["cutting"], capacity: 6 },
    { name: "Присадка и сборка", stages: ["assembly_check"], capacity: 4 },
    { name: "Покраска МДФ", stages: ["materials", "cutting"], capacity: 5 },
    { name: "Бригады монтажа в Омске", stages: ["delivery_install"], capacity: 4 },
  ];
  const workCenters = centerDefinitions.map((center) => {
    const jobs = activeOrders.filter((order) => center.stages.includes(order.productionStage)).length;
    return { name: center.name, activeJobs: jobs, loadPercent: Math.min(150, Math.round((jobs / center.capacity) * 100)) };
  });
  const roleByStage: Record<FurnitureLaborLine["stage"], string> = {
    measurement: "Дизайнер-замерщик",
    cutting: "Распиловщик",
    edging: "Кромщик",
    assembly: "Сборщик",
    installation: "Монтажник",
  };
  const payrollMap = new Map<string, {
    employee: string;
    role: string;
    orders: Set<number>;
    piecework: number;
    closedSheets: number;
    defectDeductions: number;
  }>();
  for (const { order, lines } of periodCosts) {
    for (const line of lines) {
      const row = payrollMap.get(line.master) ?? {
        employee: line.master,
        role: roleByStage[line.stage],
        orders: new Set<number>(),
        piecework: 0,
        closedSheets: 0,
        defectDeductions: 0,
      };
      row.piecework += line.amount;
      if (order.status === "completed") row.orders.add(order.id);
      if (line.stage === "cutting" && order.status !== "new" && order.status !== "measure") {
        const area = order.parts.reduce((sum, part) => sum + part.widthMm * part.heightMm * part.quantity, 0);
        row.closedSheets += Math.max(1, Math.ceil(area / (2800 * 2070)));
      }
      row.defectDeductions += order.claims
        .filter((claim) => claim.responsibleMaster === line.master)
        .reduce((sum, claim) => sum + (claim.estimatedLoss ?? 0), 0);
      payrollMap.set(line.master, row);
    }
  }
  const payroll = [...payrollMap.values()].map((row) => ({
    employee: row.employee,
    role: row.role,
    closedOrders: row.orders.size,
    closedSheets: row.closedSheets,
    piecework: Math.round(row.piecework),
    qualityBonus: 0,
    defectDeductions: Math.round(row.defectDeductions),
    totalPay: Math.max(0, Math.round(row.piecework - row.defectDeductions)),
  }));
  for (const role of ["Дизайнер-замерщик", "Маляр"]) {
    if (!payroll.some((row) => row.role === role)) {
      payroll.push({ employee: "Нет начислений", role, closedOrders: 0, closedSheets: 0, piecework: 0, qualityBonus: 0, defectDeductions: 0, totalPay: 0 });
    }
  }

  const claimMap = new Map<string, { reason: string; count: number; loss: number }>();
  for (const order of periodOrders) {
    for (const claim of order.claims) {
      const reason = claimCategory(claim.reason);
      const row = claimMap.get(reason) ?? { reason, count: 0, loss: 0 };
      row.count += 1;
      row.loss += claim.estimatedLoss ?? 0;
      claimMap.set(reason, row);
    }
  }
  const claimReasons = [...claimMap.values()].sort((a, b) => b.count - a.count);

  const materialTurnover = new Map<number, number>();
  const materialMargins = new Map<number, number[]>();
  for (const row of periodCosts) {
    for (const materialId of row.order.configuration.materialIds) {
      const material = byMaterialId.get(materialId);
      if (!material) continue;
      const amount = quantityForMaterial(row.order, material) * material.pricePerUnit;
      materialTurnover.set(materialId, (materialTurnover.get(materialId) ?? 0) + amount);
      materialMargins.set(materialId, [...(materialMargins.get(materialId) ?? []), row.marginPercent]);
    }
  }
  const materialRows = materials.map((material) => {
    const free = Math.max(0, material.stock - (reservedByMaterial.get(material.id) ?? 0));
    const turnover = materialTurnover.get(material.id) ?? 0;
    const margins = materialMargins.get(material.id) ?? [];
    return {
      materialId: material.id,
      name: material.name,
      brand: material.brand,
      turnover,
      marginPercent: margins.length ? Number((margins.reduce((sum, value) => sum + value, 0) / margins.length).toFixed(1)) : 0,
      free,
      minimum: material.minimumStock,
      liquidity: free < material.minimumStock ? "shortage" as const : free > material.minimumStock * 4 ? "excess" as const : "normal" as const,
    };
  }).sort((a, b) => b.turnover - a.turnover);
  const totalMaterialTurnover = materialRows.reduce((sum, row) => sum + row.turnover, 0);
  let cumulativeTurnover = 0;
  const abcMaterials = materialRows.map((row) => {
    cumulativeTurnover += row.turnover;
    const share = safePercent(row.turnover, totalMaterialTurnover);
    const cumulativeShare = safePercent(cumulativeTurnover, totalMaterialTurnover);
    return {
      materialId: row.materialId,
      name: row.name,
      brand: row.brand,
      turnover: Number(row.turnover.toFixed(1)),
      marginPercent: row.marginPercent,
      liquidity: row.liquidity,
      abcClass: totalMaterialTurnover === 0 ? "C" as const : cumulativeShare <= 80 ? "A" as const : cumulativeShare <= 95 ? "B" as const : "C" as const,
      share,
    };
  });
  const omskDate = (date: Date) => {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Omsk",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(date);
    const year = parts.find((part) => part.type === "year")?.value;
    const month = parts.find((part) => part.type === "month")?.value;
    const day = parts.find((part) => part.type === "day")?.value;
    return `${year}-${month}-${day}`;
  };
  const forecastStart = omskDate(now);
  const forecastEnd = omskDate(new Date(now.getTime() + 14 * 86_400_000));
  const stockForecast = materials.map((material) => {
    const needed = liveOrders
      .filter((order) => !["completed", "cancelled"].includes(order.status))
      .filter((order) =>
        order.plannedInstallDate != null &&
        order.plannedInstallDate >= forecastStart &&
        order.plannedInstallDate <= forecastEnd,
      )
      .filter((order) => order.configuration.materialIds.includes(material.id))
      .reduce((sum, order) => sum + quantityForMaterial(order, material), 0);
    const available = Math.max(0, material.stock - (reservedByMaterial.get(material.id) ?? 0));
    return {
      materialId: material.id,
      name: material.name,
      unit: material.unit,
      needed: Number(needed.toFixed(2)),
      available: Number(available.toFixed(2)),
      shortage: Number(Math.max(0, needed - available).toFixed(2)),
    };
  }).filter((row) => row.needed > 0).sort((a, b) => b.shortage - a.shortage);

  const orderCosts = periodCosts.map((row) => ({
    orderId: row.order.id,
    orderNumber: row.order.orderNumber,
    materials: row.materials,
    hardware: row.hardware,
    piecework: row.piecework,
    factoryProfit: row.profit,
    marginPercent: row.marginPercent,
  }));
  const response = GetFurnitureAnalyticsResponse.parse({
    period,
    demoData: true,
    monthlyRevenue: revenue,
    averageMarginPercent,
    cuttingLoadPercent: workCenters[0]?.loadPercent ?? 0,
    kpis: {
      revenue,
      revenueChangePercent: percentChange(revenue, previousRevenue),
      receivables,
      netProfit: profit,
      profitChangePercent: percentChange(profit, previousProfit),
      marginPercent: averageMarginPercent,
      averageOrder: periodOrders.length ? Math.round(revenue / periodOrders.length) : 0,
      averageCycleDays,
      defectLoss: totalDefectLoss,
      defectLossPercent: safePercent(totalDefectLoss, revenue),
    },
    monthlyTrend,
    productMix,
    funnel,
    leadSources,
    workCenters,
    payroll,
    claimReasons,
    abcMaterials,
    stockForecast,
    reservedStockValue,
    orderCosts,
  });
  res.json(response);
  },
);

router.get(
  "/furniture/labor-rates",
  requireFurnitureRoles("owner"),
  async (_req, res): Promise<void> => {
  await ensureFurnitureSeeds();
  const rates = await db.select().from(furnitureLaborRatesTable);
  res.json(GetFurnitureLaborRatesResponse.parse(rates));
  },
);

router.patch(
  "/furniture/labor-rates/:stage",
  requireFurnitureRoles("owner"),
  auditFurnitureMutation,
  async (req, res): Promise<void> => {
  await ensureFurnitureSeeds();
  const params = UpdateFurnitureLaborRateParams.safeParse(req.params);
  const body = UpdateFurnitureLaborRateBody.safeParse(req.body);
  if (!params.success || !body.success) {
    res.status(400).json({ error: params.error?.message ?? body.error?.message });
    return;
  }
  const [updated] = await db
    .update(furnitureLaborRatesTable)
    .set({ ...body.data, updatedAt: new Date() })
    .where(eq(furnitureLaborRatesTable.stage, params.data.stage))
    .returning();
  if (!updated) {
    res.status(404).json({ error: "Тариф не найден." });
    return;
  }
  res.json(UpdateFurnitureLaborRateResponse.parse(updated));
  },
);

router.get(
  "/furniture/orders/:orderId/production",
  requireFurnitureRoles("owner", "manager", "technologist"),
  async (req, res): Promise<void> => {
  await ensureFurnitureSeeds();
  const params = GetFurnitureProductionParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const order = await orderById(params.data.orderId);
  if (!order) {
    res.status(404).json({ error: "Заказ не найден." });
    return;
  }
  res.json(GetFurnitureProductionResponse.parse(serializeProduction(order)));
  },
);

router.patch(
  "/furniture/orders/:orderId/production",
  requireFurnitureRoles("owner", "manager", "technologist"),
  auditFurnitureMutation,
  async (req, res): Promise<void> => {
  await ensureFurnitureSeeds();
  const params = UpdateFurnitureProductionParams.safeParse(req.params);
  const body = UpdateFurnitureProductionBody.safeParse(req.body);
  if (!params.success || !body.success) {
    res.status(400).json({ error: params.error?.message ?? body.error?.message });
    return;
  }
  const current = await orderById(params.data.orderId);
  if (!current) {
    res.status(404).json({ error: "Заказ не найден." });
    return;
  }
  if (
    body.data.prepaymentAmount !== undefined &&
    body.data.prepaymentAmount > current.totalPrice
  ) {
    res.status(400).json({ error: "Предоплата не может быть больше суммы заказа." });
    return;
  }
  if (body.data.technicianComment && (
    /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(body.data.technicianComment) ||
    /(?:\+7|8)[\s()-]*\d[\d\s()-]{8,}/.test(body.data.technicianComment) ||
    /\b(?:адрес|улица|квартира|подъезд|дом\s+\d+)\b/i.test(body.data.technicianComment)
  )) {
    res.status(400).json({ error: "Комментарий для трекера не должен содержать телефон, почту или адрес." });
    return;
  }
  const { plannedInstallDate, ...productionFields } = body.data;
  const plannedInstallDateValue =
    plannedInstallDate === undefined
      ? undefined
      : plannedInstallDate === null
        ? null
        : plannedInstallDate.toISOString().slice(0, 10);
  const update: Partial<typeof furnitureOrdersTable.$inferInsert> = {
    ...productionFields,
    ...(plannedInstallDate !== undefined
      ? {
          plannedInstallDate: plannedInstallDateValue,
        }
      : {}),
  };
  const nextStatus: Record<
    NonNullable<typeof body.data.productionStage>,
    FurnitureOrder["status"]
  > = {
    measure_project: "measure",
    materials: "workshop",
    cutting: "workshop",
    assembly_check: "assembly",
    delivery_install: "delivery",
  };
  let updated: FurnitureOrder | null;
  try {
    updated = body.data.productionStage
      ? await updateFurnitureOrderStage(
          current.id,
          nextStatus[body.data.productionStage],
          undefined,
          update,
        )
      : await db
          .update(furnitureOrdersTable)
          .set(update)
          .where(eq(furnitureOrdersTable.id, current.id))
          .returning()
          .then((rows) => rows[0] ?? null);
  } catch (error) {
    if (error instanceof StockShortageError) {
      res.status(409).json({
        error: error.message,
        material: error.materialName,
        requested: error.requested,
        available: error.available,
      });
      return;
    }
    throw error;
  }
  if (!updated) {
    res.status(404).json({ error: "Заказ не найден." });
    return;
  }
  let notificationStatus: "disabled" | "sent" | "failed" | undefined;
  if (
    body.data.productionStage &&
    body.data.productionStage !== current.productionStage
  ) {
    notificationStatus = await sendFurnitureTelegramNotification({
      orderNumber: updated.orderNumber,
      productName: updated.productName,
      totalPrice: updated.totalPrice,
      stageLabel: {
        measure_project: "Замер и проект",
        materials: "Подготовка материалов",
        cutting: "Раскрой",
        assembly_check: "Сборка и контроль",
        delivery_install: "Доставка и монтаж",
      }[body.data.productionStage],
    });
    if (notificationStatus === "failed") {
      req.log.warn({ orderNumber: updated.orderNumber }, "Furniture Telegram status notification failed");
    }
  }
  res.json(UpdateFurnitureProductionResponse.parse(serializeProduction(updated, notificationStatus)));
  },
);

router.get(
  "/furniture/orders/:orderId/parts",
  requireFurnitureRoles("owner", "manager", "technologist"),
  async (req, res): Promise<void> => {
  await ensureFurnitureSeeds();
  const params = GetFurnitureOrderPartsParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const order = await orderById(params.data.orderId);
  if (!order) {
    res.status(404).json({ error: "Заказ не найден." });
    return;
  }
  const parts = order.parts.length ? order.parts : defaultParts(order);
  res.json(GetFurnitureOrderPartsResponse.parse(parts));
  },
);

router.get("/furniture/offcuts", requireFurnitureRoles("owner", "manager", "technologist"), async (_req, res): Promise<void> => {
  await ensureFurnitureSeeds();
  const rows = await db
    .select({
      id: furnitureOffcutsTable.id,
      materialId: furnitureOffcutsTable.materialId,
      materialName: furnitureMaterialsTable.name,
      widthMm: furnitureOffcutsTable.widthMm,
      heightMm: furnitureOffcutsTable.heightMm,
      state: furnitureOffcutsTable.state,
      reservedOrderId: furnitureOffcutsTable.reservedOrderId,
      createdAt: furnitureOffcutsTable.createdAt,
    })
    .from(furnitureOffcutsTable)
    .innerJoin(furnitureMaterialsTable, eq(furnitureMaterialsTable.id, furnitureOffcutsTable.materialId))
    .orderBy(asc(furnitureOffcutsTable.state), asc(furnitureOffcutsTable.widthMm));
  res.json(GetFurnitureOffcutsResponse.parse(rows));
});

router.post("/furniture/offcuts", requireFurnitureRoles("owner", "technologist"), auditFurnitureMutation, async (req, res): Promise<void> => {
  await ensureFurnitureSeeds();
  const body = CreateFurnitureOffcutBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  const [material] = await db.select({ id: furnitureMaterialsTable.id }).from(furnitureMaterialsTable)
    .where(eq(furnitureMaterialsTable.id, body.data.materialId)).limit(1);
  if (!material) {
    res.status(404).json({ error: "Материал не найден." });
    return;
  }
  const [created] = await db.insert(furnitureOffcutsTable).values(body.data).returning();
  const [row] = await db.select({
    id: furnitureOffcutsTable.id,
    materialId: furnitureOffcutsTable.materialId,
    materialName: furnitureMaterialsTable.name,
    widthMm: furnitureOffcutsTable.widthMm,
    heightMm: furnitureOffcutsTable.heightMm,
    state: furnitureOffcutsTable.state,
    reservedOrderId: furnitureOffcutsTable.reservedOrderId,
    createdAt: furnitureOffcutsTable.createdAt,
  }).from(furnitureOffcutsTable).innerJoin(furnitureMaterialsTable, eq(furnitureMaterialsTable.id, furnitureOffcutsTable.materialId))
    .where(eq(furnitureOffcutsTable.id, created!.id));
  res.status(201).json(CreateFurnitureOffcutResponse.parse(row));
});

router.get("/furniture/orders/:orderId/material-status", requireFurnitureRoles("owner", "manager", "technologist"), async (req, res): Promise<void> => {
  await ensureFurnitureSeeds();
  const params = GetFurnitureOrderMaterialStatusParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const order = await orderById(params.data.orderId);
  if (!order) {
    res.status(404).json({ error: "Заказ не найден." });
    return;
  }
  const ids = [...new Set(order.configuration.materialIds)];
  const [materials, reservations] = await Promise.all([
    ids.length ? db.select().from(furnitureMaterialsTable).where(inArray(furnitureMaterialsTable.id, ids)) : Promise.resolve([] as Array<typeof furnitureMaterialsTable.$inferSelect>),
    ids.length ? db.select().from(furnitureMaterialReservationsTable).where(and(
      inArray(furnitureMaterialReservationsTable.materialId, ids),
      eq(furnitureMaterialReservationsTable.state, "reserved"),
    )) : Promise.resolve([] as Array<typeof furnitureMaterialReservationsTable.$inferSelect>),
  ]);
  const rows = materials.map((material) => {
    const needed = quantityForMaterial(order, material);
    const ownReserved = reservations.filter((reservation) => reservation.orderId === order.id && reservation.materialId === material.id)
      .reduce((sum, reservation) => sum + reservation.quantity, 0);
    const reservedElsewhere = reservations.filter((reservation) => reservation.orderId !== order.id && reservation.materialId === material.id)
      .reduce((sum, reservation) => sum + reservation.quantity, 0);
    const freeStock = Math.max(0, material.stock - reservedElsewhere - ownReserved);
    const shortage = Math.max(0, Number((needed - (ownReserved || freeStock)).toFixed(2)));
    return {
      materialId: material.id,
      materialName: material.name,
      category: material.category,
      quantity: needed,
      unit: material.unit,
      freeStock: Number(freeStock.toFixed(2)),
      state: ownReserved > 0 ? "reserved" : freeStock >= needed ? "in_stock" : "to_purchase",
      ...(shortage > 0 ? { shortage } : {}),
    };
  });
  res.json(GetFurnitureOrderMaterialStatusResponse.parse(rows));
});

router.get("/furniture/purchase-list", requireFurnitureRoles("owner", "manager"), async (_req, res): Promise<void> => {
  await ensureFurnitureSeeds();
  const [orders, materials, reservations] = await Promise.all([
    db.select().from(furnitureOrdersTable).where(inArray(furnitureOrdersTable.status, ["new", "measure", "workshop", "assembly", "delivery"])).orderBy(asc(furnitureOrdersTable.createdAt)),
    db.select().from(furnitureMaterialsTable),
    db.select().from(furnitureMaterialReservationsTable).where(eq(furnitureMaterialReservationsTable.state, "reserved")),
  ]);
  const stockByMaterial = new Map(materials.map((material) => [
    material.id,
    Math.max(0, material.stock - reservations.filter((reservation) => reservation.materialId === material.id).reduce((sum, reservation) => sum + reservation.quantity, 0)),
  ]));
  const needs = new Map<number, { materialName: string; category: string; quantity: number; unit: string; orderNumbers: string[] }>();
  for (const order of orders) {
    for (const id of new Set(order.configuration.materialIds)) {
      const material = materials.find((item) => item.id === id);
      if (!material) continue;
      if (reservations.some((reservation) => reservation.orderId === order.id && reservation.materialId === id)) continue;
      const requested = quantityForMaterial(order, material);
      const remaining = stockByMaterial.get(id) ?? 0;
      const shortage = Math.max(0, Number((requested - remaining).toFixed(2)));
      stockByMaterial.set(id, Math.max(0, remaining - requested));
      if (shortage <= 0) continue;
      const prior = needs.get(id);
      needs.set(id, {
        materialName: material.name,
        category: material.category,
        quantity: Number(((prior?.quantity ?? 0) + shortage).toFixed(2)),
        unit: material.unit,
        orderNumbers: [...(prior?.orderNumbers ?? []), order.orderNumber],
      });
    }
  }
  const rows = [...needs.entries()].map(([materialId, need]) => ({ materialId, ...need }));
  res.json(GetFurniturePurchaseListResponse.parse(rows));
});

router.put(
  "/furniture/orders/:orderId/parts",
  requireFurnitureRoles("owner", "technologist"),
  auditFurnitureMutation,
  async (req, res): Promise<void> => {
  await ensureFurnitureSeeds();
  const params = SaveFurnitureOrderPartsParams.safeParse(req.params);
  const body = SaveFurnitureOrderPartsBody.safeParse(req.body);
  if (!params.success || !body.success) {
    res.status(400).json({ error: params.error?.message ?? body.error?.message });
    return;
  }
  const updated = await db.transaction(async (tx) => {
    const [order] = await tx.select().from(furnitureOrdersTable)
      .where(eq(furnitureOrdersTable.id, params.data.orderId)).for("update");
    if (!order) return null;
    if (["assembly", "delivery", "completed", "cancelled"].includes(order.status)) {
      return { locked: true as const };
    }
    const allOffcuts = await tx.select().from(furnitureOffcutsTable)
      .orderBy(asc(furnitureOffcutsTable.materialId), asc(furnitureOffcutsTable.id)).for("update");
    await tx.update(furnitureOffcutsTable)
      .set({ state: "available", reservedOrderId: null, updatedAt: new Date() })
      .where(and(eq(furnitureOffcutsTable.reservedOrderId, order.id), eq(furnitureOffcutsTable.state, "reserved")));
    const selectedMaterials = order.configuration.materialIds.length
      ? await tx.select({ id: furnitureMaterialsTable.id, category: furnitureMaterialsTable.category })
        .from(furnitureMaterialsTable).where(inArray(furnitureMaterialsTable.id, order.configuration.materialIds))
      : [];
    if (body.data.parts.some((part) => part.materialId !== undefined && !selectedMaterials.some((material) => material.id === part.materialId))) {
      return { invalidMaterial: true as const };
    }
    const materializedParts = partsWithMaterial(body.data.parts, order, selectedMaterials);
    const availableOffcuts = allOffcuts.filter((offcut) =>
      offcut.state === "available" || (offcut.state === "reserved" && offcut.reservedOrderId === order.id),
    ).map((offcut) => ({ id: offcut.id, materialId: offcut.materialId, widthMm: offcut.widthMm, heightMm: offcut.heightMm }));
    const plan = calculateCutPlan(materializedParts, availableOffcuts);
    const usedIds = plan.offcutPlacements.map((placement) => placement.offcutId);
    if (usedIds.length) {
      await tx.update(furnitureOffcutsTable).set({
        state: "reserved",
        reservedOrderId: order.id,
        updatedAt: new Date(),
      }).where(inArray(furnitureOffcutsTable.id, usedIds));
    }
    const [saved] = await tx.update(furnitureOrdersTable)
      .set({ parts: materializedParts })
      .where(eq(furnitureOrdersTable.id, order.id))
      .returning({ parts: furnitureOrdersTable.parts });
    return saved ?? null;
  });
  if (!updated) {
    res.status(404).json({ error: "Заказ не найден." });
    return;
  }
  if ("locked" in updated) {
    res.status(409).json({ error: "Деталировку нельзя менять после передачи заказа на сборку." });
    return;
  }
  if ("invalidMaterial" in updated) {
    res.status(400).json({ error: "Для детали можно выбрать только материал, включённый в заказ." });
    return;
  }
  res.json(SaveFurnitureOrderPartsResponse.parse(updated.parts));
  },
);

router.get(
  "/furniture/orders/:orderId/cut-plan",
  requireFurnitureRoles("owner", "technologist"),
  async (req, res): Promise<void> => {
  await ensureFurnitureSeeds();
  const params = GetFurnitureCutPlanParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const order = await orderById(params.data.orderId);
  if (!order) {
    res.status(404).json({ error: "Заказ не найден." });
    return;
  }
  try {
    const sourceParts = order.parts.length ? order.parts : defaultParts(order);
    const allMaterials = order.configuration.materialIds.length
      ? await db.select({ id: furnitureMaterialsTable.id, category: furnitureMaterialsTable.category })
        .from(furnitureMaterialsTable).where(inArray(furnitureMaterialsTable.id, order.configuration.materialIds))
      : [];
    const materializedParts = partsWithMaterial(sourceParts, order, allMaterials);
    const offcuts = order.configuration.materialIds.length
      ? await db.select({
          id: furnitureOffcutsTable.id,
          materialId: furnitureOffcutsTable.materialId,
          widthMm: furnitureOffcutsTable.widthMm,
          heightMm: furnitureOffcutsTable.heightMm,
          state: furnitureOffcutsTable.state,
          reservedOrderId: furnitureOffcutsTable.reservedOrderId,
        }).from(furnitureOffcutsTable).where(and(
          inArray(furnitureOffcutsTable.state, ["available", "reserved"]),
          inArray(furnitureOffcutsTable.materialId, order.configuration.materialIds),
        ))
      : [];
    const usableOffcuts = offcuts.filter((offcut) =>
      offcut.state === "available" || offcut.reservedOrderId === order.id,
    ).map(({ id, materialId, widthMm, heightMm }) => ({ id, materialId, widthMm, heightMm }));
    res.json(GetFurnitureCutPlanResponse.parse(calculateCutPlan(materializedParts, usableOffcuts)));
  } catch (error) {
    res.status(400).json({
      error: error instanceof Error ? error.message : "Не удалось построить карту раскроя.",
    });
  }
  },
);

router.get("/furniture/orders/:orderId/parts.csv", requireFurnitureRoles("owner", "technologist"), async (req, res): Promise<void> => {
  await ensureFurnitureSeeds();
  const params = GetFurnitureOrderPartsParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const order = await orderById(params.data.orderId);
  if (!order) {
    res.status(404).json({ error: "Заказ не найден." });
    return;
  }
  const parts = order.parts.length ? order.parts : defaultParts(order);
  const materials = order.configuration.materialIds.length
    ? await db.select({ id: furnitureMaterialsTable.id, name: furnitureMaterialsTable.name })
      .from(furnitureMaterialsTable).where(inArray(furnitureMaterialsTable.id, order.configuration.materialIds))
    : [];
  const nameById = new Map(materials.map((material) => [material.id, material.name]));
  const csv = buildPartsCsv(order.orderNumber, parts, nameById);
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="parts-${order.id}.csv"`);
  res.send(csv);
});

router.get("/furniture/orders/:orderId/labels", requireFurnitureRoles("owner", "technologist"), async (req, res): Promise<void> => {
  await ensureFurnitureSeeds();
  const params = GetFurnitureOrderPartsParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const order = await orderById(params.data.orderId);
  if (!order) {
    res.status(404).json({ error: "Заказ не найден." });
    return;
  }
  const parts = order.parts.length ? order.parts : defaultParts(order);
  if (parts.reduce((sum, part) => sum + part.quantity, 0) > 500) {
    res.status(400).json({ error: "Для печати можно сформировать не более 500 этикеток за раз." });
    return;
  }
  const labels: string[] = [];
  let itemIndex = 0;
  for (const part of parts) {
    for (let quantityIndex = 0; quantityIndex < part.quantity; quantityIndex += 1) {
      itemIndex += 1;
      const barcode = bwipjs.toSVG({
        bcid: "code128",
        text: `IM${order.id}-${String(itemIndex).padStart(4, "0")}`,
        scale: 2,
        height: 9,
        includetext: true,
        textxalign: "center",
      });
      labels.push(`<article class="label"><b>${htmlText(order.orderNumber)}</b><strong>${htmlText(part.name)}</strong><span>${part.widthMm} × ${part.heightMm} мм · кромка ${part.edgeMm} мм</span>${barcode}</article>`);
    }
  }
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.send(`<!doctype html><html lang="ru"><meta charset="utf-8"><title>Этикетки ${htmlText(order.orderNumber)}</title><style>
    @page{size:A4;margin:10mm}*{box-sizing:border-box}body{font:12px Arial,sans-serif;color:#222}
    .sheet{display:grid;grid-template-columns:repeat(3,1fr);gap:5mm}.label{height:42mm;border:1px solid #aaa;padding:3mm;display:flex;flex-direction:column;gap:2mm;overflow:hidden;break-inside:avoid}
    .label strong{font-size:14px}.label span{font-size:11px}.label svg{width:100%;height:14mm}
    @media screen{body{max-width:210mm;margin:20px auto}.sheet{gap:8px}.label{height:150px;padding:12px}}
  </style><body><main class="sheet">${labels.join("")}</main><script>window.addEventListener("load",()=>setTimeout(()=>window.print(),250))</script></body></html>`);
});

const emptyMeasurement: FurnitureMeasurement = {
  corners90: false,
  wallMaterial: "",
  gasRiser: false,
  waterOutlets: false,
  ventilation: false,
  floor: null,
  freightElevator: false,
  notes: "",
  photos: [],
};

router.get(
  "/furniture/orders/:orderId/measurement",
  requireFurnitureRoles("owner", "manager", "technologist"),
  async (req, res): Promise<void> => {
  await ensureFurnitureSeeds();
  const params = GetFurnitureMeasurementParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const order = await orderById(params.data.orderId);
  if (!order) {
    res.status(404).json({ error: "Заказ не найден." });
    return;
  }
  res.json(GetFurnitureMeasurementResponse.parse({
    ...emptyMeasurement,
    ...order.measurement,
    photos: order.measurement?.photos ?? [],
  }));
  },
);

router.put(
  "/furniture/orders/:orderId/measurement",
  requireFurnitureRoles("owner", "manager", "technologist"),
  auditFurnitureMutation,
  async (req, res): Promise<void> => {
  await ensureFurnitureSeeds();
  const params = SaveFurnitureMeasurementParams.safeParse(req.params);
  const body = SaveFurnitureMeasurementBody.safeParse(req.body);
  if (!params.success || !body.success) {
    res.status(400).json({ error: params.error?.message ?? body.error?.message });
    return;
  }
  const [updated] = await db
    .update(furnitureOrdersTable)
    .set({ measurement: body.data })
    .where(eq(furnitureOrdersTable.id, params.data.orderId))
    .returning({ measurement: furnitureOrdersTable.measurement });
  if (!updated) {
    res.status(404).json({ error: "Заказ не найден." });
    return;
  }
  res.json(SaveFurnitureMeasurementResponse.parse(updated.measurement));
  },
);

router.post(
  "/furniture/orders/:orderId/measurement/photos/upload-url",
  requireFurnitureRoles("owner", "manager", "technologist"),
  auditFurnitureMutation,
  async (req, res): Promise<void> => {
    const params = RequestFurnitureMeasurementPhotoUploadParams.safeParse(req.params);
    const body = RequestFurnitureMeasurementPhotoUploadBody.safeParse(req.body);
    if (!params.success || !body.success) {
      res.status(400).json({ error: params.error?.message ?? body.error?.message });
      return;
    }
    const order = await orderById(params.data.orderId);
    if (!order) {
      res.status(404).json({ error: "Заказ не найден." });
      return;
    }
    if (
      !/^image\/(jpeg|png|webp)$/.test(body.data.contentType) ||
      body.data.size > 10 * 1024 * 1024
    ) {
      res.status(400).json({ error: "Выберите JPG, PNG или WebP до 10 МБ." });
      return;
    }
    try {
      const uploadURL = await objectStorage.getScopedObjectEntityUploadURL(
        `furniture-measurements/${params.data.orderId}`,
      );
      const objectPath = objectStorage.normalizeObjectEntityPath(uploadURL);
      res.json(RequestFurnitureMeasurementPhotoUploadResponse.parse({ uploadURL, objectPath }));
    } catch (error) {
      req.log.error({ err: error }, "Could not create a private measurement photo upload URL");
      res.status(503).json({ error: "Хранилище фотографий временно недоступно." });
    }
  },
);

router.post(
  "/furniture/orders/:orderId/measurement/photos",
  requireFurnitureRoles("owner", "manager", "technologist"),
  auditFurnitureMutation,
  async (req, res): Promise<void> => {
    const params = AttachFurnitureMeasurementPhotoParams.safeParse(req.params);
    const body = AttachFurnitureMeasurementPhotoBody.safeParse(req.body);
    if (!params.success || !body.success) {
      res.status(400).json({ error: params.error?.message ?? body.error?.message });
      return;
    }
    const order = await orderById(params.data.orderId);
    if (!order) {
      res.status(404).json({ error: "Заказ не найден." });
      return;
    }
    if (!body.data.objectPath.startsWith(`/objects/furniture-measurements/${order.id}/`)) {
      res.status(400).json({ error: "Фотография относится к другому заказу." });
      return;
    }
    const photos = order.measurement?.photos ?? [];
    if (photos.includes(body.data.objectPath)) {
      res.json(AttachFurnitureMeasurementPhotoResponse.parse({
        ...emptyMeasurement,
        ...order.measurement,
        photos,
      }));
      return;
    }
    if (photos.length >= 12) {
      res.status(400).json({ error: "К заказу можно прикрепить не более 12 фотографий." });
      return;
    }
    try {
      const file = await objectStorage.getObjectEntityFile(body.data.objectPath);
      const [metadata] = await file.getMetadata();
      if (
        !/^image\/(jpeg|png|webp)$/.test(String(metadata.contentType ?? "")) ||
        Number(metadata.size ?? 0) > 10 * 1024 * 1024
      ) {
        res.status(400).json({ error: "Файл должен быть JPG, PNG или WebP до 10 МБ." });
        return;
      }
      const measurement = {
        ...emptyMeasurement,
        ...order.measurement,
        photos: [...photos, body.data.objectPath],
      };
      const [updated] = await db
        .update(furnitureOrdersTable)
        .set({ measurement })
        .where(eq(furnitureOrdersTable.id, order.id))
        .returning({ measurement: furnitureOrdersTable.measurement });
      res.json(AttachFurnitureMeasurementPhotoResponse.parse(updated?.measurement ?? measurement));
    } catch (error) {
      if (error instanceof ObjectNotFoundError) {
        res.status(400).json({ error: "Загруженный файл не найден. Повторите загрузку." });
        return;
      }
      throw error;
    }
  },
);

router.get(
  "/furniture/orders/:orderId/measurement/photos/:photoId",
  requireFurnitureRoles("owner", "manager", "technologist"),
  async (req, res): Promise<void> => {
    const params = GetFurnitureMeasurementPhotoParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const order = await orderById(params.data.orderId);
    const objectPath = `/objects/furniture-measurements/${params.data.orderId}/${params.data.photoId}`;
    if (!order || !(order.measurement?.photos ?? []).includes(objectPath)) {
      res.status(404).json({ error: "Фотография замера не найдена." });
      return;
    }
    try {
      const file = await objectStorage.getObjectEntityFile(objectPath);
      const [metadata] = await file.getMetadata();
      res.setHeader("Content-Type", String(metadata.contentType ?? "application/octet-stream"));
      res.setHeader("Cache-Control", "private, max-age=60");
      file.createReadStream().on("error", () => {
        if (!res.headersSent) res.status(404);
        res.end();
      }).pipe(res);
    } catch (error) {
      if (error instanceof ObjectNotFoundError) {
        res.status(404).json({ error: "Фотография замера не найдена." });
        return;
      }
      throw error;
    }
  },
);

router.get(
  "/furniture/orders/:orderId/installation-checklist",
  requireFurnitureRoles("owner", "manager", "technologist"),
  async (req, res): Promise<void> => {
    const params = GetFurnitureInstallationChecklistParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const order = await orderById(params.data.orderId);
    if (!order) {
      res.status(404).json({ error: "Заказ не найден." });
      return;
    }
    res.json(GetFurnitureInstallationChecklistResponse.parse(getInstallationChecklist(order)));
  },
);

router.put(
  "/furniture/orders/:orderId/installation-checklist",
  requireFurnitureRoles("owner", "technologist"),
  auditFurnitureMutation,
  async (req, res): Promise<void> => {
    const params = SaveFurnitureInstallationChecklistParams.safeParse(req.params);
    const body = SaveFurnitureInstallationChecklistBody.safeParse(req.body);
    if (!params.success || !body.success) {
      res.status(400).json({ error: params.error?.message ?? body.error?.message });
      return;
    }
    const order = await orderById(params.data.orderId);
    if (!order) {
      res.status(404).json({ error: "Заказ не найден." });
      return;
    }
    const previous = new Map(getInstallationChecklist(order).items.map((item) => [item.id, item]));
    const expectedIds = new Set(defaultInstallationItems.map((item) => item.id));
    if (
      body.data.items.length !== expectedIds.size ||
      body.data.items.some((item) => !expectedIds.has(item.id))
    ) {
      res.status(400).json({ error: "Состав чек-листа не совпадает с утверждённым списком." });
      return;
    }
    const checklist = {
      items: body.data.items.map((item) => ({
        ...item,
        checkedAt: item.checked
          ? previous.get(item.id)?.checkedAt ?? new Date().toISOString()
          : null,
      })),
    };
    const [updated] = await db
      .update(furnitureOrdersTable)
      .set({ installationChecklist: checklist })
      .where(eq(furnitureOrdersTable.id, order.id))
      .returning({ installationChecklist: furnitureOrdersTable.installationChecklist });
    res.json(SaveFurnitureInstallationChecklistResponse.parse(updated?.installationChecklist ?? checklist));
  },
);

router.post(
  "/furniture/orders/:orderId/claims",
  requireFurnitureRoles("owner", "manager", "technologist"),
  auditFurnitureMutation,
  async (req, res): Promise<void> => {
  await ensureFurnitureSeeds();
  const params = CreateFurnitureClaimParams.safeParse(req.params);
  const body = CreateFurnitureClaimBody.safeParse(req.body);
  if (!params.success || !body.success) {
    res.status(400).json({ error: params.error?.message ?? body.error?.message });
    return;
  }
  const order = await orderById(params.data.orderId);
  if (!order) {
    res.status(404).json({ error: "Заказ не найден." });
    return;
  }
  const claim: FurnitureClaim = {
    id: randomUUID(),
    partName: body.data.partName.trim(),
    reason: body.data.reason.trim(),
    status: "open",
    createdAt: new Date().toISOString(),
    estimatedLoss: body.data.estimatedLoss ?? 0,
    responsibleMaster: body.data.responsibleMaster ?? null,
  };
  await db
    .update(furnitureOrdersTable)
    .set({
      claims: [...order.claims, claim],
      note: `СРОЧНАЯ РЕКЛАМАЦИЯ: ${claim.partName} — ${claim.reason}`,
    })
    .where(eq(furnitureOrdersTable.id, order.id));
  res.status(201).json(CreateFurnitureClaimResponse.parse(claim));
  },
);

router.get(
  "/furniture/orders/:orderId/labor",
  requireFurnitureRoles("owner"),
  async (req, res): Promise<void> => {
  await ensureFurnitureSeeds();
  const params = GetFurnitureOrderLaborParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const order = await orderById(params.data.orderId);
  if (!order) {
    res.status(404).json({ error: "Заказ не найден." });
    return;
  }
  res.json(GetFurnitureOrderLaborResponse.parse(await laborLines(order)));
  },
);

router.get(
  "/furniture/supplier-requests",
  requireFurnitureRoles("owner", "manager"),
  async (_req, res): Promise<void> => {
  await ensureFurnitureSeeds();
  const requests = await db
    .select({
      id: furnitureSupplierRequestsTable.id,
      materialId: furnitureSupplierRequestsTable.materialId,
      materialName: furnitureMaterialsTable.name,
      quantity: furnitureSupplierRequestsTable.quantity,
      note: furnitureSupplierRequestsTable.note,
      state: furnitureSupplierRequestsTable.state,
      createdAt: furnitureSupplierRequestsTable.createdAt,
    })
    .from(furnitureSupplierRequestsTable)
    .innerJoin(
      furnitureMaterialsTable,
      eq(furnitureMaterialsTable.id, furnitureSupplierRequestsTable.materialId),
    )
    .orderBy(desc(furnitureSupplierRequestsTable.createdAt));
  res.json(GetFurnitureSupplierRequestsResponse.parse(requests));
  },
);

router.post(
  "/furniture/supplier-requests",
  requireFurnitureRoles("owner", "manager"),
  auditFurnitureMutation,
  async (req, res): Promise<void> => {
  await ensureFurnitureSeeds();
  const body = CreateFurnitureSupplierRequestBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  const [material] = await db
    .select()
    .from(furnitureMaterialsTable)
    .where(eq(furnitureMaterialsTable.id, body.data.materialId));
  if (!material) {
    res.status(404).json({ error: "Материал не найден." });
    return;
  }
  const [draft] = await db
    .insert(furnitureSupplierRequestsTable)
    .values({
      materialId: material.id,
      quantity: body.data.quantity,
      note: body.data.note?.trim() || "Черновик заявки поставщику",
    })
    .returning();
  res.status(201).json(
    CreateFurnitureSupplierRequestResponse.parse({
      ...draft,
      materialName: material.name,
    }),
  );
  },
);

export default router;
