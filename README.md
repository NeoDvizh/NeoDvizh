# NashaAI Video Generation Backend

Продакшн-готовый backend для AI-генерации видео на базе **ElysiaJS** с архитектурой **Feature-Sliced Design (FSD)**.

## 🚀 Возможности

- **AI Генерация видео** через KIE AI API (sora-2-text-to-video, sora-2-image-to-video)
- **JWT Аутентификация** с access/refresh токенами
- **Email верификация** и восстановление пароля через Resend
- **Очереди задач** на BullMQ + Redis
- **Хранение файлов** в S3/Cloudflare R2
- **Rate limiting** на пользователя и IP
- **Админ-панель** с аналитикой
- **Система кредитов** и тарифов

## 📁 Структура проекта (FSD)

```
src/
├── app/              # Точка входа, конфигурация сервера
├── routes/           # API маршруты (auth, users, videos, admin, etc.)
├── features/         # Бизнес-логика (auth, video-queue, webhooks)
├── entities/         # Сущности БД (User, VideoTask, Preset, etc.)
├── widgets/          # Составные модули
└── shared/           # Общие утилиты, конфиги, типы
```

## 🛠 Технологии

- **Runtime:** Bun
- **Framework:** ElysiaJS
- **Database:** PostgreSQL + Drizzle ORM
- **Cache/Queue:** Redis + BullMQ
- **Email:** Resend
- **Storage:** S3/Cloudflare R2
- **Testing:** Vitest

## 📦 Установка

```bash
# Установка зависимостей
bun install

# Копирование переменных окружения
cp .env.example .env

# Редактирование .env файла
nano .env

# Миграция базы данных
bun run db:push

# Запуск в режиме разработки
bun run dev

# Запуск воркера очередей
bun run worker
```

## 🐳 Docker

```bash
# Запуск всего стека
docker-compose up -d

# Просмотр логов
docker-compose logs -f api

# Остановка
docker-compose down
```

## 📡 API Endpoints

### Auth
- `POST /auth/register` - Регистрация
- `POST /auth/login` - Вход
- `POST /auth/refresh` - Обновление токенов
- `POST /auth/logout` - Выход
- `POST /auth/verify` - Подтверждение email
- `POST /auth/forgot` - Запрос сброса пароля
- `POST /auth/reset` - Сброс пароля

### Users
- `GET /users/me` - Профиль пользователя
- `PATCH /users/me` - Обновление профиля
- `DELETE /users/me` - Удаление аккаунта
- `GET /user/limits` - Лимиты и кредиты
- `GET /user/usage` - История использования

### Videos
- `POST /videos/create` - Создание видео
- `GET /videos` - Список видео
- `GET /videos/:id` - Детали видео
- `GET /videos/status/:id` - Статус генерации
- `GET /videos/:id/download` - Скачивание
- `POST /videos/:id/cancel` - Отмена
- `DELETE /videos/:id` - Удаление

### Presets
- `GET /presets` - Список шаблонов
- `POST /presets` - Создание шаблона
- `PUT /presets/:id` - Обновление
- `DELETE /presets/:id` - Удаление

### Webhooks
- `POST /webhooks/kie-ai` - Callback от KIE AI

### Admin
- `GET /admin/users` - Список пользователей
- `POST /admin/users/:id/disable` - Блокировка
- `GET /admin/videos` - Все задачи генерации
- `POST /admin/videos/:id/retry` - Повтор задачи

### Analytics
- `GET /analytics/videos` - Статистика генераций
- `GET /analytics/system` - Системная статистика

### Health
- `GET /health/live` - Liveness check
- `GET /health/ready` - Readiness check

## 🔧 Скрипты

```bash
bun run dev        # Разработка с hot reload
bun run start      # Продакшн запуск
bun run worker     # Запуск воркера очередей
bun run test       # Запуск тестов
bun run db:push    # Применение схемы БД
bun run db:studio  # Drizzle Studio
```

## 📝 Переменные окружения

См. `.env.example` для полного списка переменных.

Основные:
- `DATABASE_URL` - PostgreSQL connection string
- `REDIS_URL` - Redis connection string
- `JWT_ACCESS_SECRET` - Секрет для access токенов
- `JWT_REFRESH_SECRET` - Секрет для refresh токенов
- `KIE_AI_API_KEY` - API ключ KIE AI
- `RESEND_API_KEY` - API ключ Resend
- `S3_*` - Настройки S3/R2 хранилища

## 🧪 Тестирование

```bash
# Запуск всех тестов
bun run test

# С покрытием
bun run test:coverage

# Один запуск
bun run test:run
```

## 📄 Лицензия

MIT

---

**NashaAI.ru** - AI Video Generation Platform