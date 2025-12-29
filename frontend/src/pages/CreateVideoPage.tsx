import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft, ArrowUp, ArrowDown, Image, Loader2, Sparkles, Upload, X, Link as LinkIcon, Film, HardDrive, Plus, Trash2, GripVertical } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { FileUpload } from '@/components/ui/file-upload';
import { useVideoStore } from '@/stores/video';
import { uploadApi, videoApi } from '@/lib/api';
import { useToast } from '@/hooks/useToast';

const createVideoSchema = z.object({
  prompt: z.string().min(10, 'Промпт должен быть не менее 10 символов').max(2000),
  model: z.enum(['veo3', 'veo3_fast', 'veo3_1', 'veo3_1_fast', 'runway', 'sora2', 'sora-2-pro-storyboard', 'grok', 'grok-i2v',
    'seedance-v1-lite', 'seedance-v1-lite-i2v', 'seedance-v1-pro', 'seedance-v1-pro-i2v',
    'wan2.6-text-to-video', 'wan2.6-image-to-video',
    'kling2.6-text-to-video', 'kling2.6-image-to-video', 'kling2.6-text-to-video-audio']),
  aspectRatio: z.enum(['16:9', '9:16', '1:1', '4:3', '3:4', 'auto']),
  imageUrls: z.array(z.string().url()).optional(),
  // Runway-specific options
  duration: z.enum(['5', '10']).optional(),
  quality: z.enum(['720p', '1080p']).optional(),
  // Veo 3.1 specific options
  enableAudio: z.boolean().optional(),
  // Grok specific options
  grokMode: z.enum(['fun', 'normal', 'spicy']).optional(),
  // VEO 3.1 advanced options
  watermark: z.string().optional(),
  seeds: z.number().optional(),
  enableTranslation: z.boolean().optional(),
});

type CreateVideoForm = z.infer<typeof createVideoSchema>;

export function CreateVideoPage() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { createVideo, isCreating, error } = useVideoStore();
  const [mode, setMode] = useState<'text' | 'image' | 'upload'>('text');
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [imageSource, setImageSource] = useState<'url' | 'upload'>('upload');
  const [uploadedImages, setUploadedImages] = useState<{ url: string; filename: string }[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [urlInput, setUrlInput] = useState('');
  
  // Video upload state
  const [uploadedVideo, setUploadedVideo] = useState<{ file: File; preview?: string } | null>(null);
  const [isUploadingVideo, setIsUploadingVideo] = useState(false);
  const [videoTitle, setVideoTitle] = useState('');
  const [videoDescription, setVideoDescription] = useState('');
  
  const [storyboardScenes, setStoryboardScenes] = useState<{ imageUrl: string; description: string }[]>([]);
  const [storyboardDuration, setStoryboardDuration] = useState<'10' | '15' | '25'>('15');
  const [storyboardOrientation, setStoryboardOrientation] = useState<'landscape' | 'portrait'>('landscape');
  const [isUploadingStoryboardImage, setIsUploadingStoryboardImage] = useState(false);
  
  // Grok state
  const [grokMode, setGrokMode] = useState<'fun' | 'normal' | 'spicy'>('normal');
  // VEO 3.1 advanced parameters
  const [watermark, setWatermark] = useState<string>('');
  const [seeds, setSeeds] = useState<string>('');
  const [enableTranslation, setEnableTranslation] = useState<boolean>(true);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<CreateVideoForm>({
    resolver: zodResolver(createVideoSchema),
    defaultValues: {
      model: 'veo3_1',
      aspectRatio: '16:9',
      enableAudio: true,
    },
  });

  const currentModel = watch('model');
  const isVeo31 = currentModel === 'veo3_1' || currentModel === 'veo3_1_fast';
  const isSoraStoryboard = currentModel === 'sora-2-pro-storyboard';
  const isGrok = currentModel === 'grok';
  const isGrokI2V = currentModel === 'grok-i2v';
  
  const maxImages = isVeo31 ? 2 : isSoraStoryboard ? 10 : isGrokI2V ? 1 : 1;

  const handleFileUpload = async (files: File[]) => {
    const file = files[0];
    if (!file) return;

    // Check max images
    if (uploadedImages.length >= maxImages) {
      setUploadError(`Максимум ${maxImages} ${maxImages === 1 ? 'изображение' : 'изображения'}`);
      return;
    }

    // Validate file type
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    if (!allowedTypes.includes(file.type)) {
      setUploadError('Разрешены только изображения: JPEG, PNG, WebP, GIF');
      return;
    }

    // Validate file size (10MB)
    if (file.size > 10 * 1024 * 1024) {
      setUploadError('Максимальный размер файла: 10 МБ');
      return;
    }

    setIsUploading(true);
    setUploadError(null);

    try {
      const result = await uploadApi.uploadImage(file);
      const newImage = { url: result.url, filename: result.filename };
      setUploadedImages(prev => [...prev, newImage]);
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
      new URL(urlInput); // Validate URL
      if (imageUrls.length >= maxImages) {
        setUploadError(`Максимум ${maxImages} ${maxImages === 1 ? 'изображение' : 'изображения'}`);
        return;
      }
      setImageUrls(prev => [...prev, urlInput]);
      setUrlInput('');
      setUploadError(null);
    } catch {
      setUploadError('Некорректный URL');
    }
  };

  const handleRemoveUrlImage = (index: number) => {
    setImageUrls(prev => prev.filter((_, i) => i !== index));
  };

  // Video upload handlers
  const handleVideoFileSelect = (files: File[]) => {
    const file = files[0];
    if (!file) return;

    // Validate file type
    const allowedTypes = ['video/mp4', 'video/quicktime', 'video/webm', 'video/x-msvideo'];
    if (!allowedTypes.includes(file.type)) {
      setUploadError('Разрешены только видео: MP4, MOV, WebM, AVI');
      return;
    }

    // Validate file size (500MB)
    if (file.size > 500 * 1024 * 1024) {
      setUploadError('Максимальный размер файла: 500 МБ');
      return;
    }

    setUploadError(null);
    setUploadedVideo({ file });
  };

  const handleVideoUpload = async () => {
    if (!uploadedVideo) return;

    setIsUploadingVideo(true);
    setUploadError(null);

    try {
      const result = await videoApi.uploadVideo(
        uploadedVideo.file,
        videoTitle || undefined,
        videoDescription || undefined
      );
      
      toast({
        title: 'Видео загружено',
        description: `Размер: ${(result.size / (1024 * 1024)).toFixed(2)} МБ`,
      });
      
      navigate(`/dashboard/videos/${result.id}`);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Ошибка загрузки');
      toast({
        title: 'Ошибка',
        description: 'Не удалось загрузить видео',
        variant: 'destructive',
      });
    } finally {
      setIsUploadingVideo(false);
    }
  };

  const handleRemoveVideo = () => {
    setUploadedVideo(null);
    setVideoTitle('');
    setVideoDescription('');
  };

  const onSubmit = async (data: CreateVideoForm) => {
    try {
      const { seeds: _seeds, ...restData } = data;
      const payload = {
        ...restData,
        ...(mode === 'image' && imageUrls.length > 0 ? { imageUrls } : {}),
        ...(isSoraStoryboard ? { 
          imageUrls: storyboardScenes.map(s => s.imageUrl),
          storyboardDuration,
          storyboardOrientation,
          storyboardDescriptions: storyboardScenes.map(s => s.description).filter(Boolean),
        } : {}),
        ...((isGrok || isGrokI2V) ? { grokMode } : {}),
        // VEO 3.1 advanced params
        ...(isVeo31 && watermark ? { watermark } : {}),
        ...(isVeo31 && seeds && seeds.trim() ? { seeds: Number(seeds) } : {}),
        ...(isVeo31 ? { enableTranslation } : {}),
        ...(isGrokI2V && imageUrls.length > 0 ? { imageUrls } : {}),
      };
      const video = await createVideo(payload as any);
      navigate(`/dashboard/videos/${video.id}`);
    } catch {
      // Error is handled by store
    }
  };

  // Storyboard handlers
  const handleStoryboardImageUpload = async (files: File[], sceneIndex?: number) => {
    const file = files[0];
    if (!file) return;

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      setUploadError('Разрешены только: JPEG, PNG, WebP');
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setUploadError('Максимальный размер: 10 МБ');
      return;
    }

    setIsUploadingStoryboardImage(true);
    setUploadError(null);

    try {
      const result = await uploadApi.uploadImage(file);
      if (sceneIndex !== undefined) {
        // Update existing scene
        setStoryboardScenes(prev => prev.map((scene, i) => 
          i === sceneIndex ? { ...scene, imageUrl: result.url } : scene
        ));
      } else {
        // Add new scene
        setStoryboardScenes(prev => [...prev, { imageUrl: result.url, description: '' }]);
      }
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Ошибка загрузки');
    } finally {
      setIsUploadingStoryboardImage(false);
    }
  };

  const handleRemoveStoryboardScene = (index: number) => {
    setStoryboardScenes(prev => prev.filter((_, i) => i !== index));
  };

  const handleStoryboardDescriptionChange = (index: number, description: string) => {
    setStoryboardScenes(prev => prev.map((scene, i) => 
      i === index ? { ...scene, description } : scene
    ));
  };

  const handleMoveStoryboardScene = (index: number, direction: 'up' | 'down') => {
    setStoryboardScenes(prev => {
      const newScenes = [...prev];
      const newIndex = direction === 'up' ? index - 1 : index + 1;
      if (newIndex < 0 || newIndex >= newScenes.length) return prev;
      [newScenes[index], newScenes[newIndex]] = [newScenes[newIndex], newScenes[index]];
      return newScenes;
    });
  };

  return (
    <div className="max-w-2xl mx-auto space-y-4 sm:space-y-6">
      {/* Header */}
      <div className="flex items-start gap-3 sm:gap-4">
        <Button variant="ghost" size="icon" className="h-9 w-9 sm:h-10 sm:w-10 flex-shrink-0 -ml-2" onClick={() => navigate(-1)}>
          <ArrowLeft size={20} />
        </Button>
        <div className="pt-0.5">
          <h1 className="text-xl sm:text-2xl font-bold">Создать видео</h1>
          <p className="text-xs sm:text-sm text-muted-foreground">Сгенерируйте новое AI видео</p>
        </div>
      </div>

      <Card>
        <CardHeader className="p-4 sm:p-6">
          <CardTitle className="text-lg sm:text-xl">Настройки видео</CardTitle>
          <CardDescription className="text-xs sm:text-sm">Настройте параметры генерации видео</CardDescription>
        </CardHeader>
        <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0">
          <Tabs value={mode} onValueChange={(v) => setMode(v as 'text' | 'image' | 'upload')}>
            {/* Tabs - horizontal scroll on mobile */}
            <TabsList className="grid w-full grid-cols-2 mb-4 sm:mb-6 h-auto">
              <TabsTrigger value="text" className="text-xs sm:text-sm py-2 sm:py-2.5 px-2 sm:px-4">
                <Sparkles size={14} className="mr-1 sm:mr-2 flex-shrink-0" />
                <span className="truncate">Текст</span>
              </TabsTrigger>
              <TabsTrigger value="image" className="text-xs sm:text-sm py-2 sm:py-2.5 px-2 sm:px-4">
                <Image size={14} className="mr-1 sm:mr-2 flex-shrink-0" />
                <span className="truncate">Фото</span>
              </TabsTrigger>
              {/* <TabsTrigger value="upload" className="text-xs sm:text-sm py-2 sm:py-2.5 px-2 sm:px-4">
                <Film size={14} className="mr-1 sm:mr-2 flex-shrink-0" />
                <span className="truncate">Загрузить</span>
              </TabsTrigger> */}
            </TabsList>

            {/* Video Upload Tab */}
            <TabsContent value="upload" className="space-y-4">
              <div className="rounded-lg border border-primary/20 bg-primary/5 p-2.5 sm:p-3 text-xs sm:text-sm">
                <span className="font-medium">📁 Загрузка видео:</span>{' '}
                Загрузите своё видео для хранения
              </div>

              {uploadedVideo ? (
                <div className="space-y-4">
                  <div className="rounded-lg border p-3 sm:p-4 bg-muted/50">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                        <Film size={20} className="text-primary flex-shrink-0" />
                        <div className="min-w-0">
                          <p className="font-medium text-sm truncate">{uploadedVideo.file.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {(uploadedVideo.file.size / (1024 * 1024)).toFixed(2)} МБ
                          </p>
                        </div>
                      </div>
                      <Button variant="ghost" size="sm" className="h-8 w-8 p-0 flex-shrink-0" onClick={handleRemoveVideo}>
                        <X size={16} />
                      </Button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="videoTitle" className="text-sm">Название (необязательно)</Label>
                    <Input
                      id="videoTitle"
                      placeholder="Введите название видео..."
                      className="h-10"
                      value={videoTitle}
                      onChange={(e) => setVideoTitle(e.target.value)}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="videoDescription" className="text-sm">Описание (необязательно)</Label>
                    <textarea
                      id="videoDescription"
                      className="flex min-h-16 sm:min-h-20 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                      placeholder="Описание видео..."
                      value={videoDescription}
                      onChange={(e) => setVideoDescription(e.target.value)}
                    />
                  </div>

                  {uploadError && (
                    <p className="text-xs sm:text-sm text-destructive">{uploadError}</p>
                  )}

                  <Button 
                    className="w-full h-10 sm:h-11" 
                    onClick={handleVideoUpload}
                    disabled={isUploadingVideo}
                  >
                    {isUploadingVideo ? (
                      <>
                        <Loader2 size={16} className="mr-2 animate-spin" />
                        Загрузка...
                      </>
                    ) : (
                      <>
                        <HardDrive size={16} className="mr-2" />
                        Загрузить видео
                      </>
                    )}
                  </Button>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="border border-dashed border-neutral-200 dark:border-neutral-800 rounded-lg">
                    <FileUpload
                      onChange={handleVideoFileSelect}
                      accept={{
                        'video/mp4': ['.mp4'],
                        'video/quicktime': ['.mov'],
                        'video/webm': ['.webm'],
                        'video/x-msvideo': ['.avi'],
                      }}
                      maxSize={500 * 1024 * 1024}
                    />
                  </div>
                  
                  {uploadError && (
                    <p className="text-xs sm:text-sm text-destructive">{uploadError}</p>
                  )}
                  
                  <p className="text-[10px] sm:text-xs text-muted-foreground">
                    Форматы: MP4, MOV, WebM, AVI. Макс: 500 МБ
                  </p>
                </div>
              )}
            </TabsContent>

            {/* AI Generation Form - only show when not in upload mode */}
            {mode !== 'upload' && (
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 sm:space-y-6">
              {error && (
                <div className="rounded-md bg-destructive/15 p-3 text-xs sm:text-sm text-destructive">
                  {error}
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="prompt" className="text-sm">Промпт</Label>
                <textarea
                  id="prompt"
                  className="flex min-h-24 sm:min-h-32 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                  placeholder={mode === 'text' ? "Опишите видео, которое хотите создать..." : "Опишите, как вы хотите анимировать изображение..."}
                  {...register('prompt')}
                />
                {errors.prompt && (
                  <p className="text-xs sm:text-sm text-destructive">{errors.prompt.message}</p>
                )}
              </div>

              <TabsContent value="image" className="mt-0 space-y-4">
                {/* Veo 3.1 transition hint */}
                {isVeo31 && (
                  <div className="rounded-lg border border-primary/20 bg-primary/5 p-2.5 sm:p-3 text-xs sm:text-sm">
                    <span className="font-medium">✨ Veo 3.1 Transition:</span>{' '}
                    Загрузите 2 изображения для плавного перехода
                  </div>
                )}

                {/* Image source toggle */}
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant={imageSource === 'upload' ? 'default' : 'outline'}
                    size="sm"
                    className="flex-1 sm:flex-none h-9 text-xs sm:text-sm"
                    onClick={() => setImageSource('upload')}
                  >
                    <Upload size={14} className="mr-1.5" />
                    Загрузить
                  </Button>
                  <Button
                    type="button"
                    variant={imageSource === 'url' ? 'default' : 'outline'}
                    size="sm"
                    className="flex-1 sm:flex-none h-9 text-xs sm:text-sm"
                    onClick={() => setImageSource('url')}
                  >
                    <LinkIcon size={14} className="mr-1.5" />
                    URL
                  </Button>
                </div>

                {imageSource === 'upload' ? (
                  <div className="space-y-3">
                    {/* Uploaded images grid */}
                    {uploadedImages.length > 0 && (
                      <div className={`grid gap-3 ${isVeo31 ? 'grid-cols-2' : 'grid-cols-1'}`}>
                        {uploadedImages.map((img, index) => (
                          <div key={index} className="relative rounded-lg border overflow-hidden">
                            <img
                              src={img.url}
                              alt={img.filename}
                              className="w-full h-36 object-cover"
                            />
                            <div className="absolute inset-0 bg-black/50 opacity-0 hover:opacity-100 transition-opacity flex items-center justify-center">
                              <Button
                                type="button"
                                variant="destructive"
                                size="sm"
                                onClick={() => handleRemoveImage(index)}
                              >
                                <X size={16} className="mr-2" />
                                Удалить
                              </Button>
                            </div>
                            <div className="absolute top-2 left-2 bg-black/70 text-white text-xs px-2 py-1 rounded">
                              {isVeo31 && uploadedImages.length === 2 ? (index === 0 ? 'Начало' : 'Конец') : `Кадр ${index + 1}`}
                            </div>
                            <div className="absolute bottom-0 left-0 right-0 bg-black/70 text-white text-xs p-2 truncate">
                              {img.filename}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                    
                    {/* Upload area - show if we can add more images */}
                    {uploadedImages.length < maxImages && (
                      <div className="border border-dashed border-neutral-200 dark:border-neutral-800 rounded-lg">
                        {isUploading ? (
                          <div className="flex flex-col items-center justify-center py-12 gap-2">
                            <Loader2 className="h-8 w-8 animate-spin text-primary" />
                            <span className="text-sm text-muted-foreground">Загрузка на сервер...</span>
                          </div>
                        ) : (
                          <FileUpload
                            onChange={handleFileUpload}
                            accept={{
                              'image/jpeg': ['.jpg', '.jpeg'],
                              'image/png': ['.png'],
                              'image/webp': ['.webp'],
                              'image/gif': ['.gif'],
                            }}
                            maxSize={10 * 1024 * 1024}
                          />
                        )}
                      </div>
                    )}
                    
                    {uploadError && (
                      <p className="text-sm text-destructive">{uploadError}</p>
                    )}
                    
                    {isVeo31 && uploadedImages.length === 1 && (
                      <p className="text-xs text-muted-foreground">
                        💡 Добавьте второе изображение для создания transition видео
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {/* URL images list */}
                    {imageUrls.length > 0 && (
                      <div className="space-y-2">
                        {imageUrls.map((url, index) => (
                          <div key={index} className="flex items-center gap-2 p-2 border rounded-lg bg-muted/50">
                            <span className="text-xs text-muted-foreground">
                              {isVeo31 && imageUrls.length === 2 ? (index === 0 ? 'Начало:' : 'Конец:') : `URL ${index + 1}:`}
                            </span>
                            <span className="flex-1 text-sm truncate">{url}</span>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => handleRemoveUrlImage(index)}
                            >
                              <X size={14} />
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                    
                    {imageUrls.length < maxImages && (
                      <div className="flex gap-2">
                        <Input
                          type="url"
                          placeholder="https://example.com/image.jpg"
                          value={urlInput}
                          onChange={(e) => setUrlInput(e.target.value)}
                          onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddUrlImage())}
                        />
                        <Button type="button" variant="outline" onClick={handleAddUrlImage}>
                          Добавить
                        </Button>
                      </div>
                    )}
                    
                    {uploadError && (
                      <p className="text-sm text-destructive">{uploadError}</p>
                    )}
                    
                    <p className="text-xs text-muted-foreground">
                      {isVeo31 
                        ? `Укажите ${maxImages === 2 ? '1-2' : '1'} публично доступных URL изображений`
                        : 'Укажите публично доступный URL изображения'
                      }
                    </p>
                  </div>
                )}
              </TabsContent>

              <div className="space-y-2">
                <Label className="text-sm">Модель</Label>
                <Select defaultValue="veo3_1" onValueChange={(v) => setValue('model', v as any)}>
                  <SelectTrigger className="h-10 sm:h-11">
                    <SelectValue placeholder="Выберите модель" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="veo3_1">
                      <div className="flex flex-col">
                        <span className="text-sm">Veo 3.1 ✨</span>
                        <span className="text-[10px] sm:text-xs text-muted-foreground">Лучшее качество, со звуком</span>
                      </div>
                    </SelectItem>
                    <SelectItem value="veo3_1_fast">
                      <div className="flex flex-col">
                        <span className="text-sm">Veo 3.1 Fast</span>
                        <span className="text-[10px] sm:text-xs text-muted-foreground">Быстрый, экономичный</span>
                      </div>
                    </SelectItem>
                    <SelectItem value="veo3">
                      <div className="flex flex-col">
                        <span className="text-sm">Veo 3</span>
                        <span className="text-[10px] sm:text-xs text-muted-foreground">Предыдущее поколение</span>
                      </div>
                    </SelectItem>
                    <SelectItem value="veo3_fast">
                      <div className="flex flex-col">
                        <span className="text-sm">Veo 3 Fast</span>
                        <span className="text-[10px] sm:text-xs text-muted-foreground">Быстрый Veo 3</span>
                      </div>
                    </SelectItem>
                    <SelectItem value="runway">
                      <div className="flex flex-col">
                        <span className="text-sm">Runway Gen-3</span>
                        <span className="text-[10px] sm:text-xs text-muted-foreground">До 10 сек, 1080p</span>
                      </div>
                    </SelectItem>
                    <SelectItem value="sora2">
                      <div className="flex flex-col">
                        <span className="text-sm">Sora 2 🎬</span>
                        <span className="text-[10px] sm:text-xs text-muted-foreground">OpenAI, 10-15 сек</span>
                      </div>
                    </SelectItem>
                    <SelectItem value="sora-2-pro-storyboard">
                      <div className="flex flex-col">
                        <span className="text-sm">Sora Storyboard 📋</span>
                        <span className="text-[10px] sm:text-xs text-muted-foreground">Сценарий, несколько кадров</span>
                      </div>
                    </SelectItem>
                    <SelectItem value="grok">
                      <div className="flex flex-col">
                        <span className="text-sm">Grok Video 🔮</span>
                        <span className="text-[10px] sm:text-xs text-muted-foreground">xAI, текст в видео</span>
                      </div>
                    </SelectItem>
                    <SelectItem value="grok-i2v">
                      <div className="flex flex-col">
                        <span className="text-sm">Grok Image→Video 🖼️</span>
                        <span className="text-[10px] sm:text-xs text-muted-foreground">xAI, анимация изображений</span>
                      </div>
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Sora Storyboard UI */}
              {isSoraStoryboard && (
                <div className="space-y-4 rounded-lg border border-primary/20 bg-primary/5 p-3 sm:p-4">
                  {/* Header with info */}
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <Film size={16} className="text-primary" />
                      <span className="text-sm sm:text-base font-semibold">Sora Storyboard</span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      📋 Создайте видео из последовательности изображений. Каждое изображение станет отдельной сценой в итоговом видео.
                    </p>
                  </div>

                  {/* Settings row */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label className="text-xs">Длительность видео</Label>
                      <Select value={storyboardDuration} onValueChange={(v) => setStoryboardDuration(v as any)}>
                        <SelectTrigger className="h-9 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="10">10 секунд</SelectItem>
                          <SelectItem value="15">15 секунд</SelectItem>
                          <SelectItem value="25">25 секунд</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Ориентация</Label>
                      <Select value={storyboardOrientation} onValueChange={(v) => setStoryboardOrientation(v as any)}>
                        <SelectTrigger className="h-9 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="landscape">🖼️ Горизонтальная</SelectItem>
                          <SelectItem value="portrait">📱 Вертикальная</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  {/* Scenes grid */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs">Сцены ({storyboardScenes.length}/10)</Label>
                      {storyboardScenes.length > 0 && (
                        <span className="text-[10px] text-muted-foreground">
                          ~{(parseInt(storyboardDuration) / storyboardScenes.length).toFixed(1)}с на сцену
                        </span>
                      )}
                    </div>
                    
                    {/* Scenes list - horizontal flow on mobile, grid on desktop */}
                    {storyboardScenes.length > 0 ? (
                      <div className="overflow-x-auto pb-2">
                        <div className="flex gap-2 sm:grid sm:grid-cols-3 sm:gap-3">
                          {storyboardScenes.map((scene, index) => (
                            <div key={index} className="flex items-center gap-1.5">
                              {/* Scene card */}
                              <div className="relative group flex-shrink-0 w-32 sm:w-auto">
                                <div className="aspect-video rounded-lg border-2 border-primary/30 overflow-hidden bg-background shadow-sm">
                                  <img 
                                    src={scene.imageUrl} 
                                    alt={`Сцена ${index + 1}`}
                                    className="w-full h-full object-cover"
                                  />
                                </div>
                                {/* Scene number badge */}
                                <div className="absolute top-1 left-1 bg-primary text-primary-foreground text-[10px] font-bold px-1.5 py-0.5 rounded shadow">
                                  {index + 1}
                                </div>
                                {/* Time badge */}
                                <div className="absolute bottom-1 left-1 bg-black/70 text-white text-[9px] px-1 py-0.5 rounded">
                                  ~{(parseInt(storyboardDuration) / storyboardScenes.length).toFixed(1)}с
                                </div>
                                {/* Move and remove buttons */}
                                <div className="absolute top-1 right-1 flex gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                                  {index > 0 && (
                                    <Button
                                      type="button"
                                      variant="secondary"
                                      size="icon"
                                      className="h-5 w-5"
                                      onClick={() => handleMoveStoryboardScene(index, 'up')}
                                      title="Переместить влево"
                                    >
                                      <ArrowUp size={10} className="rotate-[-90deg]" />
                                    </Button>
                                  )}
                                  {index < storyboardScenes.length - 1 && (
                                    <Button
                                      type="button"
                                      variant="secondary"
                                      size="icon"
                                      className="h-5 w-5"
                                      onClick={() => handleMoveStoryboardScene(index, 'down')}
                                      title="Переместить вправо"
                                    >
                                      <ArrowDown size={10} className="rotate-[-90deg]" />
                                    </Button>
                                  )}
                                  <Button
                                    type="button"
                                    variant="destructive"
                                    size="icon"
                                    className="h-5 w-5"
                                    onClick={() => handleRemoveStoryboardScene(index)}
                                    title="Удалить"
                                  >
                                    <X size={10} />
                                  </Button>
                                </div>
                                {/* Optional description */}
                                <Input
                                  type="text"
                                  placeholder="Описание..."
                                  className="h-6 text-[10px] mt-1"
                                  value={scene.description}
                                  onChange={(e) => handleStoryboardDescriptionChange(index, e.target.value)}
                                />
                              </div>
                              {/* Arrow connector - only on mobile scroll view */}
                              {index < storyboardScenes.length - 1 && (
                                <span className="text-primary flex-shrink-0 sm:hidden">→</span>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div className="text-center py-6 text-muted-foreground text-sm">
                        Загрузите изображения для создания сцен
                      </div>
                    )}
                    
                    {/* Add scene button */}
                    {storyboardScenes.length < 10 && (
                      <div className="mt-2 aspect-video max-w-[130px] sm:max-w-none rounded-lg border-2 border-dashed border-muted-foreground/30 flex flex-col items-center justify-center gap-1 cursor-pointer hover:border-primary/50 hover:bg-primary/5 transition-colors relative">
                        {isUploadingStoryboardImage ? (
                          <Loader2 size={20} className="animate-spin text-primary" />
                        ) : (
                          <>
                            <Plus size={20} className="text-muted-foreground" />
                            <span className="text-[10px] text-muted-foreground">Добавить сцену</span>
                          </>
                        )}
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="absolute inset-0 opacity-0 cursor-pointer"
                          onChange={(e) => {
                            const files = e.target.files;
                            if (files) handleStoryboardImageUpload(Array.from(files));
                            e.target.value = '';
                          }}
                          disabled={isUploadingStoryboardImage}
                        />
                      </div>
                    )}

                    {uploadError && (
                      <p className="text-xs text-destructive">{uploadError}</p>
                    )}
                  </div>

                  {/* Tips */}
                  <div className="rounded-md bg-background/50 p-2 space-y-1">
                    <p className="text-[10px] sm:text-xs text-muted-foreground">
                      💡 <strong>Подсказки:</strong>
                    </p>
                    <ul className="text-[10px] sm:text-xs text-muted-foreground list-disc list-inside space-y-0.5">
                      <li>Загрузите до 10 изображений для создания последовательных сцен</li>
                      <li>Изображения станут ключевыми кадрами, между ними AI создаст переходы</li>
                      <li>Время видео распределяется равномерно между сценами</li>
                      <li>Описание (необязательно) поможет AI понять контекст сцены</li>
                    </ul>
                  </div>
                </div>
              )}

              {/* Grok Settings UI */}
              {(isGrok || isGrokI2V) && (
                <div className="space-y-4 rounded-lg border border-purple-500/20 bg-purple-500/5 p-3 sm:p-4">
                  <div className="flex items-center gap-2">
                    <span className="text-lg">🔮</span>
                    <span className="text-sm sm:text-base font-semibold">
                      {isGrok ? 'Grok Text→Video' : 'Grok Image→Video'}
                    </span>
                  </div>
                  
                  <div className="space-y-1.5">
                    <Label className="text-xs">Режим генерации</Label>
                    <Select value={grokMode} onValueChange={(v) => setGrokMode(v as any)}>
                      <SelectTrigger className="h-9 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="normal">
                          <div className="flex items-center gap-2">
                            <span>⚖️</span>
                            <span>Normal - стандартный</span>
                          </div>
                        </SelectItem>
                        <SelectItem value="fun">
                          <div className="flex items-center gap-2">
                            <span>🎉</span>
                            <span>Fun - весёлый, креативный</span>
                          </div>
                        </SelectItem>
                        <SelectItem value="spicy">
                          <div className="flex items-center gap-2">
                            <span>🌶️</span>
                            <span>Spicy - без цензуры*</span>
                          </div>
                        </SelectItem>
                      </SelectContent>
                    </Select>
                    {grokMode === 'spicy' && isGrokI2V && (
                      <p className="text-[10px] text-amber-600 dark:text-amber-400">
                        ⚠️ Режим Spicy может не работать с внешними изображениями
                      </p>
                    )}
                  </div>

                  <div className="rounded-md bg-background/50 p-2">
                    <p className="text-[10px] sm:text-xs text-muted-foreground">
                      💡 {isGrok 
                        ? 'Grok создаёт видео из текстового описания. Выберите режим для контроля стиля.' 
                        : 'Загрузите изображение, чтобы Grok анимировал его в видео.'}
                    </p>
                  </div>
                </div>
              )}

              {watch('model') === 'runway' && (
                <div className="grid grid-cols-2 gap-3 sm:gap-4">
                  <div className="space-y-2">
                    <Label className="text-sm">Длительность</Label>
                    <Select defaultValue="5" onValueChange={(v) => setValue('duration', v as any)}>
                      <SelectTrigger className="h-10">
                        <SelectValue placeholder="Выберите" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="5">5 секунд</SelectItem>
                        <SelectItem value="10">10 секунд</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-sm">Качество</Label>
                    <Select defaultValue="720p" onValueChange={(v) => setValue('quality', v as any)}>
                      <SelectTrigger className="h-10">
                        <SelectValue placeholder="Выберите" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="720p">720p</SelectItem>
                        <SelectItem value="1080p">1080p</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              )}

              {/* Veo 3.1 specific options */}
              {(watch('model') === 'veo3_1' || watch('model') === 'veo3_1_fast') && (
                <div className="space-y-3 rounded-lg border border-primary/20 bg-primary/5 p-3 sm:p-4">
                  <div className="flex items-center gap-2">
                    <Sparkles size={14} className="text-primary" />
                    <span className="text-xs sm:text-sm font-medium">Veo 3.1 опции</span>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <div className="space-y-0.5 min-w-0">
                      <Label htmlFor="enableAudio" className="text-sm">Звуковая дорожка</Label>
                      <p className="text-[10px] sm:text-xs text-muted-foreground">
                        Автогенерация фонового звука
                      </p>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer flex-shrink-0">
                      <input 
                        type="checkbox" 
                        id="enableAudio"
                        className="sr-only peer"
                        defaultChecked={true}
                        {...register('enableAudio')}
                      />
                      <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary/20 dark:peer-focus:ring-primary/30 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-primary"></div>
                    </label>
                  {/* Enable Translation */}
                  <div className="flex items-center justify-between gap-3">
                    <div className="space-y-0.5 min-w-0">
                      <Label htmlFor="enableTranslation" className="text-sm">Перевод промпта</Label>
                      <p className="text-[10px] sm:text-xs text-muted-foreground">
                        Автоматический перевод на английский
                      </p>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer flex-shrink-0">
                      <input
                        type="checkbox"
                        id="enableTranslation"
                        className="sr-only peer"
                        checked={enableTranslation}
                        onChange={(e) => setEnableTranslation(e.target.checked)}
                      />
                      <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary/20 dark:peer-focus:ring-primary/30 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-primary"></div>
                    </label>
                  </div>
                  </div>
                  {mode === 'image' && (
                    <p className="text-[10px] sm:text-xs text-muted-foreground">
                      💡 Загрузите 2 изображения для transition
                    </p>
                  )}
                </div>
              )}

              <div className="space-y-2">
                <Label className="text-sm">Соотношение сторон</Label>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {[
                    { value: 'auto', label: 'Авто', icon: '◈', veo31Only: true },
                    { value: '16:9', label: 'Широк', icon: '▬' },
                    { value: '9:16', label: 'Верт', icon: '▮' },
                    { value: '1:1', label: 'Квадр', icon: '■' },
                    { value: '4:3', label: 'Класс', icon: '▭' },
                    { value: '3:4', label: 'Портр', icon: '▯' },
                  ].filter(ratio => {
                    // Auto only available for Veo 3.1 with images
                    if (ratio.value === 'auto') {
                      return (watch('model') === 'veo3_1' || watch('model') === 'veo3_1_fast') && mode === 'image';
                    }
                    return true;
                  }).map((ratio) => (
                    <button
                      key={ratio.value}
                      type="button"
                      className={`flex flex-col items-center justify-center rounded-lg border p-2 sm:p-3 transition-colors ${watch('aspectRatio') === ratio.value ? 'border-primary bg-primary/10' : 'border-input hover:bg-accent'} ${ratio.veo31Only ? 'ring-1 ring-primary/30' : ''}`}
                      onClick={() => setValue('aspectRatio', ratio.value as any)}
                    >
                      <span className="text-lg sm:text-xl mb-0.5 sm:mb-1">{ratio.icon}</span>
                      <span className="text-[10px] sm:text-xs">{ratio.label}</span>
                      <span className="text-[9px] sm:text-[10px] text-muted-foreground">{ratio.value}</span>
                    </button>
                  ))}
                </div>
                {(watch('model') === 'veo3_1' || watch('model') === 'veo3_1_fast') && mode === 'image' && (
                  <p className="text-[10px] sm:text-xs text-muted-foreground">
                    ✨ «Авто» определит соотношение по изображению
                  </p>
                )}
              </div>
              {/* VEO 3.1 Seed Parameter */}
              {isVeo31 && (
                <div className="space-y-2">
                  <Label className="text-sm">Seed: {seeds || 'Авто'}</Label>
                  <input
                    type="range"
                    min="10000"
                    max="99999"
                    value={seeds || 50000}
                    onChange={(e) => setSeeds(e.target.value)}
                    className="w-full accent-primary"
                  />
                  <div className="flex justify-between text-[10px] text-muted-foreground">
                    <span>10000</span>
                    <button 
                      type="button" 
                      onClick={() => setSeeds('')}
                      className="text-primary hover:underline"
                    >
                      Сбросить (Авто)
                    </button>
                    <span>99999</span>
                  </div>
                  <p className="text-[10px] text-muted-foreground">
                    Одинаковый seed даёт похожие результаты
                  </p>
                </div>
              )}

              <Button 
                className="w-full h-10 sm:h-11" 
                disabled={isCreating || (isSoraStoryboard && storyboardScenes.length === 0)}
              >
                {isCreating ? (
                  <>
                    <Loader2 size={16} className="mr-2 animate-spin" />
                    Создание...
                  </>
                ) : (
                  <>
                    <Sparkles size={16} className="mr-2" />
                    {isSoraStoryboard 
                      ? `Создать видео (${storyboardScenes.length} ${storyboardScenes.length === 1 ? 'сцена' : storyboardScenes.length < 5 ? 'сцены' : 'сцен'})`
                      : 'Сгенерировать видео'
                    }
                  </>
                )}
              </Button>
            </form>
            )}
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}
