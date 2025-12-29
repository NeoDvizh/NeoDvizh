import { useState, useEffect, useMemo } from 'react';
import { DollarSign, Plus, Trash2, Download, Upload, X, Edit, ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react';
import { useAuthStore } from '@/stores/auth';

interface Price {
  id: string;
  modelName: string;
  modelType: string;
  marketModel: string;
  versionModel: string;
  model: string;
  generationType: string;
  resolution: string;
  duration: string;
  hasAudio: boolean;
  tokensCount: number;
  priceUsd: string;
  priceRub: string;
  userPrice: number;
  previewImage: string;
  shortDescription: string;
  providerId: string;
  providerName: string;
}

interface Provider { id: string; displayName: string; }
interface Backup { id: string; backupDate: string; }

type SortDir = 'asc' | 'desc' | null;

export default function AdminPricesPage() {
  const { accessToken } = useAuthStore();
  const [prices, setPrices] = useState<Price[]>([]);
  const [providers, setProviders] = useState<Provider[]>([]);
  const [backups, setBackups] = useState<Backup[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [showBackups, setShowBackups] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  
  // Фильтры
  const [filterType, setFilterType] = useState<string>('all');
  const [filterMarket, setFilterMarket] = useState<string>('all');
  const [filterVersion, setFilterVersion] = useState<string>('all');
  const [filterModel, setFilterModel] = useState<string>('all');
  const [filterGeneration, setFilterGeneration] = useState<string>('all');
  
  // Сортировка по цене (отдельно для image и video)
  const [sortPriceImage, setSortPriceImage] = useState<SortDir>(null);
  const [sortPriceVideo, setSortPriceVideo] = useState<SortDir>(null);
  
  const [form, setForm] = useState({
    modelName: '', modelType: 'image', marketModel: '', versionModel: '', model: '',
    generationType: 'text-to-image', resolution: '', duration: '', hasAudio: false,
    tokensCount: 0, priceUsd: '', priceRub: '', userPrice: 0, previewImage: '', shortDescription: '', providerId: ''
  });

  useEffect(() => { fetchData(); createDailyBackup(); }, []);

  const fetchData = async () => {
    try {
      const [pricesRes, providersRes, backupsRes] = await Promise.all([
        fetch(`/api/admin/prices`, { headers: { Authorization: `Bearer ${accessToken}` } }),
        fetch(`/api/admin/prices/providers`, { headers: { Authorization: `Bearer ${accessToken}` } }),
        fetch(`/api/admin/prices/backups`, { headers: { Authorization: `Bearer ${accessToken}` } }),
      ]);
      setPrices((await pricesRes.json()).data || []);
      setProviders((await providersRes.json()).data || []);
      setBackups((await backupsRes.json()).data || []);
    } catch (e) { console.error(e); }
    setLoading(false);
  };

  const createDailyBackup = async () => {
    const lastBackup = localStorage.getItem('lastPriceBackup');
    const today = new Date().toDateString();
    if (lastBackup !== today) {
      await fetch(`/api/admin/prices/backup`, { method: 'POST', headers: { Authorization: `Bearer ${accessToken}` } });
      localStorage.setItem('lastPriceBackup', today);
    }
  };

  // Уникальные значения для фильтров
  const uniqueMarkets = useMemo(() => [...new Set(prices.map(p => p.marketModel).filter(Boolean))].sort(), [prices]);
  const uniqueVersions = useMemo(() => [...new Set(prices.map(p => p.versionModel).filter(Boolean))].sort(), [prices]);
  const uniqueModels = useMemo(() => [...new Set(prices.map(p => p.model).filter(Boolean))].sort(), [prices]);
  const uniqueGenerations = useMemo(() => [...new Set(prices.map(p => p.generationType).filter(Boolean))].sort(), [prices]);

  // Фильтрация и сортировка
  const filteredAndSorted = useMemo(() => {
    let result = prices.filter(p => {
      if (filterType !== 'all' && p.modelType !== filterType) return false;
      if (filterMarket !== 'all' && p.marketModel !== filterMarket) return false;
      if (filterVersion !== 'all' && p.versionModel !== filterVersion) return false;
      if (filterModel !== 'all' && p.model !== filterModel) return false;
      if (filterGeneration !== 'all' && p.generationType !== filterGeneration) return false;
      return true;
    });

    // Разделяем на image и video
    const images = result.filter(p => p.modelType === 'image');
    const videos = result.filter(p => p.modelType === 'video');

    // Сортировка image по цене
    if (sortPriceImage) {
      images.sort((a, b) => {
        const priceA = a.userPrice || 0;
        const priceB = b.userPrice || 0;
        return sortPriceImage === 'asc' ? priceA - priceB : priceB - priceA;
      });
    }

    // Сортировка video по цене
    if (sortPriceVideo) {
      videos.sort((a, b) => {
        const priceA = a.userPrice || 0;
        const priceB = b.userPrice || 0;
        return sortPriceVideo === 'asc' ? priceA - priceB : priceB - priceA;
      });
    }

    // Возвращаем в зависимости от фильтра типа
    if (filterType === 'image') return images;
    if (filterType === 'video') return videos;
    return [...images, ...videos];
  }, [prices, filterType, filterMarket, filterVersion, filterModel, filterGeneration, sortPriceImage, sortPriceVideo]);

  const toggleSortPrice = () => {
    if (filterType === 'image') {
      setSortPriceImage(prev => prev === null ? 'asc' : prev === 'asc' ? 'desc' : null);
    } else if (filterType === 'video') {
      setSortPriceVideo(prev => prev === null ? 'asc' : prev === 'asc' ? 'desc' : null);
    } else {
      // Для "all" сортируем оба типа
      setSortPriceImage(prev => prev === null ? 'asc' : prev === 'asc' ? 'desc' : null);
      setSortPriceVideo(prev => prev === null ? 'asc' : prev === 'asc' ? 'desc' : null);
    }
  };

  const currentSortDir = filterType === 'video' ? sortPriceVideo : sortPriceImage;

  const handleSubmit = async () => {
    const url = editingId ? `/api/admin/prices/${editingId}` : `/api/admin/prices`;
    await fetch(url, {
      method: editingId ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify(form)
    });
    setShowModal(false); setEditingId(null);
    setForm({ modelName: '', modelType: 'image', marketModel: '', versionModel: '', model: '', generationType: 'text-to-image', resolution: '', duration: '', hasAudio: false, tokensCount: 0, priceUsd: '', priceRub: '', userPrice: 0, previewImage: '', shortDescription: '', providerId: '' });
    fetchData();
  };

  const handleEdit = (p: Price) => {
    setForm({
      modelName: p.modelName, modelType: p.modelType, marketModel: p.marketModel || '',
      versionModel: p.versionModel || '', model: p.model || '', generationType: p.generationType || '',
      resolution: p.resolution || '', duration: p.duration || '', hasAudio: p.hasAudio || false,
      tokensCount: p.tokensCount || 0, priceUsd: p.priceUsd || '', priceRub: p.priceRub || '',
      userPrice: p.userPrice || 0, providerId: p.providerId,
      previewImage: p.previewImage || '', shortDescription: p.shortDescription || '',
    });
    setEditingId(p.id); setShowModal(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Удалить эту запись?')) return;
    await fetch(`/api/admin/prices/${id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${accessToken}` } });
    fetchData();
  };

  const handleRestore = async (id: string) => {
    if (!confirm('Восстановить базу цен из этого бэкапа?')) return;
    await fetch(`/api/admin/prices/restore/${id}`, { method: 'POST', headers: { Authorization: `Bearer ${accessToken}` } });
    fetchData(); setShowBackups(false);
  };

  const resetFilters = () => {
    setFilterType('all');
    setFilterMarket('all');
    setFilterVersion('all');
    setFilterModel('all');
    setFilterGeneration('all');
    setSortPriceImage(null);
    setSortPriceVideo(null);
  };

  if (loading) return <div className="p-6">Загрузка...</div>;

  return (
    <div className="p-6">
      <div className="flex justify-between items-center mb-4">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <DollarSign className="h-6 w-6" /> База цен ({filteredAndSorted.length})
        </h1>
        <div className="flex gap-2">
          <button onClick={() => setShowBackups(true)} className="flex items-center gap-2 px-4 py-2 bg-gray-600 text-white rounded hover:bg-gray-700">
            <Download size={16} /> Бэкапы ({backups.length})
          </button>
          <button onClick={() => { setEditingId(null); setForm({ modelName: '', modelType: 'image', marketModel: '', versionModel: '', model: '', generationType: 'text-to-image', resolution: '', duration: '', hasAudio: false, tokensCount: 0, priceUsd: '', priceRub: '', userPrice: 0, previewImage: '', shortDescription: '', providerId: '' }); setShowModal(true); }} className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700">
            <Plus size={16} /> Добавить
          </button>
        </div>
      </div>

      {/* Фильтры */}
      <div className="flex flex-wrap gap-2 mb-4 p-3 bg-muted/50 rounded-lg">
        <select value={filterType} onChange={e => setFilterType(e.target.value)} className="px-3 py-1.5 border rounded bg-background text-sm">
          <option value="all">Все типы</option>
          <option value="image">Image</option>
          <option value="video">Video</option>
        </select>
        <select value={filterMarket} onChange={e => setFilterMarket(e.target.value)} className="px-3 py-1.5 border rounded bg-background text-sm">
          <option value="all">Все Market</option>
          {uniqueMarkets.map(m => <option key={m} value={m}>{m}</option>)}
        </select>
        <select value={filterVersion} onChange={e => setFilterVersion(e.target.value)} className="px-3 py-1.5 border rounded bg-background text-sm">
          <option value="all">Все Version</option>
          {uniqueVersions.map(v => <option key={v} value={v}>{v}</option>)}
        </select>
        <select value={filterModel} onChange={e => setFilterModel(e.target.value)} className="px-3 py-1.5 border rounded bg-background text-sm">
          <option value="all">Все Model</option>
          {uniqueModels.map(m => <option key={m} value={m}>{m}</option>)}
        </select>
        <select value={filterGeneration} onChange={e => setFilterGeneration(e.target.value)} className="px-3 py-1.5 border rounded bg-background text-sm">
          <option value="all">Все Generation</option>
          {uniqueGenerations.map(g => <option key={g} value={g}>{g}</option>)}
        </select>
        <button onClick={resetFilters} className="px-3 py-1.5 border rounded bg-background text-sm hover:bg-muted">
          Сбросить
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse bg-card rounded-lg text-sm">
          <thead>
            <tr className="border-b border-border">
              <th className="p-2 text-left">Market</th>
              <th className="p-2 text-left">Version</th>
              <th className="p-2 text-left">Model</th>
              <th className="p-2 text-left">Тип</th>
              <th className="p-2 text-left">Generation</th>
              <th className="p-2 text-left">Res</th>
              <th className="p-2 text-left">Dur</th>
              <th className="p-2 text-center">Audio</th>
              <th className="p-2 text-right">Токены</th>
              <th className="p-2 text-right">USD</th>
              <th className="p-2 text-right">RUB</th>
              <th className="p-2 text-right cursor-pointer hover:bg-muted/50" onClick={toggleSortPrice}>
                <span className="flex items-center justify-end gap-1">
                  User₽
                  {currentSortDir === 'asc' ? <ArrowUp size={14} /> : currentSortDir === 'desc' ? <ArrowDown size={14} /> : <ArrowUpDown size={14} className="opacity-50" />}
                </span>
              </th>
              <th className="p-2 text-center">Действия</th>
            </tr>
          </thead>
          <tbody>
            {filteredAndSorted.map(p => (
              <tr key={p.id} className="border-b border-border hover:bg-muted/50">
                <td className="p-2 font-medium">{p.marketModel || '-'}</td>
                <td className="p-2">{p.versionModel || '-'}</td>
                <td className="p-2">{p.model || '-'}</td>
                <td className="p-2"><span className={`px-2 py-0.5 rounded text-xs ${p.modelType === 'video' ? 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200' : 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'}`}>{p.modelType}</span></td>
                <td className="p-2 text-xs">{p.generationType || '-'}</td>
                <td className="p-2">{p.resolution || '-'}</td>
                <td className="p-2">{p.duration || '-'}</td>
                <td className="p-2 text-center">{p.hasAudio ? '✓' : '-'}</td>
                <td className="p-2 text-right">{p.tokensCount || '-'}</td>
                <td className="p-2 text-right">{p.priceUsd ? `$${p.priceUsd}` : '-'}</td>
                <td className="p-2 text-right">{p.priceRub ? `${p.priceRub}₽` : '-'}</td>
                <td className="p-2 text-right font-semibold">{p.userPrice || '-'}</td>
                <td className="p-2 text-center">
                  <button onClick={() => handleEdit(p)} className="text-blue-500 hover:text-blue-700 mr-2"><Edit size={14} /></button>
                  <button onClick={() => handleDelete(p.id)} className="text-red-500 hover:text-red-700"><Trash2 size={14} /></button>
                </td>
              </tr>
            ))}
            {filteredAndSorted.length === 0 && <tr><td colSpan={13} className="p-6 text-center text-muted-foreground">Нет данных</td></tr>}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-card p-6 rounded-lg w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg font-semibold">{editingId ? 'Редактировать' : 'Добавить'} модель</h2>
              <button onClick={() => setShowModal(false)}><X size={20} /></button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input className="p-2 border rounded bg-background" placeholder="Market Model" value={form.marketModel} onChange={e => setForm({...form, marketModel: e.target.value})} />
              <input className="p-2 border rounded bg-background" placeholder="Version Model" value={form.versionModel} onChange={e => setForm({...form, versionModel: e.target.value})} />
              <input className="p-2 border rounded bg-background" placeholder="Model (Pro/Fast/Ultra)" value={form.model} onChange={e => setForm({...form, model: e.target.value})} />
              <input className="p-2 border rounded bg-background" placeholder="Model Name (API ID)" value={form.modelName} onChange={e => setForm({...form, modelName: e.target.value})} />
              <select className="p-2 border rounded bg-background" value={form.modelType} onChange={e => setForm({...form, modelType: e.target.value})}>
                <option value="image">Image</option>
                <option value="video">Video</option>
              </select>
              <select className="p-2 border rounded bg-background" value={form.generationType} onChange={e => setForm({...form, generationType: e.target.value})}>
                <option value="text-to-image">text-to-image</option>
                <option value="image-to-image">image-to-image</option>
                <option value="text-to-video">text-to-video</option>
                <option value="image-to-video">image-to-video</option>
                <option value="edit">edit</option>
              </select>
              <select className="p-2 border rounded bg-background col-span-2" value={form.providerId} onChange={e => setForm({...form, providerId: e.target.value})}>
                <option value="">Выберите провайдера</option>
                {providers.map(p => <option key={p.id} value={p.id}>{p.displayName}</option>)}
              </select>
              <input className="p-2 border rounded bg-background" placeholder="Resolution (1K/2K/4K/720p/1080p)" value={form.resolution} onChange={e => setForm({...form, resolution: e.target.value})} />
              <input className="p-2 border rounded bg-background" placeholder="Duration (5/10)" value={form.duration} onChange={e => setForm({...form, duration: e.target.value})} />
              <label className="flex items-center gap-2 p-2">
                <input type="checkbox" checked={form.hasAudio} onChange={e => setForm({...form, hasAudio: e.target.checked})} />
                Поддержка аудио
              </label>
              <input type="number" className="p-2 border rounded bg-background" placeholder="Кол-во токенов" value={form.tokensCount} onChange={e => setForm({...form, tokensCount: +e.target.value})} />
              <input className="p-2 border rounded bg-background" placeholder="Цена USD" value={form.priceUsd} onChange={e => setForm({...form, priceUsd: e.target.value})} />
              <input className="p-2 border rounded bg-background" placeholder="Цена RUB" value={form.priceRub} onChange={e => setForm({...form, priceRub: e.target.value})} />
              <input type="number" className="p-2 border rounded bg-background col-span-2" placeholder="User Price (токены для пользователя)" value={form.userPrice} onChange={e => setForm({...form, userPrice: +e.target.value})} />
              <input className="p-2 border rounded bg-background col-span-2" placeholder="URL превью изображения" value={form.previewImage} onChange={e => setForm({...form, previewImage: e.target.value})} />
              <textarea className="p-2 border rounded bg-background col-span-2" placeholder="Краткое описание для витрины" rows={2} value={form.shortDescription} onChange={e => setForm({...form, shortDescription: e.target.value})} />
            </div>
            <div className="flex justify-end gap-2 mt-4">
              <button onClick={() => setShowModal(false)} className="px-4 py-2 border rounded">Отмена</button>
              <button onClick={handleSubmit} className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700">Сохранить</button>
            </div>
          </div>
        </div>
      )}

      {showBackups && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-card p-6 rounded-lg w-full max-w-md">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg font-semibold">Бэкапы базы цен</h2>
              <button onClick={() => setShowBackups(false)}><X size={20} /></button>
            </div>
            <div className="space-y-2">
              {backups.map(b => (
                <div key={b.id} className="flex justify-between items-center p-3 bg-muted rounded">
                  <span>{new Date(b.backupDate).toLocaleString('ru-RU')}</span>
                  <button onClick={() => handleRestore(b.id)} className="flex items-center gap-1 px-3 py-1 bg-green-600 text-white text-sm rounded hover:bg-green-700">
                    <Upload size={14} /> Восстановить
                  </button>
                </div>
              ))}
              {backups.length === 0 && <p className="text-center text-muted-foreground">Нет бэкапов</p>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
