import { Handle, Position } from '@reactflow/core';
import { useGraphStore } from '@/stores/graphStore';
import { Table } from '@/types/schema';

interface TableNodeProps {
  data: {
    table: Table;
    onEdit: (tableId: string) => void;
  };
  id: string;
}

export default function TableNode({ data, id }: TableNodeProps) {
  const { table, onEdit } = data;
  const selectedTableId = useGraphStore((state) => state.selectedTableId);
  const setSelectedTable = useGraphStore((state) => state.setSelectedTable);
  const deleteTable = useGraphStore((state) => state.deleteTable);
  const isSelected = selectedTableId === id;

  return (
    <div
      className={`bg-gray-800 rounded-lg border-2 shadow-xl w-64 transition-all ${
        isSelected ? 'border-blue-500 shadow-blue-500/20' : 'border-gray-700'
      }`}
      onClick={(e) => {
        e.stopPropagation();
        setSelectedTable(id);
      }}
      onDoubleClick={() => onEdit(id)}
    >
      {/* Шапка таблицы */}
      <div className="bg-gray-700 px-3 py-2 rounded-t-lg font-semibold flex justify-between items-center border-b border-gray-600">
        <span className="text-gray-100 font-medium truncate">{table.name}</span>
        <button
          className="text-gray-400 hover:text-red-400 text-xs p-1 transition-colors"
          onClick={(e) => {
            e.stopPropagation();
            if (confirm(`Удалить таблицу "${table.name}"?`)) {
              deleteTable(id);
            }
          }}
        >
          ✕
        </button>
      </div>

      {/* Список колонок */}
      <div className="divide-y divide-gray-700/50 text-sm bg-gray-850/50 rounded-b-lg">
        {table.columns.map((col) => (
          <div 
            key={col.id} 
            className="px-3 py-1.5 flex justify-between items-center font-mono relative group hover:bg-gray-700/30"
          >
            {/* Левый Handle (Входной порт для Foreign Key) */}
            <Handle
              type="target"
              position={Position.Left}
              id={col.id}
              className="w-2 h-2 !bg-blue-500 opacity-0 group-hover:opacity-100 transition-opacity"
              style={{ left: '-5px' }}
            />

            <div className="flex items-center gap-1.5 truncate">
              {col.isPrimaryKey && <span className="text-yellow-500 text-xs" title="Primary Key">🔑</span>}
              {col.isForeignKey && <span className="text-blue-400 text-xs font-bold" title="Foreign Key">FK</span>}
              <span className={`truncate ${col.isPrimaryKey ? 'text-yellow-400 font-medium' : 'text-gray-300'}`}>
                {col.name}
              </span>
            </div>
            
            <span className="text-gray-500 text-xs ml-2 uppercase shrink-0">{col.type}</span>

            {/* Правый Handle (Выходной порт для Primary Key) */}
            <Handle
              type="source"
              position={Position.Right}
              id={col.id}
              className="w-2 h-2 !bg-yellow-500 opacity-0 group-hover:opacity-100 transition-opacity"
              style={{ right: '-5px' }}
            />
          </div>
        ))}
        
        {table.columns.length === 0 && (
          <div className="p-3 text-xs text-gray-500 italic text-center">
            Нет колонок. Двойной клик для редактирования
          </div>
        )}
      </div>
    </div>
  );
}