import { env } from '../../shared/config/env';
import { createPayment, findPaymentById, findPaymentByYookassaId, updatePaymentStatus } from '../../entities/payment/repository';
import { addCredits, findUserById, findTariffById } from '../../entities/user/repository';
import { purchaseSubscription } from '../subscription';
import { createLogger } from '../../shared/lib/logger';
import { v4 as uuidv4 } from 'uuid';

const logger = createLogger('yookassa');
const YOOKASSA_API_URL = 'https://api.yookassa.ru/v3';

interface YookassaPaymentResponse {
  id: string;
  status: string;
  paid: boolean;
  amount: { value: string; currency: string };
  confirmation?: { type: string; confirmation_url: string };
  created_at: string;
  metadata?: Record<string, string>;
}

interface PaymentOptions {
  promoId?: string;
  bonusTokens?: number;
  tariffId?: string;
  period?: 'month' | 'year';
  paymentType?: 'tokens' | 'subscription';
}

// Создание платежа в YooKassa
export const createYookassaPayment = async (
  userId: string,
  amount: number,
  description: string = 'Пополнение баланса токенов',
  options: PaymentOptions = {}
): Promise<{ paymentId: string; confirmationUrl: string }> => {
  const user = await findUserById(userId);
  if (!user) throw new Error('User not found');

  const paymentType = options.paymentType || 'tokens';
  
  // Создаём запись в нашей БД
  const payment = await createPayment({
    userId,
    amount,
    description,
    status: 'pending',
    paymentType,
    metadata: { 
      source: 'web',
      tariffId: options.tariffId || '',
      period: options.period || '',
    },
  });

  const idempotenceKey = uuidv4();
  const authHeader = Buffer.from(`${env.YOOKASSA_SHOP_ID}:${env.YOOKASSA_SECRET_KEY}`).toString('base64');

  const response = await fetch(`${YOOKASSA_API_URL}/payments`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Basic ${authHeader}`,
      'Idempotence-Key': idempotenceKey,
    },
    body: JSON.stringify({
      amount: { value: amount.toFixed(2), currency: 'RUB' },
      capture: true,
      confirmation: {
        type: 'redirect',
        return_url: `${env.YOOKASSA_RETURN_URL}?payment_id=${payment.id}`,
      },
      description,
      receipt: {
        customer: { email: user.email },
        items: [{
          description: paymentType === 'subscription' ? 'Подписка на сервис' : 'Токены для генерации контента',
          quantity: '1',
          amount: { value: amount.toFixed(2), currency: 'RUB' },
          vat_code: 1,
          payment_mode: 'full_payment',
          payment_subject: 'service',
        }],
      },
      metadata: {
        internal_payment_id: payment.id,
        user_id: userId,
        payment_type: paymentType,
        tariff_id: options.tariffId || '',
        period: options.period || '',
      },
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    logger.error({ error, status: response.status }, 'YooKassa payment creation failed');
    throw new Error(`YooKassa error: ${error}`);
  }

  const data: YookassaPaymentResponse = await response.json();
  await updatePaymentStatus(payment.id, 'pending', data.id);
  logger.info({ paymentId: payment.id, yookassaId: data.id, paymentType }, 'Payment created');

  return { paymentId: payment.id, confirmationUrl: data.confirmation?.confirmation_url || '' };
};

// Проверка статуса платежа
export const checkPaymentStatus = async (paymentId: string): Promise<string> => {
  const payment = await findPaymentById(paymentId);
  if (!payment || !payment.yookassaPaymentId) return 'not_found';

  const authHeader = Buffer.from(`${env.YOOKASSA_SHOP_ID}:${env.YOOKASSA_SECRET_KEY}`).toString('base64');
  const response = await fetch(`${YOOKASSA_API_URL}/payments/${payment.yookassaPaymentId}`, {
    headers: { 'Authorization': `Basic ${authHeader}` },
  });

  if (!response.ok) return 'error';
  const data: YookassaPaymentResponse = await response.json();
  return data.status;
};

// Обработка webhook от YooKassa
export const processYookassaWebhook = async (body: any): Promise<{ success: boolean; message: string }> => {
  const { event, object } = body;
  logger.info({ event, paymentId: object?.id }, 'Received YooKassa webhook');

  if (event === 'payment.succeeded') {
    const yookassaPaymentId = object.id;
    const payment = await findPaymentByYookassaId(yookassaPaymentId);

    if (!payment) {
      logger.warn({ yookassaPaymentId }, 'Payment not found');
      return { success: false, message: 'Payment not found' };
    }

    if (payment.status === 'succeeded') {
      return { success: true, message: 'Already processed' };
    }

    await updatePaymentStatus(payment.id, 'succeeded');

    // Проверяем тип платежа
    const metadata = payment.metadata as any;
    const paymentType = payment.paymentType || metadata?.payment_type || 'tokens';

    if (paymentType === 'subscription' && (metadata?.tariffId || metadata?.tariff_id) && metadata?.period) {
      // Активируем подписку
      const result = await purchaseSubscription(payment.userId, metadata.tariffId || metadata.tariff_id, metadata.period);
      logger.info({ paymentId: payment.id, userId: payment.userId, subscriptionId: result.subscriptionId, tokens: result.tokensGranted }, 'Subscription activated');
    } else {
      // Просто добавляем токены
      await addCredits(payment.userId, payment.amount);
      logger.info({ paymentId: payment.id, userId: payment.userId, amount: payment.amount }, 'Tokens added');
    }

    return { success: true, message: 'Payment processed' };
  }

  if (event === 'payment.canceled') {
    const yookassaPaymentId = object.id;
    const payment = await findPaymentByYookassaId(yookassaPaymentId);
    if (payment) {
      await updatePaymentStatus(payment.id, 'canceled');
      logger.info({ paymentId: payment.id }, 'Payment canceled');
    }
    return { success: true, message: 'Payment canceled' };
  }

  return { success: true, message: 'Event ignored' };
};
