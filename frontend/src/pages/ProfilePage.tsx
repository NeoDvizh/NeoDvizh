import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { User, Mail, Calendar, CreditCard, Zap, Edit2, Save, X, Phone, Hash, Clock, History, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuthStore } from '@/stores/auth';
import { userApi, paymentApi } from '@/lib/api';
import { useToast } from '@/hooks/useToast';
import { Link } from 'react-router-dom';

type TabType = 'info' | 'plan' | 'balance';


const containerVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.1 } },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.4 } },
};

export function ProfilePage() {
  const { user, fetchUser } = useAuthStore();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<TabType>('info');
  const [isEditing, setIsEditing] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [usageHistory, setUsageHistory] = useState<any[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [paymentHistory, setPaymentHistory] = useState<any[]>([]);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState(500);
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [formData, setFormData] = useState({
    name: user?.name || '',
    email: user?.email || '',
    phone: '',
  });

  useEffect(() => {
    if (activeTab === 'balance') {
      loadUsageHistory();
      loadPaymentHistory();
    }
  }, [activeTab]);

  const handlePayment = async () => {
    setPaymentLoading(true);
    try {
      const result = await paymentApi.create(paymentAmount);
      if (result.confirmationUrl) {
        window.location.href = result.confirmationUrl;
      }
    } catch (error) {
      toast({ title: "Ошибка", description: "Не удалось создать платёж", variant: "destructive" });
    } finally {
      setPaymentLoading(false);
    }
  };

  const loadUsageHistory = async () => {
    setLoadingHistory(true);
    try {
      const response = await userApi.getUsage(1, 50);
      setUsageHistory(response.items || []);
    } catch (error) {
      console.error('Failed to load usage history:', error);
    } finally {
      setLoadingHistory(false);
    }
  };

  const loadPaymentHistory = async () => {
    try {
      const response = await paymentApi.getHistory();
      setPaymentHistory(response || []);
    } catch (error) {
      console.error('Failed to load payment history:', error);
    }
  };

  const handleSave = async () => {
    if (!formData.name.trim()) {
      toast({ title: 'Ошибка', description: 'Имя не может быть пустым', variant: 'destructive' });
      return;
    }
    setIsLoading(true);
    try {
      await userApi.updateMe({ name: formData.name.trim() });
      await fetchUser();
      setIsEditing(false);
      toast({ title: 'Успешно', description: 'Профиль обновлён' });
    } catch (error) {
      toast({ title: 'Ошибка', description: 'Не удалось обновить профиль', variant: 'destructive' });
    } finally {
      setIsLoading(false);
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('ru-RU', { year: 'numeric', month: 'long', day: 'numeric' });
  };

  const formatDateTime = (dateString: string) => {
    return new Date(dateString).toLocaleString('ru-RU', { 
      year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' 
    });
  };

  const getActionName = (action: string, metadata?: string) => {
    let model = '';
    if (metadata) {
      try {
        const meta = JSON.parse(metadata);
        model = meta.model ? ` (${meta.model})` : '';
      } catch {}
    }
    switch (action) {
      case 'video_generation': return `Генерация видео${model}`;
      case 'image_generation': return `Генерация изображения${model}`;
      default: return action;
    }
  };

  const getTariffName = (plan: string) => {
    const tariffs: Record<string, string> = {
      'start': 'Старт', 'basic': 'Базовый', 'advanced': 'Продвинутый', 'elite': 'Элитный',
      'pro': 'Про', 'enterprise': 'Корпоративный', 'free': 'Бесплатный'
    };
    return tariffs[plan] || plan;
  };

  if (!user) return null;

  const tabs = [
    { id: 'info' as TabType, label: 'Личная информация', icon: User },
    { id: 'plan' as TabType, label: 'Мой тариф', icon: CreditCard },
    { id: 'balance' as TabType, label: 'Баланс', icon: Zap },
  ];

  return (
    <motion.div className="space-y-6" variants={containerVariants} initial="hidden" animate="visible">
      <motion.div variants={itemVariants}>
        <h1 className="text-2xl sm:text-3xl font-bold">Профиль</h1>
        <p className="text-sm text-muted-foreground">Управление аккаунтом и подпиской</p>
      </motion.div>

      {/* Tabs */}
      <motion.div variants={itemVariants} className="flex gap-2 border-b pb-2 overflow-x-auto">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
              activeTab === tab.id ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted'
            }`}
          >
            <tab.icon className="h-4 w-4" />
            {tab.label}
          </button>
        ))}
      </motion.div>

      {/* Tab Content */}
      {activeTab === 'info' && (
        <motion.div variants={itemVariants}>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2"><User className="h-5 w-5" />Личная информация</CardTitle>
                <CardDescription>Ваши данные аккаунта</CardDescription>
              </div>
              {!isEditing ? (
                <Button variant="outline" size="sm" onClick={() => setIsEditing(true)}>
                  <Edit2 className="h-4 w-4 mr-2" />Редактировать
                </Button>
              ) : (
                <div className="flex gap-2">
                  <Button variant="ghost" size="sm" onClick={() => setIsEditing(false)} disabled={isLoading}>
                    <X className="h-4 w-4" />
                  </Button>
                  <Button size="sm" onClick={handleSave} disabled={isLoading}>
                    <Save className="h-4 w-4 mr-1" />Сохранить
                  </Button>
                </div>
              )}
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center gap-4">
                <div className="h-20 w-20 rounded-full bg-gradient-to-br from-purple-500 to-indigo-500 flex items-center justify-center text-white text-2xl font-bold">
                  {(user.name || user.email).charAt(0).toUpperCase()}
                </div>
                {isEditing && <Button variant="outline" size="sm">Изменить фото</Button>}
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label className="text-muted-foreground flex items-center gap-2">
                    <Hash className="h-4 w-4" />ID пользователя
                  </Label>
                  <p className="text-sm font-mono bg-muted px-3 py-2 rounded">{user.id}</p>
                </div>
                <div className="space-y-2">
                  <Label className="text-muted-foreground flex items-center gap-2">
                    <Calendar className="h-4 w-4" />Дата регистрации
                  </Label>
                  <p className="text-sm bg-muted px-3 py-2 rounded">{formatDate(user.createdAt)}</p>
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2 pt-4 border-t">
                <div className="space-y-2">
                  <Label htmlFor="name" className="flex items-center gap-2"><User className="h-4 w-4" />Логин / Имя</Label>
                  {isEditing ? (
                    <Input id="name" value={formData.name} onChange={(e) => setFormData({...formData, name: e.target.value})} />
                  ) : (
                    <p className="text-sm px-3 py-2 border rounded">{user.name || 'Не указано'}</p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label className="flex items-center gap-2"><Mail className="h-4 w-4" />Email</Label>
                  <p className="text-sm px-3 py-2 border rounded">{user.email}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      )}

      {activeTab === 'plan' && (
        <motion.div variants={itemVariants} className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><CreditCard className="h-5 w-5" />Мой тариф</CardTitle>
              <CardDescription>Информация о вашей подписке</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between p-4 bg-muted rounded-lg">
                <div>
                  <p className="text-sm text-muted-foreground">Текущий тариф</p>
                  <p className="text-2xl font-bold">{getTariffName(user.plan)}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm text-muted-foreground flex items-center gap-1 justify-end">
                    <Clock className="h-4 w-4" />Действует до
                  </p>
                  <p className="text-lg font-medium">{user.tariffExpiresAt ? new Date(user.tariffExpiresAt).toLocaleDateString("ru-RU") : "—"}</p>
                </div>
              </div>
              <div className="flex flex-col sm:flex-row gap-3">
                <Link to="/tariffs" className="flex-1">
                  <Button className="w-full" variant="default">
                    <CreditCard className="h-4 w-4 mr-2" />Сменить тариф
                  </Button>
                </Link>
                <Button className="flex-1" variant="outline">Продлить тариф</Button>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      )}

      {activeTab === 'balance' && (
        <motion.div variants={itemVariants} className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Zap className="h-5 w-5" />Баланс токенов</CardTitle>
              <CardDescription>Управление балансом</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between p-6 bg-gradient-to-r from-purple-500/10 to-indigo-500/10 rounded-lg border">
                <div>
                  <p className="text-sm text-muted-foreground">Текущий баланс</p>
                  <p className="text-4xl font-bold">{user.credits?.toLocaleString() || 0}</p>
                  <p className="text-sm text-muted-foreground">токенов</p>
                </div>
                <Button size="lg" onClick={() => setShowPaymentModal(true)}><Plus className="h-4 w-4 mr-2" />Пополнить</Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><History className="h-5 w-5" />История операций</CardTitle>
            </CardHeader>
            <CardContent>
              {loadingHistory ? (
                <p className="text-center text-muted-foreground py-4">Загрузка...</p>
              ) : usageHistory.length === 0 ? (
                <p className="text-center text-muted-foreground py-4">История пуста</p>
              ) : (
                <div className="space-y-3">
                  {usageHistory.map((item) => (
                    <div key={item.id} className="flex items-center justify-between p-3 border rounded-lg">
                      <div>
                        <p className="text-sm font-medium">{getActionName(item.action, item.metadata)}</p>
                        <p className="text-xs text-muted-foreground">{formatDateTime(item.createdAt)}</p>
                      </div>
                      <p className="text-sm font-medium text-orange-500">-{item.creditsUsed} токенов</p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><CreditCard className="h-5 w-5" />История платежей</CardTitle>
            </CardHeader>
            <CardContent>
              {paymentHistory.length === 0 ? (
                <p className="text-center text-muted-foreground py-4">Платежей пока нет</p>
              ) : (
                <div className="space-y-3">
                  {paymentHistory.map((item) => (
                    <div key={item.id} className="flex items-center justify-between p-3 border rounded-lg">
                      <div>
                        <p className="text-sm font-medium">{item.description || "Платёж"}</p>
                        <p className="text-xs text-muted-foreground">{new Date(item.createdAt).toLocaleString("ru-RU")}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-medium text-green-500">+{item.amount} ₽</p>
                        <p className="text-xs text-muted-foreground">{item.status === "succeeded" ? "Успешно" : item.status === "pending" ? "В обработке" : item.status}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* Payment Modal */}
      {showPaymentModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <Card className="w-full max-w-md mx-4">
            <CardHeader>
              <CardTitle>Пополнение баланса</CardTitle>
              <CardDescription>Выберите сумму пополнения</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-3 gap-2">
                {[500, 1000, 2000, 3000, 5000].map((sum) => (
                  <Button key={sum} variant={paymentAmount === sum ? "default" : "outline"} onClick={() => setPaymentAmount(sum)}>{sum} ₽</Button>
                ))}
              </div>
              <div className="flex gap-2">
                <Button className="flex-1" onClick={handlePayment} disabled={paymentLoading}>
                  {paymentLoading ? "Загрузка..." : "Оплатить"}
                </Button>
                <Button variant="outline" onClick={() => setShowPaymentModal(false)}>Отмена</Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </motion.div>
  );
}
