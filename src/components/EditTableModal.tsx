import { useState, useEffect } from 'react';
import { useGraphStore } from '@/stores/graphStore';
import { Column } from '@/types/schema';
import { Plus, Trash2 } from 'lucide-react';

interface EditTableModalProps {
  tableId: string | null;
  onClose: () => void;
  focusColumns?: boolean;
}

export default function EditTableModal({ tableId, onClose, focusColumns }: EditTableModalProps) {
  const table = useGraphStore((state) => state.tables.find((t) => t.id === tableId));
  const updateTable = useGraphStore((state) => state.updateTable);
  const addColumn = useGraphStore((state) => state.addColumn);
  const updateColumn = useGraphStore((state) => state.updateColumn);
  const deleteColumn = useGraphStore((state) => state.deleteColumn);

  const [tableName, setTableName] = useState('');
  const [newColumnName, setNewColumnName] = useState('');
  const [newColumnType, setNewColumnType] = useState('INTEGER');

  useEffect(() => {
    if (table) setTableName(table.name);
  }, [table]);

  // Скроллим к секции колонок если focusColumns = true
  useEffect(() => {
    if (focusColumns && table) {
      setTimeout(() => {
        const columnsSection = document.getElementById('columns-section');
        columnsSection?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 150);
    }
  }, [focusColumns, table]);

  if (!table) return null;

  const handleSaveTableName = () => {
    if (tableName.trim() && tableName.trim() !== table.name) {
      updateTable(table.id, { name: tableName.trim() });
    }
  };

  const handleAddColumn = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newColumnName.trim()) return;

    const newCol: Omit<Column, 'id'> = {
      name: newColumnName.trim().toLowerCase(),
      type: newColumnType,
      isPrimaryKey: false,
      isForeignKey: false,
      nullable: true,
      isUnique: false,
    };

    addColumn(table.id, newCol);
    setNewColumnName('');
  };

  const supportedTypes = ['INTEGER', 'TEXT', 'REAL', 'BLOB', 'VARCHAR(255)', 'TIMESTAMP'];

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-gray-800 border border-gray-700 rounded-xl w-full max-w-3xl flex flex-col shadow-2xl h-[85vh] text-gray-100">
        
        {/* Хедер модалки */}
        <div className="p-4 border-b border-gray-700 flex justify-between items-center">
          <div>
            <h3 className="font-semibold text-lg text-gray-100">Свойства таблицы</h3>
            <p className="text-xs text-gray-400">Настройка структуры, типов данных и ограничений полей</p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-200 transition-colors text-lg p-1">✕</button>
        </div>

        {/* Контентная часть */}
        <div className="p-6 flex-1 overflow-y-auto space-y-6">
          {/* Блок: Имя таблицы */}
          <div className="bg-gray-900/40 p-4 rounded-xl border border-gray-700/50 space-y-2">
            <label className="block text-xs font-semibold uppercase tracking-wider text-gray-400">Имя таблицы (Сущности)</label>
            <input
              type="text"
              value={tableName}
              onChange={(e) => setTableName(e.target.value)}
              onBlur={handleSaveTableName}
              placeholder="users"
              className="w-full bg-gray-900 border border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-100 font-mono focus:outline-none focus:border-blue-500"
            />
          </div>

          {/* Блок: Список существующих колонок */}
          <div id="columns-section" className="space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-gray-400">Структура полей</h4>
            
            <div className="border border-gray-700 rounded-xl overflow-hidden bg-gray-900/20">
              {/* Шапка таблицы полей */}
              <div className="grid grid-cols-12 bg-gray-700/50 p-2 text-xs font-medium text-gray-400 text-center items-center border-b border-gray-700">
                <div className="col-span-4 text-left pl-2">Имя поля</div>
                <div className="col-span-3 text-left">Тип данных</div>
                <div className="col-span-1" title="Primary Key">PK</div>
                <div className="col-span-1" title="Not Null">NN</div>
                <div className="col-span-1" title="Unique">UQ</div>
                <div className="col-span-1">Default</div>
                <div className="col-span-1"></div>
              </div>

              {/* Строки с полями */}
              <div className="divide-y divide-gray-700 max-h-[35vh] overflow-y-auto">
                {table.columns.map((col) => (
                  <div key={col.id} className="grid grid-cols-12 p-2 gap-1.5 items-center text-sm font-mono hover:bg-gray-700/20 transition-colors text-center">
                    
                    {/* Название */}
                    <div className="col-span-4 pl-1">
                      <input
                        type="text"
                        value={col.name}
                        onChange={(e) => updateColumn(table.id, col.id, { name: e.target.value.toLowerCase() })}
                        className="w-full bg-transparent border-b border-transparent hover:border-gray-600 focus:border-blue-500 bg-gray-900/40 px-1.5 py-1 rounded text-gray-200 focus:outline-none"
                      />
                    </div>

                    {/* Тип */}
                    <div className="col-span-3">
                      <select
                        value={col.type}
                        onChange={(e) => updateColumn(table.id, col.id, { type: e.target.value })}
                        className="w-full bg-gray-900 border border-gray-700 rounded px-1.5 py-1 text-xs text-gray-300 focus:outline-none focus:border-blue-500"
                      >
                        {supportedTypes.map((t) => (
                          <option key={t} value={t}>{t}</option>
                        ))}
                      </select>
                    </div>

                    {/* Чекбокс Primary Key */}
                    <div className="col-span-1 flex justify-center">
                      <label className="cursor-pointer">
                        <input
                          type="checkbox"
                          checked={col.isPrimaryKey}
                          onChange={(e) => updateColumn(table.id, col.id, { isPrimaryKey: e.target.checked })}
                          className="w-3.5 h-3.5 accent-blue-500 rounded"
                        />
                      </label>
                    </div>

                    {/* Чекбокс Not Null */}
                    <div className="col-span-1 flex justify-center">
                      <label className="cursor-pointer" title="NOT NULL">
                        <input
                          type="checkbox"
                          checked={!col.nullable}
                          onChange={(e) => updateColumn(table.id, col.id, { nullable: !e.target.checked })}
                          className="w-3.5 h-3.5 accent-blue-500 rounded"
                        />
                      </label>
                    </div>

                    {/* Чекбокс Unique */}
                    <div className="col-span-1 flex justify-center">
                      <label className="cursor-pointer">
                        <input
                          type="checkbox"
                          checked={col.isUnique}
                          onChange={(e) => updateColumn(table.id, col.id, { isUnique: e.target.checked })}
                          className="w-3.5 h-3.5 accent-blue-500 rounded"
                        />
                      </label>
                    </div>

                    {/* Default Value */}
                    <div className="col-span-1">
                      <input
                        type="text"
                        value={col.defaultValue ?? ''}
                        onChange={(e) => updateColumn(table.id, col.id, { defaultValue: e.target.value })}
                        placeholder="NULL"
                        className="w-full bg-gray-900/60 border border-gray-700 rounded px-1 py-0.5 text-xs text-center text-gray-300 focus:outline-none focus:border-blue-500"
                      />
                    </div>

                    {/* Удалить колонку */}
                    <div className="col-span-1 flex justify-center">
                      <button
                        onClick={() => deleteColumn(table.id, col.id)}
                        disabled={col.isPrimaryKey && table.columns.filter(c => c.isPrimaryKey).length === 1}
                        className="text-gray-500 hover:text-red-400 p-1 rounded transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                        title="Удалить поле"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>

                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Блок: Добавление нового поля */}
          <form onSubmit={handleAddColumn} className="bg-gray-900/30 p-4 rounded-xl border border-gray-700 flex items-end gap-3">
            <div className="flex-1 space-y-1.5">
              <label className="block text-xs text-gray-400 font-medium">Новое поле</label>
              <input
                type="text"
                value={newColumnName}
                onChange={(e) => setNewColumnName(e.target.value)}
                placeholder="user_id"
                className="w-full bg-gray-900 border border-gray-700 rounded-lg px-3 py-1.5 text-sm font-mono focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="w-44 space-y-1.5">
              <label className="block text-xs text-gray-400 font-medium">Тип данных</label>
              <select
                value={newColumnType}
                onChange={(e) => setNewColumnType(e.target.value)}
                className="w-full bg-gray-900 border border-gray-700 rounded-lg px-3 py-1.5 text-sm font-mono focus:outline-none focus:border-blue-500 text-gray-300"
              >
                {supportedTypes.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              className="bg-blue-600 hover:bg-blue-700 px-4 py-2 rounded-lg text-sm transition-colors font-medium flex items-center gap-1 shrink-0 h-[38px]"
            >
              <Plus size={16} />
              Добавить
            </button>
          </form>
        </div>

        {/* Футер модалки */}
        <div className="p-4 border-t border-gray-700 flex justify-end gap-2 bg-gray-850">
          <button
            onClick={onClose}
            className="px-5 py-2 bg-gray-700 hover:bg-gray-600 rounded-lg text-sm font-medium transition-colors"
          >
            Закрыть и применить
          </button>
        </div>
      </div>
    </div>
  );
}