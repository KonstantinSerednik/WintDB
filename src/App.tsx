import { useGraphStore } from './stores/graphStore';
import Sidebar from './components/Sidebar';
import DbBrowser from './components/DbBrowser';
import { Schema, Database, Network } from 'lucide-react';

// Если у тебя используется кастомный холст на ReactFlow, импортируй его здесь.
// Например, если он называется DatabaseCanvas:
// import DatabaseCanvas from './components/DatabaseCanvas';

export default function App() {
  const { activeTab, setActiveTab } = useGraphStore();

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-gray-950 text-gray-100 font-sans">
      {/* Левая панель: Навигатор */}
      <div className="w-64 shrink-0 bg-gray-900 border-r border-gray-800">
        <Sidebar />
      </div>

      {/* Основная рабочая область */}
      <div className="flex-1 flex flex-col overflow-hidden">
        
        {/* Верхний хэдер переключения режимов */}
        <header className="h-14 bg-gray-900 border-b border-gray-800 flex items-center justify-between px-6 shrink-0 select-none">
          <div className="flex items-center gap-6">
            <button
              onClick={() => setActiveTab('canvas')}
              className={`flex items-center gap-2 pb-4 pt-4 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
                activeTab === 'canvas'
                  ? 'border-blue-500 text-blue-400'
                  : 'border-transparent text-gray-400 hover:text-gray-200'
              }`}
            >
              <Network size={16} />
              ER-Диаграмма Схемы
            </button>

            <button
              onClick={() => setActiveTab('browser')}
              className={`flex items-center gap-2 pb-4 pt-4 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
                activeTab === 'browser'
                  ? 'border-blue-500 text-blue-400'
                  : 'border-transparent text-gray-400 hover:text-gray-200'
              }`}
            >
              <Database size={16} />
              Просмотр Данных и SQL
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs text-gray-500 font-mono bg-gray-950/60 px-3 py-1.5 rounded-md border border-gray-800/60">
            <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block animate-pulse"></span>
            v1.0.0 Stable
          </div>
        </header>

        {/* Контент активной вкладки */}
        <main className="flex-1 overflow-hidden relative bg-gray-950">
          {activeTab === 'canvas' ? (
            <div className="w-full h-full flex items-center justify-center text-gray-500 bg-gray-950">
              {/* Вместо этого заглушечного блока вставь свой компонент холста: <DatabaseCanvas /> */}
              <div className="text-center p-6 border-2 border-dashed border-gray-800 rounded-xl max-w-sm">
                <Network size={40} className="mx-auto mb-3 text-gray-700" />
                <p className="text-sm font-medium text-gray-400">Интерактивный холст ER-модели</p>
                <p className="text-xs text-gray-600 mt-1">
                  Импортируйте SQL-скрипт или откройте физический файл SQLite в сайдбаре, чтобы увидеть таблицы.
                </p>
              </div>
            </div>
          ) : (
            <DbBrowser />
          )}
        </main>
      </div>
    </div>
  );
}