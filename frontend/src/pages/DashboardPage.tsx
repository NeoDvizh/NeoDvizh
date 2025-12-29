import { useEffect, useRef, useState } from 'react';
import { Plus, Video, Clock, ImageIcon, CheckCircle, XCircle, Loader2, ChevronRight, Copy, Check, Link2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { useVideoStore } from '@/stores/video';
import { imageApi, ImageTask } from '@/lib/api';
import { useAuthStore } from '@/stores/auth';

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.1 },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.4, ease: [0.25, 0.1, 0.25, 1] as const },
  },
};

const cardVariants = {
  hidden: { opacity: 0, scale: 0.95 },
  visible: {
    opacity: 1,
    scale: 1,
    transition: { duration: 0.3, ease: [0.25, 0.1, 0.25, 1] as const },
  },
};

export function DashboardPage() {
  const { user } = useAuthStore();
  const { videos = [], fetchVideos, isLoading, startPolling, stopAllPolling } = useVideoStore();
  const pollingStartedRef = useRef<Set<string>>(new Set());
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [images, setImages] = useState<ImageTask[]>([]);
  const [imagesLoading, setImagesLoading] = useState(false);

  const copyToClipboard = async (text: string, fieldId: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(fieldId);
      setTimeout(() => setCopiedField(null), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  useEffect(() => {
    fetchVideos(1, 10);
    
    // Cleanup polling on unmount
    return () => {
      stopAllPolling();
      pollingStartedRef.current.clear();
    };
  }, [fetchVideos, stopAllPolling]);

  // Load images
  useEffect(() => {
    const loadImages = async () => {
      setImagesLoading(true);
      try {
        const result = await imageApi.list(1, 10);
        setImages(result.items);
      } catch (err) {
        console.error("Failed to load images:", err);
      } finally {
        setImagesLoading(false);
      }
    };
    loadImages();
    const interval = setInterval(loadImages, 30000);
    return () => clearInterval(interval);
  }, []);

  // Start polling for processing videos
  useEffect(() => {
    if (!videos || videos.length === 0) return;
    
    videos
      .filter((v) => v.status === 'queued' || v.status === 'processing')
      .forEach((v) => {
        // Only start polling if we haven't already started for this video
        if (!pollingStartedRef.current.has(v.id)) {
          pollingStartedRef.current.add(v.id);
          startPolling(v.id);
        }
      });
    
    // Clean up refs for completed videos
    videos
      .filter((v) => v.status !== 'queued' && v.status !== 'processing')
      .forEach((v) => {
        pollingStartedRef.current.delete(v.id);
      });
  }, [videos, startPolling]);

  const stats = {
    total: videos?.length || 0,
    completed: videos?.filter((v) => v.status === 'completed').length || 0,
    processing: videos?.filter((v) => v.status === 'processing' || v.status === 'queued').length || 0,
    failed: videos?.filter((v) => v.status === 'failed').length || 0,
  };

  const creditUsagePercent = user ? (user.credits / 100) * 100 : 0;

  return (
    <motion.div className="space-y-6 lg:space-y-8" variants={containerVariants} initial="hidden" animate="visible">
      {/* Header - Mobile optimized */}
      <motion.div variants={itemVariants} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold">Панель управления</h1>
          <p className="text-muted-foreground text-sm sm:text-base">С возвращением{user?.name ? `, ${user.name}` : ''}!</p>
        </div>
        <Link to="/dashboard/videos/create" className="hidden sm:block">
          <Button>
            <Plus size={20} className="mr-2" />
            Создать видео
          </Button>
        </Link>
      </motion.div>

      {/* Stats Grid - Mobile optimized */}
      <motion.div variants={itemVariants} className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <motion.div variants={cardVariants}>
          <Card className="h-full">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 p-4 sm:p-6 sm:pb-2">
              <CardTitle className="text-xs sm:text-sm font-medium">Всего</CardTitle>
              <Video className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0">
              <div className="text-xl sm:text-2xl font-bold">{stats.total}</div>
            </CardContent>
          </Card>
        </motion.div>
        <motion.div variants={cardVariants}>
          <Card className="h-full">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 p-4 sm:p-6 sm:pb-2">
              <CardTitle className="text-xs sm:text-sm font-medium">Готово</CardTitle>
              <CheckCircle className="h-4 w-4 text-green-500" />
            </CardHeader>
            <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0">
              <div className="text-xl sm:text-2xl font-bold">{stats.completed}</div>
            </CardContent>
          </Card>
        </motion.div>
        <motion.div variants={cardVariants}>
          <Card className="h-full">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 p-4 sm:p-6 sm:pb-2">
              <CardTitle className="text-xs sm:text-sm font-medium">В работе</CardTitle>
              <Loader2 className="h-4 w-4 text-blue-500 animate-spin" />
            </CardHeader>
            <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0">
              <div className="text-xl sm:text-2xl font-bold">{stats.processing}</div>
            </CardContent>
          </Card>
        </motion.div>
        <motion.div variants={cardVariants}>
          <Card className="h-full">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 p-4 sm:p-6 sm:pb-2">
              <CardTitle className="text-xs sm:text-sm font-medium">Кредиты</CardTitle>
              <span className="text-[10px] sm:text-xs text-muted-foreground">{user?.plan === 'free' ? 'Free' : user?.plan === 'pro' ? 'Pro' : user?.plan || 'Free'}</span>
            </CardHeader>
            <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0">
              <div className="text-xl sm:text-2xl font-bold">{user?.credits || 0}</div>
              <Progress value={creditUsagePercent} className="mt-2 h-1.5 sm:h-2" />
            </CardContent>
          </Card>
        </motion.div>
      </motion.div>

      {/* Recent Videos */}
      <motion.div variants={itemVariants}>
        <Card>
          <CardHeader className="p-4 sm:p-6">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-lg sm:text-xl">Недавние видео</CardTitle>
                <CardDescription className="text-xs sm:text-sm">Ваши последние задачи</CardDescription>
              </div>
              {videos && videos.length > 0 && (
                <Link to="/dashboard/videos" className="text-xs sm:text-sm text-primary hover:underline flex items-center">
                  Все <ChevronRight size={16} />
                </Link>
              )}
            </div>
          </CardHeader>
          <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0">
            {isLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
            ) : !videos || videos.length === 0 ? (
              <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.3 }} className="flex flex-col items-center justify-center py-8 text-center">
                <Video className="h-12 w-12 text-muted-foreground mb-4" />
                <h3 className="text-lg font-medium">Пока нет видео</h3>
                <p className="text-sm text-muted-foreground mb-4">Создайте своё первое AI-видео</p>
                <Link to="/dashboard/videos/create">
                  <Button>
                    <Plus size={16} className="mr-2" />
                    Создать видео
                  </Button>
                </Link>
              </motion.div>
            ) : (
              <motion.div className="space-y-3 sm:space-y-4" variants={containerVariants} initial="hidden" animate="visible">
                {videos.slice(0, 5).map((video, index) => (
                  <motion.div 
                    key={video.id}
                    variants={itemVariants} 
                    custom={index} 
                    className="flex items-center gap-3 sm:gap-4 rounded-lg border p-3 sm:p-4 transition-colors hover:bg-muted/50"
                  >
                    {/* Thumbnail - clickable to video details */}
                    <Link to={`/dashboard/videos/${video.id}`} className="h-14 w-20 sm:h-20 sm:w-32 rounded-md bg-muted flex items-center justify-center overflow-hidden flex-shrink-0">
                      {video.thumbnailUrl ? (
                        <img src={video.thumbnailUrl} alt={video.prompt} className="h-full w-full object-cover" />
                      ) : (
                        <Video className="h-6 w-6 sm:h-8 sm:w-8 text-muted-foreground" />
                      )}
                    </Link>
                    
                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <Link to={`/dashboard/videos/${video.id}`} className="flex-1 min-w-0">
                          <p className="font-medium text-sm sm:text-base truncate hover:text-primary transition-colors">{video.prompt}</p>
                        </Link>
                        {/* Copy prompt button */}
                        <button
                          onClick={(e) => copyToClipboard(video.prompt, `prompt-${video.id}`, e)}
                          className="p-1 rounded hover:bg-muted transition-colors flex-shrink-0"
                          title="Копировать промпт"
                        >
                          {copiedField === `prompt-${video.id}` ? (
                            <Check size={14} className="text-green-500" />
                          ) : (
                            <Copy size={14} className="text-muted-foreground hover:text-foreground" />
                          )}
                        </button>
                        {/* Copy URL button - only for completed videos */}
                        {video.status === 'completed' && video.videoUrl && (
                          <button
                            onClick={(e) => copyToClipboard(video.videoUrl!, `url-${video.id}`, e)}
                            className="p-1 rounded hover:bg-muted transition-colors flex-shrink-0"
                            title="Копировать ссылку на видео"
                          >
                            {copiedField === `url-${video.id}` ? (
                              <Check size={14} className="text-green-500" />
                            ) : (
                              <Link2 size={14} className="text-muted-foreground hover:text-foreground" />
                            )}
                          </button>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-1 sm:gap-2 text-xs sm:text-sm text-muted-foreground mt-1">
                        <span className="bg-muted px-1.5 py-0.5 rounded text-[10px] sm:text-xs">{video.model}</span>
                        <span className="hidden sm:inline">•</span>
                        <span className="hidden sm:inline">{video.aspectRatio}</span>
                        <span>•</span>
                        <span>{new Date(video.createdAt).toLocaleDateString('ru-RU')}</span>
                      </div>
                    </div>
                    
                    {/* Status */}
                    <Link to={`/dashboard/videos/${video.id}`} className="flex items-center flex-shrink-0">
                      {video.status === 'completed' && <CheckCircle size={18} className="text-green-600" />}
                      {video.status === 'processing' && <Loader2 size={18} className="animate-spin text-blue-600" />}
                      {video.status === 'queued' && <Clock size={18} className="text-yellow-600" />}
                      {video.status === 'failed' && <XCircle size={18} className="text-red-600" />}
                    </Link>
                  </motion.div>
                ))}
              </motion.div>
            )}
          </CardContent>
        </Card>
      </motion.div>


      {/* Recent Images */}
      <motion.div variants={itemVariants}>
        <Card>
          <CardHeader className="p-4 sm:p-6">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-lg sm:text-xl">Недавние изображения</CardTitle>
                <CardDescription className="text-xs sm:text-sm">Ваши сгенерированные изображения</CardDescription>
              </div>
              {(images?.length || 0) > 0 && (
                <Link to="/dashboard/images/create" className="text-xs sm:text-sm text-primary hover:underline flex items-center">
                  Создать <ChevronRight size={16} />
                </Link>
              )}
            </div>
          </CardHeader>
          <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0">
            {imagesLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
            ) : (images?.length || 0) === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <ImageIcon className="h-12 w-12 text-muted-foreground mb-4" />
                <h3 className="text-lg font-medium">Пока нет изображений</h3>
                <p className="text-sm text-muted-foreground mb-4">Создайте своё первое AI-изображение</p>
                <Link to="/dashboard/images/create">
                  <Button><Plus size={16} className="mr-2" />Создать изображение</Button>
                </Link>
              </div>
            ) : (
              <motion.div className="space-y-3 sm:space-y-4" variants={containerVariants} initial="hidden" animate="visible">
                {images?.slice(0, 5).map((img, index) => (
                  <motion.div
                    key={img.id}
                    variants={itemVariants}
                    custom={index}
                    className="flex items-center gap-3 sm:gap-4 rounded-lg border p-3 sm:p-4 transition-colors hover:bg-muted/50"
                  >
                    {/* Thumbnail */}
                    <div className="h-14 w-14 sm:h-20 sm:w-20 rounded-md bg-muted flex items-center justify-center overflow-hidden flex-shrink-0">
                      {img.status === 'completed' && img.imageUrls?.[0] ? (
                        <img src={img.imageUrls[0]} alt={img.prompt || 'Generated'} className="h-full w-full object-cover" />
                      ) : (
                        <ImageIcon className="h-6 w-6 sm:h-8 sm:w-8 text-muted-foreground" />
                      )}
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm sm:text-base truncate">{img.prompt || 'Без описания'}</p>
                      <div className="flex flex-wrap items-center gap-1 sm:gap-2 text-xs sm:text-sm text-muted-foreground mt-1">
                        <span className="bg-muted px-1.5 py-0.5 rounded text-[10px] sm:text-xs">{img.model?.split('/').pop()}</span>
                        <span>•</span>
                        <span>{img.operation}</span>
                        <span>•</span>
                        <span>{new Date(img.createdAt).toLocaleDateString('ru-RU')}</span>
                      </div>
                    </div>

                    {/* Status */}
                    <div className="flex items-center flex-shrink-0">
                      {img.status === 'completed' && <CheckCircle size={18} className="text-green-600" />}
                      {img.status === 'processing' && <Loader2 size={18} className="animate-spin text-blue-600" />}
                      {img.status === 'queued' && <Clock size={18} className="text-yellow-600" />}
                      {img.status === 'failed' && <XCircle size={18} className="text-red-600" />}
                    </div>
                  </motion.div>
                ))}
              </motion.div>
            )}
          </CardContent>
        </Card>
      </motion.div>
    </motion.div>
  );
}
// Tue Dec 16 14:11:07 UTC 2025
