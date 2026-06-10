import { useState } from 'react';
import { Database, Table, Key, FolderOpen, Save, FileSearch, GitCompare, GitMerge, Plug, Server, X } from 'lucide-react';
import { useGraphStore } from '../stores/graphStore';
import ImportSQLModal from './ImportSQLModal';
import SchemaDiffModal from './SchemaDiffModal';
import ImportUMLModal from './ImportUMLModal';
import { generateSQL } from '@/utils/sqlGenerator';
import { getSqlJs, setBrowserDb } from '@/utils/browserDb';

export default function Sidebar() {
  const { tables, relations, loadSchema } = useGraphStore();
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [isDiffOpen, setIsDiffOpen] = useState(false);
  const [isUMLOpen, setIsUMLOpen] = useState(false);

  const [isExternalOpen, setIsExternalOpen] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [dbType, setDbType] = useState<'postgresql' | 'mysql'>('postgresql');
  const [dbHost, setDbHost] = useState('localhost');
  const [dbPort, setDbPort] = useState('5432');
  const [dbUser, setDbUser] = useState('postgres');
  const [dbPassword, setDbPassword] = useState('');
  const [dbDatabase, setDbDatabase] = useState('');
  const [connectionName, setConnectionName] = useState('');

  const handleConnectExternal = async () => {
    if (!window.electronAPI) {
      alert('Подключение к внешним БД доступно только в десктопном приложении');
      return;
    }
    setConnecting(true);
    try {
      const port = parseInt(dbPort, 10);
      if (isNaN(port) || port < 1 || port > 65535) {
        alert('Укажите корректный порт (1-65535)');
        setConnecting(false);
        return;
      }
      const result = await window.electronAPI.connectExternal({
        type: dbType,
        host: dbHost,
        port,
        user: dbUser,
        password: dbPassword,
        database: dbDatabase,
      });
      if (result && result.success) {
        setIsConnected(true);
        setConnectionName(result.fileName);
        loadSchema(result.schema);
        alert(`Подключено к ${result.fileName}`);
      } else if (result && result.error) {
        alert(`Ошибка подключения: ${result.error}`);
      }
    } catch (err: any) {
      alert(`Критический сбой: ${err.message}`);
    } finally {
      setConnecting(false);
    }
  };

  const handleDisconnectExternal = async () => {
    if (!window.electronAPI) return;
    try {
      const result = await window.electronAPI.disconnectExternal();
      if (result && result.success) {
        setIsConnected(false);
        setConnectionName('');
        alert('Отключено от внешней базы данных');
      } else if (result && result.error) {
        alert(`Ошибка отключения: ${result.error}`);
      }
    } catch (err: any) {
      alert(`Ошибка: ${err.message}`);
    }
  };

  const handleDbTypeChange = (type: 'postgresql' | 'mysql') => {
    setDbType(type);
    setDbPort(type === 'postgresql' ? '5432' : '3306');
    setDbUser(type === 'postgresql' ? 'postgres' : 'root');
  };

  const handleOpenLocalDatabase = async () => {
    if (window.electronAPI) {
      try {
        const result = await window.electronAPI.connectAndFetchSchema();
        if (result && result.success) {
          loadSchema(result.schema);
          alert(`База данных "${result.fileName}" успешно подключена и визуализирована!`);
        } else if (result && result.error) {
          alert(`Ошибка при чтении базы данных: ${result.error}`);
        }
      } catch (err: any) {
        alert(`Критический сбой IPC при вызове проводника: ${err.message}`);
      }
    } else {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.db,.sqlite,.sqlite3';
      input.onchange = async (e: any) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
          const reader = new FileReader();
          reader.onload = async () => {
            try {
              const arrayBuffer = reader.result as ArrayBuffer;
              const SQL = await getSqlJs();
              const db = new SQL.Database(new Uint8Array(arrayBuffer));
              setBrowserDb(db);
              const tablesResult = db.exec("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name;");
              const tablesList: any[] = tablesResult[0]?.values || [];
              const parsedTables = tablesList.map((tRow: any[], index: number) => {
                const tableName = tRow[0];
                const columnsResult = db.exec(`PRAGMA table_info("${tableName}");`);
                const columnsInfo: any[] = columnsResult[0]?.values || [];
                const columns = columnsInfo.map((cRow: any[]) => ({
                  id: `${tableName}_${cRow[1]}`,
                  name: cRow[1],
                  type: cRow[2] || 'TEXT',
                  isPrimaryKey: cRow[5] === 1,
                  isForeignKey: false,
                  nullable: cRow[3] === 0,
                  defaultValue: cRow[4],
                  isUnique: false
                }));
                return {
                  id: `table_${tableName}`,
                  name: tableName,
                  columns,
                  position: { x: 100 + index * 300, y: 150 + (index % 2) * 60 }
                };
              });
              loadSchema({ tables: parsedTables, relations: [] });
              alert(`База данных "${file.name}" успешно импортирована прямо в браузере!`);
            } catch (innerErr: any) {
              alert(`Ошибка инициализации sql.js в браузере: ${innerErr.message}`);
            }
          };
          reader.readAsArrayBuffer(file);
        } catch (err: any) {
          alert(`Ошибка чтения файла: ${err.message}`);
        }
      };
      input.click();
    }
  };

  const handleExportSQL = () => {
    if (!tables || tables.length === 0) {
      alert('Нет таблиц для экспорта.');
      return;
    }
    try {
      const sqlScript = generateSQL(tables, relations, {
        dialect: 'sqlite',
        includeComments: true,
        includeForeignKeys: true,
      });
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
    <div className="p-4 flex flex-col h-full justify-between bg-gray-800 text-gray-100 select-none overflow-y-auto">
      <div>
        <h2 className="text-lg font-semibold mb-6 flex items-center border-b border-gray-700 pb-3">
          <Database className="mr-2 text-blue-500" size={20} />
          WintDB Navigator
        </h2>
        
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

          <button 
            onClick={handleOpenLocalDatabase}
            className="w-full flex items-center p-2.5 rounded hover:bg-gray-700 text-sm text-gray-200 font-medium transition-colors border border-transparent hover:border-gray-600"
          >
            <FileSearch className="mr-2 text-yellow-500" size={18} />
            Открыть файл SQLite
          </button>

          <button 
            onClick={() => setIsImportOpen(true)}
            className="w-full flex items-center p-2.5 rounded hover:bg-gray-700 text-sm text-gray-200 font-medium transition-colors border border-transparent hover:border-gray-600"
          >
            <FolderOpen className="mr-2 text-emerald-400" size={18} />
            Импорт SQL Скрипта
          </button>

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

          <button 
            onClick={async () => {
              if (!window.electronAPI) {
                alert('Эта функция доступна только в десктопном приложении');
                return;
              }
              try {
                const result: any = await window.electronAPI.saveNewDatabase();
                if (result && result.success) {
                  alert(`Новая база данных "${result.fileName}" создана!`);
                  const schemaResult = await window.electronAPI.connectAndFetchSchema();
                  if (schemaResult && schemaResult.success) {
                    loadSchema(schemaResult.schema);
                  }
                } else if (result && result.error) {
                  alert(`Ошибка: ${result.error}`);
                }
              } catch (err: any) {
                alert(`Ошибка: ${err.message}`);
              }
            }}
            className="w-full flex items-center p-2.5 rounded hover:bg-gray-700 text-sm text-gray-200 font-medium transition-colors border border-transparent hover:border-gray-600"
          >
            <Database className="mr-2 text-green-500" size={18} />
            Создать новую БД
          </button>

          <div className="h-px bg-gray-700 my-4"></div>

          <div className="space-y-2">
            <button
              onClick={() => setIsExternalOpen(!isExternalOpen)}
              className="w-full flex items-center p-2.5 rounded hover:bg-gray-700 text-sm text-gray-200 font-medium transition-colors border border-transparent hover:border-gray-600"
            >
              <Server className={`mr-2 ${isConnected ? 'text-green-400' : 'text-gray-400'}`} size={18} />
              <span className="flex-1 text-left">Внешние БД</span>
              {isConnected && (
                <span className="text-xs bg-green-600/20 text-green-400 px-2 py-0.5 rounded-full border border-green-500/30">
                  Подключено
                </span>
              )}
            </button>

            {isExternalOpen && (
              <div className="ml-2 p-3 rounded bg-gray-900/50 border border-gray-700/50 space-y-3">
                {isConnected ? (
                  <div className="space-y-2">
                    <div className="text-xs text-gray-400 font-mono bg-gray-800/50 p-2 rounded border border-gray-700/30">
                      <div className="text-emerald-400 font-semibold mb-1">✓ {connectionName}</div>
                      <div>Подключение активно</div>
                    </div>
                    <button
                      onClick={handleDisconnectExternal}
                      className="w-full flex items-center justify-center p-2 rounded bg-red-600/10 hover:bg-red-600/20 text-sm text-red-400 font-medium transition-colors border border-red-500/30"
                    >
                      <X className="mr-2" size={16} />
                      Отключиться
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div>
                      <label className="text-xs text-gray-500 mb-1 block">Тип базы данных</label>
                      <select
                        value={dbType}
                        onChange={(e) => handleDbTypeChange(e.target.value as 'postgresql' | 'mysql')}
                        className="w-full bg-gray-800 border border-gray-700 rounded px-2 py-1.5 text-sm text-gray-200 focus:outline-none focus:border-blue-500"
                      >
                        <option value="postgresql">PostgreSQL</option>
                        <option value="mysql">MySQL</option>
                      </select>
                    </div>
                    <div className="flex gap-2">
                      <div className="flex-1">
                        <label className="text-xs text-gray-500 mb-1 block">Хост</label>
                        <input
                          type="text"
                          value={dbHost}
                          onChange={(e) => setDbHost(e.target.value)}
                          placeholder="localhost"
                          className="w-full bg-gray-800 border border-gray-700 rounded px-2 py-1.5 text-sm text-gray-200 focus:outline-none focus:border-blue-500"
                        />
                      </div>
                      <div className="w-20">
                        <label className="text-xs text-gray-500 mb-1 block">Порт</label>
                        <input
                          type="number"
                          value={dbPort}
                          onChange={(e) => setDbPort(e.target.value)}
                          className="w-full bg-gray-800 border border-gray-700 rounded px-2 py-1.5 text-sm text-gray-200 focus:outline-none focus:border-blue-500"
                        />
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <div className="flex-1">
                        <label className="text-xs text-gray-500 mb-1 block">Пользователь</label>
                        <input
                          type="text"
                          value={dbUser}
                          onChange={(e) => setDbUser(e.target.value)}
                          className="w-full bg-gray-800 border border-gray-700 rounded px-2 py-1.5 text-sm text-gray-200 focus:outline-none focus:border-blue-500"
                        />
                      </div>
                      <div className="flex-1">
                        <label className="text-xs text-gray-500 mb-1 block">Пароль</label>
                        <input
                          type="password"
                          value={dbPassword}
                          onChange={(e) => setDbPassword(e.target.value)}
                          className="w-full bg-gray-800 border border-gray-700 rounded px-2 py-1.5 text-sm text-gray-200 focus:outline-none focus:border-blue-500"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="text-xs text-gray-500 mb-1 block">База данных</label>
                      <input
                        type="text"
                        value={dbDatabase}
                        onChange={(e) => setDbDatabase(e.target.value)}
                        placeholder="my_database"
                        className="w-full bg-gray-800 border border-gray-700 rounded px-2 py-1.5 text-sm text-gray-200 focus:outline-none focus:border-blue-500"
                      />
                    </div>
                    <button
                      onClick={handleConnectExternal}
                      disabled={connecting || !dbDatabase}
                      className={`w-full flex items-center justify-center p-2 rounded text-sm font-medium transition-all border ${
                        connecting || !dbDatabase
                          ? 'bg-gray-800 text-gray-500 border-gray-700 cursor-not-allowed'
                          : 'bg-emerald-600/10 hover:bg-emerald-600/20 border-emerald-500/30 text-emerald-400'
                      }`}
                    >
                      <Plug className="mr-2" size={16} />
                      {connecting ? 'Подключение...' : 'Подключиться'}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="h-px bg-gray-700 my-4"></div>

          <button
            onClick={() => setIsDiffOpen(true)}
            className="w-full flex items-center p-2.5 rounded hover:bg-gray-700 text-sm text-gray-200 font-medium transition-colors border border-transparent hover:border-gray-600"
          >
            <GitCompare className="mr-2 text-yellow-500" size={18} />
            Сравнение схем (Diff)
          </button>

          <button 
            onClick={() => setIsUMLOpen(true)}
            className="w-full flex items-center p-2.5 rounded hover:bg-gray-700 text-sm text-gray-200 font-medium transition-colors border border-transparent hover:border-gray-600"
          >
            <GitMerge className="mr-2 text-purple-400" size={18} />
            Импорт/Экспорт UML
          </button>
        </div>
      </div>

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
            <span className="text-blue-400">{window.electronAPI ? 'Electron App' : 'Web Browser'}</span>
          </div>
        </div>
      </div>

      {isImportOpen && <ImportSQLModal onClose={() => setIsImportOpen(false)} />}
      {isDiffOpen && <SchemaDiffModal onClose={() => setIsDiffOpen(false)} />}
      {isUMLOpen && <ImportUMLModal onClose={() => setIsUMLOpen(false)} />}
    </div>
  );
}