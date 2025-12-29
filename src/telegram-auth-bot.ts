import { Telegraf } from 'telegraf';
import Redis from 'ioredis';

const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');
const bot = new Telegraf(process.env.TELEGRAM_BOT_TOKEN || '');

export async function createAuthToken(): Promise<string> {
  const token = require('crypto').randomBytes(16).toString('hex');
  await redis.setex(`tg_auth:${token}`, 300, JSON.stringify({ status: 'pending' }));
  return token;
}

export async function getAuthStatus(token: string) {
  const data = await redis.get(`tg_auth:${token}`);
  return data ? JSON.parse(data) : null;
}

export async function clearAuthToken(token: string) {
  await redis.del(`tg_auth:${token}`);
}

bot.start(async (ctx) => {
  const payload = ctx.startPayload;
  if (payload) {
    const auth = await getAuthStatus(payload);
    if (!auth) {
      return ctx.reply('❌ Ссылка устарела. Попробуйте войти заново на сайте moy-ai.ru');
    }
    if (auth.status === 'confirmed') {
      return ctx.reply('✅ Вы уже подтвердили вход. Вернитесь в браузер.');
    }
    await ctx.reply(
      `🔐 Вход на MoyAI\n\nПривет, ${ctx.from.first_name}!\nНажмите кнопку для подтверждения:`,
      { reply_markup: { inline_keyboard: [[{ text: '✅ Войти на moy-ai.ru', callback_data: `auth_${payload}` }]] } }
    );
  } else {
    await ctx.reply('👋 Для входа перейдите на moy-ai.ru');
  }
});

bot.action(/auth_(.+)/, async (ctx) => {
  const token = ctx.match[1];
  await redis.setex(`tg_auth:${token}`, 300, JSON.stringify({
    status: 'confirmed',
    telegramId: String(ctx.from.id),
    firstName: ctx.from.first_name
  }));
  await ctx.answerCbQuery('✅ Успешно!');
  await ctx.editMessageText('✅ Вход подтверждён! Вернитесь в браузер.');
});

export async function startBot() {
  await bot.launch();
  console.log('Telegram auth bot started');
}

export { bot };
