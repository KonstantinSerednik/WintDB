import { useState, useEffect, useMemo, useCallback } from 'react';
import { useGraphStore } from '@/stores/graphStore';
import { Table as TableIcon, Play, AlertCircle, CheckCircle, ChevronUp, ChevronDown, ChevronLeft, ChevronRight, Edit2, Save, X, Download, History, Wand2 } from 'lucide-react';
import { getBrowserDb } from '@/utils/browserDb';
import CodeMirror from '@uiw/react-codemirror';
import { sql } from '@codemirror/lang-sql';
import { githubDark } from '@uiw/codemirror-theme-github';
import { format } from 'sql-formatter';

type SortDirection = 'asc' | 'desc' | null;

interface SortConfig {
  column: string;
  direction: SortDirection;
}

interface FilterConfig {
  column: string;
  value: string;
}

interface EditingCell {
  rowIndex: number;
  column: string;
  value: any;
}

interface QueryHistoryItem {
  sql: string;
  timestamp: number;
}

const ROWS_PER_PAGE = 25;
const HISTORY_KEY = 'wintdb_query_history';
const MAX_HISTORY = 20;

function loadHistory(): QueryHistoryItem[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveHistory(history: QueryHistoryItem[]) {
  localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
}

export default function DbBrowser() {
  const { tables, activeBrowserTableId, setActiveBrowserTableId } = useGraphStore();
  const [customQuery, setCustomQuery] = useState('');
  const [rows, setRows] = useState<any[]>([]);
  const [columns, setColumns] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [queryHistory, setQueryHistory] = useState<QueryHistoryItem[]>(loadHistory);
  const [showHistory, setShowHistory] = useState(false);
  
  // Sorting state
  const [sortConfig, setSortConfig] = useState<SortConfig>({ column: '', direction: null });
  
  // Filtering state
  const [filters, setFilters] = useState<FilterConfig[]>([]);
  const [filterColumn, setFilterColumn] = useState('');
  const [filterValue, setFilterValue] = useState('');
  
  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  
  // Inline editing state
  const [editingCell, setEditingCell] = useState<EditingCell | null>(null);
  const [editValue, setEditValue] = useState('');

  const activeTable = tables.find(t => t.id === activeBrowserTableId) || tables[0];

  // Добавление запроса в историю
  const addToHistory = useCallback((sqlQuery: string) => {
    setQueryHistory(prev => {
      const filtered = prev.filter(item => item.sql !== sqlQuery);
      const updated = [{ sql: sqlQuery, timestamp: Date.now() }, ...filtered].slice(0, MAX_HISTORY);
      saveHistory(updated);
      return updated;
    });
  }, []);

  // При переключении таблицы автоматически обновляем дефолтный SELECT-запрос и выполняем его
  useEffect(() => {
    if (activeTable) {
      const defaultSql = `SELECT * FROM ${activeTable.name} LIMIT 50;`;
      setCustomQuery(defaultSql);
      runQuery(defaultSql);
      // Reset pagination and filters when table changes
      setCurrentPage(1);
      setFilters([]);
      setSortConfig({ column: '', direction: null });
    }
  }, [activeBrowserTableId, activeTable]);

  const runQuery = async (sqlToRun: string) => {
    if (!sqlToRun.trim()) return;
    setError(null);
    setSuccessMessage(null);
    addToHistory(sqlToRun);

    if (!window.electronAPI) {
      // Режим выполнения прямо в веб-браузере
      const db = getBrowserDb();
      if (!db) {
        setError('База данных не подключена. Откройте файл SQLite в меню слева.');
        setRows([]);
        setColumns([]);
        return;
      }

      try {
        const trimmedQuery = sqlToRun.trim();
        const upperQuery = trimmedQuery.toUpperCase();

        if (upperQuery.startsWith('SELECT') || upperQuery.startsWith('PRAGMA')) {
          const result = db.exec(trimmedQuery);
          if (result.length === 0) {
            setRows([]);
            setColumns([]);
            return;
          }
          const cols = result[0].columns;
          const dataRows = result[0].values.map((row: any[]) => {
            const obj: any = {};
            cols.forEach((col: string, idx: number) => {
              obj[col] = row[idx];
            });
            return obj;
          });
          setRows(dataRows);
          setColumns(cols);
        } else {
          db.run(trimmedQuery);
          setSuccessMessage('Запрос успешно выполнен в браузере!');
          setRows([]);
          setColumns([]);
        }
      } catch (err: any) {
        setError(err.message || 'Ошибка выполнения SQL-запроса в браузере');
        setRows([]);
        setColumns([]);
      }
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
            setColumns(activeTable.columns.map((c: { name: string }) => c.name));
          }
        } else {
          // Если это была DDL или мутирующая команда (INSERT, UPDATE, ALTER)
          setSuccessMessage(`Запрос успешно выполнен! Изменено строк: ${result.data?.affectedRows || 0}`);
          setRows([]);
          setColumns([]);
        }
      }
    } catch (err: any) {
      setError(`Критический сбой: ${err.message}`);
    }
  };

  // Форматирование SQL
  const handleFormatSQL = useCallback(() => {
    try {
      const formatted = format(customQuery, { language: 'sqlite', keywordCase: 'upper' });
      setCustomQuery(formatted);
    } catch (err: any) {
      setError(`Ошибка форматирования: ${err.message}`);
    }
  }, [customQuery]);

  // Автодополнение: собираем схему из таблиц
  const completionSchema = useMemo(() => {
    return tables.map(table => ({
      name: table.name,
      columns: table.columns.map(col => col.name),
    }));
  }, [tables]);

  // Sorting handler
  const handleSort = useCallback((column: string) => {
    setSortConfig(prev => {
      if (prev.column === column) {
        if (prev.direction === 'asc') return { column, direction: 'desc' };
        if (prev.direction === 'desc') return { column: '', direction: null };
      }
      return { column, direction: 'asc' };
    });
    setCurrentPage(1);
  }, []);

  // Filter handlers
  const addFilter = useCallback(() => {
    if (filterColumn && filterValue) {
      setFilters(prev => [...prev, { column: filterColumn, value: filterValue }]);
      setFilterColumn('');
      setFilterValue('');
      setCurrentPage(1);
    }
  }, [filterColumn, filterValue]);

  const removeFilter = useCallback((index: number) => {
    setFilters(prev => prev.filter((_, i) => i !== index));
    setCurrentPage(1);
  }, []);

  // Inline editing handlers
  const startEditing = useCallback((rowIndex: number, column: string, value: any) => {
    setEditingCell({ rowIndex, column, value });
    setEditValue(value !== null && value !== undefined ? String(value) : '');
  }, []);

  const cancelEditing = useCallback(() => {
    setEditingCell(null);
    setEditValue('');
  }, []);

  const saveEditing = useCallback(async () => {
    if (!editingCell || !activeTable) return;
    
    const { rowIndex, column } = editingCell;
    const row = rows[rowIndex];
    
    // Find primary key column to identify the row
    const pkColumn = activeTable.columns.find(c => c.isPrimaryKey);
    if (!pkColumn || !row[pkColumn.name]) {
      setError('Невозможно обновить строку без первичного ключа');
      cancelEditing();
      return;
    }

    const pkValue = row[pkColumn.name];
    const updateQuery = `UPDATE ${activeTable.name} SET ${column} = ${editValue === '' ? 'NULL' : `'${editValue.replace(/'/g, "''")}'`} WHERE ${pkColumn.name} = ${typeof pkValue === 'string' ? `'${pkValue}'` : pkValue};`;

    try {
      if (!window.electronAPI) {
        const db = getBrowserDb();
        if (db) {
          db.run(updateQuery);
          // Update local state
          setRows(prev => prev.map((r, i) => 
            i === rowIndex ? { ...r, [column]: editValue === '' ? null : editValue } : r
          ));
          setSuccessMessage('Запись обновлена!');
        }
      } else {
        const result = await window.electronAPI.executeQuery(updateQuery);
        if (result.success) {
          setRows(prev => prev.map((r, i) => 
            i === rowIndex ? { ...r, [column]: editValue === '' ? null : editValue } : r
          ));
          setSuccessMessage('Запись обновлена!');
        } else {
          setError(result.error || 'Ошибка обновления записи');
        }
      }
    } catch (err: any) {
      setError(`Ошибка: ${err.message}`);
    }
    
    cancelEditing();
  }, [editingCell, editValue, rows, activeTable, cancelEditing]);

  // Export data handler
  const exportData = useCallback((format: 'csv' | 'json') => {
    if (rows.length === 0) return;
    
    let content: string;
    let filename: string;
    let mimeType: string;

    if (format === 'csv') {
      const header = columns.join(',');
      const csvRows = rows.map(row => 
        columns.map(col => {
          const val = row[col];
          if (val === null || val === undefined) return '';
          const str = String(val);
          return str.includes(',') || str.includes('"') || str.includes('\n') 
            ? `"${str.replace(/"/g, '""')}"` 
            : str;
        }).join(',')
      );
      content = [header, ...csvRows].join('\n');
      filename = `${activeTable?.name || 'data'}.csv`;
      mimeType = 'text/csv';
    } else {
      content = JSON.stringify(rows, null, 2);
      filename = `${activeTable?.name || 'data'}.json`;
      mimeType = 'application/json';
    }

    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }, [rows, columns, activeTable]);

  // Processed data with sorting, filtering, and pagination
  const processedData = useMemo(() => {
    let data = [...rows];

    // Apply filters
    if (filters.length > 0) {
      data = data.filter(row => 
        filters.every(f => {
          const value = row[f.column];
          if (value === null || value === undefined) return false;
          return String(value).toLowerCase().includes(f.value.toLowerCase());
        })
      );
    }

    // Apply sorting
    if (sortConfig.direction) {
      data.sort((a, b) => {
        const aVal = a[sortConfig.column];
        const bVal = b[sortConfig.column];
        
        if (aVal === null || aVal === undefined) return 1;
        if (bVal === null || bVal === undefined) return -1;
        
        const comparison = aVal < bVal ? -1 : 1;
        return sortConfig.direction === 'desc' ? -comparison : comparison;
      });
    }

    return data;
  }, [rows, filters, sortConfig]);

  // Paginated data
  const paginatedData = useMemo(() => {
    const start = (currentPage - 1) * ROWS_PER_PAGE;
    return processedData.slice(start, start + ROWS_PER_PAGE);
  }, [processedData, currentPage]);

  const totalPages = Math.ceil(processedData.length / ROWS_PER_PAGE);

  // Get sort icon for column
  const getSortIcon = (column: string) => {
    if (sortConfig.column !== column) return null;
    if (sortConfig.direction === 'asc') return <ChevronUp size={12} className="inline ml-1" />;
    if (sortConfig.direction === 'desc') return <ChevronDown size={12} className="inline ml-1" />;
    return null;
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
        {/* SQL Console */}
        <div className="p-4 border-b border-gray-700 bg-gray-800 space-y-3">
          <div className="flex justify-between items-center">
            <label className="text-xs font-semibold uppercase text-gray-400 font-mono">
              Живая SQL консоль SQLite
            </label>
            <div className="flex gap-2">
              <button 
                onClick={() => setShowHistory(!showHistory)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors ${
                  showHistory ? 'bg-blue-600 text-white' : 'bg-gray-700 hover:bg-gray-600 text-white'
                }`}
                title="История запросов"
              >
                <History size={12} />
                История
              </button>
              <button 
                onClick={handleFormatSQL}
                className="bg-gray-700 hover:bg-gray-600 text-white px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors"
                title="Форматировать SQL"
              >
                <Wand2 size={12} />
                Форматировать
              </button>
              <button 
                onClick={() => exportData('csv')}
                className="bg-gray-700 hover:bg-gray-600 text-white px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors"
                disabled={rows.length === 0}
              >
                <Download size={12} />
                CSV
              </button>
              <button 
                onClick={() => exportData('json')}
                className="bg-gray-700 hover:bg-gray-600 text-white px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors"
                disabled={rows.length === 0}
              >
                <Download size={12} />
                JSON
              </button>
              <button 
                onClick={() => runQuery(customQuery)}
                className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors shadow"
              >
                <Play size={12} />
                Выполнить запрос
              </button>
            </div>
          </div>

          {/* CodeMirror редактор */}
          <div className="border border-gray-700 rounded-lg overflow-hidden">
            <CodeMirror
              value={customQuery}
              onChange={(value) => setCustomQuery(value)}
              extensions={[
                sql({
                  schema: {
                    ...completionSchema.reduce((acc, table) => {
                      acc[table.name] = table.columns;
                      return acc;
                    }, {} as Record<string, string[]>),
                  },
                  defaultTable: completionSchema[0]?.name,
                }),
              ]}
              theme={githubDark}
              height="80px"
              basicSetup={{
                lineNumbers: true,
                foldGutter: false,
                highlightActiveLine: true,
                autocompletion: true,
              }}
              className="text-sm"
            />
          </div>

          {/* История запросов */}
          {showHistory && queryHistory.length > 0 && (
            <div className="bg-gray-900 border border-gray-700 rounded-lg p-2 max-h-32 overflow-y-auto">
              <div className="text-xs font-semibold text-gray-400 mb-1 px-2">История запросов</div>
              {queryHistory.map((item, idx) => (
                <button
                  key={idx}
                  onClick={() => {
                    setCustomQuery(item.sql);
                    setShowHistory(false);
                  }}
                  className="w-full text-left px-2 py-1 text-xs font-mono text-gray-300 hover:bg-gray-700 rounded transition-colors truncate"
                  title={item.sql}
                >
                  {item.sql}
                </button>
              ))}
            </div>
          )}
          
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

        {/* Filters Bar */}
        {columns.length > 0 && (
          <div className="px-4 py-2 border-b border-gray-700 bg-gray-800/50 flex gap-2 items-center flex-wrap">
            <span className="text-xs font-semibold uppercase text-gray-400">Фильтры:</span>
            <select 
              value={filterColumn}
              onChange={(e) => setFilterColumn(e.target.value)}
              className="bg-gray-900 border border-gray-700 rounded px-2 py-1 text-xs font-mono focus:outline-none focus:border-blue-500"
            >
              <option value="">Выберите колонку</option>
              {columns.map(col => (
                <option key={col} value={col}>{col}</option>
              ))}
            </select>
            <input
              type="text"
              value={filterValue}
              onChange={(e) => setFilterValue(e.target.value)}
              placeholder="Значение..."
              className="bg-gray-900 border border-gray-700 rounded px-2 py-1 text-xs font-mono focus:outline-none focus:border-blue-500 w-40"
              onKeyDown={(e) => e.key === 'Enter' && addFilter()}
            />
            <button
              onClick={addFilter}
              className="bg-blue-600 hover:bg-blue-700 text-white px-2 py-1 rounded text-xs font-semibold"
            >
              Добавить
            </button>
            {filters.length > 0 && (
              <div className="flex gap-1 flex-wrap">
                {filters.map((f, i) => (
                  <span key={i} className="bg-blue-900/50 text-blue-300 px-2 py-1 rounded text-xs flex items-center gap-1">
                    {f.column} LIKE '%{f.value}%'
                    <button onClick={() => removeFilter(i)} className="hover:text-white">
                      <X size={10} />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Data Grid */}
        <div className="flex-1 overflow-auto p-4 bg-gray-950/40">
          <div className="border border-gray-700 rounded-xl overflow-hidden bg-gray-800 shadow-xl">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-gray-700/60 border-b border-gray-700 text-gray-300 font-mono text-xs">
                  {columns.map((col, idx) => (
                    <th 
                      key={idx} 
                      className="p-3 font-semibold border-r border-gray-700 last:border-0 cursor-pointer hover:bg-gray-600/50 transition-colors"
                      onClick={() => handleSort(col)}
                    >
                      <span className="flex items-center">
                        {col}
                        {getSortIcon(col)}
                      </span>
                    </th>
                  ))}
                  <th className="p-3 font-semibold border-r border-gray-700 last:border-0 w-20">Действия</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-700 font-mono text-xs text-gray-300">
                {paginatedData.length > 0 ? (
                  paginatedData.map((row, rIdx) => {
                    // Map back to original index in rows array
                    const originalIndex = processedData.indexOf(row);
                    return (
                      <tr key={rIdx} className="hover:bg-gray-700/30 transition-colors">
                        {columns.map((col, cIdx) => {
                          const isEditing = editingCell && editingCell.rowIndex === originalIndex && editingCell.column === col;
                          return (
                            <td key={cIdx} className="p-3 border-r border-gray-700 last:border-0 relative">
                              {isEditing ? (
                                <div className="flex items-center gap-1">
                                  <input
                                    type="text"
                                    value={editValue}
                                    onChange={(e) => setEditValue(e.target.value)}
                                    className="bg-gray-900 border border-blue-500 rounded px-1 py-0.5 w-full focus:outline-none"
                                    autoFocus
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') saveEditing();
                                      if (e.key === 'Escape') cancelEditing();
                                    }}
                                  />
                                </div>
                              ) : (
                                <div className="flex items-center justify-between group">
                                  <span>{row[col] !== null && row[col] !== undefined ? String(row[col]) : <span className="text-gray-600 italic">NULL</span>}</span>
                                  <button
                                    onClick={() => startEditing(originalIndex, col, row[col])}
                                    className="opacity-0 group-hover:opacity-100 p-1 hover:bg-gray-600 rounded transition-opacity"
                                  >
                                    <Edit2 size={10} />
                                  </button>
                                </div>
                              )}
                            </td>
                          );
                        })}
                        <td className="p-3 border-r border-gray-700 last:border-0">
                          {editingCell && editingCell.rowIndex === originalIndex ? (
                            <div className="flex gap-1">
                              <button
                                onClick={saveEditing}
                                className="p-1 hover:bg-emerald-600 rounded text-emerald-400 hover:text-white transition-colors"
                              >
                                <Save size={12} />
                              </button>
                              <button
                                onClick={cancelEditing}
                                className="p-1 hover:bg-red-600 rounded text-red-400 hover:text-white transition-colors"
                              >
                                <X size={12} />
                              </button>
                            </div>
                          ) : (
                            <span className="text-gray-600 text-xs">{originalIndex + 1}</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={columns.length + 1} className="p-8 text-center text-gray-500 italic">
                      {!error && !successMessage ? 'Таблица пуста или запрос не вернул строк' : 'Нет данных для отображения'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="px-4 py-3 border-t border-gray-700 bg-gray-800 flex items-center justify-between">
            <span className="text-xs text-gray-400">
              Страница {currentPage} из {totalPages} (всего записей: {processedData.length})
            </span>
            <div className="flex gap-2">
              <button
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="px-2 py-1 bg-gray-700 hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed rounded text-xs font-semibold transition-colors"
              >
                <ChevronLeft size={14} />
              </button>
              <span className="px-2 py-1 text-xs text-gray-400">
                {Math.min((currentPage - 1) * ROWS_PER_PAGE + 1, processedData.length)} - {Math.min(currentPage * ROWS_PER_PAGE, processedData.length)}
              </span>
              <button
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="px-2 py-1 bg-gray-700 hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed rounded text-xs font-semibold transition-colors"
              >
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}