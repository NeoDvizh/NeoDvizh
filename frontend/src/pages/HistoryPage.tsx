import { useState, useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';
import { Image, Video, ExternalLink, Filter } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { userApi } from '@/lib/api';

export function HistoryPage() {
  const [generations, setGenerations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [modelFilter, setModelFilter] = useState<string>('all');

  useEffect(() => {
    loadGenerations();
  }, []);

  const loadGenerations = async () => {
    try {
      const response = await userApi.getGenerations();
      setGenerations(response || []);
    } catch (error) {
      console.error('Failed to load generations:', error);
    } finally {
      setLoading(false);
    }
  };

  const models = useMemo(() => {
    const unique = [...new Set(generations.map(g => g.model))];
    return unique.sort();
  }, [generations]);

  const filteredGenerations = useMemo(() => {
    if (modelFilter === 'all') return generations;
    return generations.filter(g => g.model === modelFilter);
  }, [generations, modelFilter]);

  const getStatusBadge = (status: string) => {
    const styles: Record<string, string> = {
      completed: 'bg-green-500/20 text-green-500',
      failed: 'bg-red-500/20 text-red-500',
      processing: 'bg-yellow-500/20 text-yellow-500',
      queued: 'bg-blue-500/20 text-blue-500',
    };
    const labels: Record<string, string> = {
      completed: 'Выполнен',
      failed: 'Ошибка',
      processing: 'В процессе',
      queued: 'В очереди',
    };
    return <span className={`px-2 py-1 rounded text-xs ${styles[status] || 'bg-gray-500/20'}`}>{labels[status] || status}</span>;
  };

  const getResultUrl = (item: any) => {
    if (item.type === 'video') return item.resultVideoUrl;
    if (item.resultImageUrls && item.resultImageUrls.length > 0) return item.resultImageUrls[0];
    return null;
  };

  return (
    <div className="container mx-auto px-4 py-8 max-w-6xl">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-3xl font-bold">История генераций</h1>
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-muted-foreground" />
            <Select value={modelFilter} onValueChange={setModelFilter}>
              <SelectTrigger className="w-[200px]">
                <SelectValue placeholder="Все модели" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Все модели</SelectItem>
                {models.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>

        {loading ? (
          <div className="flex justify-center py-12">
            <div className="animate-spin h-8 w-8 border-2 border-primary border-t-transparent rounded-full" />
          </div>
        ) : filteredGenerations.length === 0 ? (
          <Card><CardContent className="py-12 text-center text-muted-foreground">Нет генераций</CardContent></Card>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b text-left text-sm text-muted-foreground">
                  <th className="p-3">Модель</th>
                  <th className="p-3">Тип</th>
                  <th className="p-3">Время</th>
                  <th className="p-3">Статус</th>
                  <th className="p-3">Цена</th>
                  <th className="p-3">Результат</th>
                </tr>
              </thead>
              <tbody>
                {filteredGenerations.map((item) => {
                  const resultUrl = getResultUrl(item);
                  return (
                    <tr key={item.id} className="border-b hover:bg-muted/50">
                      <td className="p-3 font-medium">{item.model}</td>
                      <td className="p-3">
                        <span className="flex items-center gap-1">
                          {item.type === 'video' ? <Video className="h-4 w-4" /> : <Image className="h-4 w-4" />}
                          {item.type === 'video' ? 'Видео' : 'Изображение'}
                        </span>
                      </td>
                      <td className="p-3 text-sm text-muted-foreground">{new Date(item.createdAt).toLocaleString('ru-RU')}</td>
                      <td className="p-3">{getStatusBadge(item.status)}</td>
                      <td className="p-3">{item.status === 'completed' ? `${item.creditsUsed || '—'}` : '0'}</td>
                      <td className="p-3">
                        {resultUrl ? (
                          <a href={resultUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-primary hover:underline">
                            {item.type === 'video' ? (
                              <Video className="h-4 w-4" />
                            ) : (
                              <img src={resultUrl} alt="" className="h-8 w-8 object-cover rounded" />
                            )}
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        ) : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </motion.div>
    </div>
  );
}
