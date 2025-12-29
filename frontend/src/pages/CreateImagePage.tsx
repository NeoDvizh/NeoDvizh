import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Loader2, Sparkles, Upload, X, Link as LinkIcon, Image } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { FileUpload } from '@/components/ui/file-upload';
import { uploadApi } from '@/lib/api';
import { useToast } from '@/hooks/useToast';
import { useAuthStore } from '@/stores/auth';

const TEXT_TO_IMAGE_MODELS = [
  { id: 'bytedance/seedream-v4-text-to-image', name: 'Seedream V4', desc: 'ByteDance, высокое качество', price: 1 },
  { id: 'flux-2/pro-text-to-image', name: 'Flux 2 Pro', desc: 'Быстрый и качественный', price: 1 },
  { id: 'google/imagen4', name: 'Imagen 4', desc: 'Google (Fast/Standard/Ultra)', price: 1 },
  { id: 'grok-imagine/text-to-image', name: 'Grok Imagine', desc: 'xAI, креативный', price: 1 },
  { id: 'qwen/text-to-image', name: 'Qwen', desc: 'Alibaba', price: 1 },
  { id: 'flux-2/flex-text-to-image', name: 'Flux 2 Flex', desc: 'Гибкий и быстрый', price: 1 },
  { id: 'seedream/4.5-text-to-image', name: 'Seedream 4.5', desc: 'ByteDance, новейший', price: 1 },
  { id: 'google/nano-banana', name: 'Nano Banana', desc: 'Google, экспериментальный', price: 1 },
];

const IMAGE_TO_IMAGE_MODELS = [
  { id: 'flux-2/pro-image-to-image', name: 'Flux 2 Pro Edit', desc: 'Редактирование изображений', price: 1 },
  { id: 'bytedance/seedream-v4-edit', name: 'Seedream V4 Edit', desc: 'ByteDance, редактирование', price: 1 },
  { id: 'flux-2/flex-image-to-image', name: 'Flux 2 Flex Edit', desc: 'Гибкое редактирование', price: 1 },
  { id: 'seedream/4.5-edit', name: 'Seedream 4.5 Edit', desc: 'ByteDance, новейший', price: 1 },
  { id: 'google/nano-banana-edit', name: 'Nano Banana Edit', desc: 'Google, эксперимент', price: 1 },
  { id: 'google/pro-image-to-image', name: 'Google Pro Edit', desc: 'Google, профи', price: 1 },
  { id: 'topaz/image-upscale', name: 'Topaz Upscale', desc: 'Улучшение качества', price: 1 },
];

const ASPECT_RATIOS = [
  { value: '1:1', label: 'Квадрат', icon: '■' },
  { value: '16:9', label: 'Широкий', icon: '▬' },
  { value: '9:16', label: 'Верт', icon: '▮' },
  { value: '4:3', label: 'Классика', icon: '▭' },
  { value: '3:4', label: 'Портрет', icon: '▯' },
  { value: '3:2', label: '3:2', icon: '▬' },
  { value: '2:3', label: '2:3', icon: '▮' },
];

const RESOLUTIONS = [
  { value: '1K', label: '1K', desc: 'Стандартное' },
  { value: '2K', label: '2K', desc: 'Высокое' },
  { value: '4K', label: '4K', desc: 'Максимальное' },
];

export function CreateImagePage() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user, fetchUser } = useAuthStore();
  
  const [mode, setMode] = useState<'text' | 'image'>('text');
  const [prompt, setPrompt] = useState('');
  const [negativePrompt, setNegativePrompt] = useState('');
  const [selectedModel, setSelectedModel] = useState<string | null>(null);
  const [imagenMode, setImagenMode] = useState<string>('standard');
  const [aspectRatio, setAspectRatio] = useState('1:1');
  const [resolution, setResolution] = useState('1K');
  const [numImages, setNumImages] = useState(1);
  
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [imageSource, setImageSource] = useState<'url' | 'upload'>('upload');
  const [uploadedImages, setUploadedImages] = useState<{ url: string; filename: string }[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [urlInput, setUrlInput] = useState('');
  
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const models = mode === 'text' ? TEXT_TO_IMAGE_MODELS : IMAGE_TO_IMAGE_MODELS;
  const currentModelData = models.find(m => m.id === selectedModel);
  const totalPrice = currentModelData ? currentModelData.price * numImages : 0;

  const handleFileUpload = async (files: File[]) => {
    const file = files[0];
    if (!file) return;

    if (uploadedImages.length >= 10) {
      setUploadError('Максимум 10 изображений');
      return;
    }

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      setUploadError('Разрешены только: JPEG, PNG, WebP');
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setUploadError('Максимальный размер: 10 МБ');
      return;
    }

    setIsUploading(true);
    setUploadError(null);

    try {
      const result = await uploadApi.uploadImage(file);
      setUploadedImages(prev => [...prev, { url: result.url, filename: result.filename }]);
      setImageUrls(prev => [...prev, result.url]);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Ошибка загрузки');
    } finally {
      setIsUploading(false);
    }
  };

  const handleRemoveImage = (index: number) => {
    setUploadedImages(prev => prev.filter((_, i) => i !== index));
    setImageUrls(prev => prev.filter((_, i) => i !== index));
  };

  const handleAddUrlImage = () => {
    if (!urlInput.trim()) return;
    try {
      new URL(urlInput);
      if (imageUrls.length >= 10) {
        setUploadError('Максимум 10 изображений');
        return;
      }
      setImageUrls(prev => [...prev, urlInput]);
      setUrlInput('');
      setUploadError(null);
    } catch {
      setUploadError('Некорректный URL');
    }
  };

  const handleGenerate = async () => {
    if (!selectedModel || !prompt.trim()) {
      setError('Выберите модель и введите промпт');
      return;
    }

    if (mode === 'image' && imageUrls.length === 0) {
      setError('Загрузите хотя бы одно изображение');
      return;
    }

    setIsGenerating(true);
    setError(null);

    try {
      const endpoint = mode === 'text' ? '/images/text-to-image' : '/images/image-to-image';
      // Build actual model ID (handle Imagen modes)
      const actualModel = selectedModel?.includes("imagen4")
        ? (imagenMode === "fast" ? "google/imagen4-fast" : imagenMode === "ultra" ? "google/imagen4-ultra" : "google/imagen4")
        : selectedModel;
      const payload = mode === 'text' 
        ? { prompt, model: actualModel, aspectRatio, resolution, numImages, negativePrompt: negativePrompt || undefined }
        : { prompt, model: actualModel, imageUrls, aspectRatio, resolution, numImages };

      const response = await fetch(`/api${endpoint}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('accessToken')}`,
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error?.message || 'Ошибка генерации');
      }

      toast({
        title: 'Генерация запущена',
        description: `Задача создана: ${data.id}`,
      });

      fetchUser(); // Обновить кредиты
      navigate(`/dashboard/images/${data.data.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка генерации');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-4 sm:space-y-6">
      {/* Header */}
      <div className="flex items-start gap-3 sm:gap-4">
        <Button variant="ghost" size="icon" className="h-9 w-9 sm:h-10 sm:w-10 flex-shrink-0 -ml-2" onClick={() => navigate(-1)}>
          <ArrowLeft size={20} />
        </Button>
        <div className="pt-0.5">
          <h1 className="text-xl sm:text-2xl font-bold">Создать изображение</h1>
          <p className="text-xs sm:text-sm text-muted-foreground">Сгенерируйте AI изображение</p>
        </div>
      </div>

      <Card>
        <CardHeader className="p-4 sm:p-6">
          <CardTitle className="text-lg sm:text-xl">Настройки генерации</CardTitle>
          <CardDescription className="text-xs sm:text-sm">Выберите модель и параметры</CardDescription>
        </CardHeader>
        <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0 space-y-6">
          {/* Mode Tabs */}
          <Tabs value={mode} onValueChange={(v) => { setMode(v as 'text' | 'image'); setSelectedModel(null); }}>
            <TabsList className="grid w-full grid-cols-2 h-auto">
              <TabsTrigger value="text" className="text-xs sm:text-sm py-2 sm:py-2.5">
                <Sparkles size={14} className="mr-1.5" />
                Из текста
              </TabsTrigger>
              <TabsTrigger value="image" className="text-xs sm:text-sm py-2 sm:py-2.5">
                <Image size={14} className="mr-1.5" />
                Из фото
              </TabsTrigger>
            </TabsList>
          </Tabs>

          {error && (
            <div className="rounded-md bg-destructive/15 p-3 text-xs sm:text-sm text-destructive">
              {error}
            </div>
          )}

          {/* Prompt */}
          <div className="space-y-2">
            <Label className="text-sm">Промпт</Label>
            <textarea
              className="flex min-h-24 sm:min-h-32 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              placeholder={mode === 'text' ? "Опишите изображение..." : "Опишите, как изменить изображение..."}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
            />
          </div>

          {/* Negative Prompt (only for text-to-image) */}
          {mode === 'text' && (
            <div className="space-y-2">
              <Label className="text-sm">Негативный промпт (необязательно)</Label>
              <Input
                placeholder="Что исключить из изображения..."
                value={negativePrompt}
                onChange={(e) => setNegativePrompt(e.target.value)}
              />
            </div>
          )}

          {/* Image Upload (for image-to-image) */}
          {mode === 'image' && (
            <div className="space-y-3">
              <Label className="text-sm">Исходные изображения</Label>
              
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant={imageSource === 'upload' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setImageSource('upload')}
                >
                  <Upload size={14} className="mr-1.5" />
                  Загрузить
                </Button>
                <Button
                  type="button"
                  variant={imageSource === 'url' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setImageSource('url')}
                >
                  <LinkIcon size={14} className="mr-1.5" />
                  URL
                </Button>
              </div>

              {imageSource === 'upload' ? (
                <div className="space-y-3">
                  {uploadedImages.length > 0 && (
                    <div className="grid grid-cols-3 gap-2">
                      {uploadedImages.map((img, index) => (
                        <div key={index} className="relative rounded-lg border overflow-hidden">
                          <img src={img.url} alt={img.filename} className="w-full h-24 object-cover" />
                          <Button
                            type="button"
                            variant="destructive"
                            size="icon"
                            className="absolute top-1 right-1 h-6 w-6"
                            onClick={() => handleRemoveImage(index)}
                          >
                            <X size={12} />
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}

                  {uploadedImages.length < 10 && (
                    <div className="border border-dashed rounded-lg">
                      {isUploading ? (
                        <div className="flex items-center justify-center py-8">
                          <Loader2 className="h-6 w-6 animate-spin text-primary" />
                        </div>
                      ) : (
                        <FileUpload
                          onChange={handleFileUpload}
                          accept={{ 'image/jpeg': ['.jpg', '.jpeg'], 'image/png': ['.png'], 'image/webp': ['.webp'] }}
                          maxSize={10 * 1024 * 1024}
                        />
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-2">
                  {imageUrls.length > 0 && (
                    <div className="space-y-1">
                      {imageUrls.map((url, index) => (
                        <div key={index} className="flex items-center gap-2 p-2 border rounded bg-muted/50">
                          <span className="flex-1 text-xs truncate">{url}</span>
                          <Button type="button" variant="ghost" size="sm" onClick={() => setImageUrls(prev => prev.filter((_, i) => i !== index))}>
                            <X size={14} />
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="flex gap-2">
                    <Input
                      type="url"
                      placeholder="https://..."
                      value={urlInput}
                      onChange={(e) => setUrlInput(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddUrlImage())}
                    />
                    <Button type="button" variant="outline" onClick={handleAddUrlImage}>Добавить</Button>
                  </div>
                </div>
              )}

              {uploadError && <p className="text-xs text-destructive">{uploadError}</p>}
            </div>
          )}

          {/* Model Selection - Buttons */}
          <div className="space-y-3">
            <Label className="text-sm">Выберите модель</Label>
            <div className="grid grid-cols-2 gap-2">
              {models.map((model) => (
                <button
                  key={model.id}
                  type="button"
                  className={`text-left p-3 rounded-lg border-2 transition-all ${
                    selectedModel === model.id
                      ? 'border-primary bg-primary/10'
                      : 'border-input hover:border-primary/50 hover:bg-accent'
                  }`}
                  onClick={() => setSelectedModel(model.id)}
                >
                  <div className="font-medium text-sm">{model.name}</div>
                  <div className="text-xs text-muted-foreground">{model.desc}</div>
                  <div className="text-xs text-primary mt-1">{model.price} кредит</div>
                </button>
              ))}
            </div>
          </div>

          {/* Parameters - only show when model selected */}
          {selectedModel && (
            <div className="space-y-4 p-4 rounded-lg border bg-muted/30">
              <div className="text-sm font-medium">Параметры для {currentModelData?.name}</div>
              
              {/* Aspect Ratio */}
              {/* Imagen Mode Selector */}
              {selectedModel?.includes("imagen4") && (
                <div className="space-y-2">
                  <Label className="text-xs">Режим</Label>
                  <div className="grid grid-cols-3 gap-2">
                    {[{v:"fast",l:"Fast",d:"Быстрый"},{v:"standard",l:"Standard",d:"Стандарт"},{v:"ultra",l:"Ultra",d:"Макс качество"}].map((m) => (
                      <button key={m.v} type="button" className={`p-2 rounded border text-xs ${imagenMode === m.v ? "border-primary bg-primary/10" : "border-input hover:bg-accent"}`} onClick={() => setImagenMode(m.v)}>
                        <div className="font-medium">{m.l}</div>
                        <div className="text-muted-foreground text-[10px]">{m.d}</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <div className="space-y-2">
                <Label className="text-xs">Соотношение сторон</Label>
                <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5">
                  {ASPECT_RATIOS.map((ratio) => (
                    <button
                      key={ratio.value}
                      type="button"
                      className={`flex flex-col items-center p-2 rounded border transition-colors ${
                        aspectRatio === ratio.value ? 'border-primary bg-primary/10' : 'border-input hover:bg-accent'
                      }`}
                      onClick={() => setAspectRatio(ratio.value)}
                    >
                      <span className="text-lg">{ratio.icon}</span>
                      <span className="text-[10px]">{ratio.value}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Resolution */}
              <div className="space-y-2">
                <Label className="text-xs">Разрешение</Label>
                <div className="grid grid-cols-3 gap-2">
                  {RESOLUTIONS.map((res) => (
                    <button
                      key={res.value}
                      type="button"
                      className={`p-2 rounded border transition-colors ${
                        resolution === res.value ? 'border-primary bg-primary/10' : 'border-input hover:bg-accent'
                      }`}
                      onClick={() => setResolution(res.value)}
                    >
                      <div className="font-medium text-sm">{res.label}</div>
                      <div className="text-[10px] text-muted-foreground">{res.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Number of Images */}
              <div className="space-y-2">
                <Label className="text-xs">Количество изображений: {numImages}</Label>
                <input
                  type="range"
                  min="1"
                  max="6"
                  value={numImages}
                  onChange={(e) => setNumImages(parseInt(e.target.value))}
                  className="w-full accent-primary"
                />
                <div className="flex justify-between text-[10px] text-muted-foreground">
                  <span>1</span>
                  <span>6</span>
                </div>
              </div>
            </div>
          )}

          {/* Generate Button with Price */}
          <Button
            className="w-full h-11 text-base"
            disabled={!selectedModel || !prompt.trim() || isGenerating || (mode === 'image' && imageUrls.length === 0)}
            onClick={handleGenerate}
          >
            {isGenerating ? (
              <>
                <Loader2 size={18} className="mr-2 animate-spin" />
                Генерация...
              </>
            ) : (
              <>
                <Sparkles size={18} className="mr-2" />
                Сгенерировать ({totalPrice} {totalPrice === 1 ? 'кредит' : totalPrice < 5 ? 'кредита' : 'кредитов'})
              </>
            )}
          </Button>

          {user && (
            <p className="text-center text-xs text-muted-foreground">
              Ваш баланс: {user.credits} кредитов
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
