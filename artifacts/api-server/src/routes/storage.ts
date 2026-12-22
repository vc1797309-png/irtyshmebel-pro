import { Readable } from "node:stream";
import {
  GetStorageObjectParams,
  RequestUploadUrlBody,
  RequestUploadUrlResponse,
} from "@workspace/api-zod";
import { Router, type IRouter } from "express";
import { ObjectStorageService, ObjectNotFoundError } from "../lib/objectStorage";
import { requireEditor } from "../middlewares/editorAuth";

const router: IRouter = Router();
const storage = new ObjectStorageService();
const allowedTypes = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
  "video/mp4",
  "video/webm",
  "video/quicktime",
  "application/pdf",
]);

router.post(
  "/storage/uploads/request-url",
  requireEditor,
  async (req, res): Promise<void> => {
    const parsed = RequestUploadUrlBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }

    const { name, size, contentType } = parsed.data;
    const isVideo = contentType.startsWith("video/");
    const maxBytes = isVideo ? 500 * 1024 * 1024 : 50 * 1024 * 1024;
    if (!allowedTypes.has(contentType.toLowerCase()) || size > maxBytes) {
      res.status(400).json({
        error: isVideo
          ? "Поддерживаются видео MP4, WebM и MOV размером до 500 МБ."
          : "Поддерживаются изображения и PDF размером до 50 МБ.",
      });
      return;
    }

    try {
      const uploadURL = await storage.getObjectEntityUploadURL();
      const objectPath = storage.normalizeObjectEntityPath(uploadURL);
      res.json(
        RequestUploadUrlResponse.parse({
          uploadURL,
          objectPath,
          metadata: { name, size, contentType },
        }),
      );
    } catch (error) {
      req.log.error({ err: error }, "Could not create media upload URL");
      res.status(500).json({ error: "Не удалось подготовить загрузку файла." });
    }
  },
);

router.get("/storage/objects/*path", async (req, res): Promise<void> => {
  try {
    const raw = req.params.path;
    const path = Array.isArray(raw) ? raw.join("/") : raw;
    const parsed = GetStorageObjectParams.safeParse({ objectId: path });
    if (!parsed.success || !/^uploads\/[a-f\d-]{36}$/i.test(path)) {
      res.status(404).json({ error: "Файл не найден." });
      return;
    }
    const objectFile = await storage.getObjectEntityFile(
      `/objects/${parsed.data.objectId}`,
    );
    const response = await storage.downloadObject(objectFile);

    res.status(response.status);
    response.headers.forEach((value, key) => res.setHeader(key, value));
    if (response.body) {
      Readable.fromWeb(response.body as ReadableStream<Uint8Array>).pipe(res);
    } else {
      res.end();
    }
  } catch (error) {
    if (error instanceof ObjectNotFoundError) {
      res.status(404).json({ error: "Файл не найден." });
      return;
    }
    req.log.error({ err: error }, "Could not serve school media");
    res.status(500).json({ error: "Не удалось открыть файл." });
  }
});

export default router;
