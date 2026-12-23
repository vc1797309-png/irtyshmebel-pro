import { randomUUID } from "node:crypto";
import {
  and,
  asc,
  desc,
  eq,
  ilike,
  inArray,
  or,
  sql,
} from "drizzle-orm";
import {
  CreateFurnitureOrderBody,
  CreateFurnitureOrderResponse,
  GetFurnitureDashboardResponse,
  GetFurnitureMaterialsQueryParams,
  GetFurnitureMaterialsResponse,
  GetFurnitureOrderParams,
  GetFurnitureOrderResponse,
  GetFurnitureOrdersQueryParams,
  GetFurnitureOrdersResponse,
  GetFurnitureProductsQueryParams,
  GetFurnitureProductsResponse,
  GetFurnitureProjectsResponse,
  UpdateFurnitureMaterialBody,
  UpdateFurnitureMaterialParams,
  UpdateFurnitureMaterialResponse,
  UpdateFurnitureOrderBody,
  UpdateFurnitureOrderParams,
  UpdateFurnitureOrderResponse,
} from "@workspace/api-zod";
import {
  databaseMode,
  db,
  ensureFurnitureSchema,
  furnitureLaborRatesTable,
  furnitureMaterialsTable,
  furnitureMaterialReservationsTable,
  furnitureOrdersTable,
  furnitureProductsTable,
  furnitureProjectsTable,
  furnitureDemoSeedVersionsTable,
  type FurnitureMaterial,
  type FurnitureOrder,
  type FurnitureProductionStage,
  type FurnitureOrderStatus,
} from "@workspace/db";
import { Router, type IRouter } from "express";

const router: IRouter = Router();

const seedMaterials = [
  {
    name: "ЛДСП Дуб Канзас",
    category: "board" as const,
    brand: "Lamarty",
    unit: "м²",
    pricePerUnit: 2950,
    stock: 86,
    texture: "oak",
    durability: "Класс эмиссии E1 · износостойкость AC4",
    available: true,
  },
  {
    name: "МДФ Кашемир матовый",
    category: "facade" as const,
    brand: "МДФ ПВХ",
    unit: "м²",
    pricePerUnit: 6400,
    stock: 34,
    texture: "cashmere",
    durability: "Плёнка ПВХ · ежедневная уборка",
    available: true,
  },
  {
    name: "Компакт-плита Графит",
    category: "countertop" as const,
    brand: "HPL 12 мм",
    unit: "п.м.",
    pricePerUnit: 11800,
    stock: 18,
    texture: "graphite",
    durability: "Влагостойкая · термостойкая",
    available: true,
  },
  {
    name: "Петли с доводчиком",
    category: "hardware" as const,
    brand: "Hettich",
    unit: "комплект",
    pricePerUnit: 420,
    stock: 42,
    texture: "metal",
    durability: "Ресурс 80 000 циклов",
    available: true,
  },
  {
    name: "Рогожка Тихий лен",
    category: "textile" as const,
    brand: "Мебельная ткань",
    unit: "п.м.",
    pricePerUnit: 1850,
    stock: 7,
    texture: "linen",
    durability: "50 000 циклов Мартиндейла",
    available: true,
  },
  {
    name: "ЛДСП Egger Белый базовый W908",
    category: "board" as const,
    brand: "Egger",
    unit: "м²",
    pricePerUnit: 3650,
    stock: 52,
    texture: "white-basic",
    durability: "Меламиновая поверхность · матовая",
    available: true,
  },
  {
    name: "Пластик AGT Supramat Антрацит",
    category: "facade" as const,
    brand: "AGT",
    unit: "м²",
    pricePerUnit: 8200,
    stock: 24,
    texture: "agt-anthracite",
    durability: "Supramat · защита от отпечатков",
    available: true,
  },
  {
    name: "Выдвижные ящики Blum Tandembox",
    category: "hardware" as const,
    brand: "Blum",
    unit: "комплект",
    pricePerUnit: 6900,
    stock: 19,
    texture: "blum-tandembox",
    durability: "Стальные направляющие · плавное закрывание",
    available: true,
  },
  {
    name: "ЛДСП Дуб Галифакс натуральный",
    category: "board" as const,
    brand: "Egger H1180",
    unit: "м²",
    pricePerUnit: 5250,
    stock: 31,
    texture: "oak-halifax",
    durability: "Брашированная поверхность · синхропоры",
    available: true,
  },
  {
    name: "Шпон натурального дуба под маслом",
    category: "board" as const,
    brand: "Натуральный шпон",
    unit: "м²",
    pricePerUnit: 9800,
    stock: 12,
    texture: "oak-veneer",
    durability: "Натуральный дуб · масло-воск",
    available: true,
  },
  {
    name: "Эмаль матовая Шалфей (NCS)",
    category: "facade" as const,
    brand: "МДФ эмаль",
    unit: "м²",
    pricePerUnit: 9200,
    stock: 18,
    texture: "sage-enamel",
    durability: "Матовая эмаль · оттенок по каталогу NCS",
    available: true,
  },
  {
    name: "Витрина: Стекло графит в профиле",
    category: "facade" as const,
    brand: "Алюминий + стекло",
    unit: "м²",
    pricePerUnit: 11500,
    stock: 12,
    texture: "graphite-glass",
    durability: "Тонированное стекло · тонкий алюминиевый профиль",
    available: true,
  },
  {
    name: "Акриловый камень Белый мрамор",
    category: "countertop" as const,
    brand: "Grandex 40 мм",
    unit: "п.м.",
    pricePerUnit: 18200,
    stock: 15,
    texture: "acrylic-marble",
    durability: "Акриловый камень · бесшовное соединение",
    available: true,
  },
  {
    name: "Постформинг Бетон Лофт",
    category: "countertop" as const,
    brand: "Влагостойкая 38 мм",
    unit: "п.м.",
    pricePerUnit: 9900,
    stock: 17,
    texture: "concrete-loft",
    durability: "Постформинг · влагостойкая основа",
    available: true,
  },
  {
    name: "Профиль-ручка Gola чёрный матовый",
    category: "hardware" as const,
    brand: "Интегрированный профиль",
    unit: "п.м.",
    pricePerUnit: 2800,
    stock: 20,
    texture: "gola-profile",
    durability: "Анодированный алюминий · матовое покрытие",
    available: true,
  },
  {
    name: "Велюр антивандальный Терракота",
    category: "textile" as const,
    brand: "Велюр для банкеток и панелей",
    unit: "п.м.",
    pricePerUnit: 2900,
    stock: 14,
    texture: "terracotta-velour",
    durability: "Антивандальный велюр · для мебели и панелей",
    available: true,
  },
];

const seedProducts = [
  {
    name: "Кухня «Кузьминки 2400»",
    category: "kitchen" as const,
    description: "Прямая кухня для типовой новостройки с доводчиками.",
    price: 189000,
    widthMm: 2400,
    stock: 2,
    imageUrl: "/kitchen-studio.jpg",
    badge: "В наличии",
  },
  {
    name: "Шкаф-купе «Иртыш»",
    category: "wardrobe" as const,
    description: "Три секции хранения, зеркало и плавный ход дверей.",
    price: 126000,
    widthMm: 1800,
    stock: 3,
    imageUrl: "/wardrobe-irtysh.webp",
    badge: "Хит",
  },
  {
    name: "Прихожая «Лофт-55»",
    category: "hallway" as const,
    description: "Компактная система хранения для небольшой прихожей.",
    price: 74900,
    widthMm: 1600,
    stock: 4,
    imageUrl: "/hallway-loft55.webp",
    badge: null,
  },
  {
    name: "Стол из массива дуба",
    category: "dining" as const,
    description: "Обеденный стол с натуральной дубовой столешницей.",
    price: 68500,
    widthMm: 1400,
    stock: 1,
    imageUrl: "/oak-dining-table.webp",
    badge: "Массив",
  },
  {
    name: "Барные стулья «Тёплый дуб»",
    category: "chairs" as const,
    description: "Комплект из двух стульев с мягким льняным сиденьем.",
    price: 32800,
    widthMm: 480,
    stock: 5,
    imageUrl: "/designer-chairs.webp",
    badge: null,
  },
  {
    name: "Комод из шпона дуба «Омь»",
    category: "wardrobe" as const,
    description: "Комод из шпона дуба шириной 1400 мм для гостиной или спальни.",
    price: 54900,
    widthMm: 1400,
    stock: 2,
    imageUrl: "/oak-sideboard.jpg",
    badge: "1400 мм",
  },
];

const seedProjects = [
  {
    title: "Кухня на Иртышской набережной",
    district: "Центральный округ",
    description: "Угловая кухня в спокойных древесных оттенках для квартиры с видом на Иртыш.",
    materials: ["МДФ Кашемир", "Компакт-плита Графит", "ЛДСП Дуб Канзас"],
    hardware: "Hettich с доводчиками",
    durationDays: 22,
    price: 348000,
    imageUrl: "/kitchen-studio.jpg",
  },
  {
    title: "Гардеробная в ЖК «Зелёная Река»",
    district: "Кировский округ",
    description: "Встроенная система хранения с открытой секцией и подсветкой.",
    materials: ["ЛДСП Дуб Канзас", "МДФ ПВХ"],
    hardware: "Boyard, скрытые направляющие",
    durationDays: 17,
    price: 214000,
    imageUrl: "/zelena-reka-wardrobe.webp",
  },
  {
    title: "Прихожая для семьи в Нефтяниках",
    district: "Советский округ",
    description: "Скамья, закрытые шкафы и место для сезонной одежды.",
    materials: ["МДФ Кашемир", "ЛДСП Дуб Канзас"],
    hardware: "Hettich с доводчиками",
    durationDays: 15,
    price: 167000,
    imageUrl: "/neftyaniki-hallway.webp",
  },
];

const seedOrders: Array<{
  orderNumber: string;
  kind: "custom" | "store";
  customerName: string;
  phone: string;
  district: string;
  address: string | null;
  productName: string;
  summary: string;
  totalPrice: number;
  status: "new" | "measure" | "workshop" | "assembly" | "delivery" | "completed";
  configuration: FurnitureOrder["configuration"];
  items: FurnitureOrder["items"];
  note: string;
  productionStage: FurnitureProductionStage;
  plannedInstallDate: string | null;
  prepaymentAmount: number;
  leadSource: string;
  technicianComment: string;
  completedAt: Date | null;
  claims: FurnitureOrder["claims"];
}> = [
  {
    orderNumber: "ИМ-2026-038",
    kind: "custom",
    customerName: "Демо-клиент 38",
    phone: "+7 900 000-02-38",
    district: "Левый берег",
    address: "ЖК «Кузьминки», Левый берег",
    productName: "Прямая кухня «Сканди-Омск»",
    summary: "2800 мм · ЛДСП Egger, пластик AGT · завершена и оплачена полностью.",
    totalPrice: 248000,
    status: "completed",
    configuration: {
      layout: "straight",
      widthMm: 2800,
      depthMm: 600,
      materialIds: [1, 2, 4],
      appliances: ["ЛДСП Egger", "Пластик AGT"],
      mezzanine: false,
    },
    items: [],
    note: "Демонстрационные данные",
    productionStage: "delivery_install",
    plannedInstallDate: "2026-12-18",
    prepaymentAmount: 248000,
    leadSource: "Яндекс.Директ",
    technicianComment: "Демонстрационный заказ завершён, акт сдан.",
    completedAt: new Date("2026-12-18T10:00:00.000Z"),
    claims: [{
      id: "claim-038-gas-riser",
      partName: "Модуль кухни",
      reason: "Корректировка модуля под газовый стояк после замера",
      status: "resolved",
      createdAt: "2026-12-16T10:00:00.000Z",
      estimatedLoss: 2800,
      responsibleMaster: "Елена",
    }],
  },
  {
    orderNumber: "ИМ-2026-039",
    kind: "custom",
    customerName: "Демо-клиент 39",
    phone: "+7 900 000-02-39",
    district: "Кировский",
    address: "ЖК «Зелёная Река»",
    productName: "Гардеробная система «Иртыш»",
    summary: "3100 × 2400 мм · фурнитура Hettich · завершена и оплачена полностью.",
    totalPrice: 195000,
    status: "completed",
    configuration: {
      layout: "wardrobe",
      widthMm: 3100,
      depthMm: 2400,
      materialIds: [1, 4],
      appliances: ["Фурнитура Hettich"],
      mezzanine: false,
    },
    items: [],
    note: "Демонстрационные данные",
    productionStage: "delivery_install",
    plannedInstallDate: "2026-12-19",
    prepaymentAmount: 195000,
    leadSource: "Сарафанное радио",
    technicianComment: "Демонстрационный заказ завершён, акт сдан.",
    completedAt: new Date("2026-12-19T10:00:00.000Z"),
    claims: [{
      id: "claim-039-hinge",
      partName: "Петля с доводчиком",
      reason: "Замена петли с доводчиком по гарантии",
      status: "resolved",
      createdAt: "2026-12-20T10:00:00.000Z",
      estimatedLoss: 950,
      responsibleMaster: "Сергей",
    }],
  },
  {
    orderNumber: "ИМ-2026-040",
    kind: "custom",
    customerName: "Демо-клиент 40",
    phone: "+7 900 000-02-40",
    district: "Советский",
    address: "Проспект Мира, Нефтяники",
    productName: "Кухня с островом в Нефтяниках",
    summary: "3600 × 2200 мм · матовая эмаль и фурнитура Blum · сборка и контроль.",
    totalPrice: 465000,
    status: "assembly",
    configuration: {
      layout: "island",
      widthMm: 3600,
      depthMm: 2200,
      materialIds: [2, 4],
      appliances: ["Эмаль матовая", "Фурнитура Blum"],
      mezzanine: false,
    },
    items: [],
    note: "Демонстрационные данные",
    productionStage: "assembly_check",
    plannedInstallDate: "2026-12-29",
    prepaymentAmount: 232500,
    leadSource: "2ГИС",
    technicianComment: "Демонстрационный проект на финальной сборке и контроле.",
    completedAt: null,
    claims: [{
      id: "claim-040-edge",
      partName: "Фасад кухни",
      reason: "Скол кромки фасада при распиле",
      status: "resolved",
      createdAt: "2026-12-21T10:00:00.000Z",
      estimatedLoss: 4200,
      responsibleMaster: "Дмитрий",
    }],
  },
  {
    orderNumber: "ИМ-2026-041",
    kind: "custom",
    customerName: "Демо-клиент 41",
    phone: "+7 900 000-02-41",
    district: "Центральный",
    address: "Центральный округ",
    productName: "Угловая кухня",
    summary: "2800 × 1800 мм · фасады МДФ · этап замера и проекта.",
    totalPrice: 342000,
    status: "measure",
    configuration: {
      layout: "corner",
      widthMm: 2800,
      depthMm: 1800,
      materialIds: [1, 2, 4],
      appliances: ["Духовой шкаф", "Варочная панель"],
      mezzanine: false,
    },
    items: [],
    note: "Демонстрационные данные",
    productionStage: "measure_project",
    plannedInstallDate: "2026-12-30",
    prepaymentAmount: 171000,
    leadSource: "Калькулятор на сайте",
    technicianComment: "Демонстрационный проект на этапе замера и согласования.",
    completedAt: null,
    claims: [],
  },
  {
    orderNumber: "ИМ-2026-042",
    kind: "custom",
    customerName: "Демо-клиент 42",
    phone: "+7 900 000-02-42",
    district: "Амур-2",
    address: "Микрорайон Амур-2",
    productName: "Шкаф-купе встроенный",
    summary: "2400 × 2600 мм · заказ передан на раскрой.",
    totalPrice: 174000,
    status: "workshop",
    configuration: {
      layout: "wardrobe",
      widthMm: 2400,
      depthMm: 2600,
      materialIds: [1, 4],
      appliances: [],
      mezzanine: true,
    },
    items: [],
    note: "Демонстрационные данные",
    productionStage: "cutting",
    plannedInstallDate: "2026-12-27",
    prepaymentAmount: 87000,
    leadSource: "Авито",
    technicianComment: "Детали переданы на раскрой. Фасады проверены по карте.",
    completedAt: null,
    claims: [],
  },
  {
    orderNumber: "ИМ-2026-043",
    kind: "store",
    customerName: "Демо-клиент 43",
    phone: "+7 900 000-02-43",
    district: "Кировский",
    address: "Кировский округ, Омск",
    productName: "Прихожая «Лофт-55»",
    summary: "Демо-покупка: комплект в наличии, доставка и монтаж по Омску.",
    totalPrice: 74900,
    status: "delivery",
    configuration: {
      layout: "straight",
      widthMm: 1600,
      depthMm: 400,
      materialIds: [],
      appliances: [],
      mezzanine: false,
    },
    items: [{ productId: 3, name: "Прихожая «Лофт-55»", quantity: 1, unitPrice: 74900 }],
    note: "Демонстрационные данные",
    productionStage: "delivery_install",
    plannedInstallDate: "2026-12-24",
    prepaymentAmount: 37450,
    leadSource: "Интернет-магазин",
    technicianComment: "Доставка и монтаж в Омске запланированы на завтра.",
    completedAt: null,
    claims: [],
  },
];

export async function ensureFurnitureSeeds(): Promise<void> {
  await ensureFurnitureSchema();
  await Promise.all([
    db.insert(furnitureMaterialsTable).values(seedMaterials).onConflictDoNothing(),
    db.insert(furnitureProductsTable).values(seedProducts).onConflictDoNothing(),
    db.insert(furnitureProjectsTable).values(seedProjects).onConflictDoNothing(),
  ]);
  await db.transaction(async (tx) => {
    const [seedVersion] = await tx
      .insert(furnitureDemoSeedVersionsTable)
      .values({ version: "oms-demo-orders-2026-12-v2" })
      .onConflictDoNothing()
      .returning({ version: furnitureDemoSeedVersionsTable.version });
    await tx.insert(furnitureOrdersTable).values(seedOrders).onConflictDoNothing();
    if (seedVersion) {
      for (const { orderNumber, ...seed } of seedOrders) {
        await tx
          .update(furnitureOrdersTable)
          .set(seed)
          .where(eq(furnitureOrdersTable.orderNumber, orderNumber));
      }
    }
  });
  await Promise.all([
    ...seedProducts.map(({ name, imageUrl }) =>
      db.update(furnitureProductsTable).set({ imageUrl }).where(eq(furnitureProductsTable.name, name)),
    ),
    ...seedProjects.map(({ title, imageUrl }) =>
      db.update(furnitureProjectsTable).set({ imageUrl }).where(eq(furnitureProjectsTable.title, title)),
    ),
  ]);
  if (databaseMode === "demo-memory") {
    await db.insert(furnitureLaborRatesTable).values([
      { stage: "measurement", master: "Елена", unit: "заказ", ratePerUnit: 3500 },
      { stage: "cutting", master: "Александр", unit: "м²", ratePerUnit: 420 },
      { stage: "edging", master: "Дмитрий", unit: "пог. м", ratePerUnit: 85 },
      { stage: "assembly", master: "Сергей", unit: "операция", ratePerUnit: 1200 },
      { stage: "installation", master: "Бригада 1", unit: "выезд", ratePerUnit: 4500 },
    ]).onConflictDoNothing();
  }
  const [sampleWorkshopOrder] = await db
    .select({ id: furnitureOrdersTable.id })
    .from(furnitureOrdersTable)
    .where(and(
      eq(furnitureOrdersTable.orderNumber, "ИМ-2026-042"),
      eq(furnitureOrdersTable.status, "workshop"),
    ))
    .limit(1);
  if (sampleWorkshopOrder) {
    await updateFurnitureOrderStage(sampleWorkshopOrder.id, "workshop");
  }
}

export function quantityForMaterial(order: FurnitureOrder, material: FurnitureMaterial) {
  const areaM2 = (order.configuration.widthMm * order.configuration.depthMm) / 1_000_000;
  if (material.unit.includes("м²")) return Math.max(0.1, Number((areaM2 * 1.2).toFixed(2)));
  if (material.unit.includes("п.м")) {
    return Math.max(0.1, Number((order.configuration.widthMm / 1000).toFixed(2)));
  }
  return 1;
}

export class StockShortageError extends Error {
  constructor(readonly materialName: string, readonly requested: number, readonly available: number) {
    super(`Для материала «${materialName}» доступно ${available}, требуется ${requested}.`);
  }
}

export async function updateFurnitureOrderStage(
  orderId: number,
  status: FurnitureOrderStatus,
  note?: string,
  productionUpdates: Partial<typeof furnitureOrdersTable.$inferInsert> = {},
) {
  return db.transaction(async (tx) => {
    const [current] = await tx
      .select()
      .from(furnitureOrdersTable)
      .where(eq(furnitureOrdersTable.id, orderId))
      .for("update");
    if (!current) return null;

    const currentReservations =
      status === "workshop"
        ? await tx
            .select()
            .from(furnitureMaterialReservationsTable)
            .where(and(
              eq(furnitureMaterialReservationsTable.orderId, current.id),
              eq(furnitureMaterialReservationsTable.state, "reserved"),
            ))
        : [];
    if (status === "workshop" && (current.status !== "workshop" || !currentReservations.length)) {
      const materialIds = [...new Set(current.configuration.materialIds)];
      const materials = materialIds.length
        ? await tx
            .select()
            .from(furnitureMaterialsTable)
            .where(inArray(furnitureMaterialsTable.id, materialIds))
            .for("update")
        : [];
      for (const material of materials) {
        const reservations = await tx
          .select()
          .from(furnitureMaterialReservationsTable)
          .where(and(
            eq(furnitureMaterialReservationsTable.materialId, material.id),
            eq(furnitureMaterialReservationsTable.state, "reserved"),
          ));
        const alreadyReserved = reservations
          .filter((row) => row.orderId !== current.id)
          .reduce((sum, row) => sum + row.quantity, 0);
        const needed = quantityForMaterial(current, material);
        const available = Math.max(0, material.stock - alreadyReserved);
        if (available + 0.0001 < needed) {
          throw new StockShortageError(material.name, needed, Number(available.toFixed(2)));
        }
        await tx
          .insert(furnitureMaterialReservationsTable)
          .values({ orderId: current.id, materialId: material.id, quantity: needed, state: "reserved" })
          .onConflictDoUpdate({
            target: [
              furnitureMaterialReservationsTable.orderId,
              furnitureMaterialReservationsTable.materialId,
            ],
            set: { quantity: needed, state: "reserved", updatedAt: new Date() },
          });
      }
    }

    if (current.status === "workshop" && ["assembly", "delivery", "completed"].includes(status)) {
      const active = await tx
        .select()
        .from(furnitureMaterialReservationsTable)
        .where(and(
          eq(furnitureMaterialReservationsTable.orderId, current.id),
          eq(furnitureMaterialReservationsTable.state, "reserved"),
        ));
      for (const reservation of active) {
        const [material] = await tx
          .select()
          .from(furnitureMaterialsTable)
          .where(eq(furnitureMaterialsTable.id, reservation.materialId))
          .for("update");
        if (material) {
          await tx
            .update(furnitureMaterialsTable)
            .set({ stock: Math.max(0, material.stock - reservation.quantity) })
            .where(eq(furnitureMaterialsTable.id, material.id));
        }
        await tx
          .update(furnitureMaterialReservationsTable)
          .set({ state: "consumed", updatedAt: new Date() })
          .where(eq(furnitureMaterialReservationsTable.id, reservation.id));
      }
    }

    if (status === "cancelled" || (current.status === "workshop" && ["new", "measure"].includes(status))) {
      await tx
        .update(furnitureMaterialReservationsTable)
        .set({ state: "released", updatedAt: new Date() })
        .where(and(
          eq(furnitureMaterialReservationsTable.orderId, current.id),
          eq(furnitureMaterialReservationsTable.state, "reserved"),
        ));
    }

    const [updated] = await tx
      .update(furnitureOrdersTable)
      .set({
        status,
        ...(status === "completed"
          ? { completedAt: current.completedAt ?? new Date() }
          : current.status === "completed"
            ? { completedAt: null }
            : {}),
        ...productionUpdates,
        ...(note !== undefined ? { note } : {}),
      })
      .where(eq(furnitureOrdersTable.id, current.id))
      .returning();
    return updated ?? null;
  });
}

function serializeOrder(
  order: FurnitureOrder,
): Omit<FurnitureOrder, "createdAt" | "updatedAt" | "completedAt"> & {
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
} {
  return {
    ...order,
    createdAt: order.createdAt.toISOString(),
    updatedAt: order.updatedAt.toISOString(),
    completedAt: order.completedAt?.toISOString() ?? null,
  };
}

async function serializeMaterial(material: FurnitureMaterial) {
  const [row] = await db
    .select({ reserved: sql<number>`coalesce(sum(${furnitureMaterialReservationsTable.quantity}), 0)` })
    .from(furnitureMaterialReservationsTable)
    .where(and(
      eq(furnitureMaterialReservationsTable.materialId, material.id),
      eq(furnitureMaterialReservationsTable.state, "reserved"),
    ));
  const reservedStock = Number(row?.reserved ?? 0);
  return {
    ...material,
    reservedStock,
    freeStock: Math.max(0, material.stock - reservedStock),
    updatedAt: material.updatedAt.toISOString(),
  };
}

router.get("/furniture/materials", async (req, res): Promise<void> => {
  await ensureFurnitureSeeds();
  const parsed = GetFurnitureMaterialsQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const rows = parsed.data.category
    ? await db
        .select()
        .from(furnitureMaterialsTable)
        .where(eq(furnitureMaterialsTable.category, parsed.data.category))
        .orderBy(asc(furnitureMaterialsTable.id))
    : await db
        .select()
        .from(furnitureMaterialsTable)
        .orderBy(asc(furnitureMaterialsTable.id));

  res.json(GetFurnitureMaterialsResponse.parse(await Promise.all(rows.map(serializeMaterial))));
});

router.patch("/furniture/materials/:materialId", async (req, res): Promise<void> => {
  await ensureFurnitureSeeds();
  const params = UpdateFurnitureMaterialParams.safeParse(req.params);
  const body = UpdateFurnitureMaterialBody.safeParse(req.body);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const [updated] = await db
    .update(furnitureMaterialsTable)
    .set(body.data)
    .where(eq(furnitureMaterialsTable.id, params.data.materialId))
    .returning();
  if (!updated) {
    res.status(404).json({ error: "Материал не найден." });
    return;
  }

  res.json(UpdateFurnitureMaterialResponse.parse(await serializeMaterial(updated)));
});

router.get("/furniture/products", async (req, res): Promise<void> => {
  await ensureFurnitureSeeds();
  const parsed = GetFurnitureProductsQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const filters = [];
  if (parsed.data.category) {
    filters.push(eq(furnitureProductsTable.category, parsed.data.category));
  }
  if (parsed.data.search) {
    const search = `%${parsed.data.search}%`;
    filters.push(
      or(
        ilike(furnitureProductsTable.name, search),
        ilike(furnitureProductsTable.description, search),
      )!,
    );
  }

  const rows = await db
    .select()
    .from(furnitureProductsTable)
    .where(filters.length ? and(...filters) : undefined)
    .orderBy(asc(furnitureProductsTable.id));
  res.json(GetFurnitureProductsResponse.parse(rows));
});

router.get("/furniture/projects", async (_req, res): Promise<void> => {
  await ensureFurnitureSeeds();
  const rows = await db
    .select()
    .from(furnitureProjectsTable)
    .orderBy(asc(furnitureProjectsTable.id));
  res.json(GetFurnitureProjectsResponse.parse(rows));
});

router.get("/furniture/orders", async (req, res): Promise<void> => {
  await ensureFurnitureSeeds();
  const parsed = GetFurnitureOrdersQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const rows = await db
    .select()
    .from(furnitureOrdersTable)
    .where(
      parsed.data.status
        ? eq(furnitureOrdersTable.status, parsed.data.status)
        : undefined,
    )
    .orderBy(desc(furnitureOrdersTable.createdAt));
  res.json(GetFurnitureOrdersResponse.parse(rows.map(serializeOrder)));
});

router.post("/furniture/orders", async (req, res): Promise<void> => {
  await ensureFurnitureSeeds();
  const parsed = CreateFurnitureOrderBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const input = parsed.data;
  if (!input.consent) {
    res.status(400).json({
      error: "Подтвердите согласие на обработку контактных данных.",
    });
    return;
  }

  let orderItems = input.items;
  let totalPrice = input.totalPrice;
  if (input.kind === "store") {
    if (input.items.length === 0) {
      res.status(400).json({ error: "Добавьте товары в корзину." });
      return;
    }
    const ids = [...new Set(input.items.map((item) => item.productId))];
    const products = await db
      .select()
      .from(furnitureProductsTable)
      .where(inArray(furnitureProductsTable.id, ids));
    if (products.length !== ids.length) {
      res.status(400).json({ error: "Один из товаров больше не доступен." });
      return;
    }
    const byId = new Map(products.map((product) => [product.id, product]));
    const normalizedItems = [];
    for (const item of input.items) {
      const product = byId.get(item.productId);
      if (!product || item.quantity > product.stock) {
        res.status(400).json({ error: "Недостаточно товара на складе." });
        return;
      }
      normalizedItems.push({
        productId: product.id,
        name: product.name,
        quantity: item.quantity,
        unitPrice: product.price,
      });
    }
    orderItems = normalizedItems;
    const subtotal = normalizedItems.reduce(
      (sum, item) => sum + item.quantity * item.unitPrice,
      0,
    );
    // The submitted total includes Omsk delivery and assembly options. This is
    // only a demo quote, so reject totals below the catalog subtotal and cap
    // extras rather than treating this value as a payment amount.
    if (input.totalPrice < subtotal || input.totalPrice > subtotal + 100_000) {
      res.status(400).json({ error: "Проверьте итоговую сумму заказа." });
      return;
    }
    totalPrice = input.totalPrice;
  } else if (input.configuration.materialIds.length > 0) {
    const selectedMaterials = await db
      .select({ id: furnitureMaterialsTable.id, available: furnitureMaterialsTable.available })
      .from(furnitureMaterialsTable)
      .where(inArray(furnitureMaterialsTable.id, input.configuration.materialIds));
    if (
      selectedMaterials.length !== new Set(input.configuration.materialIds).size ||
      selectedMaterials.some((material) => !material.available)
    ) {
      res.status(400).json({ error: "Один из выбранных материалов недоступен." });
      return;
    }
  }

  const [created] = await db
    .insert(furnitureOrdersTable)
    .values({
      orderNumber: `IM-${randomUUID().slice(0, 8).toUpperCase()}`,
      kind: input.kind,
      customerName: input.customerName.trim(),
      phone: input.phone.trim(),
      district: input.district,
      address: input.address?.trim() || null,
      productName: input.productName.trim(),
      summary: input.summary.trim(),
      totalPrice,
      leadSource:
        input.leadSource ??
        (input.kind === "custom" ? "Сайт" : "Интернет-магазин"),
      status: "new",
      configuration: input.configuration,
      items: orderItems,
      note: "Новая заявка с сайта",
    })
    .returning();
  if (!created) {
    res.status(500).json({ error: "Не удалось сохранить заказ." });
    return;
  }
  res
    .status(201)
    .json(CreateFurnitureOrderResponse.parse(serializeOrder(created)));
});

router.get("/furniture/orders/:orderId", async (req, res): Promise<void> => {
  await ensureFurnitureSeeds();
  const params = GetFurnitureOrderParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [order] = await db
    .select()
    .from(furnitureOrdersTable)
    .where(eq(furnitureOrdersTable.id, params.data.orderId))
    .limit(1);
  if (!order) {
    res.status(404).json({ error: "Заказ не найден." });
    return;
  }
  res.json(GetFurnitureOrderResponse.parse(serializeOrder(order)));
});

router.patch("/furniture/orders/:orderId", async (req, res): Promise<void> => {
  await ensureFurnitureSeeds();
  const params = UpdateFurnitureOrderParams.safeParse(req.params);
  const body = UpdateFurnitureOrderBody.safeParse(req.body);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  let updated: FurnitureOrder | null;
  try {
    updated = await updateFurnitureOrderStage(
      params.data.orderId,
      body.data.status,
      body.data.note,
    );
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
  res.json(UpdateFurnitureOrderResponse.parse(serializeOrder(updated)));
});

router.get("/furniture/dashboard", async (_req, res): Promise<void> => {
  await ensureFurnitureSeeds();
  const [orders, materials, reservations] = await Promise.all([
    db
      .select({
        status: furnitureOrdersTable.status,
        count: sql<number>`count(*)`,
        total: sql<number>`coalesce(sum(${furnitureOrdersTable.totalPrice}), 0)`,
      })
      .from(furnitureOrdersTable)
      .groupBy(furnitureOrdersTable.status),
    db.select().from(furnitureMaterialsTable),
    db.select().from(furnitureMaterialReservationsTable)
      .where(eq(furnitureMaterialReservationsTable.state, "reserved")),
  ]);
  const totalOrders = orders.reduce((sum, row) => sum + Number(row.count), 0);
  const newOrders = orders.find((row) => row.status === "new");
  const completedOrders = orders.find((row) => row.status === "completed");
  const inProduction = orders
    .filter((row) => ["measure", "workshop", "assembly", "delivery"].includes(row.status))
    .reduce((sum, row) => sum + Number(row.count), 0);
  const totalValue = orders.reduce((sum, row) => sum + Number(row.total), 0);
  const reservedByMaterial = new Map<number, number>();
  for (const reservation of reservations) {
    reservedByMaterial.set(
      reservation.materialId,
      (reservedByMaterial.get(reservation.materialId) ?? 0) + reservation.quantity,
    );
  }
  const lowStockMaterials = materials.filter((material) =>
    material.stock - (reservedByMaterial.get(material.id) ?? 0) < material.minimumStock,
  ).length;

  res.json(
    GetFurnitureDashboardResponse.parse({
      totalOrders,
      newOrders: Number(newOrders?.count ?? 0),
      inProduction,
      completedOrders: Number(completedOrders?.count ?? 0),
      totalValue,
      lowStockMaterials,
    }),
  );
});

export default router;
