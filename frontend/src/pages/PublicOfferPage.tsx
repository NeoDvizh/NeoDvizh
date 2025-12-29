import { Link } from 'react-router-dom';

export default function PublicOfferPage() {
  return (
    <div className="min-h-screen bg-gray-900 text-white py-12 px-4">
      <div className="max-w-4xl mx-auto">
        <Link to="/" className="text-blue-400 hover:underline mb-8 inline-block">← На главную</Link>
        
        <h1 className="text-4xl font-bold mb-4">Публичная оферта</h1>
        <p className="text-gray-400 mb-8">Дата обновления: 22 декабря 2025 г.</p>

        <div className="space-y-8 text-gray-300">
          <p>Индивидуальный предприниматель Катков Роман Бергович, ОГРНИП 324080000010100, ИНН 632300603432 (далее — «Исполнитель»), публикует настоящую публичную оферту на заключение договора об оказании услуг.</p>

          <section>
            <h2 className="text-2xl font-semibold text-white mb-3">1. Общие положения</h2>
            <p>1.1. Настоящее предложение адресовано любому физическому или юридическому лицу (далее — «Заказчик») и представляет собой официальное приглашение к заключению договора. Оплата услуг является полным и безоговорочным принятием (акцептом) условий настоящего договора.</p>
            <p className="mt-2">1.2. Акцепт оферты посредством оплаты означает заключение договора между Заказчиком и Исполнителем в соответствии с Гражданским кодексом Российской Федерации.</p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-white mb-3">2. Термины и определения</h2>
            <p><strong>Услуги</strong> — предоставление доступа к сервису Moy-AI.ru, включающему возможность генерации контента с помощью моделей искусственного интеллекта.</p>
            <p className="mt-2"><strong>Платформа</strong> — веб-сайт https://moy-ai.ru/</p>
            <p className="mt-2"><strong>Токены</strong> — внутренняя валюта сервиса для расчётов за использование функционала.</p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-white mb-3">3. Предмет договора</h2>
            <p>3.1. Исполнитель предоставляет Заказчику доступ к следующим возможностям:</p>
            <ul className="list-disc ml-6 mt-2">
              <li>Генерация изображений с помощью ИИ</li>
              <li>Генерация видео с помощью ИИ</li>
              <li>Иные функции, доступные на Платформе</li>
            </ul>
            <p className="mt-2">3.2. Заказчик вправе использовать созданные материалы в личных и коммерческих целях при соблюдении законодательства РФ.</p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-white mb-3">4. Стоимость и порядок оплаты</h2>
            <p>4.1. Актуальные тарифы указаны на странице <Link to="/tariffs" className="text-blue-400 hover:underline">Тарифы</Link>.</p>
            <p className="mt-2">4.2. Оплата осуществляется единовременно за выбранный период.</p>
            <p className="mt-2">4.3. После оплаты Заказчику начисляются токены согласно выбранному тарифу.</p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-white mb-3">5. Условия возврата средств</h2>
            <p>5.1. Возврат возможен только при первичном приобретении подписки, если Заказчик не начал пользоваться Услугами.</p>
            <p className="mt-2">5.2. Для запроса возврата: Telegram <a href="https://t.me/moy_ai_ru" className="text-blue-400 hover:underline">@moy_ai_ru</a> или Email <a href="mailto:info@moy-ai.ru" className="text-blue-400 hover:underline">info@moy-ai.ru</a></p>
            <p className="mt-2">5.3. Заявка рассматривается в течение 14 рабочих дней.</p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-white mb-3">6. Ответственность сторон</h2>
            <p>6.1. Стороны несут ответственность в соответствии с законодательством РФ.</p>
            <p className="mt-2">6.2. Заказчик несёт ответственность за использование созданных материалов.</p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-white mb-3">7. Интеллектуальная собственность</h2>
            <p>7.1. Права на созданный Заказчиком контент принадлежат Заказчику.</p>
            <p className="mt-2">7.2. Права на Платформу принадлежат Исполнителю.</p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-white mb-3">8. Конфиденциальность</h2>
            <p>Обработка персональных данных осуществляется в соответствии с <Link to="/privacy-policy" className="text-blue-400 hover:underline">Политикой конфиденциальности</Link>.</p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-white mb-3">9. Разрешение споров</h2>
            <p>Споры решаются путём переговоров. При недостижении согласия — в судебном порядке по законодательству РФ.</p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-white mb-3">10. Реквизиты Исполнителя</h2>
            <p><strong>ИП Катков Роман Бергович</strong></p>
            <p>ИНН: 632300603432</p>
            <p>ОГРНИП: 324080000010100</p>
            <p>Email: <a href="mailto:info@moy-ai.ru" className="text-blue-400 hover:underline">info@moy-ai.ru</a></p>
            <p>Telegram: <a href="https://t.me/moy_ai_ru" className="text-blue-400 hover:underline">@moy_ai_ru</a></p>
          </section>
        </div>
      </div>
    </div>
  );
}
