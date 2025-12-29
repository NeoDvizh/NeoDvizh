import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Loader2, Maximize2, Upload, Film, X, Copy, Check, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { FileUpload } from '@/components/ui/file-upload';
import { uploadApi, upscalerApi } from '@/lib/api';
import { useToast } from '@/hooks/useToast';

export function UpscalerPage() {
  const navigate = useNavigate();
  const { toast } = useToast();
  
  const [uploadedVideo, setUploadedVideo] = useState<{ file: File; url?: string } | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [upscaleFactor, setUpscaleFactor] = useState<'1' | '2' | '4'>('2');
  const [isUpscaling, setIsUpscaling] = useState(false);
  const [upscaledVideoUrl, setUpscaledVideoUrl] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const copyToClipboard = async (text: string, field: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      toast({ title: 'Скопировано!', description: 'Ссылка скопирована в буфер обмена' });
      setTimeout(() => setCopiedField(null), 2000);
    } catch {
      toast({ title: 'Ошибка', description: 'Не удалось скопировать', variant: 'destructive' });
    }
  };

  const handleVideoFileSelect = async (files: File[]) => {
    const file = files[0];
    if (!file) return;

    // Validate file type
    const allowedTypes = ['video/mp4', 'video/quicktime', 'video/webm', 'video/x-msvideo'];
    if (!allowedTypes.includes(file.type)) {
      setError('Разрешены только видео: MP4, MOV, WebM, AVI');
      return;
    }

    // Validate file size (10MB max for Topaz)
    if (file.size > 10 * 1024 * 1024) {
      setError('Максимальный размер файла: 10 МБ');
      return;
    }

    setError(null);
    setIsUploading(true);
    setUpscaledVideoUrl(null);

    try {
      // Upload video to get a public URL
      const result = await uploadApi.uploadVideo(file);
      setUploadedVideo({ file, url: result.url });
      toast({
        title: 'Видео загружено',
        description: 'Теперь вы можете улучшить качество',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка загрузки');
      toast({
        title: 'Ошибка',
        description: 'Не удалось загрузить видео',
        variant: 'destructive',
      });
    } finally {
      setIsUploading(false);
    }
  };

  const handleRemoveVideo = () => {
    setUploadedVideo(null);
    setUpscaledVideoUrl(null);
  };

  const handleUpscale = async () => {
    if (!uploadedVideo?.url) {
      toast({
        title: 'Загрузите видео',
        description: 'Сначала загрузите видео для улучшения',
        variant: 'destructive',
      });
      return;
    }

    try {
      setIsUpscaling(true);
      setUpscaledVideoUrl(null);

      const result = await upscalerApi.upscale(uploadedVideo.url, upscaleFactor);

      if (!result.videoUrl) {
        toast({
          title: 'Не удалось улучшить видео',
          description: 'Попробуйте позже или загрузите другое видео',
          variant: 'destructive',
        });
        return;
      }

      setUpscaledVideoUrl(result.videoUrl);
      toast({
        title: 'Готово!',
        description: `Видео улучшено в ${upscaleFactor}x`,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Неизвестная ошибка';
      toast({
        title: 'Ошибка улучшения видео',
        description: message,
        variant: 'destructive',
      });
    } finally {
      setIsUpscaling(false);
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
          <h1 className="text-xl sm:text-2xl font-bold flex items-center gap-2">
            <Maximize2 className="text-blue-500" size={24} />
            Topaz Video Upscaler
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground">Улучшите разрешение видео до 4K</p>
        </div>
      </div>

      <Card className="border-blue-500/20">
        <CardHeader className="p-4 sm:p-6">
          <CardTitle className="text-lg sm:text-xl flex items-center gap-2">
            <Upload size={20} className="text-blue-500" />
            Загрузка видео
          </CardTitle>
          <CardDescription className="text-xs sm:text-sm">
            Загрузите видео для улучшения качества (макс. 10 МБ)
          </CardDescription>
        </CardHeader>
        <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0 space-y-4">
          {uploadedVideo ? (
            <div className="space-y-4">
              {/* Uploaded video preview */}
              <div className="rounded-lg border border-blue-500/30 p-3 sm:p-4 bg-blue-500/5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                    <Film size={20} className="text-blue-500 flex-shrink-0" />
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

              {/* Upscale factor selector */}
              <div className="space-y-2">
                <label className="text-sm font-medium">Масштаб улучшения</label>
                <Select value={upscaleFactor} onValueChange={(v) => setUpscaleFactor(v as '1' | '2' | '4')}>
                  <SelectTrigger className="h-10 sm:h-11">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">
                      <div className="flex flex-col">
                        <span className="text-sm">1x — Улучшение качества</span>
                        <span className="text-[10px] sm:text-xs text-muted-foreground">Без изменения разрешения</span>
                      </div>
                    </SelectItem>
                    <SelectItem value="2">
                      <div className="flex flex-col">
                        <span className="text-sm">2x — Двойное разрешение</span>
                        <span className="text-[10px] sm:text-xs text-muted-foreground">1080p → 4K</span>
                      </div>
                    </SelectItem>
                    <SelectItem value="4">
                      <div className="flex flex-col">
                        <span className="text-sm">4x — Максимальное</span>
                        <span className="text-[10px] sm:text-xs text-muted-foreground">720p → 4K</span>
                      </div>
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Upscale button */}
              <Button 
                className="w-full h-10 sm:h-11 bg-blue-600 hover:bg-blue-700" 
                onClick={handleUpscale}
                disabled={isUpscaling}
              >
                {isUpscaling ? (
                  <>
                    <Loader2 size={16} className="mr-2 animate-spin" />
                    Улучшение видео... (может занять несколько минут)
                  </>
                ) : (
                  <>
                    <Maximize2 size={16} className="mr-2" />
                    Улучшить качество ({upscaleFactor}x)
                  </>
                )}
              </Button>

              {/* Result */}
              {upscaledVideoUrl && (
                <div className="rounded-lg border border-green-500/30 bg-green-500/5 p-3 sm:p-4 space-y-3">
                  <div className="flex items-center gap-2 text-green-600">
                    <Check size={16} />
                    <span className="text-sm font-medium">Видео успешно улучшено!</span>
                  </div>
                  
                  {/* Video preview */}
                  <video 
                    src={upscaledVideoUrl} 
                    controls 
                    className="w-full rounded-lg"
                    preload="metadata"
                  />
                  
                  {/* Actions */}
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1"
                      onClick={() => copyToClipboard(upscaledVideoUrl, 'upscale')}
                    >
                      {copiedField === 'upscale' ? (
                        <Check size={14} className="mr-1.5 text-green-500" />
                      ) : (
                        <Copy size={14} className="mr-1.5" />
                      )}
                      Скопировать ссылку
                    </Button>
                    <Button
                      variant="default"
                      size="sm"
                      className="flex-1 bg-green-600 hover:bg-green-700"
                      asChild
                    >
                      <a href={upscaledVideoUrl} download target="_blank" rel="noopener noreferrer">
                        <Download size={14} className="mr-1.5" />
                        Скачать
                      </a>
                    </Button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="border border-dashed border-blue-500/30 rounded-lg bg-blue-500/5">
                {isUploading ? (
                  <div className="flex flex-col items-center justify-center py-12 gap-2">
                    <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
                    <span className="text-sm text-muted-foreground">Загрузка видео...</span>
                  </div>
                ) : (
                  <FileUpload
                    onChange={handleVideoFileSelect}
                    accept={{
                      'video/mp4': ['.mp4'],
                      'video/quicktime': ['.mov'],
                      'video/webm': ['.webm'],
                      'video/x-msvideo': ['.avi'],
                    }}
                    maxSize={10 * 1024 * 1024}
                  />
                )}
              </div>
              
              {error && (
                <p className="text-xs sm:text-sm text-destructive">{error}</p>
              )}
              
              <p className="text-[10px] sm:text-xs text-muted-foreground">
                Форматы: MP4, MOV, WebM, AVI. Макс: 10 МБ
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Info card */}
      <Card className="border-blue-500/10 bg-blue-500/5">
        <CardContent className="p-4 sm:p-6">
          <h3 className="font-medium text-sm mb-2 flex items-center gap-2">
            <Maximize2 size={16} className="text-blue-500" />
            О Topaz Video AI
          </h3>
          <ul className="text-xs sm:text-sm text-muted-foreground space-y-1">
            <li>• Улучшает качество видео с использованием AI</li>
            <li>• Увеличивает разрешение до 4K</li>
            <li>• Удаляет шум и артефакты сжатия</li>
            <li>• Обработка может занять 5-10 минут</li>
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
