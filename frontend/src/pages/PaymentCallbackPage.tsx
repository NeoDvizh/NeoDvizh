import { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Loader2, CheckCircle, XCircle } from 'lucide-react';
import { useAuthStore } from '@/stores/auth';

export function PaymentCallbackPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { fetchUser } = useAuthStore();
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');

  useEffect(() => {
    const checkPayment = async () => {
      // Даём время на обработку webhook
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      // Обновляем данные пользователя
      await fetchUser();
      setStatus('success');
    };
    
    checkPayment();
  }, [fetchUser]);

  if (status === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <Card className="max-w-md w-full">
          <CardContent className="p-6 text-center">
            <Loader2 className="w-12 h-12 animate-spin mx-auto mb-4 text-primary" />
            <h2 className="text-xl font-semibold mb-2">Обработка платежа...</h2>
            <p className="text-muted-foreground">Пожалуйста, подождите</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <Card className="max-w-md w-full">
        <CardContent className="p-6 text-center">
          <CheckCircle className="w-12 h-12 mx-auto mb-4 text-green-500" />
          <h2 className="text-xl font-semibold mb-2">Платёж обработан!</h2>
          <p className="text-muted-foreground mb-6">Баланс успешно пополнен</p>
          <Button onClick={() => navigate('/dashboard/profile')}>
            Перейти в профиль
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
