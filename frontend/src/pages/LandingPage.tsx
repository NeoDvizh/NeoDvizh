import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { 
  Play, 
  Sparkles, 
  Zap, 
  Film, 
  Maximize2, 
  Eraser, 
  ArrowRight, 
  Check,
  Star,
  ChevronRight
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuthStore } from '@/stores/auth';
import { NeonOrbs } from '@/components/ui/neon-orbs';
import RadialOrbitalTimeline, { type TimelineItem } from '@/components/ui/radial-orbital-timeline';

// Timeline data for RadialOrbitalTimeline
const toolsTimelineData: TimelineItem[] = [
  {
    id: 1,
    title: 'Veo 3.1 — Видео со звуком',
    date: 'Google DeepMind',
    content: 'Нейросеть от Google. Создаёт реалистичное видео с автоматическим звуком и музыкой. Поддержка изображений как основы.',
    category: 'Генерация',
    icon: Sparkles,
    relatedIds: [2, 3],
    status: 'completed' as const,
    energy: 100,
  },
  {
    id: 2,
    title: 'Sora 2 — Кино-качество',
    date: 'OpenAI',
    content: 'Флагман от создателей ChatGPT. Кинематографичное видео до 20 секунд в Full HD. Лучшее понимание физики.',
    category: 'Генерация',
    icon: Film,
    relatedIds: [1, 5],
    status: 'completed' as const,
    energy: 95,
  },
  {
    id: 3,
    title: 'Runway Gen-3 — Быстрое видео',
    date: 'Runway ML',
    content: 'Самая быстрая генерация — результат за минуты. До 10 секунд в 1080p. Идеально для экспериментов.',
    category: 'Генерация',
    icon: Zap,
    relatedIds: [1, 4],
    status: 'completed' as const,
    energy: 90,
  },
  {
    id: 4,
    title: 'Grok — Креативное видео',
    date: 'xAI (Илон Маск)',
    content: 'Нейросеть от xAI. Три режима: обычный, весёлый и без цензуры. Анимация изображений и текст в видео.',
    category: 'Генерация',
    icon: Maximize2,
    relatedIds: [3, 5],
    status: 'completed' as const,
    energy: 85,
  },
  {
    id: 5,
    title: 'Удаление водяных знаков',
    date: 'Встроенный инструмент',
    content: 'Автоматическое удаление водяных знаков Sora и других сервисов. Один клик — чистое видео.',
    category: 'Обработка',
    icon: Eraser,
    relatedIds: [2, 6],
    status: 'completed' as const,
    energy: 75,
  },
  {
    id: 6,
    title: 'Раскадровка (Storyboard)',
    date: 'Режиссёрский режим',
    content: 'Загрузите до 10 изображений — получите связное видео. Каждый кадр станет сценой с плавными переходами.',
    category: 'Творчество',
    icon: Play,
    relatedIds: [1, 2],
    status: 'completed' as const,
    energy: 60,
  },
];

const plans = [
  {
    name: "Старт",
    price: "350",
    yearPrice: "3 840",
    tokens: "1 000",
    yearTokens: "12 500",
    features: ["1 000 токенов/мес", "Все AI модели", "Стандартная очередь"],
    popular: false,
    description: "Для знакомства с сервисом",
  },
  {
    name: "Базовый",
    price: "850",
    yearPrice: "9 300",
    tokens: "2 500",
    yearTokens: "32 000",
    features: ["2 500 токенов/мес", "Все AI модели", "Приоритетная очередь"],
    popular: false,
    description: "Для регулярного использования",
  },
  {
    name: "Продвинутый",
    price: "1 980",
    yearPrice: "21 600",
    tokens: "6 000",
    yearTokens: "75 000",
    features: ["6 000 токенов/мес", "Все AI модели", "Высокий приоритет", "Email поддержка"],
    popular: true,
    description: "Для активных создателей",
  },
  {
    name: "Элитный",
    price: "6 400",
    yearPrice: "67 200",
    tokens: "20 000",
    yearTokens: "250 000",
    features: ["20 000 токенов/мес", "Все AI модели", "Максимальный приоритет", "Telegram поддержка", "Персональный менеджер"],
    popular: false,
    description: "Для профессионалов и команд",
  },
];

export function LandingPage() {
  const [mounted, setMounted] = useState(false);
  const { isAuthenticated, user } = useAuthStore();

  useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#050a18] transition-colors duration-500 overflow-x-hidden">
      {/* Hero Section */}
      <section className="relative min-h-screen flex items-center justify-center px-4 py-20">
        <NeonOrbs />
        
        {/* Header */}
        <header className="absolute top-0 left-0 right-0 z-20 px-4 py-4 sm:py-6">
          <div className="max-w-7xl mx-auto flex items-center justify-between">
            <Link to="/">
            <span className="text-xl sm:text-2xl font-bold bg-gradient-to-r from-purple-600 to-indigo-600 bg-clip-text text-transparent">
              MoyAI
            </span>
            </Link>
            <nav className="hidden md:flex items-center gap-6 mr-4">
              <a href="#tools" className="text-sm text-gray-600 dark:text-gray-300 hover:text-primary transition-colors">Инструменты</a>
              <a href="#pricing" className="text-sm text-gray-600 dark:text-gray-300 hover:text-primary transition-colors">Тарифы</a>
            </nav>
            <div className="flex items-center gap-2 sm:gap-4">
              {isAuthenticated ? (
                <Link to="/dashboard">
                  <Button size="sm" className="text-xs sm:text-sm">Личный кабинет</Button>
                </Link>
              ) : (
                <>
                  <Link to="/login">
                    <Button variant="ghost" size="sm" className="text-xs sm:text-sm">Войти</Button>
                  </Link>
                  <Link to="/register">
                    <Button size="sm" className="text-xs sm:text-sm">Попробовать</Button>
                  </Link>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Hero Content */}
        <div className="relative z-10 text-center max-w-4xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: mounted ? 1 : 0, y: mounted ? 0 : 20 }}
            transition={{ duration: 0.8, delay: 0.2 }}
          >
            <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/10 text-primary text-xs sm:text-sm font-medium mb-6">
              <Sparkles size={14} />
              AI Видео Генератор
            </span>
          </motion.div>

          <motion.h1
            className="text-4xl sm:text-5xl md:text-7xl font-bold text-indigo-900 dark:text-white mb-6 tracking-tight"
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: mounted ? 1 : 0, y: mounted ? 0 : 30 }}
            transition={{ duration: 0.8, delay: 0.4 }}
          >
            Создавайте видео
            <br />
            <span className="bg-gradient-to-r from-purple-600 to-indigo-600 bg-clip-text text-transparent">
              с помощью AI
            </span>
          </motion.h1>

          <motion.p
            className="text-base sm:text-lg md:text-xl text-indigo-600/70 dark:text-white/60 mb-8 max-w-2xl mx-auto px-4"
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: mounted ? 1 : 0, y: mounted ? 0 : 30 }}
            transition={{ duration: 0.8, delay: 0.6 }}
          >
            Veo 3.1, Sora 2, Runway — все лучшие AI модели в одном месте. 
            Генерируйте профессиональное видео за секунды.
          </motion.p>

          <motion.div
            className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4"
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: mounted ? 1 : 0, y: mounted ? 0 : 30 }}
            transition={{ duration: 0.8, delay: 0.8 }}
          >
            <Link to="/register">
              <Button size="lg" className="w-full sm:w-auto h-12 px-8 text-base gap-2">
                Начать бесплатно
                <ArrowRight size={18} />
              </Button>
            </Link>
            <Link to="/login">
              <Button variant="outline" size="lg" className="w-full sm:w-auto h-12 px-8 text-base">
                Уже есть аккаунт
              </Button>
            </Link>
          </motion.div>

          {/* Stats */}
          <motion.div
            className="flex items-center justify-center gap-6 sm:gap-12 mt-12 pt-8 border-t border-indigo-200/30 dark:border-white/10"
            initial={{ opacity: 0 }}
            animate={{ opacity: mounted ? 1 : 0 }}
            transition={{ duration: 0.8, delay: 1 }}
          >
            <div className="text-center">
              <div className="text-2xl sm:text-3xl font-bold text-indigo-900 dark:text-white">10K+</div>
              <div className="text-xs sm:text-sm text-indigo-600/60 dark:text-white/50">Пользователей</div>
            </div>
            <div className="text-center">
              <div className="text-2xl sm:text-3xl font-bold text-indigo-900 dark:text-white">50K+</div>
              <div className="text-xs sm:text-sm text-indigo-600/60 dark:text-white/50">Видео создано</div>
            </div>
            <div className="text-center">
              <div className="text-2xl sm:text-3xl font-bold text-indigo-900 dark:text-white">4.9</div>
              <div className="text-xs sm:text-sm text-indigo-600/60 dark:text-white/50 flex items-center gap-1">
                <Star size={12} className="fill-amber-400 text-amber-400" />
                Рейтинг
              </div>
            </div>
          </motion.div>
        </div>

        {/* Scroll indicator */}
        <motion.div
          className="absolute bottom-8 left-1/2 -translate-x-1/2"
          initial={{ opacity: 0 }}
          animate={{ opacity: mounted ? 1 : 0 }}
          transition={{ duration: 0.8, delay: 1.2 }}
        >
          <div className="flex flex-col items-center gap-2 text-indigo-600/40 dark:text-white/30">
            <span className="text-xs">Прокрутите вниз</span>
            <ChevronRight size={20} className="rotate-90 animate-bounce" />
          </div>
        </motion.div>
      </section>

      {/* Features Section - Radial Orbital Timeline */}
      <section id="tools" className="py-16 sm:py-24 px-4 bg-white dark:bg-[#080f1f]">
        <div className="max-w-6xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="text-center mb-8 sm:mb-12"
          >
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold text-gray-900 dark:text-white mb-4">
              Все инструменты для создания видео
            </h2>
            <p className="text-base sm:text-lg text-gray-600 dark:text-gray-400 max-w-2xl mx-auto mb-4">
              От генерации до постобработки — всё в одном приложении
            </p>
            <p className="text-sm text-gray-500 dark:text-gray-500">
              Нажмите на орбиту, чтобы узнать больше
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8, delay: 0.2 }}
          >
            <RadialOrbitalTimeline 
              timelineData={toolsTimelineData} 
              className="mx-auto shadow-2xl shadow-purple-500/10"
            />
          </motion.div>
        </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="py-16 sm:py-24 px-4 bg-slate-50 dark:bg-[#050a18]">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-12 sm:mb-16">
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold text-gray-900 dark:text-white mb-4">
              Тарифы и цены
            </h2>
            <p className="text-base sm:text-lg text-gray-600 dark:text-gray-400">
              Выберите подходящий план — от пробного до профессионального
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6">
            {plans.map((plan, index) => (
              <motion.div
                key={plan.name}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: index * 0.1 }}
                className={`relative p-6 sm:p-8 rounded-2xl border ${
                  plan.popular
                    ? 'border-primary bg-primary/5 dark:bg-primary/10 scale-105'
                    : 'border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900/50'
                }`}
              >
                {plan.popular && (
                  <span className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-primary text-primary-foreground text-xs font-medium">
                    Популярный
                  </span>
                )}
                <div className="text-center mb-6">
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-1">
                    {plan.name}
                  </h3>
                  <p className="text-xs text-gray-500 dark:text-gray-500 mb-2">
                    {plan.description}
                  </p>
                  <div className="flex items-baseline justify-center gap-1">
                    <span className="text-3xl sm:text-4xl font-bold text-gray-900 dark:text-white">
                      {plan.price}
                    </span>
                    <span className="text-gray-500 dark:text-gray-400">₽/мес</span>
                  </div>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                    {plan.tokens} токенов
                  </p>
                </div>
                <ul className="space-y-3 mb-6">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
                      <Check size={16} className="text-green-500 flex-shrink-0" />
                      {feature}
                    </li>
                  ))}
                </ul>
                <Link to="/register">
                  <Button
                    className="w-full"
                    variant={plan.popular ? 'default' : 'outline'}
                  >
                    Выбрать «{plan.name}»
                  </Button>
                </Link>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-16 sm:py-24 px-4 bg-gradient-to-br from-purple-600 to-indigo-600">
        <div className="max-w-3xl mx-auto text-center">
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold text-white mb-4">
            Готовы создавать AI видео?
          </h2>
          <p className="text-base sm:text-lg text-white/80 mb-8">
            Присоединяйтесь к тысячам создателей контента. Тариф «Турист» — от 490₽/мес
          </p>
          <Link to="/register">
            <Button size="lg" variant="secondary" className="h-12 px-8 text-base gap-2">
              Начать создавать
              <ArrowRight size={18} />
            </Button>
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 px-4 bg-white dark:bg-[#080f1f] border-t border-gray-200 dark:border-gray-800">
        <div className="max-w-6xl mx-auto">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            <span className="text-lg font-bold bg-gradient-to-r from-purple-600 to-indigo-600 bg-clip-text text-transparent">
              MoyAI
            </span>
            <nav className="flex flex-wrap items-center justify-center gap-4 md:gap-6 text-sm">
              <a href="/tariffs" className="text-gray-600 dark:text-gray-400 hover:text-purple-600 dark:hover:text-purple-400 transition-colors">Тарифы</a>
              <a href="/company" className="text-gray-600 dark:text-gray-400 hover:text-purple-600 dark:hover:text-purple-400 transition-colors">Реквизиты</a>
              <a href="/privacy-policy" className="text-gray-600 dark:text-gray-400 hover:text-purple-600 dark:hover:text-purple-400 transition-colors">Политика конфиденциальности</a>
              <a href="/public-offer" className="text-gray-600 dark:text-gray-400 hover:text-purple-600 dark:hover:text-purple-400 transition-colors">Публичная оферта</a>
            </nav>
          </div>
          <p className="text-center text-sm text-gray-500 dark:text-gray-400 mt-6">
            © 2025 MoyAI. Все права защищены.
          </p>
        </div>
      </footer>
    </div>
  );
}
