import { Elysia, t } from "elysia";
import { db } from "../../shared/lib/database";
import { users } from "../../entities/user/schema";
import { eq } from "drizzle-orm";
import crypto from "crypto";

const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || "";

function verifyTelegramAuth(data: any): boolean {
  const { hash, ...rest } = data;
  const checkString = Object.keys(rest).sort().map(k => `${k}=${rest[k]}`).join("\n");
  const secretKey = crypto.createHash("sha256").update(TELEGRAM_BOT_TOKEN).digest();
  const hmac = crypto.createHmac("sha256", secretKey).update(checkString).digest("hex");
  return hmac === hash;
}

export const linkRoutes = new Elysia({ prefix: "/user/link" })
  .post("/telegram", async ({ body, headers }) => {
    const userId = headers["x-user-id"];
    if (!userId) return { success: false, error: "Unauthorized" };

    if (!verifyTelegramAuth(body)) {
      return { success: false, error: "Invalid Telegram data" };
    }

    await db.update(users).set({ telegramId: String(body.id) }).where(eq(users.id, userId));
    return { success: true };
  }, {
    body: t.Object({
      id: t.Number(),
      first_name: t.String(),
      hash: t.String(),
      auth_date: t.Number(),
      username: t.Optional(t.String()),
      photo_url: t.Optional(t.String()),
    })
  })
  .post("/vk", async ({ body, headers }) => {
    const userId = headers["x-user-id"];
    if (!userId) return { success: false, error: "Unauthorized" };

    await db.update(users).set({ vkId: String(body.vk_id) }).where(eq(users.id, userId));
    return { success: true };
  }, {
    body: t.Object({ vk_id: t.String() })
  });
