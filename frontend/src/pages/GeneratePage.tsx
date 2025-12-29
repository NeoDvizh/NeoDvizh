import { useState, useEffect, useRef } from 'react';
import { useParams, useSearchParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Loader2, Sparkles, Upload, X, Image as ImageIcon, Play } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/useToast';
import { useAuthStore } from '@/stores/auth';
import { getModelConfig, getModelName, ModelConfig, ModelParam } from '@/config/modelConfigs';

export default function GeneratePage() {
  const { versionModel } = useParams<{ versionModel: string }>();
  const [searchParams] = useSearchParams();
  const modelType = (searchParams.get('type') as 'image' | 'video') || 'image';
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user, fetchUser } = useAuthStore();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [config, setConfig] = useState<ModelConfig | null>(null);
  const [prompt, setPrompt] = useState('');
  const [negativePrompt, setNegativePrompt] = useState('');
  const [params, setParams] = useState<Record<string, string | number | boolean>>({});
  const [uploadedImages, setUploadedImages] = useState<string[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [result, setResult] = useState<string[] | null>(null);
  const [price, setPrice] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Загружаем конфиг модели
  useEffect(() => {
    if (versionModel) {
      const decoded = decodeURIComponent(versionModel);
      const modelConfig = getModelConfig(decoded, modelType);
      if (modelConfig) {
        setConfig(modelConfig);
        // Устанавливаем дефолтные значения параметров
        const defaults: Record<string, string | number | boolean> = {};
        modelConfig.params.forEach((p) => {
          if (p.default !== undefined) defaults[p.name] = p.default;
        });
        setParams(defaults);
      } else {
        setError(`Модель "${decoded}" не найдена`);
      }
    }
  }, [versionModel, modelType]);


  // Загрузка цены модели
  useEffect(() => {
    if (!config) return;
    const modelName = getModelName(config, params);
    fetch(`/api/prices/model/${encodeURIComponent(modelName)}?resolution=${params.resolution || ""}`)
      .then(r => r.json()).then(d => { if (d.success) setPrice(d.data.price); }).catch(() => setPrice(null));
  }, [config, params]);
  const handleParamChange = (name: string, value: string | number | boolean) => {
    setParams((prev) => ({ ...prev, [name]: value }));
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);

      const token = localStorage.getItem('accessToken');
      const res = await fetch('/api/uploads/image', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });

      if (!res.ok) throw new Error('Ошибка загрузки');
      const data = await res.json();
      setUploadedImages((prev) => [...prev, data.data.url]);
    } catch (err: any) {
      toast({ title: 'Ошибка', description: err.message, variant: 'destructive' });
    } finally {
      setIsUploading(false);
    }
  };

  const removeImage = (index: number) => {
    setUploadedImages((prev) => prev.filter((_, i) => i !== index));
  };

  const handleGenerate = async () => {
    if (!config || !prompt.trim()) return;

    setIsGenerating(true);
    setError(null);
    setResult(null);

    try {
      const token = localStorage.getItem('accessToken');
      const modelName = getModelName(config, params);

      const body: Record<string, any> = {
        prompt,
        model: modelName,
        ...params,
      };

      if (negativePrompt) body.negativePrompt = negativePrompt;
      if (uploadedImages.length > 0) body.imageUrls = uploadedImages;

      const endpoint = config.modelType === 'video' 
        ? '/api/videos' 
        : uploadedImages.length > 0 
          ? '/api/images/image-to-image' 
          : '/api/images/text-to-image';

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(body),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Ошибка генерации');

      toast({ title: 'Успех', description: 'Генерация запущена!' });
      
      // Перенаправляем на страницу результата
      if (config.modelType === 'video') {
        navigate(`/dashboard/videos/${data.data.id}`);
      } else {
        navigate(`/dashboard/images/${data.data.id}`);
      }
    } catch (err: any) {
      setError(err.message);
      toast({ title: 'Ошибка', description: err.message, variant: 'destructive' });
    } finally {
      setIsGenerating(false);
      fetchUser();
    }
  };

  const canGenerate = prompt.trim().length > 0 && (!config?.requiresImage || uploadedImages.length > 0);

  if (error && !config) {
    return (
      <div className="p-6">
        <Button variant="ghost" onClick={() => navigate(modelType === 'video' ? '/dashboard/videos' : '/dashboard/images')} className="mb-4">
          <ArrowLeft className="w-4 h-4 mr-2" /> Назад
        </Button>
        <Card><CardContent className="p-6 text-center text-red-500">{error}</CardContent></Card>
      </div>
    );
  }

  if (!config) {
    return <div className="p-6 flex justify-center"><Loader2 className="w-8 h-8 animate-spin" /></div>;
  }

  return (
    <div className="p-6 max-w-6xl mx-auto">
      {/* Заголовок */}
      <div className="flex items-center gap-4 mb-6">
        <Button variant="ghost" onClick={() => navigate(modelType === 'video' ? '/dashboard/videos' : '/dashboard/images')}>
          <ArrowLeft className="w-4 h-4 mr-2" /> Назад
        </Button>
        <div>
          <h1 className="text-2xl font-bold">{config.marketModel} {config.versionModel}</h1>
          <p className="text-muted-foreground">
            {config.modelType === 'video' ? 'Генерация видео' : 'Генерация изображений'}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Левая колонка - Input */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              {config.modelType === 'video' ? <Play className="w-5 h-5" /> : <ImageIcon className="w-5 h-5" />}
              Запрос (Input)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Prompt */}
            <div>
              <Label>Промпт *</Label>
              <textarea
                className="w-full min-h-[120px] p-3 border rounded-md resize-none"
                placeholder="Опишите, что хотите сгенерировать..."
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
              />
            </div>

            {/* Negative Prompt */}
            {config.modelType === 'image' && (
              <div>
                <Label>Негативный промпт</Label>
                <Input
                  placeholder="Что исключить из генерации"
                  value={negativePrompt}
                  onChange={(e) => setNegativePrompt(e.target.value)}
                />
              </div>
            )}

            {/* Image Upload */}
            {config.generationTypes.some(t => t.includes('image-to')) && (
              <div>
                <Label>Исходное изображение</Label>
                <input
                  type="file"
                  ref={fileInputRef}
                  className="hidden"
                  accept="image/*"
                  onChange={handleFileUpload}
                />
                <div className="flex flex-wrap gap-2 mt-2">
                  {uploadedImages.map((url, i) => (
                    <div key={i} className="relative w-20 h-20">
                      <img src={url} className="w-full h-full object-cover rounded" />
                      <button
                        onClick={() => removeImage(i)}
                        className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="w-20 h-20 border-2 border-dashed rounded flex items-center justify-center hover:bg-gray-50"
                    disabled={isUploading}
                  >
                    {isUploading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Upload className="w-5 h-5" />}
                  </button>
                </div>
              </div>
            )}

            {/* Dynamic Params */}
            <div className="space-y-4">
              {config.params.map((param) => (
                <div key={param.name}>
                  <Label className="mb-2 block">{param.label}</Label>
                  {param.type === 'select' && param.options && (
                    <div className="flex flex-wrap gap-2">
                      {param.options.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => handleParamChange(param.name, opt.value)}
                          disabled={!!((param.name === 'duration' && opt.value === '10' && params.quality === '1080p') || (param.name === 'quality' && opt.disabledDuration && params.duration === opt.disabledDuration))}
                          className={`px-3 py-2 text-sm rounded-md border transition-all ${
                            params[param.name] === opt.value
                              ? 'bg-primary text-primary-foreground border-primary'
                              : 'bg-background hover:bg-muted border-input'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  )}
                  {param.type === 'number' && (
                    <div className="space-y-2">
                      <div className="flex items-center gap-4">
                        <input
                          type="range"
                          min={param.min || 0}
                          max={param.max || 100}
                          step={param.step || 1}
                          value={typeof params[param.name] === 'number' ? params[param.name] as number : Number(param.default) || 0}
                          onChange={(e) => handleParamChange(param.name, parseFloat(e.target.value))}
                          className="flex-1 h-2 bg-muted rounded-lg appearance-none cursor-pointer accent-primary"
                        />
                        <span className="w-16 text-sm text-center bg-muted px-2 py-1 rounded">
                          {params[param.name] ?? param.default ?? 0}
                        </span>
                      </div>
                      {(param.min !== undefined || param.max !== undefined) && (
                        <div className="flex justify-between text-xs text-muted-foreground">
                          <span>{param.min ?? 0}</span>
                          <span>{param.max ?? 100}</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Цена генерации */}
            {price !== null && (
              <div className="text-center mb-2 text-sm text-muted-foreground">
                Стоимость: <span className="font-bold text-primary">{price} токенов</span>
              </div>
            )}
            {/* Generate Button */}
            <Button
              className="w-full"
              size="lg"
              onClick={handleGenerate}
              disabled={!canGenerate || isGenerating}
            >
              {isGenerating ? (
                <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Генерация...</>
              ) : (
                <><Sparkles className="w-4 h-4 mr-2" /> Сгенерировать</>
              )}
            </Button>

            {error && <p className="text-red-500 text-sm">{error}</p>}
          </CardContent>
        </Card>

        {/* Правая колонка - Output */}
        <Card>
          <CardHeader>
            <CardTitle>Результат (Output)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="aspect-square bg-gray-100 rounded-lg flex items-center justify-center">
              {isGenerating ? (
                <div className="text-center">
                  <Loader2 className="w-12 h-12 animate-spin mx-auto mb-4" />
                  <p className="text-muted-foreground">Генерация...</p>
                </div>
              ) : result ? (
                <img src={result[0]} className="w-full h-full object-contain rounded-lg" />
              ) : (
                <p className="text-muted-foreground">Результат появится здесь</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
