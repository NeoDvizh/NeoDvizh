import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuthStore } from '@/stores/auth';
import { Ticket, Plus, Trash2, Copy, Check, X, ToggleLeft, ToggleRight } from 'lucide-react';

interface Tariff { id: string; name: string; }
interface Promocode {
  id: string; code: string; type: 'bonus_tokens' | 'discount'; value: number;
  tariffId: string | null; tariffName: string | null; usageLimit: number | null;
  usedCount: number; expiresAt: string | null; isActive: boolean; createdAt: string;
}

export function AdminPromocodesPage() {
  const { accessToken } = useAuthStore();
  const [promocodes, setPromocodes] = useState<Promocode[]>([]);
  const [tariffs, setTariffs] = useState<Tariff[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [newCode, setNewCode] = useState('');
  const [newType, setNewType] = useState<'bonus_tokens' | 'discount'>('bonus_tokens');
  const [newValue, setNewValue] = useState('');
  const [selectedTariffId, setSelectedTariffId] = useState<string | null>(null);
  const [forAllTariffs, setForAllTariffs] = useState(true);
  const [newUsageLimit, setNewUsageLimit] = useState('');
  const [newExpiresAt, setNewExpiresAt] = useState('');
  const [creating, setCreating] = useState(false);

  useEffect(() => { fetchPromocodes(); fetchTariffs(); }, []);

  const fetchTariffs = async () => {
    try {
      const res = await fetch('/api/tariffs');
      const data = await res.json();
      if (data.success) setTariffs(data.data || []);
    } catch (e) { console.error(e); }
  };

  const fetchPromocodes = async () => {
    try {
      const res = await fetch('/api/admin/promocodes', { headers: { Authorization: `Bearer ${accessToken}` } });
      const data = await res.json();
      if (data.success) setPromocodes(data.data || []);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const createPromocode = async () => {
    setCreating(true);
    try {
      const res = await fetch('/api/admin/promocodes', {
        method: 'POST', headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: newCode.toUpperCase(), type: newType, value: Number(newValue),
          tariffId: forAllTariffs ? null : selectedTariffId, usageLimit: newUsageLimit ? Number(newUsageLimit) : null,
          expiresAt: newExpiresAt || null }),
      });
      const data = await res.json();
      if (data.success) { fetchPromocodes(); resetForm(); setShowCreateModal(false); }
    } catch (e) { console.error(e); }
    finally { setCreating(false); }
  };

  const togglePromocode = async (id: string, currentActive: boolean) => {
    try {
      await fetch(`/api/admin/promocodes/${id}`, {
        method: 'PATCH', headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !currentActive }),
      });
      fetchPromocodes();
    } catch (e) { console.error(e); }
  };

  const deletePromocode = async (id: string) => {
    if (!confirm('Удалить промокод?')) return;
    try {
      await fetch(`/api/admin/promocodes/${id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${accessToken}` } });
      fetchPromocodes();
    } catch (e) { console.error(e); }
  };

  const copyCode = (code: string, id: string) => { navigator.clipboard.writeText(code); setCopiedId(id); setTimeout(() => setCopiedId(null), 2000); };
  const resetForm = () => { setNewCode(''); setNewType('bonus_tokens'); setNewValue(''); setSelectedTariffId(null); setForAllTariffs(true); setNewUsageLimit(''); setNewExpiresAt(''); };
  const generateCode = () => { const c = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'; let code = ''; for (let i = 0; i < 8; i++) code += c.charAt(Math.floor(Math.random() * c.length)); setNewCode(code); };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Ticket className="h-8 w-8 text-primary" />
          <div><h1 className="text-2xl font-bold">Промокоды</h1><p className="text-muted-foreground">Управление промокодами</p></div>
        </div>
        <Button onClick={() => setShowCreateModal(true)}><Plus size={16} className="mr-2" />Создать</Button>
      </div>

      {loading ? <div className="flex justify-center py-8"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div></div>
      : promocodes.length > 0 ? (
        <div className="border rounded-lg overflow-hidden">
          <table className="w-full">
            <thead className="bg-muted"><tr>
              <th className="px-3 py-2 text-left text-sm">Код</th>
              <th className="px-3 py-2 text-left text-sm">Тип</th>
              <th className="px-3 py-2 text-center text-sm">Значение</th>
              <th className="px-3 py-2 text-left text-sm">Тариф</th>
              <th className="px-3 py-2 text-center text-sm">Исп.</th>
              <th className="px-3 py-2 text-center text-sm">Статус</th>
              <th className="px-3 py-2 text-center text-sm">Действия</th>
            </tr></thead>
            <tbody className="divide-y">
              {promocodes.map((p) => (
                <tr key={p.id} className="hover:bg-muted/50">
                  <td className="px-3 py-2"><div className="flex items-center gap-2"><code className="font-mono bg-muted px-2 py-1 rounded text-sm">{p.code}</code>
                    <button onClick={() => copyCode(p.code, p.id)} className="text-muted-foreground hover:text-foreground">{copiedId === p.id ? <Check size={14} /> : <Copy size={14} />}</button></div></td>
                  <td className="px-3 py-2 text-sm">{p.type === 'bonus_tokens' ? 'Бонус' : 'Скидка'}</td>
                  <td className="px-3 py-2 text-center font-mono text-sm">{p.type === 'bonus_tokens' ? `+${p.value}` : `${p.value}%`}</td>
                  <td className="px-3 py-2 text-sm">{p.tariffName || 'Все'}</td>
                  <td className="px-3 py-2 text-center text-sm">{p.usedCount}/{p.usageLimit || '∞'}</td>
                  <td className="px-3 py-2 text-center"><span className={`px-2 py-1 rounded-full text-xs ${p.isActive ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-700'}`}>{p.isActive ? 'Активен' : 'Выкл'}</span></td>
                  <td className="px-3 py-2"><div className="flex items-center justify-center gap-1">
                    <Button size="sm" variant="ghost" onClick={() => togglePromocode(p.id, p.isActive)} title={p.isActive ? 'Выключить' : 'Включить'}>
                      {p.isActive ? <ToggleRight size={18} className="text-green-600" /> : <ToggleLeft size={18} className="text-gray-400" />}
                    </Button>
                    <Button size="sm" variant="ghost" className="text-red-500" onClick={() => deletePromocode(p.id)}><Trash2 size={16} /></Button>
                  </div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <div className="text-center py-12 text-muted-foreground border rounded-lg">Промокоды не созданы</div>}

      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-background rounded-lg p-5 w-full max-w-sm shadow-lg max-h-[85vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4"><h2 className="text-lg font-semibold">Создать промокод</h2>
              <button onClick={() => setShowCreateModal(false)} className="text-muted-foreground hover:text-foreground"><X size={20} /></button></div>
            <div className="space-y-3">
              <div><label className="text-sm font-medium mb-1 block">Код</label><div className="flex gap-2">
                <Input value={newCode} onChange={(e) => setNewCode(e.target.value.toUpperCase())} placeholder="PROMO2024" className="text-sm" />
                <Button variant="outline" size="sm" onClick={generateCode}>Генер.</Button></div></div>
              <div><label className="text-sm font-medium mb-1 block">Тип</label>
                <select className="w-full h-9 px-3 border rounded-md bg-background text-sm" value={newType} onChange={(e) => setNewType(e.target.value as any)}>
                  <option value="bonus_tokens">Бонусные токены</option><option value="discount">Скидка (%)</option></select></div>
              <div><label className="text-sm font-medium mb-1 block">{newType === 'bonus_tokens' ? 'Кол-во токенов' : '% скидки'}</label>
                <Input type="number" value={newValue} onChange={(e) => setNewValue(e.target.value)} placeholder={newType === 'bonus_tokens' ? '100' : '10'} className="text-sm" /></div>
              <div><label className="text-sm font-medium mb-1 block">Тариф</label>
                <div className="border rounded-md p-2 space-y-1 text-sm">
                  <label className="flex items-center gap-2 cursor-pointer"><input type="radio" name="tariff" checked={forAllTariffs} onChange={() => { setForAllTariffs(true); setSelectedTariffId(null); }} /><span>Все тарифы</span></label>
                  {tariffs.map(t => (<label key={t.id} className="flex items-center gap-2 cursor-pointer"><input type="radio" name="tariff" checked={!forAllTariffs && selectedTariffId === t.id} onChange={() => { setForAllTariffs(false); setSelectedTariffId(t.id); }} /><span>{t.name}</span></label>))}
                </div></div>
              <div><label className="text-sm font-medium mb-1 block">Лимит использований</label>
                <Input type="number" value={newUsageLimit} onChange={(e) => setNewUsageLimit(e.target.value)} placeholder="Без лимита" className="text-sm" /></div>
              <div><label className="text-sm font-medium mb-1 block">Срок действия</label>
                <Input type="date" value={newExpiresAt} onChange={(e) => setNewExpiresAt(e.target.value)} className="text-sm" /></div>
            </div>
            <div className="flex gap-2 mt-4">
              <Button variant="outline" className="flex-1" size="sm" onClick={() => { resetForm(); setShowCreateModal(false); }}>Отмена</Button>
              <Button className="flex-1" size="sm" disabled={!newCode || !newValue || creating} onClick={createPromocode}>Создать</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
