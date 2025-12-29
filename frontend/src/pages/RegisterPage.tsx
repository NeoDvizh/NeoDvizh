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

const registerSchema = z.object({
  name: z.string().min(2, 'Имя должно быть не менее 2 символов'),
  phone: z.string().regex(/^\+[0-9]{11,15}$/, 'Формат: +7XXXXXXXXXX'),
  password: z.string().min(8, 'Пароль должен быть не менее 8 символов'),
  confirmPassword: z.string(),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Пароли не совпадают",
  path: ['confirmPassword'],
});

type RegisterForm = z.infer<typeof registerSchema>;

export function RegisterPage() {
  const navigate = useNavigate();
  const { setAuthData } = useAuthStore();
  const [step, setStep] = useState<'form' | 'code'>('form');
  const [formData, setFormData] = useState<RegisterForm | null>(null);
  const [code, setCode] = useState('');
  const [countdown, setCountdown] = useState(0);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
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

  const { register, handleSubmit, formState: { errors } } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: { phone: '+7' }
  });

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
        const container = document.getElementById('vkid-register');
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

    const container = document.getElementById('telegram-login-register');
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

  const requestCode = async (data: RegisterForm) => {
    setError('');
    setIsLoading(true);
    try {
      const res = await fetch('/api/auth/phone/request-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: data.phone })
      });
      const result = await res.json();
      if (result.success) {
        setFormData(data);
        setStep('code');
        setCountdown(60);
      } else {
        setError(result.error || 'Ошибка отправки кода');
      }
    } catch {
      setError('Ошибка сети');
    } finally {
      setIsLoading(false);
    }
  };

  const verifyAndRegister = async () => {
    if (code.length !== 6) { setError('Код должен быть 6 цифр'); return; }
    if (!formData) return;
    setError('');
    setIsLoading(true);
    try {
      const res = await fetch('/api/auth/phone/verify-code-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: formData.phone, code, name: formData.name, password: formData.password })
      });
      const result = await res.json();
      if (result.success) {
        setAuthData(result.data.user, result.data.tokens);
        navigate('/dashboard');
      } else {
        setError(result.error || 'Неверный код');
      }
    } catch {
      setError('Ошибка сети');
    } finally {
      setIsLoading(false);
    }
  };

  const resendCode = async () => {
    if (!formData) return;
    setIsLoading(true);
    try {
      const res = await fetch('/api/auth/phone/request-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: formData.phone })
      });
      const result = await res.json();
      if (result.success) setCountdown(60);
      else setError(result.error || 'Ошибка');
    } catch { setError('Ошибка сети'); }
    finally { setIsLoading(false); }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-purple-900 via-violet-800 to-indigo-900 p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="space-y-1 p-4 sm:p-6">
          <CardTitle className="text-xl sm:text-2xl font-bold text-center">Создать аккаунт</CardTitle>
          <CardDescription className="text-center text-sm">Начните создавать AI контент с MoyAI</CardDescription>
        </CardHeader>

        <CardContent className="space-y-4 p-4 pt-0 sm:p-6 sm:pt-0">
          {error && (
            <div className="rounded-md bg-destructive/15 p-3 text-xs sm:text-sm text-destructive">
              {error}
              <button type="button" className="ml-2 underline" onClick={() => setError('')}>Закрыть</button>
            </div>
          )}

          {step === 'form' ? (
            <>
              {/* Социальные сети */}
              <div className="space-y-3">
                <div id="vkid-register" className="flex justify-center" />
                <button onClick={startTelegramAuth} disabled={telegramAuthChecking} className="w-full flex items-center justify-center gap-2 px-4 py-2 border rounded-lg hover:bg-gray-50 disabled:opacity-50">{telegramAuthChecking ? "Проверьте Telegram..." : "Войти через Telegram"}</button>
              </div>

              <div className="relative my-4">
                <div className="absolute inset-0 flex items-center"><span className="w-full border-t" /></div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-card px-2 text-muted-foreground">или по телефону</span>
                </div>
              </div>

              <form onSubmit={handleSubmit(requestCode)} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="name" className="text-sm">Имя (Логин) *</Label>
                  <Input id="name" type="text" placeholder="Иван" className="h-10 sm:h-11" {...register('name')} />
                  {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="phone" className="text-sm">Номер телефона *</Label>
                  <Input id="phone" type="tel" placeholder="+7 999 123 45 67" className="h-10 sm:h-11" {...register('phone')} />
                  {errors.phone && <p className="text-xs text-destructive">{errors.phone.message}</p>}
                  <p className="text-xs text-muted-foreground">Поддерживаются номера СНГ</p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="password" className="text-sm">Пароль *</Label>
                  <div className="relative">
                    <Input id="password" type={showPassword ? 'text' : 'password'} placeholder="••••••••" className="h-10 sm:h-11 pr-16" {...register('password')} />
                    <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground" onClick={() => setShowPassword(!showPassword)}>
                      {showPassword ? 'Скрыть' : 'Показать'}
                    </button>
                  </div>
                  {errors.password && <p className="text-xs text-destructive">{errors.password.message}</p>}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="confirmPassword" className="text-sm">Подтверждение пароля *</Label>
                  <Input id="confirmPassword" type={showPassword ? 'text' : 'password'} placeholder="••••••••" className="h-10 sm:h-11" {...register('confirmPassword')} />
                  {errors.confirmPassword && <p className="text-xs text-destructive">{errors.confirmPassword.message}</p>}
                </div>

                <Button type="submit" className="w-full h-10 sm:h-11" disabled={isLoading}>
                  {isLoading ? 'Отправка...' : 'Получить код'}
                </Button>
              </form>
            </>
          ) : (
            <div className="space-y-4">
              <p className="text-sm text-center text-muted-foreground">
                Код отправлен на <span className="font-medium text-foreground">{formData?.phone}</span>
              </p>
              <div className="space-y-2">
                <Label htmlFor="code" className="text-sm">Код из SMS</Label>
                <Input id="code" type="text" inputMode="numeric" maxLength={6} placeholder="123456"
                  className="h-12 text-center text-xl tracking-widest" value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
              </div>
              <Button onClick={verifyAndRegister} className="w-full h-10 sm:h-11" disabled={isLoading || code.length !== 6}>
                {isLoading ? 'Регистрация...' : 'Зарегистрироваться'}
              </Button>
              <div className="flex justify-between text-sm">
                <button type="button" className="text-muted-foreground hover:text-foreground" onClick={() => setStep('form')}>Изменить данные</button>
                {countdown > 0 ? <span className="text-muted-foreground">Повторно через {countdown}с</span> : <button type="button" className="text-primary hover:underline" onClick={resendCode}>Отправить снова</button>}
              </div>
            </div>
          )}
        </CardContent>

        <CardFooter className="p-4 pt-0 sm:p-6 sm:pt-0">
          <p className="text-center text-xs sm:text-sm text-muted-foreground w-full">
            Уже есть аккаунт? <Link to="/login" className="text-primary hover:underline">Войти</Link>
          </p>
        </CardFooter>
      </Card>
    </div>
  );
}
