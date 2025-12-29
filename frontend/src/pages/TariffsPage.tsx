import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { tariffApi, subscriptionApi, promoApi, type Tariff } from '../lib/api';
import { useAuthStore } from '@/stores/auth';

interface PromoResult { type: string; value: number; discountType?: string; }

export default function TariffsPage() {
  const [tariffs, setTariffs] = useState<Tariff[]>([]);
  const [loading, setLoading] = useState(true);
  const [purchasing, setPurchasing] = useState<string | null>(null);
  const [promoCode, setPromoCode] = useState('');
  const [validating, setValidating] = useState(false);
  // Хранит результат валидации для каждого тарифа
  const [promoResults, setPromoResults] = useState<Record<string, PromoResult | null>>({});
  const { user } = useAuthStore();
  const navigate = useNavigate();

  useEffect(() => {
    tariffApi.getAll().then(setTariffs).finally(() => setLoading(false));
  }, []);

  const validatePromo = async () => {
    if (!promoCode.trim()) return;
    setValidating(true);
    const results: Record<string, PromoResult | null> = {};
    
    // Валидируем промокод для каждого тарифа
    for (const t of tariffs) {
      try {
        const data = await promoApi.validate(promoCode, t.id);
        results[t.id] = data;
      } catch {
        results[t.id] = null;
      }
    }
    setPromoResults(results);
    setValidating(false);
  };

  const handlePurchase = async (tariffId: string, period: 'month' | 'year') => {
    if (!user) { navigate('/login'); return; }
    setPurchasing(`${tariffId}-${period}`);
    try {
      const hasPromo = promoResults[tariffId] !== null && promoResults[tariffId] !== undefined;
      const result = await subscriptionApi.purchase(tariffId, period, hasPromo ? promoCode : undefined);
      window.location.href = result.confirmationUrl;
    } catch (error) {
      alert('Ошибка при создании платежа');
    } finally {
      setPurchasing(null);
    }
  };

  const getDiscountedPrice = (tariffId: string, price: number) => {
    const promo = promoResults[tariffId];
    if (!promo || promo.type !== 'discount') return price;
    if (promo.discountType === 'percent') return Math.round(price * (100 - promo.value) / 100);
    return Math.max(1, price - promo.value);
  };

  const hasValidPromo = Object.values(promoResults).some(r => r !== null);

  if (loading) {
    return <div className="min-h-screen bg-gray-900 text-white flex items-center justify-center">Загрузка...</div>;
  }

  return (
    <div className="min-h-screen bg-gray-900 text-white py-12 px-4">
      <div className="max-w-7xl mx-auto">
        <Link to="/" className="text-blue-400 hover:underline mb-8 inline-block">← На главную</Link>
        <h1 className="text-4xl font-bold mb-4 text-center">Тарифы</h1>
        <p className="text-center text-gray-400 mb-8">Выберите подходящий тариф</p>

        {/* Promo Code Input */}
        <div className="max-w-md mx-auto mb-8">
          <div className="flex gap-2">
            <input type="text" placeholder="Введите промокод" value={promoCode}
              onChange={(e) => { setPromoCode(e.target.value.toUpperCase()); setPromoResults({}); }}
              className="flex-1 px-4 py-2 bg-gray-800 border border-gray-600 rounded-lg focus:outline-none focus:border-purple-500" />
            <button onClick={validatePromo} disabled={validating || !promoCode.trim()}
              className="px-6 py-2 bg-purple-600 hover:bg-purple-700 disabled:bg-gray-600 rounded-lg transition-colors">
              {validating ? '...' : 'Применить'}
            </button>
          </div>
          {hasValidPromo && (
            <p className="mt-2 text-green-400 text-sm">✓ Промокод применён к подходящим тарифам</p>
          )}
          {Object.keys(promoResults).length > 0 && !hasValidPromo && (
            <p className="mt-2 text-red-400 text-sm">✗ Промокод недействителен</p>
          )}
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
          {tariffs.map((t) => {
            const promo = promoResults[t.id];
            const hasPromo = promo !== null && promo !== undefined;
            
            return (
              <div key={t.id} className={`bg-gray-800 rounded-xl p-6 border ${t.slug === 'advanced' ? 'border-2 border-purple-500' : hasPromo ? 'border-green-500' : 'border-gray-700'} relative`}>
                {t.slug === 'advanced' && <span className="absolute -top-3 left-1/2 -translate-x-1/2 bg-purple-500 px-3 py-1 rounded-full text-sm">Популярный</span>}
                {hasPromo && <span className="absolute -top-3 right-4 bg-green-600 px-2 py-1 rounded-full text-xs">Промокод</span>}

                <h3 className="text-2xl font-bold mb-4">{t.name}</h3>

                <div className="bg-gray-700/50 rounded-lg p-4 mb-4">
                  <p className="text-sm text-gray-400 mb-1">Годовой тариф</p>
                  <p className="text-2xl font-bold text-green-400">
                    {hasPromo && promo.type === 'discount' ? (
                      <><span className="line-through text-gray-500 text-lg mr-2">{t.priceYear.toLocaleString()}</span>{getDiscountedPrice(t.id, t.priceYear).toLocaleString()}</>
                    ) : t.priceYear.toLocaleString()} ₽
                  </p>
                  <p className="text-sm text-gray-300">{t.tokensYear.toLocaleString()} токенов</p>
                  {hasPromo && promo.type === 'bonus_tokens' && (
                    <p className="text-xs text-green-400">+{promo.value} бонусных токенов</p>
                  )}
                  <button onClick={() => handlePurchase(t.id, 'year')} disabled={!!purchasing}
                    className="mt-3 w-full py-2 bg-green-600 hover:bg-green-700 disabled:bg-gray-600 rounded-lg transition-colors">
                    {purchasing === `${t.id}-year` ? 'Загрузка...' : 'Оплатить год'}
                  </button>
                </div>

                <div className="bg-gray-700/30 rounded-lg p-4 mb-4">
                  <p className="text-sm text-gray-400 mb-1">Ежемесячно</p>
                  <p className="text-xl font-bold">
                    {hasPromo && promo.type === 'discount' ? (
                      <><span className="line-through text-gray-500 text-base mr-2">{t.priceMonth.toLocaleString()}</span>{getDiscountedPrice(t.id, t.priceMonth).toLocaleString()}</>
                    ) : t.priceMonth.toLocaleString()} ₽<span className="text-sm text-gray-400">/мес</span>
                  </p>
                  <p className="text-sm text-gray-300">{t.tokensMonth.toLocaleString()} токенов</p>
                  {hasPromo && promo.type === 'bonus_tokens' && (
                    <p className="text-xs text-green-400">+{promo.value} бонусных токенов</p>
                  )}
                  <button onClick={() => handlePurchase(t.id, 'month')} disabled={!!purchasing}
                    className="mt-3 w-full py-2 bg-purple-600 hover:bg-purple-700 disabled:bg-gray-600 rounded-lg transition-colors">
                    {purchasing === `${t.id}-month` ? 'Загрузка...' : 'Оплатить месяц'}
                  </button>
                </div>

                <p className="text-center text-sm text-gray-400">Цена токена: {t.tokenPrice} ₽</p>
              </div>
            );
          })}
        </div>

        <div className="mt-12 text-center text-gray-400">
          <p>Вопросы? Напишите нам: <a href="https://t.me/moy_ai_ru" className="text-blue-400 hover:underline">@moy_ai_ru</a></p>
        </div>
      </div>
    </div>
  );
}
