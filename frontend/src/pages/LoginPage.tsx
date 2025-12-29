import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuthStore } from '@/stores/auth';

const emailSchema = z.object({
  email: z.string().email('Некорректный email'),
  password: z.string().min(6, 'Минимум 6 символов'),
});

const phoneSchema = z.object({
  phone: z.string().regex(/^\+[0-9]{11,15}$/, 'Формат: +7XXXXXXXXXX'),
});

type EmailForm = z.infer<typeof emailSchema>;
type PhoneForm = z.infer<typeof phoneSchema>;

export function LoginPage() {
  const navigate = useNavigate();
  const { login, isLoading, error, clearError, setAuthData } = useAuthStore();
  const [authMethod, setAuthMethod] = useState<'email' | 'phone'>('phone');
  const [showPassword, setShowPassword] = useState(false);
  const [telegramAuthToken, setTelegramAuthToken] = useState<string | null>(null);
  const [telegramAuthChecking, setTelegramAuthChecking] = useState(false);

  const startTelegramAuth = async () => {
    try {
      const res = await fetch("/api/auth/telegram-bot/start");
      const data = await res.json();
      if (data.success) {
        setTelegramAuthToken(data.token);
        setTelegramAuthChecking(true);
        window.open(data.botUrl, "_blank");
      }
    } catch (e) { console.error("Telegram auth error:", e); }
  };

  useEffect(() => {
    if (!telegramAuthToken || !telegramAuthChecking) return;
    const interval = setInterval(async () => {
      try {
        const res = await fetch("/api/auth/telegram-bot/status/" + telegramAuthToken);
        const data = await res.json();
        if (data.status === "confirmed" && data.data) {
          setTelegramAuthChecking(false);
          setAuthData(data.data.user, data.data.tokens);
          navigate("/dashboard");
        } else if (data.status === "expired") {
          setTelegramAuthChecking(false);
          setTelegramAuthToken(null);
        }
      } catch (e) { console.error("Status check error:", e); }
    }, 2000);
    return () => clearInterval(interval);
  }, [telegramAuthToken, telegramAuthChecking, navigate, setAuthData]);
  const [phoneStep, setPhoneStep] = useState<'phone' | 'code'>('phone');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [countdown, setCountdown] = useState(0);
  const [phoneError, setPhoneError] = useState('');

  const emailForm = useForm<EmailForm>({ resolver: zodResolver(emailSchema) });
  const phoneForm = useForm<PhoneForm>({ resolver: zodResolver(phoneSchema) });

  useEffect(() => {
    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [countdown]);

  // VK ID SDK
  useEffect(() => {
    const script = document.createElement('script');
    script.src = 'https://unpkg.com/@vkid/sdk@<3.0.0/dist-sdk/umd/index.js';
    script.async = true;
    script.onload = () => {
      if ('VKIDSDK' in window) {
        const VKID = (window as any).VKIDSDK;
        VKID.Config.init({
          app: 54402841,
          redirectUrl: 'https://moy-ai.ru/api/auth/vk/callback',
          responseMode: VKID.ConfigResponseMode.Callback,
          source: VKID.ConfigSource.LOWCODE,
          scope: '',
        });

        const oneTap = new VKID.OneTap();
        const container = document.getElementById('vkid-login');
        if (container) {
          oneTap.render({
            container,
            showAlternativeLogin: true,
            oauthList: ['ok_ru', 'mail_ru']
          })
          .on(VKID.WidgetEvents.ERROR, (e: any) => console.error('VK ID error:', e))
          .on(VKID.OneTapInternalEvents.LOGIN_SUCCESS, async (payload: any) => {
            try {
              const { code, device_id } = payload;
              const tokenData = await VKID.Auth.exchangeCode(code, device_id);
              
              const res = await fetch('/api/auth/vk/callback', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ token: tokenData, user: tokenData.user })
              });
              const data = await res.json();
              if (data.success) {
                setAuthData(data.data.user, data.data.tokens);
                navigate('/dashboard');
              }
            } catch (e) {
              console.error('VK auth error:', e);
            }
          });
        }
      }
    };
    document.head.appendChild(script);
    return () => { script.remove(); };
  }, [navigate, setAuthData]);

  // Telegram Login Widget
  useEffect(() => {
    const script = document.createElement('script');
    script.src = 'https://telegram.org/js/telegram-widget.js?22';
    script.async = true;
    script.setAttribute('data-telegram-login', 'Moyai_auth_bot');
    script.setAttribute('data-size', 'large');
    script.setAttribute('data-radius', '8');
    script.setAttribute('data-onauth', 'onTelegramAuth(user)');
    script.setAttribute('data-request-access', 'write');

    const container = document.getElementById('telegram-login');
    if (container) {
      container.innerHTML = '';
      container.appendChild(script);
    }

    (window as any).onTelegramAuth = async (user: any) => {
      try {
        const res = await fetch('/api/auth/telegram/callback', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(user)
        });
        const data = await res.json();
        if (data.success) {
          setAuthData(data.data.user, data.data.tokens);
          navigate('/dashboard');
        }
      } catch (e) {
        console.error('Telegram auth error:', e);
      }
    };
  }, [navigate, setAuthData]);

  const onEmailSubmit = async (data: EmailForm) => {
    try {
      await login(data.email, data.password);
      navigate('/dashboard');
    } catch {}
  };

  const requestCode = async () => {
    const result = phoneForm.trigger('phone');
    if (!await result) return;
    setPhoneError('');
    const phoneValue = phoneForm.getValues('phone');
    try {
      const res = await fetch('/api/auth/phone/request-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: phoneValue })
      });
      const data = await res.json();
      if (data.success) {
        setPhone(phoneValue);
        setPhoneStep('code');
        setCountdown(60);
      } else {
        setPhoneError(data.error || 'Ошибка отправки кода');
      }
    } catch {
      setPhoneError('Ошибка сети');
    }
  };

  const verifyCode = async () => {
    if (code.length !== 6) { setPhoneError('Код должен быть 6 цифр'); return; }
    setPhoneError('');
    try {
      const res = await fetch('/api/auth/phone/verify-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, code })
      });
      const data = await res.json();
      if (data.success) {
        setAuthData(data.data.user, data.data.tokens);
        navigate('/dashboard');
      } else {
        setPhoneError(data.error || 'Неверный код');
      }
    } catch {
      setPhoneError('Ошибка сети');
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-purple-900 via-violet-800 to-indigo-900 p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="space-y-1 p-4 sm:p-6">
          <CardTitle className="text-xl sm:text-2xl font-bold text-center">С возвращением</CardTitle>
          <CardDescription className="text-center text-sm">Войдите в MoyAI</CardDescription>
        </CardHeader>

        <CardContent className="space-y-4 p-4 pt-0 sm:p-6 sm:pt-0">
          {/* Социальные сети */}
          <div className="space-y-3">
            <div id="vkid-login" className="flex justify-center" />
            <button onClick={startTelegramAuth} disabled={telegramAuthChecking} className="w-full flex items-center justify-center gap-2 px-4 py-2 border rounded-lg hover:bg-gray-50 disabled:opacity-50">{telegramAuthChecking ? "Проверьте Telegram..." : "Войти через Telegram"}</button>
          </div>

          <div className="relative">
            <div className="absolute inset-0 flex items-center"><div className="w-full border-t" /></div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-card px-2 text-muted-foreground">или</span>
            </div>
          </div>

          {/* Tabs */}
          <div className="flex rounded-lg bg-muted p-1">
            <button type="button" className={`flex-1 rounded-md py-2 text-sm font-medium transition ${authMethod === 'phone' ? 'bg-background shadow' : ''}`}
              onClick={() => { setAuthMethod('phone'); clearError(); }}>По телефону</button>
            <button type="button" className={`flex-1 rounded-md py-2 text-sm font-medium transition ${authMethod === 'email' ? 'bg-background shadow' : ''}`}
              onClick={() => { setAuthMethod('email'); clearError(); }}>По Email</button>
          </div>

          {error && (
            <div className="rounded-md bg-destructive/15 p-3 text-sm text-destructive">
              {error} <button type="button" className="ml-2 underline" onClick={clearError}>Закрыть</button>
            </div>
          )}

          {/* Phone Auth */}
          {authMethod === 'phone' && (
            <div className="space-y-4">
              {phoneStep === 'phone' ? (
                <>
                  <div className="space-y-2">
                    <Label>Телефон</Label>
                    <Input type="tel" placeholder="+7 999 123 45 67" {...phoneForm.register('phone')} />
                    {phoneForm.formState.errors.phone && <p className="text-sm text-destructive">{phoneForm.formState.errors.phone.message}</p>}
                    {phoneError && <p className="text-sm text-destructive">{phoneError}</p>}
                    <p className="text-xs text-muted-foreground">Поддерживаются номера СНГ</p>
                  </div>
                  <Button type="button" className="w-full" onClick={requestCode} disabled={isLoading}>Получить код</Button>
                </>
              ) : (
                <>
                  <div className="space-y-2">
                    <Label>Код из SMS</Label>
                    <Input type="text" placeholder="000000" maxLength={6} value={code}
                      onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} className="text-center text-2xl tracking-widest" />
                    {phoneError && <p className="text-sm text-destructive">{phoneError}</p>}
                    <p className="text-sm text-muted-foreground text-center">Код отправлен на {phone}</p>
                  </div>
                  <Button type="button" className="w-full" onClick={verifyCode} disabled={isLoading}>Войти</Button>
                  <div className="flex justify-between text-sm">
                    <button type="button" className="text-primary" onClick={() => setPhoneStep('phone')}>Изменить номер</button>
                    <button type="button" className="text-primary disabled:text-muted-foreground" disabled={countdown > 0} onClick={requestCode}>
                      {countdown > 0 ? `Повторить (${countdown}с)` : 'Отправить снова'}
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {/* Email Auth */}
          {authMethod === 'email' && (
            <form onSubmit={emailForm.handleSubmit(onEmailSubmit)} className="space-y-4">
              <div className="space-y-2">
                <Label>Email</Label>
                <Input type="email" placeholder="you@example.com" {...emailForm.register('email')} />
                {emailForm.formState.errors.email && <p className="text-sm text-destructive">{emailForm.formState.errors.email.message}</p>}
              </div>
              <div className="space-y-2">
                <Label>Пароль</Label>
                <div className="relative">
                  <Input type={showPassword ? 'text' : 'password'} placeholder="••••••••" {...emailForm.register('password')} />
                  <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground"
                    onClick={() => setShowPassword(!showPassword)}>{showPassword ? 'Скрыть' : 'Показать'}</button>
                </div>
                {emailForm.formState.errors.password && <p className="text-sm text-destructive">{emailForm.formState.errors.password.message}</p>}
              </div>
              <Link to="/forgot-password" className="text-sm text-primary hover:underline block">Забыли пароль?</Link>
              <Button type="submit" className="w-full" disabled={isLoading}>{isLoading ? 'Вход...' : 'Войти'}</Button>
            </form>
          )}
        </CardContent>

        <CardFooter className="p-4 pt-0 sm:p-6 sm:pt-0">
          <p className="text-center text-sm text-muted-foreground w-full">
            Нет аккаунта? <Link to="/register" className="text-primary hover:underline">Зарегистрироваться</Link>
          </p>
        </CardFooter>
      </Card>
    </div>
  );
}
