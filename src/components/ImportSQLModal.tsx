import { useState } from 'react';
import { useGraphStore } from '@/stores/graphStore';
import { FileText, AlertCircle, Upload } from 'lucide-react';

interface ImportSQLModalProps {
  onClose: () => void;
  onImportSuccess?: () => void;
}

export default function ImportSQLModal({ onClose, onImportSuccess }: ImportSQLModalProps) {
  const loadSchema = useGraphStore((state) => state.loadSchema);
  const [sqlText, setSqlText] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Вызов нативного диалога Electron для чтения файла с диска
  const handleOpenFile = async () => {
    if (!window.electronAPI) {
      setError('Нативное API Electron недоступно (приложение запущено в браузере)');
      return;
    }

    try {
      const result: any = await window.electronAPI.readSqlFile();
      if (!result) return; // Пользователь закрыл окно

      if (typeof result === 'object' && 'error' in result) {
        throw new Error(result.error);
      }

      if (typeof result === 'string') {
        setSqlText(result);
        setError(null);
      }
    } catch (err: any) {
      setError(`Ошибка чтения файла: ${err.message}`);
    }
  };

  const handleImport = () => {
    if (!sqlText.trim()) {
      setError('Введите SQL-код или выберите файл с диска');
      return;
    }

    try {
      const tableMatches = [...sqlText.matchAll(/CREATE\s+TABLE\s+(\w+)\s*\(([\s\S]*?)\);/gi)];
      
      if (tableMatches.length === 0) {
        throw new Error('Не найдено валидных инструкций CREATE TABLE.');
      }

      const parsedTables = tableMatches.map((match, index) => {
        const tableName = match[1];
        const columnsBody = match[2];
        
        const columnLines = columnsBody.split(',').map(line => line.trim()).filter(line => line.length > 0);
        const columns = columnLines.map(line => {
          const parts = line.split(/\s+/);
          const colName = parts[0];
          const colType = parts[1] || 'TEXT';
          const isPk = line.toUpperCase().includes('PRIMARY KEY');
          
          return {
            id: crypto.randomUUID(),
            name: colName,
            type: colType.toUpperCase().replace(/[^A-Z]/g, ''),
            nullable: !line.toUpperCase().includes('NOT NULL'),
            isPrimaryKey: isPk,
            isForeignKey: false,
            isUnique: line.toUpperCase().includes('UNIQUE')
          };
        });

        return {
          id: crypto.randomUUID(),
          name: tableName,
          columns,
          position: { x: 100 + index * 280, y: 150 + (index % 2) * 50 }
        };
      });

      loadSchema({ tables: parsedTables, relations: [] });
      if (onImportSuccess) onImportSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Ошибка синтаксического анализа SQL');
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-gray-800 border border-gray-700 rounded-xl w-full max-w-2xl flex flex-col shadow-2xl text-gray-100">
        
        <div className="p-4 border-b border-gray-700 flex justify-between items-center bg-gray-850">
          <div className="flex items-center gap-2">
            <FileText className="text-emerald-400" size={20} />
            <h3 className="font-semibold text-lg">Импорт структуры SQL (DDL)</h3>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-200 text-lg">✕</button>
        </div>

        <div className="p-4 flex-1 space-y-4">
          <div className="flex justify-between items-center">
            <p className="text-xs text-gray-400">
              Вставьте SQL-скрипт вручную или выберите файл с вашего компьютера:
            </p>
            <button
              onClick={handleOpenFile}
              className="bg-gray-700 hover:bg-gray-600 text-gray-200 px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors border border-gray-600"
            >
              <Upload size={14} />
              Выбрать .sql файл
            </button>
          </div>

          <textarea
            value={sqlText}
            onChange={(e) => { setSqlText(e.target.value); setError(null); }}
            placeholder={`CREATE TABLE users (\n  id INTEGER PRIMARY KEY,\n  name TEXT NOT NULL\n);`}
            className="w-full h-64 bg-gray-900 border border-gray-700 rounded-lg p-3 text-xs font-mono focus:outline-none focus:border-emerald-500 resize-none text-emerald-400"
          />

          {error && (
            <div className="flex items-center gap-2 text-xs bg-red-500/10 border border-red-500/20 text-red-400 p-2.5 rounded-lg">
              <AlertCircle size={14} />
              <span>{error}</span>
            </div>
          )}
        </div>

        <div className="p-4 border-t border-gray-700 flex justify-end gap-2 bg-gray-850">
          <button onClick={onClose} className="px-4 py-2 bg-gray-700 hover:bg-gray-600 rounded-lg text-xs font-medium">
            Отмена
          </button>
          <button onClick={handleImport} className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 rounded-lg text-xs font-semibold shadow">
            Импортировать в модель
          </button>
        </div>

      </div>
    </div>
  );
}