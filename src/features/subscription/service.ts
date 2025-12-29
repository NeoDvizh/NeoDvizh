import { createSubscription, findActiveSubscriptionByUserId, updateSubscription } from '../../entities/subscription/repository';
import { findTariffById, updateUserTariff, addCredits } from '../../entities/user/repository';
import { createLogger } from '../../shared/lib/logger';

const logger = createLogger('subscription');

export const purchaseSubscription = async (
  userId: string,
  tariffId: string,
  period: 'month' | 'year'
): Promise<{ subscriptionId: string; tokensGranted: number }> => {
  const tariff = await findTariffById(tariffId);
  if (!tariff) throw new Error('Tariff not found');

  const existingSub = await findActiveSubscriptionByUserId(userId);
  if (existingSub) {
    await updateSubscription(existingSub.id, { status: 'canceled' });
  }

  const now = new Date();
  const expiresAt = new Date(now);
  let tokensGranted: number;
  let nextTokenCreditAt: Date | null = null;

  if (period === 'year') {
    expiresAt.setFullYear(expiresAt.getFullYear() + 1);
    tokensGranted = tariff.tokensYearMonthly || Math.floor(tariff.tokensYear / 12);
    nextTokenCreditAt = new Date(now);
    nextTokenCreditAt.setMonth(nextTokenCreditAt.getMonth() + 1);
  } else {
    expiresAt.setMonth(expiresAt.getMonth() + 1);
    tokensGranted = tariff.tokensMonth;
  }

  const subscription = await createSubscription({
    userId,
    tariffId,
    billingPeriod: period === 'year' ? 'yearly' : 'monthly',
    status: 'active',
    startedAt: now,
    expiresAt,
    nextTokenCreditAt,
  });

  await updateUserTariff(userId, tariffId, subscription.id, expiresAt);
  await addCredits(userId, tokensGranted);

  logger.info({ userId, tariffId, period, tokensGranted }, 'Subscription created');
  return { subscriptionId: subscription.id, tokensGranted };
};

export const getTokenPrice = async (userId: string): Promise<number> => {
  const sub = await findActiveSubscriptionByUserId(userId);
  if (!sub) return 10;

  const tariff = await findTariffById(sub.tariffId);
  if (!tariff) return 10;

  return parseFloat(tariff.tokenPrice);
};
