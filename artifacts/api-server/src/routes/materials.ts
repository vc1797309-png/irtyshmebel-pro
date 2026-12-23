import { randomUUID } from "node:crypto";
import { desc, eq, sql } from "drizzle-orm";
import {
  CreateMaterialBody,
  CreateMaterialResponse,
  DeleteMaterialParams,
  GetEditorStatusResponse,
  GetMaterialsQueryParams,
  GetMaterialsResponse,
  GetSchoolSummaryResponse,
} from "@workspace/api-zod";
import { db, materialsTable } from "@workspace/db";
import { Router, type IRouter } from "express";
import { getAuth } from "@clerk/express";
import { isSiteEditor, requireEditor } from "../middlewares/editorAuth";
import { ObjectStorageService } from "../lib/objectStorage";

const router: IRouter = Router();
const objectStorage = new ObjectStorageService();

function serializeMaterial(
  material: typeof materialsTable.$inferSelect,
): {
  id: string;
  title: string;
  description: string;
  section:
    | "photos"
    | "videos"
    | "pilgrimages"
    | "events"
    | "temple-lessons"
    | "achievements"
    | "first-steps"
    | "library";
  mediaType: "image" | "video" | "document" | "link";
  objectPath: string | null;
  externalUrl: string | null;
  createdAt: string;
} {
  return {
    ...material,
    section: material.section as
      | "photos"
      | "videos"
      | "pilgrimages"
      | "events"
      | "temple-lessons"
      | "achievements"
      | "first-steps"
      | "library",
    mediaType: material.mediaType as "image" | "video" | "document" | "link",
    createdAt: material.createdAt.toISOString(),
  };
}

router.get("/materials", async (req, res): Promise<void> => {
  const parsed = GetMaterialsQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const rows = parsed.data.section
    ? await db
        .select()
        .from(materialsTable)
        .where(eq(materialsTable.section, parsed.data.section))
        .orderBy(desc(materialsTable.createdAt))
    : await db
        .select()
        .from(materialsTable)
        .orderBy(desc(materialsTable.createdAt));

  res.json(GetMaterialsResponse.parse(rows.map(serializeMaterial)));
});

router.get("/materials/summary", async (_req, res): Promise<void> => {
  const [rows, grouped, recent] = await Promise.all([
    db.select({ count: sql<number>`count(*)` }).from(materialsTable),
    db
      .select({
        section: materialsTable.section,
        count: sql<number>`count(*)`,
      })
      .from(materialsTable)
      .groupBy(materialsTable.section),
    db
      .select()
      .from(materialsTable)
      .orderBy(desc(materialsTable.createdAt))
      .limit(4),
  ]);

  res.json(
    GetSchoolSummaryResponse.parse({
      totalMaterials: Number(rows[0]?.count ?? 0),
      sections: grouped.map((row) => ({
        section: row.section,
        count: Number(row.count),
      })),
      recent: recent.map(serializeMaterial),
    }),
  );
});

router.get("/editor/status", async (req, res): Promise<void> => {
  if (process.env.FURNITURE_PUBLIC_DEMO === "true") {
    res.json(GetEditorStatusResponse.parse({ isEditor: false }));
    return;
  }

  const { userId } = getAuth(req);
  let isEditor = false;
  if (userId) {
    try {
      isEditor = await isSiteEditor(userId);
    } catch (error) {
      req.log.error({ err: error }, "Could not check school editor status");
      res.status(503).json({ error: "Не удалось проверить права редактора." });
      return;
    }
  }
  res.json(GetEditorStatusResponse.parse({ isEditor }));
});

router.post("/materials", requireEditor, async (req, res): Promise<void> => {
  const parsed = CreateMaterialBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const input = parsed.data;
  const objectPath = input.objectPath ?? null;
  const externalUrl = input.externalUrl ?? null;
  const isLink = input.mediaType === "link";
  let externalProtocol: string | undefined;
  if (externalUrl) {
    try {
      externalProtocol = new URL(externalUrl).protocol;
    } catch {
      externalProtocol = undefined;
    }
  }

  if (
    (isLink && (!externalUrl || objectPath)) ||
    (!isLink && (!objectPath || externalUrl)) ||
    (externalUrl && externalProtocol !== "http:" && externalProtocol !== "https:") ||
    (objectPath && !/^\/objects\/uploads\/[a-f\d-]{36}$/i.test(objectPath))
  ) {
    res.status(400).json({
      error: "Для публикации добавьте подходящий файл или одну внешнюю ссылку.",
    });
    return;
  }

  if (objectPath) {
    const { userId } = getAuth(req);
    if (!userId) {
      res.status(401).json({ error: "Требуется вход редактора." });
      return;
    }
    try {
      await objectStorage.trySetObjectEntityAclPolicy(objectPath, {
        owner: userId,
        visibility: "public",
      });
    } catch (error) {
      req.log.error({ err: error }, "Could not publish uploaded media");
      res.status(400).json({ error: "Загруженный файл не найден." });
      return;
    }
  }

  const [created] = await db
    .insert(materialsTable)
    .values({
      id: randomUUID(),
      title: input.title.trim(),
      description: input.description?.trim() ?? "",
      section: input.section,
      mediaType: input.mediaType,
      objectPath,
      externalUrl,
    })
    .returning();

  if (!created) {
    res.status(500).json({ error: "Не удалось сохранить материал." });
    return;
  }

  res.status(201).json(
    CreateMaterialResponse.parse(serializeMaterial(created)),
  );
});

router.delete(
  "/materials/:materialId",
  requireEditor,
  async (req, res): Promise<void> => {
    const parsed = DeleteMaterialParams.safeParse(req.params);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }

    const [removed] = await db
      .delete(materialsTable)
      .where(eq(materialsTable.id, parsed.data.materialId))
      .returning();
    if (!removed) {
      res.status(404).json({ error: "Материал не найден." });
      return;
    }

    if (removed.objectPath) {
      try {
        await objectStorage.deleteObjectEntity(removed.objectPath);
      } catch (error) {
        req.log.warn({ err: error }, "Could not remove stored school media");
      }
    }

    res.status(204).send();
  },
);

export default router;
