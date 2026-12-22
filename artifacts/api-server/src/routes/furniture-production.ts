import { randomUUID } from "node:crypto";
import {
  and,
  desc,
  eq,
  ilike,
} from "drizzle-orm";
import {
  CreateFurnitureClaimBody,
  CreateFurnitureClaimParams,
  CreateFurnitureClaimResponse,
  CreateFurnitureSupplierRequestBody,
  CreateFurnitureSupplierRequestResponse,
  GetFurnitureAnalyticsResponse,
  GetFurnitureCutPlanParams,
  GetFurnitureCutPlanResponse,
  GetFurnitureLaborRatesResponse,
  GetFurnitureMeasurementParams,
  GetFurnitureMeasurementResponse,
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
  furnitureOrdersTable,
  furnitureSupplierRequestsTable,
  type FurnitureClaim,
  type FurnitureLaborLine,
  type FurnitureMeasurement,
  type FurnitureOrder,
  type FurnitureOrderPart,
} from "@workspace/db";
import { Router, type IRouter } from "express";
import { calculateCutPlan, demoPartTemplates } from "../lib/cutting";
import {
  ensureFurnitureSeeds,
  StockShortageError,
  updateFurnitureOrderStage,
} from "./furniture";

const router: IRouter = Router();
const trackerAttempts = new Map<string, { count: number; resetAt: number }>();

function defaultParts(order: FurnitureOrder): FurnitureOrderPart[] {
  return demoPartTemplates(
    order.configuration.widthMm,
    order.configuration.depthMm,
  ).map((part) => ({ ...part, edgeMm: 0.4 }));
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

function serializeProduction(order: FurnitureOrder) {
  return {
    orderId: order.id,
    productionStage: order.productionStage,
    plannedInstallDate: order.plannedInstallDate,
    prepaymentAmount: order.prepaymentAmount,
    balanceAmount: Math.max(0, order.totalPrice - order.prepaymentAmount),
    technicianComment: order.technicianComment,
  };
}

function estimateMaterialQuantity(order: FurnitureOrder, unit: string) {
  const area = (order.configuration.widthMm * order.configuration.depthMm) / 1_000_000;
  if (unit.includes("м²")) return Math.max(0.1, Number((area * 1.2).toFixed(2)));
  if (unit.includes("п.м")) {
    return Math.max(0.1, Number((order.configuration.widthMm / 1000).toFixed(2)));
  }
  return 1;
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
  const contractNumber = parsed.data.contractNumber.trim().toLocaleUpperCase("ru-RU");
  const [order] = await db
    .select()
    .from(furnitureOrdersTable)
    .where(ilike(furnitureOrdersTable.orderNumber, contractNumber))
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

router.get("/furniture/analytics", async (_req, res): Promise<void> => {
  await ensureFurnitureSeeds();
  const [orders, materials, reservations, rates] = await Promise.all([
    db.select().from(furnitureOrdersTable),
    db.select().from(furnitureMaterialsTable),
    db.select().from(furnitureMaterialReservationsTable)
      .where(eq(furnitureMaterialReservationsTable.state, "reserved")),
    db.select().from(furnitureLaborRatesTable),
  ]);
  const now = new Date();
  const monthOrders = orders.filter((order) => {
    const created = new Date(order.createdAt);
    return created.getFullYear() === now.getFullYear() &&
      created.getMonth() === now.getMonth() &&
      order.status !== "cancelled";
  });
  const byMaterialId = new Map(materials.map((material) => [material.id, material]));
  const reservedStockValue = Math.round(
    reservations.reduce((sum, reservation) => {
      const material = byMaterialId.get(reservation.materialId);
      return sum + (material ? reservation.quantity * material.pricePerUnit : 0);
    }, 0),
  );
  const rateMap = new Map(rates.map((rate) => [rate.stage, rate]));
  const orderCosts = await Promise.all(
    monthOrders.map(async (order) => {
      const selectedMaterials = materials.filter((material) =>
        order.configuration.materialIds.includes(material.id),
      );
      const materialsCost = Math.round(
        selectedMaterials
          .filter((material) => material.category !== "hardware")
          .reduce(
            (sum, material) =>
              sum + material.pricePerUnit * estimateMaterialQuantity(order, material.unit),
            0,
          ),
      );
      const hardwareCost = Math.round(
        selectedMaterials
          .filter((material) => material.category === "hardware")
          .reduce((sum, material) => sum + material.pricePerUnit, 0),
      );
      const lines = await laborLines(order);
      const piecework = lines.reduce((sum, line) => sum + line.amount, 0);
      const factoryProfit = order.totalPrice - materialsCost - hardwareCost - piecework;
      return {
        orderId: order.id,
        orderNumber: order.orderNumber,
        materials: materialsCost,
        hardware: hardwareCost,
        piecework,
        factoryProfit,
        marginPercent: order.totalPrice
          ? Number(((factoryProfit / order.totalPrice) * 100).toFixed(1))
          : 0,
      };
    }),
  );
  const revenue = monthOrders.reduce((sum, order) => sum + order.totalPrice, 0);
  const averageMarginPercent = orderCosts.length
    ? Number(
        (
          orderCosts.reduce((sum, row) => sum + row.marginPercent, 0) /
          orderCosts.length
        ).toFixed(1),
      )
    : 0;
  const activeWorkshop = orders.filter((order) =>
    ["workshop", "assembly"].includes(order.status),
  ).length;
  const response = GetFurnitureAnalyticsResponse.parse({
    monthlyRevenue: revenue,
    averageMarginPercent,
    cuttingLoadPercent: Math.min(100, activeWorkshop * 12),
    reservedStockValue,
    orderCosts,
  });
  res.json(response);
});

router.get("/furniture/labor-rates", async (_req, res): Promise<void> => {
  await ensureFurnitureSeeds();
  const rates = await db.select().from(furnitureLaborRatesTable);
  res.json(GetFurnitureLaborRatesResponse.parse(rates));
});

router.patch("/furniture/labor-rates/:stage", async (req, res): Promise<void> => {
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
});

router.get("/furniture/orders/:orderId/production", async (req, res): Promise<void> => {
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
});

router.patch("/furniture/orders/:orderId/production", async (req, res): Promise<void> => {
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
  res.json(UpdateFurnitureProductionResponse.parse(serializeProduction(updated)));
});

router.get("/furniture/orders/:orderId/parts", async (req, res): Promise<void> => {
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
});

router.put("/furniture/orders/:orderId/parts", async (req, res): Promise<void> => {
  await ensureFurnitureSeeds();
  const params = SaveFurnitureOrderPartsParams.safeParse(req.params);
  const body = SaveFurnitureOrderPartsBody.safeParse(req.body);
  if (!params.success || !body.success) {
    res.status(400).json({ error: params.error?.message ?? body.error?.message });
    return;
  }
  const [updated] = await db
    .update(furnitureOrdersTable)
    .set({ parts: body.data.parts })
    .where(eq(furnitureOrdersTable.id, params.data.orderId))
    .returning({ parts: furnitureOrdersTable.parts });
  if (!updated) {
    res.status(404).json({ error: "Заказ не найден." });
    return;
  }
  res.json(SaveFurnitureOrderPartsResponse.parse(updated.parts));
});

router.get("/furniture/orders/:orderId/cut-plan", async (req, res): Promise<void> => {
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
    res.json(
      GetFurnitureCutPlanResponse.parse(
        calculateCutPlan(order.parts.length ? order.parts : defaultParts(order)),
      ),
    );
  } catch (error) {
    res.status(400).json({
      error: error instanceof Error ? error.message : "Не удалось построить карту раскроя.",
    });
  }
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
};

router.get("/furniture/orders/:orderId/measurement", async (req, res): Promise<void> => {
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
  res.json(GetFurnitureMeasurementResponse.parse(order.measurement ?? emptyMeasurement));
});

router.put("/furniture/orders/:orderId/measurement", async (req, res): Promise<void> => {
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
});

router.post("/furniture/orders/:orderId/claims", async (req, res): Promise<void> => {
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
  };
  await db
    .update(furnitureOrdersTable)
    .set({
      claims: [...order.claims, claim],
      note: `СРОЧНАЯ РЕКЛАМАЦИЯ: ${claim.partName} — ${claim.reason}`,
    })
    .where(eq(furnitureOrdersTable.id, order.id));
  res.status(201).json(CreateFurnitureClaimResponse.parse(claim));
});

router.get("/furniture/orders/:orderId/labor", async (req, res): Promise<void> => {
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
});

router.get("/furniture/supplier-requests", async (_req, res): Promise<void> => {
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
});

router.post("/furniture/supplier-requests", async (req, res): Promise<void> => {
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
});

export default router;
