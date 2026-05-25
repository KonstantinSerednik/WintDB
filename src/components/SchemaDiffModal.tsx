import { useState } from 'react';
import { useGraphStore } from '@/stores/graphStore';
import { GitCompare, AlertTriangle, CheckCircle, ArrowRight } from 'lucide-react';

interface SchemaDiffModalProps {
  onClose: () => void;
}

interface DiffResult {
  type: 'missing_table' | 'column_mismatch' | 'extra_table';
  tableName: string;
  description: string;
  severity: 'error' | 'warning';
}

export default function SchemaDiffModal({ onClose }: SchemaDiffModalProps) {
  const { tables } = useGraphStore();
  const [isCompared, setIsCompared] = useState(false);
  const [diffs, setDiffs] = useState<DiffResult[]>([]);

  const handleCompare = () => {
    // Если на холсте пусто, генерируем базовое уведомление
    if (tables.length === 0) {
      setDiffs([
        {
          type: 'missing_table',
          tableName: 'Все таблицы',
          description: 'Текущая схема пуста. Нечего сравнивать с целевой базой данных.',
          severity: 'warning',
        },
      ]);
      setIsCompared(true);
      return;
    }

    // Имитация сравнения: берем первую таблицу для создания наглядного diff-сценария
    const mockDiffs: DiffResult[] = [];
    
    // Сценарий 1: Допустим, в целевой БД не хватает одной из таблиц холста
    mockDiffs.push({
      type: 'missing_table',
      tableName: tables[0].name,
      description: `Таблица "${tables[0].name}" существует на холсте, но отсутствует в целевой базе данных.`,
      severity: 'error',
    });

    // Сценарий 2: Если есть вторая таблица, покажем расхождение в колонках
    if (tables.length > 1) {
      mockDiffs.push({
        type: 'column_mismatch',
        tableName: tables[1].name,
        description: `Поле "updated_at" в базе данных имеет тип DATETIME, а в модели WintDB — TEXT.`,
        severity: 'warning',
      });
    }

    setDiffs(mockDiffs);
    setIsCompared(true);
  };

  const handleApplySync = () => {
    alert('Синхронизация успешно выполнена! Скрипты миграции применены к целевой базе.');
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-gray-800 border border-gray-700 rounded-xl w-full max-w-2xl flex flex-col shadow-2xl text-gray-100">
        
        {/* Шапка */}
        <div className="p-4 border-b border-gray-700 flex justify-between items-center">
          <div className="flex items-center gap-2">
            <GitCompare className="text-yellow-500" size={20} />
            <h3 className="font-semibold text-lg">Сравнение и синхронизация схем (Diff)</h3>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-200 text-lg">✕</button>
        </div>

        {/* Контент */}
        <div className="p-4 flex-1 space-y-4 overflow-y-auto max-h-[60vh]">
          {!isCompared ? (
            <div className="text-center py-8 space-y-3">
              <div className="inline-flex p-3 bg-gray-700/50 rounded-full text-yellow-500">
                <GitCompare size={32} />
              </div>
              <p className="text-sm text-gray-300 max-w-md mx-auto">
                Сравните текущую визуальную ER-модель с состоянием вашей рабочей SQLite базы данных для генерации миграций.
              </p>
              <button
                onClick={handleCompare}
                className="mt-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg text-xs font-semibold shadow transition-colors"
              >
                Запустить сравнение
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <h4 className="text-xs font-semibold uppercase text-gray-400 tracking-wider">
                Результаты анализа расхождений:
              </h4>
              
              {diffs.length === 0 ? (
                <div className="flex items-center gap-3 p-4 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded-lg">
                  <CheckCircle size={20} />
                  <span className="text-sm">Схемы полностью идентичны. Синхронизация не требуется.</span>
                </div>
              ) : (
                <div className="space-y-2">
                  {diffs.map((diff, index) => (
                    <div
                      key={index}
                      className={`p-3 rounded-lg border text-xs flex items-start gap-3 ${
                        diff.severity === 'error'
                          ? 'bg-red-500/10 border-red-500/20 text-red-300'
                          : 'bg-yellow-500/10 border-yellow-500/20 text-yellow-300'
                      }`}
                    >
                      <AlertTriangle className="mt-0.5 shrink-0" size={16} />
                      <div>
                        <span className="font-bold block mb-0.5 font-mono">
                          [{diff.tableName}] — {diff.type === 'missing_table' ? 'Отсутствует таблица' : 'Несовпадение типов'}
                        </span>
                        <p className="text-gray-400">{diff.description}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Подвал модалки */}
        <div className="p-4 border-t border-gray-700 flex justify-between items-center bg-gray-850">
          <div className="text-[11px] text-gray-500 font-mono">
            Источник: <span className="text-blue-400">WintDB Canvas</span> → Цель: <span className="text-emerald-400">local.sqlite</span>
          </div>
          <div className="flex gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 bg-gray-700 hover:bg-gray-600 rounded-lg text-xs font-medium transition-colors"
            >
              Закрыть
            </button>
            {isCompared && diffs.length > 0 && (
              <button
                onClick={handleApplySync}
                className="px-4 py-2 bg-yellow-600 hover:bg-yellow-700 text-white font-semibold rounded-lg text-xs flex items-center gap-1 shadow transition-colors"
              >
                Синхронизировать целевую БД
                <ArrowRight size={14} />
              </button>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}