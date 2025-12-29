import { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, Download, Trash2, Clock, CheckCircle, XCircle, Loader2, Video, RefreshCw, HardDrive, CloudDownload, Info, Copy, Check, Play, Pause, Volume2, VolumeX, Maximize, RotateCcw } from 'lucide-react';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { useVideoStore } from '@/stores/video';
import { videoApi, type KieTaskStatus } from '@/lib/api';
import { useToast } from '@/hooks/useToast';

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

export function VideoDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { currentVideo, fetchVideo, isLoading, deleteVideo, startPolling, stopPolling } = useVideoStore();
  const hasStartedPolling = useRef(false);
  
  const [kieStatus, setKieStatus] = useState<KieTaskStatus | null>(null);
  const [isLoadingKieStatus, setIsLoadingKieStatus] = useState(false);
  const [isStoring, setIsStoring] = useState(false);
  const [showKieDetails, setShowKieDetails] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  
  // Video player state
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [videoDuration, setVideoDuration] = useState(0);
  const [isLoaded, setIsLoaded] = useState(false);
  
  // Copy to clipboard helper
  const copyToClipboard = async (text: string, field: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      toast({ title: 'Скопировано!' });
      setTimeout(() => setCopiedField(null), 2000);
    } catch {
      toast({ title: 'Ошибка копирования', variant: 'destructive' });
    }
  };
  
  // Video player controls
  const togglePlay = () => {
    if (videoRef.current) {
      if (isPlaying) {
        videoRef.current.pause();
      } else {
        videoRef.current.play();
      }
      setIsPlaying(!isPlaying);
    }
  };
  
  const toggleMute = () => {
    if (videoRef.current) {
      videoRef.current.muted = !isMuted;
      setIsMuted(!isMuted);
    }
  };
  
  const handleReplay = () => {
    if (videoRef.current) {
      videoRef.current.currentTime = 0;
      videoRef.current.play();
      setIsPlaying(true);
    }
  };
  
  const handleFullscreen = () => {
    if (videoRef.current) {
      if (videoRef.current.requestFullscreen) {
        videoRef.current.requestFullscreen();
      }
    }
  };
  
  const formatTime = (time: number) => {
    const mins = Math.floor(time / 60);
    const secs = Math.floor(time % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  useEffect(() => {
    if (id) {
      fetchVideo(id);
    }
    
    return () => {
      if (id) {
        stopPolling(id);
      }
      hasStartedPolling.current = false;
    };
  }, [id, fetchVideo, stopPolling]);

  // Start polling if video is processing
  useEffect(() => {
    if (!currentVideo || !id) return;
    
    if ((currentVideo.status === 'queued' || currentVideo.status === 'processing') && !hasStartedPolling.current) {
      hasStartedPolling.current = true;
      startPolling(id);
    }
    
    // Stop polling if completed
    if (currentVideo.status !== 'queued' && currentVideo.status !== 'processing') {
      hasStartedPolling.current = false;
    }
  }, [currentVideo, id, startPolling]);

  const handleDelete = async () => {
    if (!id) return;
    if (confirm('Вы уверены, что хотите удалить это видео?')) {
      await deleteVideo(id);
      navigate('/dashboard');
    }
  };

  const handleDownload = async () => {
    if (!id) return;
    try {
      const { downloadUrl } = await videoApi.getDownloadUrl(id);
      window.open(downloadUrl, '_blank');
    } catch (error) {
      console.error('Failed to get download URL:', error);
      toast({
        title: 'Ошибка',
        description: 'Не удалось получить ссылку на скачивание',
        variant: 'destructive',
      });
    }
  };
  
  const handleCheckKieStatus = async () => {
    if (!id) return;
    setIsLoadingKieStatus(true);
    try {
      const status = await videoApi.getKieStatus(id);
      setKieStatus(status);
      setShowKieDetails(true);
      toast({
        title: 'Статус обновлён',
        description: `KIE AI статус: ${status.kieStatus || status.message || 'неизвестен'}`,
      });
    } catch (error) {
      console.error('Failed to check KIE status:', error);
      toast({
        title: 'Ошибка',
        description: 'Не удалось проверить статус KIE AI',
        variant: 'destructive',
      });
    } finally {
      setIsLoadingKieStatus(false);
    }
  };
  
  const handleStoreVideo = async () => {
    if (!id) return;
    setIsStoring(true);
    try {
      const result = await videoApi.storeVideo(id);
      if (result.alreadyStored) {
        toast({
          title: 'Видео уже сохранено',
          description: `Путь: ${result.storedPath}`,
        });
      } else {
        toast({
          title: 'Видео сохранено',
          description: `Размер: ${((result.size || 0) / (1024 * 1024)).toFixed(2)} МБ`,
        });
      }
      // Refresh video data
      fetchVideo(id);
    } catch (error) {
      console.error('Failed to store video:', error);
      toast({
        title: 'Ошибка',
        description: 'Не удалось сохранить видео',
        variant: 'destructive',
      });
    } finally {
      setIsStoring(false);
    }
  };

  if (isLoading || !currentVideo) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const statusConfig: Record<string, { icon: typeof Clock; color: string; bg: string; label: string; spin?: boolean }> = {
    queued: { icon: Clock, color: 'text-yellow-600', bg: 'bg-yellow-100', label: 'В очереди' },
    processing: { icon: Loader2, color: 'text-blue-600', bg: 'bg-blue-100', label: 'Обработка', spin: true },
    completed: { icon: CheckCircle, color: 'text-green-600', bg: 'bg-green-100', label: 'Готово' },
    failed: { icon: XCircle, color: 'text-red-600', bg: 'bg-red-100', label: 'Ошибка' },
    cancelled: { icon: XCircle, color: 'text-gray-600', bg: 'bg-gray-100', label: 'Отменено' },
  };

  const status = statusConfig[currentVideo.status] || statusConfig.queued;
  const StatusIcon = status.icon;

  return (
    <motion.div className="space-y-4 sm:space-y-6" variants={containerVariants} initial="hidden" animate="visible">
      {/* Header - Mobile optimized */}
      <motion.div variants={itemVariants} className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4">
        <div className="flex items-start gap-3">
          <Button variant="ghost" size="icon" className="h-9 w-9 sm:h-10 sm:w-10 flex-shrink-0 -ml-2" onClick={() => navigate(-1)}>
            <ArrowLeft size={20} />
          </Button>
          <div className="flex-1 min-w-0 pt-0.5">
            <h1 className="text-xl sm:text-2xl font-bold">Детали видео</h1>
            <p className="text-xs sm:text-sm text-muted-foreground truncate">{currentVideo.prompt}</p>
          </div>
        </div>
        
        {/* Action buttons - Stack on mobile */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-2 ml-12 sm:ml-0">
          {currentVideo.status === 'completed' && (
            <>
              {currentVideo.videoUrl && (
                <Button 
                  variant="outline" 
                  size="sm"
                  className="h-9 text-xs sm:text-sm"
                  onClick={() => copyToClipboard(currentVideo.videoUrl!, 'videoUrl')}
                >
                  {copiedField === 'videoUrl' ? (
                    <Check size={14} className="mr-1.5 text-green-500" />
                  ) : (
                    <Copy size={14} className="mr-1.5" />
                  )}
                  <span className="hidden sm:inline">URL</span>
                </Button>
              )}
              <Button 
                variant="outline" 
                size="sm"
                className="h-9 text-xs sm:text-sm"
                onClick={handleStoreVideo} 
                disabled={isStoring}
              >
                {isStoring ? (
                  <Loader2 size={14} className="mr-1.5 animate-spin" />
                ) : (
                  <HardDrive size={14} className="mr-1.5" />
                )}
                <span className="hidden sm:inline">Сохранить на сервер</span>
                <span className="sm:hidden">Сохранить</span>
              </Button>
              <Button size="sm" className="h-9 text-xs sm:text-sm" onClick={handleDownload}>
                <Download size={14} className="mr-1.5" />
                Скачать
              </Button>
            </>
          )}
          {(currentVideo.status === 'queued' || currentVideo.status === 'processing') && (
            <Button 
              variant="outline" 
              size="sm"
              className="h-9 text-xs sm:text-sm"
              onClick={handleCheckKieStatus} 
              disabled={isLoadingKieStatus}
            >
              {isLoadingKieStatus ? (
                <Loader2 size={14} className="mr-1.5 animate-spin" />
              ) : (
                <Info size={14} className="mr-1.5" />
              )}
              <span className="hidden sm:inline">Статус KIE AI</span>
              <span className="sm:hidden">Статус</span>
            </Button>
          )}
          <Button variant="destructive" size="sm" className="h-9 text-xs sm:text-sm" onClick={handleDelete}>
            <Trash2 size={14} className="sm:mr-1.5" />
            <span className="hidden sm:inline">Удалить</span>
          </Button>
        </div>
      </motion.div>

      {/* Main content grid */}
      <div className="grid gap-4 sm:gap-6 lg:grid-cols-2">
        {/* Video Preview */}
        <motion.div variants={itemVariants}>
          <Card className="overflow-hidden">
            <CardHeader className="p-4 sm:p-6 pb-2 sm:pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base sm:text-lg">Видео</CardTitle>
                {currentVideo.status === 'completed' && currentVideo.fileSize && (
                  <span className="text-xs text-muted-foreground">
                    {(currentVideo.fileSize / (1024 * 1024)).toFixed(1)} МБ
                  </span>
                )}
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <div className="relative aspect-video bg-black flex items-center justify-center overflow-hidden group">
                {currentVideo.status === 'completed' && currentVideo.videoUrl ? (
                  <>
                    <video
                      ref={videoRef}
                      src={currentVideo.videoUrl}
                      playsInline
                      loop
                      className="h-full w-full object-contain"
                      poster={currentVideo.thumbnailUrl}
                      onLoadedMetadata={(e) => {
                        setVideoDuration(e.currentTarget.duration);
                        setIsLoaded(true);
                      }}
                      onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                      onPlay={() => setIsPlaying(true)}
                      onPause={() => setIsPlaying(false)}
                      onEnded={() => setIsPlaying(false)}
                    />
                    
                    {/* Custom video controls overlay */}
                    <div className="absolute inset-0 flex flex-col justify-end opacity-0 group-hover:opacity-100 transition-opacity duration-300 bg-gradient-to-t from-black/60 via-transparent to-transparent">
                      {/* Progress bar */}
                      <div className="px-4 pb-2">
                        <div className="relative w-full h-1 bg-white/30 rounded-full cursor-pointer" 
                          onClick={(e) => {
                            if (videoRef.current) {
                              const rect = e.currentTarget.getBoundingClientRect();
                              const percent = (e.clientX - rect.left) / rect.width;
                              videoRef.current.currentTime = percent * videoDuration;
                            }
                          }}>
                          <div 
                            className="absolute h-full bg-primary rounded-full" 
                            style={{ width: `${(currentTime / videoDuration) * 100}%` }} 
                          />
                        </div>
                      </div>
                      
                      {/* Control buttons */}
                      <div className="flex items-center justify-between px-4 pb-4">
                        <div className="flex items-center gap-2">
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="h-8 w-8 text-white hover:bg-white/20"
                            onClick={togglePlay}
                          >
                            {isPlaying ? <Pause size={18} /> : <Play size={18} />}
                          </Button>
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="h-8 w-8 text-white hover:bg-white/20"
                            onClick={handleReplay}
                          >
                            <RotateCcw size={16} />
                          </Button>
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="h-8 w-8 text-white hover:bg-white/20"
                            onClick={toggleMute}
                          >
                            {isMuted ? <VolumeX size={16} /> : <Volume2 size={16} />}
                          </Button>
                          <span className="text-xs text-white/80 ml-2">
                            {formatTime(currentTime)} / {formatTime(videoDuration)}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="h-8 w-8 text-white hover:bg-white/20"
                            onClick={handleFullscreen}
                          >
                            <Maximize size={16} />
                          </Button>
                        </div>
                      </div>
                    </div>
                    
                    {/* Play button overlay when paused */}
                    {!isPlaying && isLoaded && (
                      <div 
                        className="absolute inset-0 flex items-center justify-center cursor-pointer"
                        onClick={togglePlay}
                      >
                        <div className="h-16 w-16 rounded-full bg-primary/90 flex items-center justify-center shadow-lg hover:bg-primary transition-colors">
                          <Play size={28} className="text-white ml-1" fill="white" />
                        </div>
                      </div>
                    )}
                  </>
                ) : currentVideo.thumbnailUrl ? (
                  <img
                    src={currentVideo.thumbnailUrl}
                    alt={currentVideo.prompt}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex flex-col items-center gap-3 p-4">
                    <Video className="h-12 w-12 sm:h-16 sm:w-16 text-muted-foreground" />
                    {(currentVideo.status === 'queued' || currentVideo.status === 'processing') && (
                      <>
                        <div className="flex items-center gap-2">
                          <Loader2 className="h-4 w-4 sm:h-5 sm:w-5 animate-spin text-primary" />
                          <span className="text-sm text-muted-foreground">Генерация видео...</span>
                        </div>
                        <Progress value={undefined} className="w-36 sm:w-48 h-2" />
                      </>
                    )}
                    {currentVideo.status === 'failed' && (
                      <span className="text-sm text-red-500">Ошибка генерации</span>
                    )}
                  </div>
                )}
              </div>
              
              {/* Quick actions bar */}
              {currentVideo.status === 'completed' && currentVideo.videoUrl && (
                <div className="flex items-center justify-between p-3 sm:p-4 bg-muted/30 border-t">
                  <span className="text-xs sm:text-sm text-muted-foreground">
                    {currentVideo.model?.toUpperCase()} • {currentVideo.aspectRatio}
                  </span>
                  <div className="flex items-center gap-2">
                    <Button 
                      variant="outline" 
                      size="sm"
                      className="h-8 text-xs"
                      onClick={() => copyToClipboard(currentVideo.videoUrl!, 'videoUrl')}
                    >
                      {copiedField === 'videoUrl' ? (
                        <Check size={14} className="mr-1 text-green-500" />
                      ) : (
                        <Copy size={14} className="mr-1" />
                      )}
                      URL
                    </Button>
                    <Button size="sm" className="h-8 text-xs" onClick={handleDownload}>
                      <Download size={14} className="mr-1" />
                      Скачать
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>

        {/* Info cards */}
        <motion.div variants={itemVariants} className="space-y-4 sm:space-y-6">
          {/* Status Card */}
          <Card>
            <CardHeader className="p-4 sm:p-6">
              <CardTitle className="text-base sm:text-lg">Статус</CardTitle>
            </CardHeader>
            <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0">
              <div className={`inline-flex items-center gap-2 px-3 py-2 rounded-full ${status.bg}`}>
                <StatusIcon size={16} className={`${status.color} ${status.spin ? 'animate-spin' : ''}`} />
                <span className={`text-sm font-medium ${status.color}`}>{status.label}</span>
              </div>
              
              {currentVideo.status === 'failed' && currentVideo.errorMessage && (
                <div className="mt-4 p-3 rounded-md bg-red-50 border border-red-200">
                  <p className="text-xs sm:text-sm text-red-700">{currentVideo.errorMessage}</p>
                </div>
              )}
              
              {(currentVideo.status === 'queued' || currentVideo.status === 'processing') && (
                <div className="mt-4 space-y-2">
                  <div className="flex items-center gap-2 text-xs sm:text-sm text-muted-foreground">
                    <RefreshCw size={14} className="animate-spin" />
                    Обновление статуса каждые 5 секунд...
                  </div>
                </div>
              )}
              
              {/* KIE AI Status Details */}
              {showKieDetails && kieStatus && (
                <div className="mt-4 p-3 rounded-md bg-muted border">
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="text-xs sm:text-sm font-medium flex items-center gap-2">
                      <CloudDownload size={14} />
                      Детали KIE AI
                    </h4>
                    <Button variant="ghost" size="sm" className="h-6 w-6 p-0" onClick={() => setShowKieDetails(false)}>
                      ✕
                    </Button>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 sm:gap-2 text-[10px] sm:text-xs">
                    {kieStatus.kieTaskId && (
                      <>
                        <span className="text-muted-foreground">Task ID:</span>
                        <span className="font-mono truncate">{kieStatus.kieTaskId}</span>
                      </>
                    )}
                    {kieStatus.kieStatus && (
                      <>
                        <span className="text-muted-foreground">Статус:</span>
                        <span className={
                          kieStatus.kieStatus === 'completed' ? 'text-green-600' :
                          kieStatus.kieStatus === 'failed' ? 'text-red-600' :
                          'text-blue-600'
                        }>
                          {kieStatus.kieStatus === 'completed' ? 'Готово' :
                           kieStatus.kieStatus === 'failed' ? 'Ошибка' :
                           'Генерация...'}
                        </span>
                      </>
                    )}
                    {kieStatus.resolution && (
                      <>
                        <span className="text-muted-foreground">Разрешение:</span>
                        <span>{kieStatus.resolution}</span>
                      </>
                    )}
                    {kieStatus.createTime && (
                      <>
                        <span className="text-muted-foreground">Создано:</span>
                        <span>{new Date(kieStatus.createTime).toLocaleString('ru-RU')}</span>
                      </>
                    )}
                    {kieStatus.completeTime && (
                      <>
                        <span className="text-muted-foreground">Завершено:</span>
                        <span>{new Date(kieStatus.completeTime).toLocaleString('ru-RU')}</span>
                      </>
                    )}
                    {kieStatus.videoUrls && kieStatus.videoUrls.length > 0 && (
                      <>
                        <span className="text-muted-foreground">Видео URL:</span>
                        <span className="text-green-600">✓ Доступно ({kieStatus.videoUrls.length})</span>
                      </>
                    )}
                    {kieStatus.errorMessage && (
                      <div className="col-span-2 mt-2 p-2 rounded bg-red-50 text-red-700 text-[10px] sm:text-xs">
                        {kieStatus.errorCode && <span className="font-medium">[{kieStatus.errorCode}] </span>}
                        {kieStatus.errorMessage}
                      </div>
                    )}
                    {kieStatus.message && (
                      <div className="col-span-2 text-muted-foreground italic">
                        {kieStatus.message}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Parameters Card */}
          <Card>
            <CardHeader className="p-4 sm:p-6">
              <CardTitle className="text-base sm:text-lg">Параметры</CardTitle>
            </CardHeader>
            <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0 space-y-3 sm:space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:gap-4">
                <div>
                  <p className="text-xs sm:text-sm text-muted-foreground">Модель</p>
                  <p className="text-sm sm:text-base font-medium">{currentVideo.model}</p>
                </div>
                <div>
                  <p className="text-xs sm:text-sm text-muted-foreground">Соотношение</p>
                  <p className="text-sm sm:text-base font-medium">{currentVideo.aspectRatio}</p>
                </div>
                {currentVideo.duration && (
                  <div>
                    <p className="text-xs sm:text-sm text-muted-foreground">Длительность</p>
                    <p className="text-sm sm:text-base font-medium">{currentVideo.duration} сек</p>
                  </div>
                )}
                <div>
                  <p className="text-xs sm:text-sm text-muted-foreground">Создано</p>
                  <p className="text-sm sm:text-base font-medium">
                    {new Date(currentVideo.createdAt).toLocaleDateString('ru-RU')}
                  </p>
                </div>
                {currentVideo.completedAt && (
                  <div>
                    <p className="text-xs sm:text-sm text-muted-foreground">Завершено</p>
                    <p className="text-sm sm:text-base font-medium">
                      {new Date(currentVideo.completedAt).toLocaleDateString('ru-RU')}
                    </p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Prompt Card */}
          <Card>
            <CardHeader className="p-4 sm:p-6">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base sm:text-lg">Промпт</CardTitle>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 px-2"
                  onClick={() => copyToClipboard(currentVideo.prompt, 'prompt')}
                >
                  {copiedField === 'prompt' ? (
                    <Check size={14} className="text-green-500" />
                  ) : (
                    <Copy size={14} />
                  )}
                  <span className="ml-1.5 text-xs hidden sm:inline">Копировать</span>
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0">
              <p className="text-xs sm:text-sm whitespace-pre-wrap leading-relaxed">{currentVideo.prompt}</p>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </motion.div>
  );
}
