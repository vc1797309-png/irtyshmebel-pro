import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  real,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export type FurnitureMaterialCategory =
  | "board"
  | "facade"
  | "countertop"
  | "hardware"
  | "textile";

export type FurnitureProductCategory =
  | "kitchen"
  | "wardrobe"
  | "hallway"
  | "dining"
  | "chairs";

export type FurnitureOrderKind = "custom" | "store";
export type FurnitureStaffRole = "owner" | "manager" | "technologist";
export type FurnitureOrderStatus =
  | "new"
  | "measure"
  | "workshop"
  | "assembly"
  | "delivery"
  | "completed"
  | "cancelled";

export type FurnitureProductionStage =
  | "measure_project"
  | "materials"
  | "cutting"
  | "assembly_check"
  | "delivery_install";

export type FurnitureOrderPart = {
  id: string;
  name: string;
  widthMm: number;
  heightMm: number;
  quantity: number;
  edgeMm: 0 | 0.4 | 2;
  grainDirection: "horizontal" | "vertical" | "none";
  canRotate: boolean;
  materialId?: number;
};

export type FurnitureMeasurement = {
  corners90: boolean;
  wallMaterial: "concrete" | "brick" | "drywall" | "other" | "";
  gasRiser: boolean;
  waterOutlets: boolean;
  ventilation: boolean;
  floor: number | null;
  freightElevator: boolean;
  notes: string;
  photos: string[];
};

export type FurnitureInstallationChecklistItem = {
  id: string;
  label: string;
  checked: boolean;
  checkedAt: string | null;
};

export type FurnitureInstallationChecklist = {
  items: FurnitureInstallationChecklistItem[];
};

export type FurnitureClaim = {
  id: string;
  partName: string;
  reason: string;
  status: "open" | "resolved";
  createdAt: string;
  estimatedLoss?: number;
  responsibleMaster?: string | null;
};

export type FurnitureLaborLine = {
  id: string;
  stage: "measurement" | "cutting" | "edging" | "assembly" | "installation";
  master: string;
  quantity: number;
  ratePerUnit: number;
  amount: number;
};

export type FurnitureOrderConfiguration = {
  layout: "straight" | "corner" | "u-shaped" | "island" | "wardrobe";
  widthMm: number;
  depthMm: number;
  materialIds: number[];
  appliances: string[];
  mezzanine: boolean;
};

export type FurnitureOrderItem = {
  productId: number;
  name: string;
  quantity: number;
  unitPrice: number;
};

export const furnitureMaterialsTable = pgTable(
  "furniture_materials",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull().unique(),
    category: text("category").$type<FurnitureMaterialCategory>().notNull(),
    brand: text("brand").notNull(),
    unit: text("unit").notNull(),
    pricePerUnit: integer("price_per_unit").notNull(),
    stock: real("stock").notNull().default(0),
    minimumStock: real("minimum_stock").notNull().default(5),
    texture: text("texture").notNull().default("oak"),
    durability: text("durability").notNull(),
    available: boolean("available").notNull().default(true),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => ({
    categoryIdx: index("furniture_materials_category_idx").on(table.category),
  }),
);

export const furnitureProductsTable = pgTable(
  "furniture_products",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull().unique(),
    category: text("category").$type<FurnitureProductCategory>().notNull(),
    description: text("description").notNull(),
    price: integer("price").notNull(),
    widthMm: integer("width_mm").notNull(),
    stock: integer("stock").notNull().default(0),
    imageUrl: text("image_url").notNull(),
    badge: text("badge"),
  },
  (table) => ({
    categoryIdx: index("furniture_products_category_idx").on(table.category),
  }),
);

export const furnitureProjectsTable = pgTable("furniture_projects", {
  id: serial("id").primaryKey(),
  title: text("title").notNull().unique(),
  district: text("district").notNull(),
  description: text("description").notNull(),
  materials: text("materials").array().notNull().default([]),
  hardware: text("hardware").notNull(),
  durationDays: integer("duration_days").notNull(),
  price: integer("price").notNull(),
  imageUrl: text("image_url").notNull(),
});

export const furnitureOrdersTable = pgTable(
  "furniture_orders",
  {
    id: serial("id").primaryKey(),
    orderNumber: text("order_number").notNull().unique(),
    kind: text("kind").$type<FurnitureOrderKind>().notNull(),
    customerName: text("customer_name").notNull(),
    phone: text("phone").notNull(),
    district: text("district").notNull(),
    address: text("address"),
    productName: text("product_name").notNull(),
    summary: text("summary").notNull(),
    totalPrice: integer("total_price").notNull(),
    status: text("status")
      .$type<FurnitureOrderStatus>()
      .notNull()
      .default("new"),
    configuration: jsonb("configuration")
      .$type<FurnitureOrderConfiguration>()
      .notNull(),
    items: jsonb("items").$type<FurnitureOrderItem[]>().notNull().default([]),
    note: text("note").notNull().default(""),
    productionStage: text("production_stage")
      .$type<FurnitureProductionStage>()
      .notNull()
      .default("measure_project"),
    plannedInstallDate: date("planned_install_date", { mode: "string" }),
    prepaymentAmount: integer("prepayment_amount").notNull().default(0),
    leadSource: text("lead_source").notNull().default("Сайт"),
    technicianComment: text("technician_comment").notNull().default("Демонстрационный заказ"),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    trackingTokenHash: text("tracking_token_hash").unique(),
    consentAcceptedAt: timestamp("consent_accepted_at", { withTimezone: true }),
    privacyPolicyVersion: text("privacy_policy_version"),
    measurement: jsonb("measurement").$type<FurnitureMeasurement>().notNull().default({
      corners90: false,
      wallMaterial: "",
      gasRiser: false,
      waterOutlets: false,
      ventilation: false,
      floor: null,
      freightElevator: false,
      notes: "",
      photos: [],
    }),
    installationChecklist: jsonb("installation_checklist")
      .$type<FurnitureInstallationChecklist>()
      .notNull()
      .default({ items: [] }),
    parts: jsonb("parts").$type<FurnitureOrderPart[]>().notNull().default([]),
    claims: jsonb("claims").$type<FurnitureClaim[]>().notNull().default([]),
    labor: jsonb("labor").$type<FurnitureLaborLine[]>().notNull().default([]),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => ({
    statusCreatedIdx: index("furniture_orders_status_created_idx").on(
      table.status,
      table.createdAt,
    ),
  }),
);

export const furnitureMaterialReservationsTable = pgTable(
  "furniture_material_reservations",
  {
    id: serial("id").primaryKey(),
    orderId: integer("order_id")
      .notNull()
      .references(() => furnitureOrdersTable.id, { onDelete: "cascade" }),
    materialId: integer("material_id")
      .notNull()
      .references(() => furnitureMaterialsTable.id, { onDelete: "cascade" }),
    quantity: real("quantity").notNull(),
    state: text("state")
      .$type<"reserved" | "consumed" | "released">()
      .notNull()
      .default("reserved"),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => ({
    orderMaterialUnique: uniqueIndex("furniture_material_reservations_order_material_uidx").on(
      table.orderId,
      table.materialId,
    ),
    materialStateIdx: index("furniture_material_reservations_material_state_idx").on(
      table.materialId,
      table.state,
    ),
  }),
);

export const furnitureOffcutsTable = pgTable(
  "furniture_offcuts",
  {
    id: serial("id").primaryKey(),
    materialId: integer("material_id")
      .notNull()
      .references(() => furnitureMaterialsTable.id, { onDelete: "cascade" }),
    widthMm: integer("width_mm").notNull(),
    heightMm: integer("height_mm").notNull(),
    state: text("state").$type<"available" | "reserved" | "consumed">().notNull().default("available"),
    reservedOrderId: integer("reserved_order_id").references(() => furnitureOrdersTable.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
  },
  (table) => ({
    materialStateIdx: index("furniture_offcuts_material_state_idx").on(table.materialId, table.state),
    reservedOrderIdx: index("furniture_offcuts_reserved_order_idx").on(table.reservedOrderId),
  }),
);

export const furnitureLaborRatesTable = pgTable("furniture_labor_rates", {
  stage: text("stage")
    .$type<FurnitureLaborLine["stage"]>()
    .primaryKey(),
  master: text("master").notNull(),
  unit: text("unit").notNull(),
  ratePerUnit: integer("rate_per_unit").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export const furnitureDemoSeedVersionsTable = pgTable("furniture_demo_seed_versions", {
  version: text("version").primaryKey(),
  appliedAt: timestamp("applied_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const furnitureSupplierRequestsTable = pgTable(
  "furniture_supplier_requests",
  {
    id: serial("id").primaryKey(),
    materialId: integer("material_id")
      .notNull()
      .references(() => furnitureMaterialsTable.id, { onDelete: "cascade" }),
    quantity: real("quantity").notNull(),
    note: text("note").notNull().default("Демонстрационный черновик"),
    state: text("state").notNull().default("draft"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    stateCreatedIdx: index("furniture_supplier_requests_state_created_idx").on(
      table.state,
      table.createdAt,
    ),
  }),
);

export const furnitureAuditLogTable = pgTable(
  "furniture_audit_log",
  {
    id: serial("id").primaryKey(),
    actorClerkId: text("actor_clerk_id").notNull(),
    actorRole: text("actor_role").$type<FurnitureStaffRole>().notNull(),
    action: text("action").notNull(),
    resource: text("resource").notNull(),
    resourceId: text("resource_id"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    createdAtIdx: index("furniture_audit_log_created_at_idx").on(table.createdAt),
    actorIdx: index("furniture_audit_log_actor_idx").on(table.actorClerkId),
  }),
);

export const furniturePublicRequestLimitsTable = pgTable(
  "furniture_public_request_limits",
  {
    id: serial("id").primaryKey(),
    ipHash: text("ip_hash").notNull(),
    windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
    count: integer("count").notNull().default(0),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => ({
    ipWindowUnique: uniqueIndex("furniture_public_request_limits_ip_window_uidx").on(
      table.ipHash,
      table.windowStart,
    ),
    windowIdx: index("furniture_public_request_limits_window_idx").on(table.windowStart),
  }),
);

export type FurnitureMaterial = typeof furnitureMaterialsTable.$inferSelect;
export type FurnitureProduct = typeof furnitureProductsTable.$inferSelect;
export type FurnitureProject = typeof furnitureProjectsTable.$inferSelect;
export type FurnitureOrder = typeof furnitureOrdersTable.$inferSelect;
export type FurnitureMaterialReservation =
  typeof furnitureMaterialReservationsTable.$inferSelect;
export type FurnitureLaborRate = typeof furnitureLaborRatesTable.$inferSelect;
export type FurnitureSupplierRequest =
  typeof furnitureSupplierRequestsTable.$inferSelect;
