import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Loader2, Download, ExternalLink, AlertCircle, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { imageApi, ImageTask } from '@/lib/api';

export function ImageDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [task, setTask] = useState<ImageTask | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;

    const fetchTask = async () => {
      try {
        const data = await imageApi.get(id);
        setTask(data);
        setError(null);
      } catch (err) {
        setError('Ошибка загрузки задачи');
      } finally {
        setLoading(false);
      }
    };

    fetchTask();

    // Polling каждые 3 секунды пока статус processing/queued
    const interval = setInterval(async () => {
      try {
        const data = await imageApi.get(id);
        setTask(data);
        if (data.status !== 'processing' && data.status !== 'queued') {
          clearInterval(interval);
        }
      } catch (err) {
        // ignore
      }
    }, 3000);

    return () => clearInterval(interval);
  }, [id]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
      </div>
    );
  }

  if (error || !task) {
    return (
      <div className="text-center py-12">
        <AlertCircle className="h-12 w-12 text-destructive mx-auto mb-4" />
        <p className="text-destructive mb-4">{error || 'Задача не найдена'}</p>
        <Button variant="outline" onClick={() => navigate('/dashboard/images')}>
          Вернуться на главную
        </Button>
      </div>
    );
  }

  const getStatusBadge = () => {
    switch (task.status) {
      case 'completed':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-green-100 text-green-800 rounded-full text-sm">
            <CheckCircle2 size={14} /> Готово
          </span>
        );
      case 'processing':
      case 'queued':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-yellow-100 text-yellow-800 rounded-full text-sm">
            <Loader2 size={14} className="animate-spin" /> Обработка...
          </span>
        );
      case 'failed':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-red-100 text-red-800 rounded-full text-sm">
            <AlertCircle size={14} /> Ошибка
          </span>
        );
      default:
        return null;
    }
  };

  const getOperationLabel = () => {
    switch (task.operation) {
      case 'text-to-image': return 'Текст → Изображение';
      case 'image-to-image': return 'Изображение → Изображение';
      case 'upscale': return 'Увеличение';
      case 'remove-background': return 'Удаление фона';
      default: return task.operation;
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-start gap-4">
        <Button variant="ghost" size="icon" onClick={() => navigate('/dashboard/images')}>
          <ArrowLeft size={20} />
        </Button>
        <div className="flex-1">
          <div className="flex items-center justify-between">
            <h1 className="text-2xl font-bold">{getOperationLabel()}</h1>
            {getStatusBadge()}
          </div>
          <p className="text-sm text-muted-foreground mt-1">ID: {task.id}</p>
        </div>
      </div>

      {/* Prompt */}
      {task.prompt && (
        <Card>
          <CardContent className="p-4">
            <h3 className="text-sm font-medium text-muted-foreground mb-2">Промпт:</h3>
            <p className="text-foreground">{task.prompt}</p>
          </CardContent>
        </Card>
      )}

      {/* Processing indicator */}
      {(task.status === 'processing' || task.status === 'queued') && (
        <Card className="border-primary/20 bg-primary/5">
          <CardContent className="p-8 text-center">
            <Loader2 className="h-16 w-16 animate-spin text-primary mx-auto mb-4" />
            <p className="text-lg font-medium text-primary">Генерация изображения...</p>
            <p className="text-sm text-muted-foreground mt-2">Это может занять до 2 минут</p>
          </CardContent>
        </Card>
      )}

      {/* Result */}
      {task.status === 'completed' && task.imageUrls && task.imageUrls.length > 0 && (
        <Card>
          <CardContent className="p-4">
            <h3 className="text-sm font-medium text-muted-foreground mb-4">Результат:</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {task.imageUrls.map((url, index) => (
                <div key={index} className="relative group">
                  <img 
                    src={url} 
                    alt={`Generated ${index + 1}`} 
                    className="w-full rounded-lg shadow-md"
                  />
                  <div className="absolute bottom-2 right-2 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <a 
                      href={url} 
                      download 
                      className="p-2 bg-black/70 rounded-full text-white hover:bg-black/90"
                    >
                      <Download size={16} />
                    </a>
                    <a 
                      href={url} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="p-2 bg-black/70 rounded-full text-white hover:bg-black/90"
                    >
                      <ExternalLink size={16} />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Error */}
      {task.status === 'failed' && (
        <Card className="border-destructive/20 bg-destructive/5">
          <CardContent className="p-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="h-5 w-5 text-destructive flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-medium text-destructive">Ошибка генерации</p>
                <p className="text-sm text-muted-foreground mt-1">
                  {task.errorMessage || 'Произошла ошибка при генерации изображения'}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Metadata */}
      <div className="text-sm text-muted-foreground">
        <p>Модель: {task.model}</p>
        <p>Создано: {new Date(task.createdAt).toLocaleString('ru-RU')}</p>
        {task.completedAt && (
          <p>Завершено: {new Date(task.completedAt).toLocaleString('ru-RU')}</p>
        )}
      </div>
    </div>
  );
}
