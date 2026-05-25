import { useState } from 'react';
import { Database, Table, Key, FolderOpen, Save, FileSearch } from 'lucide-react';
import { useGraphStore } from '../stores/graphStore';
import ImportSQLModal from './ImportSQLModal';

export default function Sidebar() {
  const { tables, relations, loadSchema } = useGraphStore();
  const [isImportOpen, setIsImportOpen] = useState(false);

  // 1. Открытие физического файла .sqlite / .db через Electron IPC мост
  const handleOpenLocalDatabase = async () => {
    if (!window.electronAPI) {
      alert('Эта функция доступна только внутри десктопного приложения Electron.');
      return;
    }

    try {
      const result = await window.electronAPI.connectAndFetchSchema();
      
      if (result && result.success) {
        // Загружаем полученную структуру таблиц в Zustand стор
        loadSchema(result.schema);
        alert(`База данных "${result.fileName}" успешно подключена и визуализирована!`);
      } else if (result && result.error) {
        alert(`Ошибка при чтении базы данных: ${result.error}`);
      }
    } catch (err: any) {
      alert(`Критический сбой IPC при вызове проводника: ${err.message}`);
    }
  };

  // 2. Генерация DDL скрипта на основе таблиц на холсте
  const handleExportSQL = () => {
    if (!tables || tables.length === 0) return;
    
    try {
      const sqlScript = tables.map(t => {
        const colDefs = t.columns.map(c => {
          let def = `  ${c.name} ${c.type}`;
          if (c.isPrimaryKey) def += ' PRIMARY KEY';
          if (!c.nullable) def += ' NOT NULL';
          if (c.isUnique) def += ' UNIQUE';
          return def;
        }).join(',\n');
        return `CREATE TABLE ${t.name} (\n${colDefs}\n);`;
      }).join('\n\n');

      const blob = new Blob([sqlScript], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'wintdb_schema.sql';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      alert('Не удалось экспортировать SQL-скрипт.');
    }
  };

  return (
    <div className="p-4 flex flex-col h-full justify-between bg-gray-800 text-gray-100 select-none">
      <div>
        {/* Заголовок */}
        <h2 className="text-lg font-semibold mb-6 flex items-center border-b border-gray-700 pb-3">
          <Database className="mr-2 text-blue-500" size={20} />
          WintDB Navigator
        </h2>
        
        {/* Информационные плашки */}
        <div className="space-y-2">
          <div className="w-full flex items-center justify-between p-2 rounded bg-gray-700/30 text-sm text-gray-300 border border-gray-700/50">
            <span className="flex items-center">
              <Table className="mr-2 text-blue-400" size={16} />
              Таблицы в схеме
            </span>
            <span className="bg-gray-700 px-2 py-0.5 rounded text-xs font-mono font-bold text-gray-300">
              {tables?.length || 0}
            </span>
          </div>

          <div className="w-full flex items-center justify-between p-2 rounded bg-gray-700/30 text-sm text-gray-300 border border-gray-700/50">
            <span className="flex items-center">
              <Key className="mr-2 text-yellow-500" size={16} />
              Активные связи
            </span>
            <span className="bg-gray-700 px-2 py-0.5 rounded text-xs font-mono font-bold text-gray-300">
              {relations?.length || 0}
            </span>
          </div>

          <div className="h-px bg-gray-700 my-4"></div>

          {/* Кнопка: Открыть файл SQLite */}
          <button 
            onClick={handleOpenLocalDatabase}
            className="w-full flex items-center p-2.5 rounded hover:bg-gray-700 text-sm text-gray-200 font-medium transition-colors border border-transparent hover:border-gray-600"
          >
            <FileSearch className="mr-2 text-yellow-500" size={18} />
            Открыть файл SQLite
          </button>

          {/* Кнопка: Импорт DDL */}
          <button 
            onClick={() => setIsImportOpen(true)}
            className="w-full flex items-center p-2.5 rounded hover:bg-gray-700 text-sm text-gray-200 font-medium transition-colors border border-transparent hover:border-gray-600"
          >
            <FolderOpen className="mr-2 text-emerald-400" size={18} />
            Импорт SQL Скрипта
          </button>

          {/* Кнопка: Экспорт DDL */}
          <button 
            onClick={handleExportSQL}
            disabled={!tables || tables.length === 0}
            className={`w-full flex items-center p-2.5 rounded text-sm font-medium transition-all border ${
              !tables || tables.length === 0 
                ? 'bg-gray-800 text-gray-500 border-gray-700 cursor-not-allowed' 
                : 'bg-blue-600/10 hover:bg-blue-600/20 border-blue-500/30 text-blue-400'
            }`}
          >
            <Save className="mr-2" size={18} />
            Экспорт DDL (.sql)
          </button>
        </div>
      </div>

      {/* Системный статус внизу */}
      <div className="mt-auto pt-4 border-t border-gray-700">
        <h3 className="text-xs font-semibold mb-2 text-gray-500 uppercase tracking-wider">
          Статус Системы
        </h3>
        <div className="text-xs text-gray-400 space-y-1 font-mono bg-gray-900/50 p-2 rounded border border-gray-700/30">
          <div className="flex justify-between">
            <span>Инициализировано:</span>
            <span className="text-emerald-400">OK</span>
          </div>
          <div className="flex justify-between">
            <span>Режим окружения:</span>
            <span className="text-blue-400">Electron App</span>
          </div>
        </div>
      </div>

      {/* Модалка импорта */}
      {isImportOpen && (
        <ImportSQLModal onClose={() => setIsImportOpen(false)} />
      )}
    </div>
  );
}