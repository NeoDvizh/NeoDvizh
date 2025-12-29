import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles, Edit, X, Upload } from 'lucide-react';
import { useAuthStore } from '@/stores/auth';

interface ModelCard {
  versionModel: string;
  marketModel: string;
  shortDescription: string | null;
  longDescription: string | null;
  previewImage: string | null;
  minPrice: number;
  generationTypes: string[];
}

export default function ImagesShowcasePage() {
  const [models, setModels] = useState<ModelCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [editModel, setEditModel] = useState<ModelCard | null>(null);
  const [form, setForm] = useState({ previewImage: '', shortDescription: '', longDescription: '' });
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { user, accessToken } = useAuthStore();
  const navigate = useNavigate();
  const isAdmin = user?.role === 'admin';

  const fetchModels = () => {
    fetch('/api/models/showcase/images')
      .then(res => res.json())
      .then(data => { if (data.success) setModels(data.data); setLoading(false); });
  };

  useEffect(() => { fetchModels(); }, []);

  const handleSelect = (model: ModelCard) => {
    if (!editModel) navigate(`/dashboard/generate/${encodeURIComponent(model.versionModel)}`);
  };

  const openEdit = (e: React.MouseEvent, m: ModelCard) => {
    e.stopPropagation();
    setEditModel(m);
    setForm({ previewImage: m.previewImage || '', shortDescription: m.shortDescription || '', longDescription: m.longDescription || '' });
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const formData = new FormData();
    formData.append('file', file);
    try {
      const res = await fetch('/api/uploads/image', {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
        body: formData
      });
      const data = await res.json();
      if (data.success) {
        setForm({ ...form, previewImage: data.data.url });
      }
    } catch (err) { console.error('Upload error:', err); }
    setUploading(false);
  };

  const saveEdit = async () => {
    await fetch(`/api/models/showcase/${encodeURIComponent(editModel!.versionModel)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify(form)
    });
    setEditModel(null);
    fetchModels();
  };

  if (loading) return <div className="p-6 text-center">Загрузка...</div>;

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-6 flex items-center gap-2">
        <Sparkles className="h-6 w-6" /> Генерация изображений
      </h1>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {models.map((m) => (
          <div key={m.versionModel} onClick={() => handleSelect(m)}
            className="relative group cursor-pointer rounded-xl overflow-hidden h-80 bg-gradient-to-br from-purple-600 to-blue-600 hover:scale-[1.02] transition-transform"
            style={m.previewImage ? { backgroundImage: `url(${m.previewImage})`, backgroundSize: 'cover', backgroundPosition: 'center' } : {}}>
            <div className="absolute inset-0 bg-black/50 group-hover:bg-black/40" />
            {isAdmin && <button onClick={(e) => openEdit(e, m)} className="absolute top-2 right-2 p-2 bg-white/20 rounded-full hover:bg-white/40 z-10"><Edit size={16} className="text-white" /></button>}
            <div className="absolute top-4 left-4 right-4 text-white">
              <div className="text-xs opacity-80 mb-1">{m.marketModel}</div>
              <h3 className="text-2xl font-bold">{m.versionModel}</h3>
            </div>
            <div className="absolute bottom-0 left-0 right-0 p-4 text-white">
              <p className="text-sm opacity-90 leading-relaxed mb-3" style={{minHeight: '5rem'}}>{m.shortDescription || 'Нажмите для генерации'}</p>
              <div className="flex justify-between items-center pt-2 border-t border-white/20">
                <span className="text-xs opacity-70">{m.generationTypes.join(', ')}</span>
                <span className="bg-white/20 px-3 py-1 rounded-full text-sm font-medium">от {m.minPrice} ₽</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {editModel && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-card p-6 rounded-lg w-full max-w-lg">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg font-semibold">Редактировать: {editModel.versionModel}</h2>
              <button onClick={() => setEditModel(null)}><X size={20} /></button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="block text-sm mb-1">Изображение</label>
                <div className="flex gap-2">
                  <input className="flex-1 p-2 border rounded bg-background" placeholder="URL изображения" value={form.previewImage} onChange={e => setForm({...form, previewImage: e.target.value})} />
                  <input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={handleFileUpload} />
                  <button onClick={() => fileInputRef.current?.click()} disabled={uploading} className="px-3 py-2 bg-gray-600 text-white rounded hover:bg-gray-700 flex items-center gap-1">
                    <Upload size={16} /> {uploading ? '...' : 'Загрузить'}
                  </button>
                </div>
                {form.previewImage && <img src={form.previewImage} className="mt-2 h-20 rounded object-cover" alt="preview" />}
              </div>
              <div>
                <label className="block text-sm mb-1">Краткое описание ({form.shortDescription.length}/180)</label>
                <input className="w-full p-2 border rounded bg-background" placeholder="Краткое описание" maxLength={180} value={form.shortDescription} onChange={e => setForm({...form, shortDescription: e.target.value})} />
              </div>
              <div>
                <label className="block text-sm mb-1">Полное описание ({form.longDescription.length}/1500)</label>
                <textarea className="w-full p-2 border rounded bg-background" placeholder="Полное описание" rows={5} maxLength={1500} value={form.longDescription} onChange={e => setForm({...form, longDescription: e.target.value})} />
              </div>
            </div>
            <div className="flex justify-end gap-2 mt-4">
              <button onClick={() => setEditModel(null)} className="px-4 py-2 border rounded">Отмена</button>
              <button onClick={saveEdit} className="px-4 py-2 bg-blue-600 text-white rounded">Сохранить</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
