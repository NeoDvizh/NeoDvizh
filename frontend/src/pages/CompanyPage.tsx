import { Link } from 'react-router-dom';

export default function CompanyPage() {
  return (
    <div className="min-h-screen bg-gray-900 text-white py-12 px-4">
      <div className="max-w-4xl mx-auto">
        <Link to="/" className="text-blue-400 hover:underline mb-8 inline-block">← На главную</Link>
        
        <h1 className="text-4xl font-bold mb-8">Реквизиты</h1>

        <div className="space-y-8">
          <section className="bg-gray-800 rounded-lg p-6">
            <h2 className="text-2xl font-semibold mb-4">ИП Катков Роман Бергович</h2>
            <div className="grid md:grid-cols-2 gap-4 text-gray-300">
              <div>
                <p className="text-gray-500 text-sm">ИНН</p>
                <p className="font-mono">632300603432</p>
              </div>
              <div>
                <p className="text-gray-500 text-sm">ОГРНИП</p>
                <p className="font-mono">324080000010100</p>
              </div>
              <div>
                <p className="text-gray-500 text-sm">Телефон</p>
                <p>+7 929 711-11-72</p>
              </div>
              <div>
                <p className="text-gray-500 text-sm">Email</p>
                <a href="mailto:info@moy-ai.ru" className="text-blue-400 hover:underline">info@moy-ai.ru</a>
              </div>
              <div className="md:col-span-2">
                <p className="text-gray-500 text-sm">Адрес</p>
                <p>Респ. Калмыкия, р-н Яшкульский, с. Хар Толга, ул. Б. Адучиева 18, кв. 1</p>
              </div>
            </div>
          </section>

          <section className="bg-gray-800 rounded-lg p-6">
            <h2 className="text-2xl font-semibold mb-4">Банковские реквизиты</h2>
            <div className="grid md:grid-cols-2 gap-4 text-gray-300">
              <div className="md:col-span-2">
                <p className="text-gray-500 text-sm">Банк</p>
                <p>Ставропольское отделение №5230 ПАО Сбербанк</p>
              </div>
              <div>
                <p className="text-gray-500 text-sm">Расчётный счёт</p>
                <p className="font-mono">40802810460300027825</p>
              </div>
              <div>
                <p className="text-gray-500 text-sm">БИК</p>
                <p className="font-mono">040702615</p>
              </div>
              <div>
                <p className="text-gray-500 text-sm">Корр. счёт</p>
                <p className="font-mono">30101810907020000615</p>
              </div>
              <div>
                <p className="text-gray-500 text-sm">ИНН банка</p>
                <p className="font-mono">7707083893</p>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
