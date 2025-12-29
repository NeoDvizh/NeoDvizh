import { useState, useEffect } from 'react';
import { ListOrdered, Check } from 'lucide-react';
import { useAuthStore } from '@/stores/auth';

interface ModelPrice {
  id: string;
  modelName: string;
  modelType: string;
  resolution: string;
  duration: string;
  priceRub: string;
  isPriority: boolean;
  providerId: string;
  providerName: string;
}

interface GroupedModel {
  modelKey: string;
  modelName: string;
  modelType: string;
  resolution: string;
  duration: string;
  providers: { id: string; providerId: string; providerName: string; priceRub: string; isPriority: boolean }[];
}

export default function AdminPrioritiesPage() {
  const { accessToken } = useAuthStore();
  const [models, setModels] = useState<GroupedModel[]>([]);
  const [loading, setLoading] = useState(true);

  

  useEffect(() => { fetchData(); }, []);

  const fetchData = async () => {
    try {
      const res = await fetch(`/api/admin/prices`, { headers: { Authorization: `Bearer ${accessToken}` } });
      const data = await res.json();
      const prices: ModelPrice[] = data.data || [];
      
      // Группировка по модели
      const grouped: { [key: string]: GroupedModel } = {};
      prices.forEach(p => {
        const key = `${p.modelName}|${p.resolution || ''}|${p.duration || ''}`;
        if (!grouped[key]) {
          grouped[key] = {
            modelKey: key,
            modelName: p.modelName,
            modelType: p.modelType,
            resolution: p.resolution,
            duration: p.duration,
            providers: []
          };
        }
        grouped[key].providers.push({
          id: p.id,
          providerId: p.providerId,
          providerName: p.providerName,
          priceRub: p.priceRub,
          isPriority: p.isPriority
        });
      });
      
      setModels(Object.values(grouped));
    } catch (e) { console.error(e); }
    setLoading(false);
  };

  const handleSetPriority = async (id: string) => {
    await fetch(`/api/admin/prices/priority/${id}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` }
    });
    fetchData();
  };

  if (loading) return <div className="p-6">Загрузка...</div>;

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold flex items-center gap-2 mb-6">
        <ListOrdered className="h-6 w-6" /> Приоритеты провайдеров
      </h1>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse bg-card rounded-lg">
          <thead>
            <tr className="border-b border-border">
              <th className="p-3 text-left">Модель</th>
              <th className="p-3 text-left">Тип</th>
              <th className="p-3 text-left">Разрешение</th>
              <th className="p-3 text-left">Длительность</th>
              <th className="p-3 text-left">Приоритетный провайдер</th>
            </tr>
          </thead>
          <tbody>
            {models.map(m => (
              <tr key={m.modelKey} className="border-b border-border hover:bg-muted/50">
                <td className="p-3 font-medium">{m.modelName}</td>
                <td className="p-3">{m.modelType}</td>
                <td className="p-3">{m.resolution || '-'}</td>
                <td className="p-3">{m.duration || '-'}</td>
                <td className="p-3">
                  <select 
                    className="p-2 border rounded bg-background min-w-[200px]"
                    value={m.providers.find(p => p.isPriority)?.id || ''}
                    onChange={(e) => handleSetPriority(e.target.value)}
                  >
                    <option value="">Не выбран</option>
                    {m.providers.map(p => (
                      <option key={p.id} value={p.id}>
                        {p.providerName} ({p.priceRub}₽)
                      </option>
                    ))}
                  </select>
                  {m.providers.find(p => p.isPriority) && (
                    <Check className="inline ml-2 text-green-500" size={16} />
                  )}
                </td>
              </tr>
            ))}
            {models.length === 0 && (
              <tr><td colSpan={5} className="p-6 text-center text-muted-foreground">Нет данных. Сначала добавьте модели в Базу цен.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
