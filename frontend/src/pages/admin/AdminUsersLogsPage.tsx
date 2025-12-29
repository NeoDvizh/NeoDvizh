import { useState, useEffect } from 'react';
import { useAuthStore } from '@/stores/auth';
import { FileText, Calendar } from 'lucide-react';

interface User {
  id: string;
  email: string;
  name: string | null;
}

interface LogEntry {
  id: string;
  userId: string;
  modelName: string;
  providerName: string;
  operation: string;
  status: string;
  tokensUsed: number;
  createdAt: string;
}

type PeriodType = 'today' | 'week' | 'month' | 'all';

export function AdminUsersLogsPage() {
  const { accessToken } = useAuthStore();
  const [users, setUsers] = useState<User[]>([]);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [loading, setLoading] = useState(false);
  
  const [selectedUserId, setSelectedUserId] = useState<string>('all');
  const [selectedPeriod, setSelectedPeriod] = useState<PeriodType>('month');
  const [selectedProvider, setSelectedProvider] = useState<string>('all');
  const [selectedModel, setSelectedModel] = useState<string>('all');

  useEffect(() => {
    fetchUsers();
  }, []);

  useEffect(() => {
    fetchLogs();
  }, [selectedUserId, selectedPeriod]);

  const getDateRange = (period: PeriodType): { startDate: string; endDate: string } => {
    const now = new Date();
    const endDate = now.toISOString().split('T')[0];
    let startDate = endDate;

    switch (period) {
      case 'today':
        startDate = endDate;
        break;
      case 'week':
        const weekAgo = new Date(now);
        weekAgo.setDate(weekAgo.getDate() - 7);
        startDate = weekAgo.toISOString().split('T')[0];
        break;
      case 'month':
        const monthAgo = new Date(now);
        monthAgo.setMonth(monthAgo.getMonth() - 1);
        startDate = monthAgo.toISOString().split('T')[0];
        break;
      case 'all':
        startDate = '2020-01-01';
        break;
    }
    return { startDate, endDate };
  };

  const fetchUsers = async () => {
    try {
      const res = await fetch('/api/admin/users?limit=100', {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const data = await res.json();
      if (data.success) {
        setUsers(data.data);
      }
    } catch (error) {
      console.error('Error fetching users:', error);
    }
  };

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const { startDate, endDate } = getDateRange(selectedPeriod);
      const params = new URLSearchParams();
      if (selectedUserId !== 'all') params.append('userId', selectedUserId);
      params.append('startDate', startDate);
      params.append('endDate', endDate);
      params.append('limit', '200');

      const res = await fetch(`/api/admin/logs?${params}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const data = await res.json();
      if (data.success) {
        setLogs(data.data || []);
      }
    } catch (error) {
      console.error('Error fetching logs:', error);
    } finally {
      setLoading(false);
    }
  };

  // Уникальные провайдеры из логов
  const uniqueProviders = [...new Set(logs.map(l => l.providerName).filter(Boolean))];
  
  // Уникальные модели (с учётом выбранного провайдера)
  const uniqueModels = [...new Set(
    logs
      .filter(l => selectedProvider === 'all' || l.providerName === selectedProvider)
      .map(l => l.modelName)
      .filter(Boolean)
  )];

  // Фильтрация логов
  const filteredLogs = logs.filter(log => {
    if (selectedProvider !== 'all' && log.providerName !== selectedProvider) return false;
    if (selectedModel !== 'all' && log.modelName !== selectedModel) return false;
    return true;
  });

  const periodOptions = [
    { value: 'today', label: 'Сегодня' },
    { value: 'week', label: 'За неделю' },
    { value: 'month', label: 'За месяц' },
    { value: 'all', label: 'За всё время' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <FileText className="h-8 w-8 text-primary" />
        <div>
          <h1 className="text-2xl font-bold">Отчеты по логам</h1>
          <p className="text-muted-foreground">Просмотр логов генераций пользователей</p>
        </div>
      </div>

      {/* Фильтры */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 p-4 border rounded-lg bg-muted/30">
        {/* Период */}
        <div>
          <label className="text-sm font-medium mb-2 block flex items-center gap-2">
            <Calendar size={16} />
            Период
          </label>
          <select
            className="w-full h-10 px-3 border rounded-md bg-background"
            value={selectedPeriod}
            onChange={(e) => setSelectedPeriod(e.target.value as PeriodType)}
          >
            {periodOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {/* Выбор пользователя */}
        <div>
          <label className="text-sm font-medium mb-2 block">Пользователь</label>
          <select
            className="w-full h-10 px-3 border rounded-md bg-background"
            value={selectedUserId}
            onChange={(e) => setSelectedUserId(e.target.value)}
          >
            <option value="all">Все пользователи</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.email}
              </option>
            ))}
          </select>
        </div>

        {/* Провайдер */}
        <div>
          <label className="text-sm font-medium mb-2 block">Провайдер</label>
          <select
            className="w-full h-10 px-3 border rounded-md bg-background"
            value={selectedProvider}
            onChange={(e) => {
              setSelectedProvider(e.target.value);
              setSelectedModel('all');
            }}
          >
            <option value="all">Все провайдеры</option>
            {uniqueProviders.map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
        </div>

        {/* Модель */}
        <div>
          <label className="text-sm font-medium mb-2 block">Модель</label>
          <select
            className="w-full h-10 px-3 border rounded-md bg-background"
            value={selectedModel}
            onChange={(e) => setSelectedModel(e.target.value)}
            disabled={uniqueModels.length === 0}
          >
            <option value="all">Все модели</option>
            {uniqueModels.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Таблица логов */}
      {loading ? (
        <div className="flex justify-center py-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      ) : filteredLogs.length > 0 ? (
        <div className="border rounded-lg overflow-hidden">
          <div className="p-3 bg-muted border-b">
            <span className="text-sm text-muted-foreground">
              Найдено записей: <strong>{filteredLogs.length}</strong>
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-muted">
                <tr>
                  <th className="px-4 py-3 text-left text-sm font-medium">Дата</th>
                  <th className="px-4 py-3 text-left text-sm font-medium">Пользователь</th>
                  <th className="px-4 py-3 text-left text-sm font-medium">Тип</th>
                  <th className="px-4 py-3 text-left text-sm font-medium">Провайдер</th>
                  <th className="px-4 py-3 text-left text-sm font-medium">Модель</th>
                  <th className="px-4 py-3 text-center text-sm font-medium">Статус</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-muted/50">
                    <td className="px-4 py-3 text-sm whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleString('ru-RU')}
                    </td>
                    <td className="px-4 py-3 text-sm">
                      {users.find(u => u.id === log.userId)?.email || log.userId.slice(0, 8) + '...'}
                    </td>
                    <td className="px-4 py-3 text-sm">
                      <span className={`px-2 py-1 rounded text-xs ${
                        log.operation === 'video' 
                          ? 'bg-purple-100 text-purple-700' 
                          : 'bg-blue-100 text-blue-700'
                      }`}>
                        {log.operation === 'video' ? 'Видео' : 'Изображение'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm">{log.providerName || '—'}</td>
                    <td className="px-4 py-3 text-sm font-mono text-xs">{log.modelName}</td>
                    <td className="px-4 py-3 text-center">
                      <span className={`px-2 py-1 rounded-full text-xs ${
                        log.status === 'completed' 
                          ? 'bg-green-100 text-green-700' 
                          : log.status === 'failed'
                          ? 'bg-red-100 text-red-700'
                          : 'bg-yellow-100 text-yellow-700'
                      }`}>
                        {log.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="text-center py-12 text-muted-foreground border rounded-lg">
          Логи не найдены за выбранный период
        </div>
      )}
    </div>
  );
}
