import { Link } from 'react-router-dom';

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-gray-900 text-white py-12 px-4">
      <div className="max-w-4xl mx-auto">
        <Link to="/" className="text-blue-400 hover:underline mb-8 inline-block">← На главную</Link>
        
        <h1 className="text-4xl font-bold mb-6">Политика конфиденциальности</h1>
        <p className="text-gray-400 mb-8">Дата обновления: 22 декабря 2025 г.</p>

        <section className="space-y-6 text-gray-300">
          <div>
            <h2 className="text-2xl font-semibold text-white mb-3">1. Общие положения</h2>
            <p>1.1. Настоящая Политика конфиденциальности определяет порядок обработки и защиты персональных данных пользователей сервиса Moy-AI.ru.</p>
            <p className="mt-2">1.2. Используя Сервис, вы соглашаетесь с условиями настоящей Политики.</p>
          </div>

          <div>
            <h2 className="text-2xl font-semibold text-white mb-3">2. Какие данные мы собираем</h2>
            <p>2.1. При регистрации и использовании Сервиса мы можем собирать:</p>
            <ul className="list-disc ml-6 mt-2">
              <li>Адрес электронной почты</li>
              <li>Имя пользователя (никнейм)</li>
              <li>Данные об использовании Сервиса</li>
              <li>Технические данные (IP-адрес, тип браузера, устройство)</li>
            </ul>
            <p className="mt-2">2.2. Мы не собираем и не храним данные платёжных карт.</p>
          </div>

          <div>
            <h2 className="text-2xl font-semibold text-white mb-3">3. Цели обработки данных</h2>
            <p>Мы используем ваши данные для:</p>
            <ul className="list-disc ml-6 mt-2">
              <li>Предоставления доступа к функциям Сервиса</li>
              <li>Обработки платежей и управления подписками</li>
              <li>Улучшения качества Сервиса</li>
              <li>Связи с вами по вопросам использования</li>
              <li>Обеспечения безопасности</li>
            </ul>
          </div>

          <div>
            <h2 className="text-2xl font-semibold text-white mb-3">4. Защита данных</h2>
            <p>Мы применяем современные технические и организационные меры для защиты ваших персональных данных.</p>
          </div>

          <div>
            <h2 className="text-2xl font-semibold text-white mb-3">5. Передача данных третьим лицам</h2>
            <p>Мы не продаём ваши данные. Передача возможна только для предоставления услуг (платёжные системы) или по требованию законодательства.</p>
          </div>

          <div>
            <h2 className="text-2xl font-semibold text-white mb-3">6. Ваши права</h2>
            <ul className="list-disc ml-6">
              <li>Запросить информацию о ваших данных</li>
              <li>Потребовать исправления или удаления данных</li>
              <li>Отозвать согласие на обработку</li>
            </ul>
          </div>

          <div>
            <h2 className="text-2xl font-semibold text-white mb-3">7. Контактная информация</h2>
            <p>Email: <a href="mailto:info@moy-ai.ru" className="text-blue-400 hover:underline">info@moy-ai.ru</a></p>
            <p>Telegram: <a href="https://t.me/moy_ai_ru" className="text-blue-400 hover:underline">@moy_ai_ru</a></p>
          </div>
        </section>
      </div>
    </div>
  );
}
