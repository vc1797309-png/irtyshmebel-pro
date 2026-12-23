import { clerkClient, getAuth } from "@clerk/express";
import type { RequestHandler } from "express";

export async function isSiteEditor(userId: string): Promise<boolean> {
  const allowedEmail = process.env.SITE_EDITOR_EMAIL?.trim().toLowerCase();
  if (!allowedEmail) return false;

  const user = await clerkClient.users.getUser(userId);
  const primaryEmail = user.emailAddresses.find(
    (address) => address.id === user.primaryEmailAddressId,
  );

  return (
    primaryEmail?.verification?.status === "verified" &&
    primaryEmail.emailAddress.toLowerCase() === allowedEmail
  );
}

export const requireEditor: RequestHandler = async (req, res, next) => {
  if (process.env.FURNITURE_PUBLIC_DEMO === "true") {
    res.status(503).json({
      error: "Редакторские действия отключены в публичной демо-версии.",
    });
    return;
  }

  const { userId } = getAuth(req);
  if (!userId) {
    res.status(401).json({ error: "Для публикации войдите в аккаунт редактора." });
    return;
  }

  try {
    if (!(await isSiteEditor(userId))) {
      res.status(403).json({ error: "У этого аккаунта нет прав редактора." });
      return;
    }
    next();
  } catch (error) {
    req.log.error({ err: error }, "Could not check school editor access");
    res.status(503).json({ error: "Не удалось проверить права редактора." });
  }
};
