import { useCallback, useState, useEffect } from 'react';
import {
  ReactFlow,
  Node,
  useNodesState,
  useEdgesState,
  Connection,
} from '@reactflow/core';
import { Background } from '@reactflow/background';
import { Controls } from '@reactflow/controls';
import { MiniMap } from '@reactflow/minimap';
import '@reactflow/core/dist/style.css';
import { useGraphStore } from '@/stores/graphStore';
import TableNode from './TableNode';
import RelationEdge from './RelationEdge';
import EditTableModal from './EditTableModal';
import ContextMenu, { ContextMenuItem } from './ContextMenu';
import { applyDagreLayout } from '@/utils/dagreLayout';
import { Table } from '@/types/schema';

const nodeTypes = { tableNode: TableNode };
const edgeTypes = { relationEdge: RelationEdge };

interface ContextMenuState {
  x: number;
  y: number;
  items: ContextMenuItem[];
}

export default function Canvas() {
  const { 
    tables, 
    relations, 
    updateTablePosition, 
    addRelation,
    deleteRelation,
    deleteTable,
    addTable,
  } = useGraphStore();
  
  const [editingTableId, setEditingTableId] = useState<string | null>(null);
  const [focusColumns, setFocusColumns] = useState(false);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);

  const getFlowNodes = useCallback(() => {
    return tables.map((table) => ({
      id: table.id,
      type: 'tableNode',
      position: table.position,
      data: { table, onEdit: (id: string) => { setEditingTableId(id); setFocusColumns(false); } },
    }));
  }, [tables]);

  const getFlowEdges = useCallback(() => {
    return relations.map((rel) => {
      const sourceCol = rel.sourceColumnIds[0];
      const targetCol = rel.targetColumnIds[0];
      return {
        id: rel.id,
        source: rel.sourceTableId,
        target: rel.targetTableId,
        sourceHandle: sourceCol,
        targetHandle: targetCol,
        type: 'relationEdge',
        data: { relationType: rel.type },
      };
    });
  }, [relations]);

  const [nodes, setNodes, onNodesChange] = useNodesState(getFlowNodes());
  const [edges, setEdges, onEdgesChange] = useEdgesState(getFlowEdges());

  useEffect(() => {
    setNodes(getFlowNodes());
  }, [tables, setNodes, getFlowNodes]);

  useEffect(() => {
    setEdges(getFlowEdges());
  }, [relations, setEdges, getFlowEdges]);

  const onNodeDragStop = useCallback(
    (_: React.MouseEvent, node: Node) => {
      updateTablePosition(node.id, node.position);
    },
    [updateTablePosition]
  );

  const onConnect = useCallback(
    (connection: Connection) => {
      if (connection.source && connection.target && connection.sourceHandle && connection.targetHandle) {
        addRelation(
          connection.source,
          connection.sourceHandle,
          connection.target,
          connection.targetHandle
        );
      }
    },
    [addRelation]
  );

  const onNodeContextMenu = useCallback(
    (event: React.MouseEvent, node: Node) => {
      event.preventDefault();
      const tableId = node.id;
      setContextMenu({
        x: event.clientX,
        y: event.clientY,
        items: [
          {
            label: 'Редактировать',
            action: () => { setEditingTableId(tableId); setFocusColumns(false); },
          },
          {
            label: 'Добавить колонку',
            action: () => { setEditingTableId(tableId); setFocusColumns(true); },
          },
          {
            label: 'Удалить таблицу',
            action: () => {
              const table = tables.find(t => t.id === tableId);
              if (table && confirm(`Удалить таблицу "${table.name}" и все её связи?`)) {
                deleteTable(tableId);
              }
            },
            danger: true,
          },
        ],
      });
    },
    [tables, deleteTable]
  );

  const onEdgeContextMenu = useCallback(
    (event: React.MouseEvent, edge: any) => {
      event.preventDefault();
      setContextMenu({
        x: event.clientX,
        y: event.clientY,
        items: [
          {
            label: 'Удалить связь',
            action: () => deleteRelation(edge.id),
            danger: true,
          },
        ],
      });
    },
    [deleteRelation]
  );

  const onPaneContextMenu = useCallback(
    (event: React.MouseEvent | any) => {
      event.preventDefault();
      setContextMenu({
        x: event.clientX || 0,
        y: event.clientY || 0,
        items: [
          {
            label: 'Создать таблицу',
            action: () => {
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
            },
            shortcut: 'Ctrl+N',
          },
          {
            label: 'Авто-выравнивание',
            action: () => {
              if (tables.length === 0) return;
              const laidOutTables = applyDagreLayout(tables, relations, {
                nodeWidth: 250,
                nodeHeight: 100,
                nodeGap: 80,
                direction: 'LR',
              });
              laidOutTables.forEach((t) => {
                updateTablePosition(t.id, t.position);
              });
            },
          },
          {
            label: 'Импорт SQL',
            action: () => {
              const input = document.createElement('input');
              input.type = 'file';
              input.accept = '.sql';
              input.onchange = async (e: any) => {
                const file = e.target.files?.[0];
                if (file) {
                  const text = await file.text();
                  const { parseSQL } = await import('@/utils/sqlParser');
                  const schema = parseSQL(text);
                  useGraphStore.getState().loadSchema(schema);
                }
              };
              input.click();
            },
          },
        ],
      });
    },
    [tables, relations, addTable, updateTablePosition]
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
        onNodeContextMenu={onNodeContextMenu}
        onEdgeContextMenu={onEdgeContextMenu}
        onPaneContextMenu={onPaneContextMenu}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        fitView
      >
        <Background color="#374151" gap={16} size={1} />
        <Controls className="bg-gray-800 border-gray-700 text-white fill-white [&>button]:border-gray-700 [&>button]:bg-gray-800 hover:[&>button]:bg-gray-700" />
        <MiniMap className="bg-gray-800 border border-gray-700 rounded-lg overflow-hidden" nodeColor="#4b5563" maskColor="rgba(0,0,0,0.4)" />
      </ReactFlow>

      {contextMenu && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          items={contextMenu.items}
          onClose={() => setContextMenu(null)}
        />
      )}

      {editingTableId && (
        <EditTableModal
          tableId={editingTableId}
          focusColumns={focusColumns}
          onClose={() => { setEditingTableId(null); setFocusColumns(false); }}
        />
      )}
    </div>
  );
}