import { useEffect } from 'react';
import { useGraphStore } from './stores/graphStore';
import Sidebar from './components/Sidebar';
import DbBrowser from './components/DbBrowser';
import Canvas from './components/Canvas';
import { Database, Network } from 'lucide-react';
import { ReactFlowProvider } from '@reactflow/core';
import Toolbar from './components/Toolbar';

export default function App() {
  const { activeTab, setActiveTab, undo, redo } = useGraphStore();

  // Глобальные горячие клавиши Undo/Redo
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && !e.altKey && !e.metaKey) {
        if (e.key === 'z' || e.key === 'я') {
          e.preventDefault();
          if (e.shiftKey) {
            redo();
          } else {
            undo();
          }
        } else if (e.key === 'y' || e.key === 'н') {
          e.preventDefault();
          redo();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [undo, redo]);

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

        {/* Область с тулбаром и контентом (обёрнута в ReactFlowProvider) */}
        <ReactFlowProvider>
          <div className="flex-1 flex flex-col overflow-hidden">
            <Toolbar />
            <main className="flex-1 overflow-hidden relative bg-gray-950">
              {activeTab === 'canvas' ? <Canvas /> : <DbBrowser />}
            </main>
          </div>
        </ReactFlowProvider>
      </div>
    </div>
  );
}