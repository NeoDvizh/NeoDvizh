import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/useToast';
import { Settings, Plus, Edit2, Trash2, Eye, EyeOff, Save, X } from 'lucide-react';

interface Provider {
  id: string;
  name: string;
  displayName: string;
  apiKey: string;
  baseUrl: string;
  isActive: boolean;
  priority: number;
}

const getToken = () => localStorage.getItem('accessToken');

const apiFetch = async (endpoint: string, options: RequestInit = {}) => {
  const res = await fetch(`/api${endpoint}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${getToken()}`,
      ...options.headers,
    },
  });
  return res.json();
};

export function AdminProvidersPage() {
  const [providers, setProviders] = useState<Provider[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showApiKey, setShowApiKey] = useState<Record<string, boolean>>({});
  const [editForm, setEditForm] = useState<Partial<Provider>>({});
  const [isCreating, setIsCreating] = useState(false);
  const { toast } = useToast();

  const fetchProviders = async () => {
    try {
      const res = await apiFetch('/admin/providers');
      if (res.success) setProviders(res.data);
    } catch (e: any) {
      toast({ title: 'Ошибка', description: e.message, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchProviders(); }, []);

  const handleSave = async () => {
    if (!editingId) return;
    try {
      await apiFetch(`/admin/providers/${editingId}`, { method: 'PUT', body: JSON.stringify(editForm) });
      toast({ title: 'Успешно', description: 'Провайдер обновлён' });
      setEditingId(null);
      fetchProviders();
    } catch (e: any) {
      toast({ title: 'Ошибка', description: e.message, variant: 'destructive' });
    }
  };

  const handleCreate = async () => {
    try {
      await apiFetch('/admin/providers', { method: 'POST', body: JSON.stringify(editForm) });
      toast({ title: 'Успешно', description: 'Провайдер создан' });
      setIsCreating(false);
      setEditForm({});
      fetchProviders();
    } catch (e: any) {
      toast({ title: 'Ошибка', description: e.message, variant: 'destructive' });
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Удалить провайдера?')) return;
    try {
      await apiFetch(`/admin/providers/${id}`, { method: 'DELETE' });
      toast({ title: 'Успешно', description: 'Провайдер удалён' });
      fetchProviders();
    } catch (e: any) {
      toast({ title: 'Ошибка', description: e.message, variant: 'destructive' });
    }
  };

  const toggleActive = async (p: Provider) => {
    await apiFetch(`/admin/providers/${p.id}`, { method: 'PUT', body: JSON.stringify({ isActive: !p.isActive }) });
    fetchProviders();
  };

  if (loading) return <div className="flex justify-center py-8"><div className="animate-spin h-8 w-8 border-2 border-primary rounded-full border-t-transparent" /></div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><Settings className="h-6 w-6" /> Провайдеры</h1>
          <p className="text-muted-foreground">API ключи и приоритеты</p>
        </div>
        <Button onClick={() => { setIsCreating(true); setEditForm({ isActive: true, priority: 10 }); }}><Plus className="h-4 w-4 mr-2" />Добавить</Button>
      </div>

      {isCreating && (
        <Card className="p-4 border-primary">
          <h3 className="font-semibold mb-4">Новый провайдер</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div><Label>Имя (slug)</Label><Input value={editForm.name || ''} onChange={e => setEditForm({ ...editForm, name: e.target.value })} placeholder="kie_ai" /></div>
            <div><Label>Название</Label><Input value={editForm.displayName || ''} onChange={e => setEditForm({ ...editForm, displayName: e.target.value })} placeholder="KIE AI" /></div>
            <div><Label>API Key</Label><Input value={editForm.apiKey || ''} onChange={e => setEditForm({ ...editForm, apiKey: e.target.value })} type="password" /></div>
            <div><Label>Base URL</Label><Input value={editForm.baseUrl || ''} onChange={e => setEditForm({ ...editForm, baseUrl: e.target.value })} placeholder="https://api.example.com" /></div>
            <div><Label>Приоритет</Label><Input type="number" value={editForm.priority || 10} onChange={e => setEditForm({ ...editForm, priority: parseInt(e.target.value) })} /></div>
          </div>
          <div className="flex gap-2 mt-4">
            <Button onClick={handleCreate}><Save className="h-4 w-4 mr-2" />Создать</Button>
            <Button variant="outline" onClick={() => { setIsCreating(false); setEditForm({}); }}><X className="h-4 w-4 mr-2" />Отмена</Button>
          </div>
        </Card>
      )}

      <div className="space-y-4">
        {providers.map(p => (
          <Card key={p.id} className="p-4">
            {editingId === p.id ? (
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div><Label>Название</Label><Input value={editForm.displayName || ''} onChange={e => setEditForm({ ...editForm, displayName: e.target.value })} /></div>
                  <div><Label>API Key</Label><Input value={editForm.apiKey || ''} onChange={e => setEditForm({ ...editForm, apiKey: e.target.value })} type="password" /></div>
                  <div><Label>Base URL</Label><Input value={editForm.baseUrl || ''} onChange={e => setEditForm({ ...editForm, baseUrl: e.target.value })} /></div>
                  <div><Label>Приоритет</Label><Input type="number" value={editForm.priority || 1} onChange={e => setEditForm({ ...editForm, priority: parseInt(e.target.value) })} /></div>
                </div>
                <div className="flex gap-2">
                  <Button onClick={handleSave}><Save className="h-4 w-4 mr-2" />Сохранить</Button>
                  <Button variant="outline" onClick={() => setEditingId(null)}><X className="h-4 w-4 mr-2" />Отмена</Button>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between flex-wrap gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold">{p.displayName}</span>
                    <Badge variant={p.isActive ? 'default' : 'secondary'}>{p.isActive ? 'Активен' : 'Выкл'}</Badge>
                    <Badge variant="outline">Приоритет: {p.priority}</Badge>
                  </div>
                  <div className="text-sm text-muted-foreground"><code>{p.name}</code> · {p.baseUrl}</div>
                  <div className="text-sm flex items-center gap-2">
                    <span className="text-muted-foreground">API:</span>
                    <code className="bg-muted px-2 py-0.5 rounded text-xs">{showApiKey[p.id] ? p.apiKey : '••••••••'}</code>
                    <Button size="sm" variant="ghost" onClick={() => setShowApiKey({ ...showApiKey, [p.id]: !showApiKey[p.id] })}>
                      {showApiKey[p.id] ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                    </Button>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button size="sm" variant={p.isActive ? 'outline' : 'default'} onClick={() => toggleActive(p)}>{p.isActive ? 'Выкл' : 'Вкл'}</Button>
                  <Button size="sm" variant="outline" onClick={() => { setEditingId(p.id); setEditForm({ ...p }); }}><Edit2 className="h-4 w-4" /></Button>
                  <Button size="sm" variant="destructive" onClick={() => handleDelete(p.id)}><Trash2 className="h-4 w-4" /></Button>
                </div>
              </div>
            )}
          </Card>
        ))}
      </div>
    </div>
  );
}
