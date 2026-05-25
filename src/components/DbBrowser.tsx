import { useState, useEffect } from 'react';
import { useGraphStore } from '@/stores/graphStore';
import { Table as TableIcon, Play, AlertCircle, CheckCircle } from 'lucide-react';

export default function DbBrowser() {
  const { tables, activeBrowserTableId, setActiveBrowserTableId } = useGraphStore();
  const [customQuery, setCustomQuery] = useState('');
  const [rows, setRows] = useState<any[]>([]);
  const [columns, setColumns] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const activeTable = tables.find(t => t.id === activeBrowserTableId) || tables[0];

  // При переключении таблицы автоматически обновляем дефолтный SELECT-запрос и выполняем его
  useEffect(() => {
    if (activeTable) {
      const defaultSql = `SELECT * FROM ${activeTable.name} LIMIT 50;`;
      setCustomQuery(defaultSql);
      runQuery(defaultSql);
    }
  }, [activeBrowserTableId, activeTable]);

  const runQuery = async (sqlToRun: string) => {
    if (!sqlToRun.trim()) return;
    setError(null);
    setSuccessMessage(null);

    if (!window.electronAPI) {
      setError('Нативный IPC-мост недоступен. Запустите приложение через Electron App.');
      return;
    }

    try {
      const result = await window.electronAPI.executeQuery(sqlToRun);

      if (!result.success) {
        setError(result.error || 'Неизвестная ошибка при выполнении SQL-запроса');
        setRows([]);
        setColumns([]);
      } else {
        if (Array.isArray(result.data)) {
          // Если вернулся массив строк (результат SELECT)
          setRows(result.data);
          if (result.data.length > 0) {
            setColumns(Object.keys(result.data[0]));
          } else if (activeTable) {
            setColumns(activeTable.columns.map(c => c.name));
          }
        } else {
          // Если это была DDL или мутирующая команда (INSERT, UPDATE, ALTER)
          setSuccessMessage(`Запрос успешно выполнен! Изменено строк: ${result.data?.affectedRows || 0}`);
          setRows([]);
          setColumns([]);
          // Если была изменена структура — в идеале надо бы обновить схему, но пока просто даем отчет
        }
      }
    } catch (err: any) {
      setError(`Критический сбой: ${err.message}`);
    }
  };

  if (tables.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-gray-500 bg-gray-900 p-8">
        <AlertCircle size={48} className="mb-2 text-gray-600" />
        <p className="text-sm">Нет подключенной базы данных или таблиц.</p>
        <p className="text-xs text-gray-600 mt-1">Откройте файл .sqlite или импортируйте SQL-структуру в меню слева.</p>
      </div>
    );
  }

  return (
    <div className="flex h-full bg-gray-900 text-gray-100 font-sans">
      {/* Список таблиц */}
      <div className="w-56 bg-gray-800 border-r border-gray-700 p-3 flex flex-col gap-1">
        <h3 className="text-xs font-semibold uppercase text-gray-500 tracking-wider px-2 mb-2">Таблицы файла</h3>
        {tables.map((t) => (
          <button
            key={t.id}
            onClick={() => setActiveBrowserTableId(t.id)}
            className={`w-full flex items-center p-2 rounded-lg text-sm font-medium transition-colors ${
              activeTable?.id === t.id ? 'bg-blue-600 text-white' : 'hover:bg-gray-700 text-gray-300'
            }`}
          >
            <TableIcon size={16} className="mr-2 opacity-70" />
            <span className="truncate">{t.name}</span>
          </button>
        ))}
      </div>

      {/* Панель консоли и вывод результатов */}
      <div className="flex-1 flex flex-col overflow-hidden">
        <div className="p-4 border-b border-gray-700 bg-gray-800 space-y-3">
          <div className="flex justify-between items-center">
            <label className="text-xs font-semibold uppercase text-gray-400 font-mono">
              Живая SQL консоль SQLite
            </label>
            <button 
              onClick={() => runQuery(customQuery)}
              className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors shadow"
            >
              <Play size={12} />
              Выполнить запрос
            </button>
          </div>
          <textarea
            value={customQuery}
            onChange={(e) => setCustomQuery(e.target.value)}
            className="w-full h-20 bg-gray-900 border border-gray-700 rounded-lg p-2.5 text-xs font-mono focus:outline-none focus:border-blue-500 resize-none text-emerald-400"
          />
          
          {error && (
            <div className="flex items-center gap-2 text-xs bg-red-500/10 border border-red-500/20 text-red-400 p-2 rounded-lg">
              <AlertCircle size={14} className="shrink-0" />
              <span className="font-mono">{error}</span>
            </div>
          )}

          {successMessage && (
            <div className="flex items-center gap-2 text-xs bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 p-2 rounded-lg">
              <CheckCircle size={14} className="shrink-0" />
              <span>{successMessage}</span>
            </div>
          )}
        </div>

        {/* Сетка данных */}
        <div className="flex-1 overflow-auto p-4 bg-gray-950/40">
          <div className="border border-gray-700 rounded-xl overflow-hidden bg-gray-800 shadow-xl">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-gray-700/60 border-b border-gray-700 text-gray-300 font-mono text-xs">
                  {columns.map((col, idx) => (
                    <th key={idx} className="p-3 font-semibold border-r border-gray-700 last:border-0">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-700 font-mono text-xs text-gray-300">
                {rows.length > 0 ? (
                  rows.map((row, rIdx) => (
                    <tr key={rIdx} className="hover:bg-gray-700/30 transition-colors">
                      {columns.map((col, cIdx) => (
                        <td key={cIdx} className="p-3 border-r border-gray-700 last:border-0">
                          {row[col] !== null && row[col] !== undefined ? String(row[col]) : <span className="text-gray-600 italic">NULL</span>}
                        </td>
                      ))}
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={columns.length || 1} className="p-8 text-center text-gray-500 italic">
                      {!error && !successMessage ? 'Таблица пуста или запрос не вернул строк' : 'Нет данных для отображения'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}