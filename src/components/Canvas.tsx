import { useCallback, useState, useEffect } from 'react';
import {
  ReactFlow,
  Node,
  Edge,
  useNodesState,
  useEdgesState,
  Connection,
  ReactFlowProvider,
} from '@reactflow/core';
import { Background } from '@reactflow/background';
import { Controls } from '@reactflow/controls';
import { MiniMap } from '@reactflow/minimap';
import '@reactflow/core/dist/style.css';
import { useGraphStore } from '@/stores/graphStore';
import TableNode from './TableNode';
import EditTableModal from './EditTableModal';

const nodeTypes = { tableNode: TableNode };

function CanvasContent() {
  const { 
    tables, 
    relations, 
    updateTablePosition, 
    addRelation 
  } = useGraphStore();
  
  const [editingTableId, setEditingTableId] = useState<string | null>(null);

  // Сборка узлов для React Flow из стейта Zustand
  const getFlowNodes = useCallback(() => {
    return tables.map((table) => ({
      id: table.id,
      type: 'tableNode',
      position: table.position,
      data: { table, onEdit: (id: string) => setEditingTableId(id) },
    }));
  }, [tables]);

  // Сборка связей для React Flow из отношений Zustand
  const getFlowEdges = useCallback(() => {
    return relations.map((rel) => ({
      id: rel.id,
      source: rel.sourceTableId,
      target: rel.targetTableId,
      sourceHandle: rel.sourceColumnId,
      targetHandle: rel.targetColumnId,
      animated: true,
      style: { stroke: '#3b82f6', strokeWidth: 2 },
    }));
  }, [relations]);

  const [nodes, setNodes, onNodesChange] = useNodesState(getFlowNodes());
  const [edges, setEdges, onEdgesChange] = useEdgesState(getFlowEdges());

  // Синхронизация при внешних изменениях стейта (импорт скрипта, удаление через Toolbar)
  useEffect(() => {
    setNodes(getFlowNodes());
  }, [tables, setNodes, getFlowNodes]);

  useEffect(() => {
    setEdges(getFlowEdges());
  }, [relations, setEdges, getFlowEdges]);

  // Запись новых координат в стор при завершении перетаскивания мышкой
  const onNodeDragStop = useCallback(
    (_: React.MouseEvent, node: Node) => {
      updateTablePosition(node.id, node.position);
    },
    [updateTablePosition]
  );

  // Коллбэк для соединения полей сущностей мышкой на холсте
  const onConnect = useCallback(
    (connection: Connection) => {
      if (connection.source && connection.target && connection.sourceHandle && connection.targetHandle) {
        addRelation({
          sourceTableId: connection.source,
          sourceColumnId: connection.sourceHandle,
          targetTableId: connection.target,
          targetColumnId: connection.targetHandle,
          type: '1:N',
        });
      }
    },
    [addRelation]
  );

  return (
    <div className="w-full h-full relative bg-gray-950">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onNodeDragStop={onNodeDragStop}
        onConnect={onConnect}
        nodeTypes={nodeTypes}
        fitView
      >
        <Background color="#374151" gap={16} size={1} />
        <Controls className="bg-gray-800 border-gray-700 text-white fill-white [&>button]:border-gray-700 [&>button]:bg-gray-800 hover:[&>button]:bg-gray-700" />
        <MiniMap className="bg-gray-800 border border-gray-700 rounded-lg overflow-hidden" nodeColor="#4b5563" maskColor="rgba(0,0,0,0.4)" />
      </ReactFlow>

      {/* Модальное окно свойств таблицы */}
      {editingTableId && (
        <EditTableModal
          tableId={editingTableId}
          onClose={() => setEditingTableId(null)}
        />
      )}
    </div>
  );
}

// Корневой экспорт с обязательным провайдером контекста, чтобы хук useReactFlow в Toolbar работал стабильно
export default function Canvas() {
  return (
    <ReactFlowProvider>
      <CanvasContent />
    </ReactFlowProvider>
  );
}