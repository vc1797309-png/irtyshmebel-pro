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
  db,
  furnitureMaterialsTable,
  furnitureOrdersTable,
  furnitureProductsTable,
  furnitureProjectsTable,
  type FurnitureMaterial,
  type FurnitureOrder,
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
    imageUrl: "/oak-sideboard.jpg",
    badge: "Хит",
  },
  {
    name: "Прихожая «Лофт-55»",
    category: "hallway" as const,
    description: "Компактная система хранения для небольшой прихожей.",
    price: 74900,
    widthMm: 1600,
    stock: 4,
    imageUrl: "/oak-sideboard.jpg",
    badge: null,
  },
  {
    name: "Стол из массива дуба",
    category: "dining" as const,
    description: "Обеденный стол с натуральной дубовой столешницей.",
    price: 68500,
    widthMm: 1400,
    stock: 1,
    imageUrl: "/oak-sideboard.jpg",
    badge: "Массив",
  },
  {
    name: "Барные стулья «Тёплый дуб»",
    category: "chairs" as const,
    description: "Комплект из двух стульев с мягким льняным сиденьем.",
    price: 32800,
    widthMm: 480,
    stock: 5,
    imageUrl: "/oak-sideboard.jpg",
    badge: null,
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
    imageUrl: "/oak-sideboard.jpg",
  },
  {
    title: "Прихожая для семьи в Нефтяниках",
    district: "Советский округ",
    description: "Скамья, закрытые шкафы и место для сезонной одежды.",
    materials: ["МДФ Кашемир", "ЛДСП Дуб Канзас"],
    hardware: "Hettich с доводчиками",
    durationDays: 15,
    price: 167000,
    imageUrl: "/kitchen-studio.jpg",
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
}> = [
  {
    orderNumber: "IM-DEMO-101",
    kind: "custom",
    customerName: "Марина К.",
    phone: "+7 900 000-01-01",
    district: "Центральный",
    address: "Демо-адрес, улица Ленина",
    productName: "Угловая кухня",
    summary: "Демо-заявка: 2800 × 1800 мм, фасады МДФ, встроенная техника.",
    totalPrice: 342000,
    status: "new",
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
  },
  {
    orderNumber: "IM-DEMO-102",
    kind: "custom",
    customerName: "Алексей П.",
    phone: "+7 900 000-01-02",
    district: "Кировский",
    address: "Демо-адрес, улица Крупской",
    productName: "Шкаф-купе",
    summary: "Демо-заявка: 2100 × 600 мм, антресоль, зеркало.",
    totalPrice: 174000,
    status: "workshop",
    configuration: {
      layout: "wardrobe",
      widthMm: 2100,
      depthMm: 600,
      materialIds: [1, 4],
      appliances: [],
      mezzanine: true,
    },
    items: [],
    note: "Демонстрационные данные",
  },
  {
    orderNumber: "IM-DEMO-103",
    kind: "store",
    customerName: "Елена С.",
    phone: "+7 900 000-01-03",
    district: "Советский",
    address: "Демо-адрес, проспект Мира",
    productName: "Прихожая «Лофт-55»",
    summary: "Демо-покупка: комплект в наличии, доставка и сборка.",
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
  },
];

async function ensureFurnitureSeeds(): Promise<void> {
  await Promise.all([
    db.insert(furnitureMaterialsTable).values(seedMaterials).onConflictDoNothing(),
    db.insert(furnitureProductsTable).values(seedProducts).onConflictDoNothing(),
    db.insert(furnitureProjectsTable).values(seedProjects).onConflictDoNothing(),
    db.insert(furnitureOrdersTable).values(seedOrders).onConflictDoNothing(),
  ]);
}

function serializeOrder(
  order: FurnitureOrder,
): Omit<FurnitureOrder, "createdAt" | "updatedAt"> & {
  createdAt: string;
  updatedAt: string;
} {
  return {
    ...order,
    createdAt: order.createdAt.toISOString(),
    updatedAt: order.updatedAt.toISOString(),
  };
}

function serializeMaterial(material: FurnitureMaterial) {
  return { ...material, updatedAt: material.updatedAt.toISOString() };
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

  res.json(GetFurnitureMaterialsResponse.parse(rows.map(serializeMaterial)));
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

  res.json(UpdateFurnitureMaterialResponse.parse(serializeMaterial(updated)));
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
  const [updated] = await db
    .update(furnitureOrdersTable)
    .set({ status: body.data.status, note: body.data.note })
    .where(eq(furnitureOrdersTable.id, params.data.orderId))
    .returning();
  if (!updated) {
    res.status(404).json({ error: "Заказ не найден." });
    return;
  }
  res.json(UpdateFurnitureOrderResponse.parse(serializeOrder(updated)));
});

router.get("/furniture/dashboard", async (_req, res): Promise<void> => {
  await ensureFurnitureSeeds();
  const [orders, inventory] = await Promise.all([
    db
      .select({
        status: furnitureOrdersTable.status,
        count: sql<number>`count(*)`,
        total: sql<number>`coalesce(sum(${furnitureOrdersTable.totalPrice}), 0)`,
      })
      .from(furnitureOrdersTable)
      .groupBy(furnitureOrdersTable.status),
    db
      .select({ count: sql<number>`count(*)` })
      .from(furnitureMaterialsTable)
      .where(sql`${furnitureMaterialsTable.stock} < 10`),
  ]);
  const totalOrders = orders.reduce((sum, row) => sum + Number(row.count), 0);
  const newOrders = orders.find((row) => row.status === "new");
  const completedOrders = orders.find((row) => row.status === "completed");
  const inProduction = orders
    .filter((row) => ["measure", "workshop", "assembly", "delivery"].includes(row.status))
    .reduce((sum, row) => sum + Number(row.count), 0);
  const totalValue = orders.reduce((sum, row) => sum + Number(row.total), 0);

  res.json(
    GetFurnitureDashboardResponse.parse({
      totalOrders,
      newOrders: Number(newOrders?.count ?? 0),
      inProduction,
      completedOrders: Number(completedOrders?.count ?? 0),
      totalValue,
      lowStockMaterials: Number(inventory[0]?.count ?? 0),
    }),
  );
});

export default router;
