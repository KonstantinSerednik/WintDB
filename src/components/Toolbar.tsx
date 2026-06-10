import { Plus, Trash2, LayoutGrid, ZoomIn, ZoomOut, Database, Layout, Undo2, Redo2 } from 'lucide-react';
import { useGraphStore } from '@/stores/graphStore';
import { Table } from '@/types/schema';
import { useReactFlow } from '@reactflow/core';
import { applyDagreLayout } from '@/utils/dagreLayout';

export default function Toolbar() {
  const { 
    tables, 
    relations, 
    selectedTableId, 
    deleteTable, 
    addTable, 
    updateTablePosition,
    viewMode,
    setViewMode,
    undoStack,
    redoStack,
    undo,
    redo
  } = useGraphStore();

  // Хук управления зумом React Flow (работает, так как Canvas обернут в ReactFlowProvider)
  const { zoomIn, zoomOut, fitView } = useReactFlow();

  const handleAddTable = () => {
    const newTable: Omit<Table, 'id'> = {
      name: `table_${tables.length + 1}`,
      columns: [
        { 
          id: crypto.randomUUID(), 
          name: 'id', 
          type: 'INTEGER', 
          isPrimaryKey: true, 
          isForeignKey: false,
          nullable: false,
          isUnique: true
        }
      ],
      position: { x: 150 + tables.length * 40, y: 150 + tables.length * 40 },
    };
    addTable(newTable);
  };

  const handleDeleteSelected = () => {
    if (selectedTableId) {
      const table = tables.find(t => t.id === selectedTableId);
      if (table && confirm(`Удалить выбранную таблицу "${table.name}"?`)) {
        deleteTable(selectedTableId);
      }
    } else {
      alert('Выберите таблицу на холсте для удаления');
    }
  };

  const handleGridAlign = () => {
    if (tables.length === 0) return;

    // Используем Dagre для умного выравнивания
    const laidOutTables = applyDagreLayout(tables, relations, {
      nodeWidth: 250,
      nodeHeight: 100,
      nodeGap: 80,
      direction: 'LR',
    });

    // Применяем новые позиции ко всем таблицам
    laidOutTables.forEach((table) => {
      updateTablePosition(table.id, table.position);
    });

    // Центрируем камеру холста по обновленным координатам
    setTimeout(() => fitView({ duration: 400 }), 50);
  };

  return (
    <div className="flex items-center justify-between w-full text-gray-300 select-none">
      
      {/* Левая часть: Переключатель режимов приложения */}
      <div className="flex items-center">
        <div className="flex items-center bg-gray-900 p-0.5 rounded-lg border border-gray-700 mr-4">
          <button
            onClick={() => setViewMode('diagram')}
            className={`px-3 py-1 text-xs font-medium rounded-md transition-all flex items-center gap-1.5 ${
              viewMode === 'diagram' 
                ? 'bg-blue-600 text-white shadow' 
                : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            <Layout size={14} />
            <span>Схема (ER)</span>
          </button>
          <button
            onClick={() => setViewMode('browser')}
            className={`px-3 py-1 text-xs font-medium rounded-md transition-all flex items-center gap-1.5 ${
              viewMode === 'browser' 
                ? 'bg-blue-600 text-white shadow' 
                : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            <Database size={14} />
            <span>Данные (Браузер)</span>
          </button>
        </div>

        <div className="w-px h-5 bg-gray-700 mr-4"></div>

        {/* Конструкторские действия (активны только в режиме схемы) */}
        {viewMode === 'diagram' ? (
          <div className="flex items-center space-x-1">
            <button 
              onClick={handleAddTable}
              className="p-1.5 rounded hover:bg-gray-700 text-blue-400 hover:text-blue-300 transition-colors flex items-center gap-1 text-xs font-medium" 
              title="Добавить новую таблицу"
            >
              <Plus size={16} />
              <span>Таблица</span>
            </button>

            <button 
              onClick={handleDeleteSelected}
              disabled={!selectedTableId}
              className={`p-1.5 rounded transition-colors flex items-center gap-1 text-xs font-medium ${
                selectedTableId 
                  ? 'hover:bg-gray-700 text-red-400 hover:text-red-300' 
                  : 'text-gray-600 cursor-not-allowed'
              }`} 
              title="Удалить выбранную таблицу"
            >
              <Trash2 size={16} />
              <span>Удалить</span>
            </button>

            <div className="w-px h-5 bg-gray-700 mx-2"></div>

            <button 
              onClick={handleGridAlign}
              disabled={tables.length === 0}
              className={`p-1.5 rounded transition-colors flex items-center gap-1 text-xs font-medium ${
                tables.length > 0 ? 'hover:bg-gray-700 text-emerald-400 border border-transparent hover:border-emerald-500/20' : 'text-gray-600 cursor-not-allowed'
              }`} 
              title="Автоматическое умное выравнивание сущностей по сетке"
            >
              <LayoutGrid size={16} />
              <span>Alignment</span>
            </button>
          </div>
        ) : (
          <div className="text-xs text-gray-400 italic">
            Режим просмотра таблиц и выполнения прямых SQL-запросов
          </div>
        )}
      </div>

      {/* Правая часть: Управление зумом холста (только для Diagram) */}
      <div className="flex items-center space-x-2">
        {/* Undo / Redo */}
        {viewMode === 'diagram' && (
          <div className="flex items-center bg-gray-900 rounded-lg border border-gray-700 p-0.5 space-x-0.5 mr-2">
            <button 
              onClick={undo}
              disabled={undoStack.length === 0}
              className={`p-1 rounded transition-colors ${undoStack.length > 0 ? 'hover:bg-gray-700 text-gray-400 hover:text-gray-200' : 'text-gray-600 cursor-not-allowed'}`}
              title="Отменить (Ctrl+Z)"
            >
              <Undo2 size={14} />
            </button>
            <button 
              onClick={redo}
              disabled={redoStack.length === 0}
              className={`p-1 rounded transition-colors ${redoStack.length > 0 ? 'hover:bg-gray-700 text-gray-400 hover:text-gray-200' : 'text-gray-600 cursor-not-allowed'}`}
              title="Вернуть (Ctrl+Y)"
            >
              <Redo2 size={14} />
            </button>
          </div>
        )}
        {viewMode === 'diagram' && (
          <div className="flex items-center bg-gray-900 rounded-lg border border-gray-700 p-0.5 space-x-0.5">
            <button 
              onClick={() => zoomIn()} 
              className="p-1 rounded hover:bg-gray-700 text-gray-400 hover:text-gray-200 transition-colors"
              title="Приблизить"
            >
              <ZoomIn size={14} />
            </button>
            <button 
              onClick={() => zoomOut()} 
              className="p-1 rounded hover:bg-gray-700 text-gray-400 hover:text-gray-200 transition-colors"
              title="Отдалить"
            >
              <ZoomOut size={14} />
            </button>
          </div>
        )}
        <div className="text-xs text-gray-500 font-mono pr-2">WintDB Dev v0.1.0</div>
      </div>

    </div>
  );
}