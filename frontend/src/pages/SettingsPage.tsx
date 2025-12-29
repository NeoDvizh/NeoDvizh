import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Bell, Globe, Palette, Shield, Save, Loader2, Link2, Check, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAuthStore } from '@/stores/auth';
import { userApi } from '@/lib/api';
import { useToast } from '@/hooks/useToast';
import { useNavigate } from 'react-router-dom';

const containerVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.1 } },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.4, ease: [0.25, 0.1, 0.25, 1] as const } },
};

const timezones = [
  { value: 'UTC', label: 'UTC' },
  { value: 'America/New_York', label: 'Нью-Йорк (ET)' },
  { value: 'America/Los_Angeles', label: 'Лос-Анджелес (PT)' },
  { value: 'Europe/London', label: 'Лондон (GMT)' },
  { value: 'Europe/Paris', label: 'Париж (CET)' },
  { value: 'Europe/Moscow', label: 'Москва (MSK)' },
  { value: 'Asia/Tokyo', label: 'Токио (JST)' },
  { value: 'Asia/Shanghai', label: 'Шанхай (CST)' },
];

interface SettingsForm {
  timezone: string;
  emailNotifications: boolean;
  theme: 'light' | 'dark' | 'system';
}

export function SettingsPage() {
  const { user, fetchUser, setAuthData } = useAuthStore();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);
  const [settings, setSettings] = useState<SettingsForm>({ timezone: 'Europe/Moscow', emailNotifications: true, theme: 'system' });
  const [originalSettings, setOriginalSettings] = useState<SettingsForm>(settings);

  useEffect(() => {
    const savedTheme = localStorage.getItem('theme') as 'light' | 'dark' | 'system' || 'system';
    const newSettings = { timezone: (user as any)?.timezone || 'Europe/Moscow', emailNotifications: (user as any)?.emailNotifications ?? true, theme: savedTheme };
    setSettings(newSettings);
    setOriginalSettings(newSettings);
  }, [user]);

  useEffect(() => {
    setHasChanges(JSON.stringify(settings) !== JSON.stringify(originalSettings));
  }, [settings, originalSettings]);

  // VK ID SDK для привязки
  useEffect(() => {
    const script = document.createElement('script');
    script.src = 'https://unpkg.com/@vkid/sdk@<3.0.0/dist-sdk/umd/index.js';
    script.async = true;
    script.onload = () => {
      if ('VKIDSDK' in window) {
        const VKID = (window as any).VKIDSDK;
        VKID.Config.init({
          app: 54402841,
          redirectUrl: 'https://moy-ai.ru/api/auth/vk/link',
          responseMode: VKID.ConfigResponseMode.Callback,
          source: VKID.ConfigSource.LOWCODE,
          scope: '',
        });
      }
    };
    document.head.appendChild(script);
    return () => { script.remove(); };
  }, []);

  // Telegram callback
  useEffect(() => {
    (window as any).onTelegramAuthLink = async (tgUser: any) => {
      try {
        const res = await fetch('/api/user/link/telegram', {
          method: 'POST',
          headers: { 
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${localStorage.getItem('accessToken')}`
          },
          body: JSON.stringify(tgUser)
        });
        const data = await res.json();
        if (data.success) {
          toast({ title: 'Telegram привязан', description: 'Аккаунт успешно привязан' });
          fetchUser();
        } else {
          toast({ title: 'Ошибка', description: data.error, variant: 'destructive' });
        }
      } catch {
        toast({ title: 'Ошибка', description: 'Не удалось привязать Telegram', variant: 'destructive' });
      }
    };
  }, [fetchUser, toast]);

  const updateSetting = <K extends keyof SettingsForm>(key: K, value: SettingsForm[K]) => {
    setSettings(prev => ({ ...prev, [key]: value }));
  };

  const handleSave = async () => {
    setIsLoading(true);
    try {
      await userApi.updateMe({ timezone: settings.timezone, emailNotifications: settings.emailNotifications } as any);
      localStorage.setItem('theme', settings.theme);
      const root = document.documentElement;
      if (settings.theme === 'system') {
        root.classList.toggle('dark', window.matchMedia('(prefers-color-scheme: dark)').matches);
      } else {
        root.classList.toggle('dark', settings.theme === 'dark');
      }
      await fetchUser();
      setOriginalSettings(settings);
      toast({ title: 'Настройки сохранены', description: 'Ваши предпочтения успешно обновлены' });
    } catch (error) {
      toast({ title: 'Ошибка', description: error instanceof Error ? error.message : 'Не удалось сохранить настройки', variant: 'destructive' });
    } finally {
      setIsLoading(false);
    }
  };

  const linkVK = () => {
    if ('VKIDSDK' in window) {
      const VKID = (window as any).VKIDSDK;
      VKID.Auth.login()
        .then(async (res: any) => {
          const linkRes = await fetch('/api/user/link/vk', {
            method: 'POST',
            headers: { 
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${localStorage.getItem('accessToken')}`
            },
            body: JSON.stringify({ token: res, user: res.user })
          });
          const data = await linkRes.json();
          if (data.success) {
            toast({ title: 'VK привязан', description: 'Аккаунт успешно привязан' });
            fetchUser();
          } else {
            toast({ title: 'Ошибка', description: data.error, variant: 'destructive' });
          }
        })
        .catch((e: any) => console.error('VK link error:', e));
    }
  };

  const linkedAccounts = {
    phone: !!(user as any)?.phone,
    email: !!(user as any)?.email && !(user as any)?.email?.includes('@phone.local') && !(user as any)?.email?.includes('@vk.local') && !(user as any)?.email?.includes('@telegram.local'),
    telegram: !!(user as any)?.telegramId,
    vk: !!(user as any)?.vkId,
  };

  return (
    <motion.div className="space-y-4 sm:space-y-6" variants={containerVariants} initial="hidden" animate="visible">
      {/* Header */}
      <motion.div variants={itemVariants} className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold">Настройки</h1>
          <p className="text-sm text-muted-foreground">Управление настройками</p>
        </div>
        {hasChanges && (
          <div className="flex gap-2">
            <Button variant="outline" size="sm" className="flex-1 sm:flex-none h-9" onClick={() => setSettings(originalSettings)} disabled={isLoading}>
              Сбросить
            </Button>
            <Button size="sm" className="flex-1 sm:flex-none h-9" onClick={handleSave} disabled={isLoading}>
              {isLoading ? <><Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />Сохранение...</> : <><Save className="h-3.5 w-3.5 mr-1.5" />Сохранить</>}
            </Button>
          </div>
        )}
      </motion.div>

      <div className="grid gap-4 sm:gap-6">
        {/* Linked Accounts Card */}
        <motion.div variants={itemVariants}>
          <Card>
            <CardHeader className="p-4 sm:p-6">
              <CardTitle className="flex items-center gap-2 text-base sm:text-lg">
                <Link2 className="h-4 w-4 sm:h-5 sm:w-5" />
                Привязанные аккаунты
              </CardTitle>
              <CardDescription className="text-xs sm:text-sm">Управление способами входа</CardDescription>
            </CardHeader>
            <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0 space-y-3">
              {/* Телефон */}
              <div className="flex items-center justify-between gap-3 p-3 rounded-lg bg-muted/50">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-full bg-green-500/10 flex items-center justify-center">
                    <svg className="h-5 w-5 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" /></svg>
                  </div>
                  <div>
                    <p className="font-medium text-sm">Телефон</p>
                    <p className="text-xs text-muted-foreground">{linkedAccounts.phone ? (user as any)?.phone : 'Не привязан'}</p>
                  </div>
                </div>
                {linkedAccounts.phone ? <Check className="h-5 w-5 text-green-500" /> : <Button size="sm" variant="outline">Привязать</Button>}
              </div>

              {/* Telegram */}
              <div className="flex items-center justify-between gap-3 p-3 rounded-lg bg-muted/50">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-full bg-blue-500/10 flex items-center justify-center">
                    <svg className="h-5 w-5 text-blue-500" viewBox="0 0 24 24" fill="currentColor"><path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/></svg>
                  </div>
                  <div>
                    <p className="font-medium text-sm">Telegram</p>
                    <p className="text-xs text-muted-foreground">{linkedAccounts.telegram ? 'Привязан' : 'Не привязан'}</p>
                  </div>
                </div>
                {linkedAccounts.telegram ? <Check className="h-5 w-5 text-green-500" /> : (
                  <div id="telegram-link-widget" />
                )}
              </div>

              {/* VK */}
              <div className="flex items-center justify-between gap-3 p-3 rounded-lg bg-muted/50">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-full bg-blue-600/10 flex items-center justify-center">
                    <svg className="h-5 w-5 text-blue-600" viewBox="0 0 24 24" fill="currentColor"><path d="M15.684 0H8.316C1.592 0 0 1.592 0 8.316v7.368C0 22.408 1.592 24 8.316 24h7.368C22.408 24 24 22.408 24 15.684V8.316C24 1.592 22.391 0 15.684 0zm3.692 17.123h-1.744c-.66 0-.864-.525-2.05-1.727-1.033-1-1.49-1.135-1.744-1.135-.356 0-.458.102-.458.593v1.575c0 .424-.135.678-1.253.678-1.846 0-3.896-1.118-5.335-3.202C4.624 10.857 4 8.485 4 8.012c0-.254.102-.491.593-.491h1.744c.44 0 .61.203.78.678.847 2.49 2.27 4.675 2.863 4.675.22 0 .322-.102.322-.66V9.721c-.068-1.186-.695-1.287-.695-1.71 0-.204.17-.407.44-.407h2.744c.373 0 .508.203.508.643v3.473c0 .372.17.508.271.508.22 0 .407-.136.813-.542 1.254-1.406 2.151-3.574 2.151-3.574.119-.254.322-.491.763-.491h1.744c.525 0 .644.27.525.643-.22 1.017-2.354 4.031-2.354 4.031-.186.305-.254.44 0 .78.186.254.796.779 1.203 1.253.745.847 1.32 1.558 1.473 2.05.17.49-.085.744-.576.744z"/></svg>
                  </div>
                  <div>
                    <p className="font-medium text-sm">VK / OK / Mail.ru</p>
                    <p className="text-xs text-muted-foreground">{linkedAccounts.vk ? 'Привязан' : 'Не привязан'}</p>
                  </div>
                </div>
                {linkedAccounts.vk ? <Check className="h-5 w-5 text-green-500" /> : <Button size="sm" variant="outline" onClick={linkVK}>Привязать</Button>}
              </div>

              {/* Email */}
              <div className="flex items-center justify-between gap-3 p-3 rounded-lg bg-muted/50">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-full bg-gray-500/10 flex items-center justify-center">
                    <svg className="h-5 w-5 text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>
                  </div>
                  <div>
                    <p className="font-medium text-sm">Email</p>
                    <p className="text-xs text-muted-foreground">{linkedAccounts.email ? (user as any)?.email : 'Не привязан'}</p>
                  </div>
                </div>
                {linkedAccounts.email ? <Check className="h-5 w-5 text-green-500" /> : <Button size="sm" variant="outline">Привязать</Button>}
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Notifications Card */}
        <motion.div variants={itemVariants}>
          <Card>
            <CardHeader className="p-4 sm:p-6">
              <CardTitle className="flex items-center gap-2 text-base sm:text-lg"><Bell className="h-4 w-4 sm:h-5 sm:w-5" />Уведомления</CardTitle>
              <CardDescription className="text-xs sm:text-sm">Настройте получение уведомлений</CardDescription>
            </CardHeader>
            <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <Label htmlFor="email-notifications" className="font-medium text-sm">Email уведомления</Label>
                  <p className="text-xs sm:text-sm text-muted-foreground">Уведомления о статусе генерации</p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer flex-shrink-0">
                  <input type="checkbox" id="email-notifications" checked={settings.emailNotifications} onChange={(e) => updateSetting('emailNotifications', e.target.checked)} className="sr-only peer" />
                  <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary/20 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-primary"></div>
                </label>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Regional Settings Card */}
        <motion.div variants={itemVariants}>
          <Card>
            <CardHeader className="p-4 sm:p-6">
              <CardTitle className="flex items-center gap-2 text-base sm:text-lg"><Globe className="h-4 w-4 sm:h-5 sm:w-5" />Региональные настройки</CardTitle>
              <CardDescription className="text-xs sm:text-sm">Часовой пояс и язык</CardDescription>
            </CardHeader>
            <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0">
              <div className="grid gap-2">
                <Label htmlFor="timezone" className="text-sm">Часовой пояс</Label>
                <Select value={settings.timezone} onValueChange={(value) => updateSetting('timezone', value)}>
                  <SelectTrigger id="timezone" className="w-full h-10"><SelectValue placeholder="Выберите часовой пояс" /></SelectTrigger>
                  <SelectContent>{timezones.map((tz) => (<SelectItem key={tz.value} value={tz.value}>{tz.label}</SelectItem>))}</SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">Для отображения дат и времени</p>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Appearance Card */}
        <motion.div variants={itemVariants}>
          <Card>
            <CardHeader className="p-4 sm:p-6">
              <CardTitle className="flex items-center gap-2 text-base sm:text-lg"><Palette className="h-4 w-4 sm:h-5 sm:w-5" />Внешний вид</CardTitle>
              <CardDescription className="text-xs sm:text-sm">Оформление приложения</CardDescription>
            </CardHeader>
            <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0">
              <div className="grid gap-2">
                <Label className="text-sm">Тема</Label>
                <div className="grid grid-cols-3 gap-2 sm:gap-3">
                  {([{ value: 'light', label: 'Светлая' }, { value: 'dark', label: 'Тёмная' }, { value: 'system', label: 'Системная' }] as const).map((theme) => (
                    <button key={theme.value} onClick={() => updateSetting('theme', theme.value)} className={`p-2.5 sm:p-4 rounded-lg border-2 transition-colors ${settings.theme === theme.value ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50'}`}>
                      <div className="text-center">
                        <div className={`mx-auto mb-1.5 sm:mb-2 h-8 w-8 sm:h-10 sm:w-10 rounded-lg ${theme.value === 'light' ? 'bg-white border' : theme.value === 'dark' ? 'bg-gray-900' : 'bg-gradient-to-br from-white to-gray-900'}`} />
                        <span className="text-xs sm:text-sm font-medium">{theme.label}</span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Security Card */}
        <motion.div variants={itemVariants}>
          <Card>
            <CardHeader className="p-4 sm:p-6">
              <CardTitle className="flex items-center gap-2 text-base sm:text-lg"><Shield className="h-4 w-4 sm:h-5 sm:w-5" />Безопасность</CardTitle>
              <CardDescription className="text-xs sm:text-sm">Управление безопасностью</CardDescription>
            </CardHeader>
            <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3">
                <div className="min-w-0">
                  <p className="font-medium text-sm">Изменить пароль</p>
                  <p className="text-xs sm:text-sm text-muted-foreground">Обновите пароль для защиты</p>
                </div>
                <Button variant="outline" size="sm" className="w-full sm:w-auto h-9">Изменить пароль</Button>
              </div>
              <div className="border-t pt-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3">
                  <div className="min-w-0">
                    <p className="font-medium text-sm">Активные сессии</p>
                    <p className="text-xs sm:text-sm text-muted-foreground">Управление устройствами</p>
                  </div>
                  <Button variant="outline" size="sm" className="w-full sm:w-auto h-9">Просмотреть сессии</Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </motion.div>
  );
}
