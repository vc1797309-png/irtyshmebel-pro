import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  real,
  serial,
  text,
  timestamp,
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
export type FurnitureOrderStatus =
  | "new"
  | "measure"
  | "workshop"
  | "assembly"
  | "delivery"
  | "completed";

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

export type FurnitureMaterial = typeof furnitureMaterialsTable.$inferSelect;
export type FurnitureProduct = typeof furnitureProductsTable.$inferSelect;
export type FurnitureProject = typeof furnitureProjectsTable.$inferSelect;
export type FurnitureOrder = typeof furnitureOrdersTable.$inferSelect;
