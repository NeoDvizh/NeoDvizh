import { getSubscriptionsDueForTopup, updateSubscription } from '../entities/subscription/repository';
import { addCredits, findTariffById } from '../entities/user/repository';
import { createLogger } from '../shared/lib/logger';

const logger = createLogger('subscription-worker');

export const processSubscriptionTopups = async (): Promise<void> => {
  const now = new Date();
  const subscriptions = await getSubscriptionsDueForTopup(now);

  logger.info({ count: subscriptions.length }, 'Processing subscription topups');

  for (const sub of subscriptions) {
    try {
      if (sub.expiresAt < now) {
        await updateSubscription(sub.id, { status: 'expired' });
        logger.info({ subscriptionId: sub.id }, 'Subscription expired');
        continue;
      }

      const tariff = await findTariffById(sub.tariffId);
      if (!tariff) {
        logger.error({ subscriptionId: sub.id }, 'Tariff not found');
        continue;
      }

      const tokensToCredit = tariff.tokensYearMonthly || Math.floor(tariff.tokensYear / 12);
      await addCredits(sub.userId, tokensToCredit);

      const nextCredit = new Date(sub.nextTokenCreditAt!);
      nextCredit.setMonth(nextCredit.getMonth() + 1);
      await updateSubscription(sub.id, { nextTokenCreditAt: nextCredit });

      logger.info({ subscriptionId: sub.id, userId: sub.userId, tokens: tokensToCredit }, 'Monthly tokens credited');
    } catch (error) {
      logger.error({ subscriptionId: sub.id, error }, 'Failed to process subscription topup');
    }
  }
};

export const startSubscriptionWorker = (): void => {
  logger.info('Subscription worker started');
  setInterval(processSubscriptionTopups, 60 * 60 * 1000);
  processSubscriptionTopups();
};
