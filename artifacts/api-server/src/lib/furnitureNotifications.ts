export type FurnitureNotificationStatus = "disabled" | "sent" | "failed";

type FurnitureNotificationEvent = {
  orderNumber: string;
  productName: string;
  totalPrice: number;
  stageLabel?: string;
};

export async function sendFurnitureTelegramNotification(
  event: FurnitureNotificationEvent,
): Promise<FurnitureNotificationStatus> {
  const token = process.env.FURNITURE_TELEGRAM_BOT_TOKEN?.trim();
  const chatId = process.env.FURNITURE_TELEGRAM_CHAT_ID?.trim();
  if (!token && !chatId) return "disabled";
  if (!token || !chatId) return "failed";

  const text = event.stageLabel
    ? `ИртышМебель: заказ ${event.orderNumber} · этап «${event.stageLabel}».`
    : `ИртышМебель: новая заявка ${event.orderNumber} · ${event.productName} · ${new Intl.NumberFormat("ru-RU").format(event.totalPrice)} ₽.`;
  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        disable_web_page_preview: true,
      }),
      signal: AbortSignal.timeout(3_000),
    });
    return response.ok ? "sent" : "failed";
  } catch {
    return "failed";
  }
}
