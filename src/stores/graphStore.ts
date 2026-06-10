import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { Table, Relation, Column, DatabaseSchema } from '@/types/schema';

// Тип для команды (обратное действие)
interface Command {
  type: string;
  undo: () => void;
  redo: () => void;
  description?: string;
}

interface GraphStore {
  tables: Table[];
  relations: Relation[];
  selectedTableId: string | null;
  activeTab: 'canvas' | 'browser';
  
  // Состояния для DB Browser
  viewMode: 'diagram' | 'browser';
  activeBrowserTableId: string | null;

  addTable: (table: Omit<Table, 'id'>) => void;
  updateTable: (id: string, updates: Partial<Table>) => void;
  deleteTable: (id: string) => void;
  addColumn: (tableId: string, column: Omit<Column, 'id'>) => void;
  updateColumn: (tableId: string, columnId: string, updates: Partial<Column>) => void;
  deleteColumn: (tableId: string, columnId: string) => void;
  addRelation: (tableId: string, columnId: string, targetTableId: string, targetColumnId: string) => void;
  updateRelation: (id: string, updates: Partial<Relation>) => void;
  deleteRelation: (id: string) => void;
  setSelectedTable: (id: string | null) => void;
  updateTablePosition: (id: string, position: { x: number; y: number }) => void;
  loadSchema: (schema: DatabaseSchema) => void;
  exportSchema: () => DatabaseSchema;
  
  // Undo/Redo
  undoStack: Command[];
  redoStack: Command[];
  undo: () => void;
  redo: () => void;
  _pushCommand: (command: Command) => void;
  
  // Экшены для управления режимами отображения
  setActiveTab: (tab: 'canvas' | 'browser') => void;
  setViewMode: (mode: 'diagram' | 'browser') => void;
  setActiveBrowserTableId: (id: string | null) => void;
}

const MAX_STACK_SIZE = 50;

// Утилита для обрезки стека до MAX_STACK_SIZE
function trimStack<T>(stack: T[]): T[] {
  if (stack.length > MAX_STACK_SIZE) {
    return stack.slice(stack.length - MAX_STACK_SIZE);
  }
  return stack;
}

export const useGraphStore = create<GraphStore>()(
  persist(
    (set, get) => ({
      tables: [],
      relations: [],
      selectedTableId: null,
      
      
      // Дефолтные значения
      viewMode: 'diagram',
      activeBrowserTableId: null,
      activeTab: 'canvas',

      // Undo/Redo стеки
      undoStack: [],
      redoStack: [],

      _pushCommand: (command: Command) =>
        set((state) => ({
          undoStack: trimStack([...state.undoStack, command]),
          redoStack: [], // Очищаем redoStack при новом действии
        })),

      undo: () => {
        const state = get();
        const stack = [...state.undoStack];
        if (stack.length === 0) return;
        const command = stack.pop()!;
        command.undo();
        set({
          undoStack: stack,
          redoStack: trimStack([...state.redoStack, command]),
        });
      },

      redo: () => {
        const state = get();
        const stack = [...state.redoStack];
        if (stack.length === 0) return;
        const command = stack.pop()!;
        command.redo();
        set({
          redoStack: stack,
          undoStack: trimStack([...state.undoStack, command]),
        });
      },

      

      addTable: (table) => {
        const newId = crypto.randomUUID();
        const newTable = { ...table, id: newId };
        set((state) => ({
          tables: [...state.tables, newTable],
        }));
        // Пушим обратное действие: удалить эту таблицу
        get()._pushCommand({
          type: 'addTable',
          description: `Добавление таблицы ${table.name}`,
          undo: () => {
            const s = get();
            s.deleteTable(newId);
          },
          redo: () => {
            const s = get();
            s.addTable(table);
          },
        });
      },

      updateTable: (id, updates) => {
        const state = get();
        const oldTable = state.tables.find((t) => t.id === id);
        if (!oldTable) return;
        const oldUpdates = { ...updates };
        set((state) => ({
          tables: state.tables.map((t) => (t.id === id ? { ...t, ...updates } : t)),
        }));
        get()._pushCommand({
          type: 'updateTable',
          description: `Изменение таблицы ${oldTable.name}`,
          undo: () => {
            const s = get();
            s.updateTable(id, oldTable);
          },
          redo: () => {
            const s = get();
            s.updateTable(id, oldUpdates);
          },
        });
      },

      deleteTable: (id) => {
        const state = get();
        const deletedTable = state.tables.find((t) => t.id === id);
        if (!deletedTable) return;
        const relatedRelations = state.relations.filter(
          (r) => r.sourceTableId === id || r.targetTableId === id
        );
        const prevSelected = state.selectedTableId;
        const prevBrowser = state.activeBrowserTableId;

        set((state) => ({
          tables: state.tables.filter((t) => t.id !== id),
          relations: state.relations.filter(
            (r) => r.sourceTableId !== id && r.targetTableId !== id
          ),
          selectedTableId: state.selectedTableId === id ? null : state.selectedTableId,
          activeBrowserTableId: state.activeBrowserTableId === id ? null : state.activeBrowserTableId,
        }));

        get()._pushCommand({
          type: 'deleteTable',
          description: `Удаление таблицы ${deletedTable.name}`,
          undo: () => {
            const s = get();
            set({
              tables: [...s.tables, deletedTable],
              relations: [...s.relations, ...relatedRelations],
              selectedTableId: prevSelected,
              activeBrowserTableId: prevBrowser,
            });
          },
          redo: () => {
            const s = get();
            s.deleteTable(id);
          },
        });
      },

      addColumn: (tableId, column) => {
        const newId = crypto.randomUUID();
        const newColumn = { ...column, id: newId };
        set((state) => ({
          tables: state.tables.map((t) =>
            t.id === tableId
              ? { ...t, columns: [...t.columns, newColumn] }
              : t
          ),
        }));
        get()._pushCommand({
          type: 'addColumn',
          description: `Добавление колонки ${column.name}`,
          undo: () => {
            const s = get();
            s.deleteColumn(tableId, newId);
          },
          redo: () => {
            const s = get();
            s.addColumn(tableId, column);
          },
        });
      },

      updateColumn: (tableId, columnId, updates) => {
        const state = get();
        const table = state.tables.find((t) => t.id === tableId);
        if (!table) return;
        const oldColumn = table.columns.find((c) => c.id === columnId);
        if (!oldColumn) return;
        const oldUpdates = { ...updates };
        set((state) => ({
          tables: state.tables.map((t) =>
            t.id === tableId
              ? {
                  ...t,
                  columns: t.columns.map((c) =>
                    c.id === columnId ? { ...c, ...updates } : c
                  ),
                }
              : t
          ),
        }));
        get()._pushCommand({
          type: 'updateColumn',
          description: `Изменение колонки ${oldColumn.name}`,
          undo: () => {
            const s = get();
            s.updateColumn(tableId, columnId, oldColumn);
          },
          redo: () => {
            const s = get();
            s.updateColumn(tableId, columnId, oldUpdates);
          },
        });
      },

      deleteColumn: (tableId, columnId) => {
        const state = get();
        const table = state.tables.find((t) => t.id === tableId);
        if (!table) return;
        const deletedColumn = table.columns.find((c) => c.id === columnId);
        if (!deletedColumn) return;
        const relatedRelations = state.relations.filter(
          (r) => r.sourceColumnIds.includes(columnId) || r.targetColumnIds.includes(columnId)
        );

        set((state) => ({
          tables: state.tables.map((t) =>
            t.id === tableId
              ? { ...t, columns: t.columns.filter((c) => c.id !== columnId) }
              : t
          ),
          relations: state.relations.filter(
            (r) => !r.sourceColumnIds.includes(columnId) && !r.targetColumnIds.includes(columnId)
          ),
        }));

        get()._pushCommand({
          type: 'deleteColumn',
          description: `Удаление колонки ${deletedColumn.name}`,
          undo: () => {
            const s = get();
            set({
              tables: s.tables.map((t) =>
                t.id === tableId
                  ? { ...t, columns: [...t.columns, deletedColumn] }
                  : t
              ),
              relations: [...s.relations, ...relatedRelations],
            });
          },
          redo: () => {
            const s = get();
            s.deleteColumn(tableId, columnId);
          },
        });
      },

      addRelation: (tableId, columnId, targetTableId, targetColumnId) => {
        set((state) => {
          const exists = state.relations.some(
            (r) =>
              r.sourceTableId === tableId &&
              r.sourceColumnIds.includes(columnId) &&
              r.targetTableId === targetTableId &&
              r.targetColumnIds.includes(targetColumnId)
          );
          if (exists) return {};

          const newRelationId = crypto.randomUUID();

          const updatedTables = state.tables.map((t) => {
            if (t.id === targetTableId) {
              return {
                ...t,
                columns: t.columns.map((c) =>
                  c.id === targetColumnId ? { ...c, isForeignKey: true } : c
                ),
              };
            }
            return t;
          });

          return {
            tables: updatedTables,
            relations: [...state.relations, { 
              id: newRelationId, 
              sourceTableId: tableId,
              sourceColumnIds: [columnId],
              targetTableId: targetTableId,
              targetColumnIds: [targetColumnId],
              type: 'one-to-many' as const,
            }],
          };
        });

        get()._pushCommand({
          type: 'addRelation',
          description: `Добавление связи`,
          undo: () => {
            const s = get();
            const rel = s.relations.find(
              (r) => r.sourceTableId === tableId && r.targetTableId === targetTableId
            );
            if (rel) {
              s.deleteRelation(rel.id);
            }
          },
          redo: () => {
            const s = get();
            s.addRelation(tableId, columnId, targetTableId, targetColumnId);
          },
        });
      },

      updateRelation: (id, updates) => {
        const state = get();
        const oldRelation = state.relations.find((r) => r.id === id);
        if (!oldRelation) return;
        const oldUpdates = { ...updates };
        set((state) => ({
          relations: state.relations.map((r) =>
            r.id === id ? { ...r, ...updates } : r
          ),
        }));
        get()._pushCommand({
          type: 'updateRelation',
          description: `Изменение связи`,
          undo: () => {
            const s = get();
            s.updateRelation(id, oldRelation);
          },
          redo: () => {
            const s = get();
            s.updateRelation(id, oldUpdates);
          },
        });
      },

      deleteRelation: (id) => {
        const state = get();
        const relation = state.relations.find((r) => r.id === id);
        if (!relation) return;

        // Снимаем флаг isForeignKey
        set((state) => {
          const hasOtherFk = state.relations.some(
            (r) => r.id !== id && r.targetColumnIds.includes(relation.targetColumnIds[0])
          );
          const updatedTables = state.tables.map((t) => {
            if (!hasOtherFk && t.id === relation.targetTableId) {
              return {
                ...t,
                columns: t.columns.map((c) =>
                  c.id === relation.targetColumnIds[0] ? { ...c, isForeignKey: false } : c
                ),
              };
            }
            return t;
          });
          return {
            tables: updatedTables,
            relations: state.relations.filter((r) => r.id !== id),
          };
        });

        get()._pushCommand({
          type: 'deleteRelation',
          description: `Удаление связи`,
          undo: () => {
            const s = get();
            s.addRelation(
              relation.sourceTableId,
              relation.sourceColumnIds[0],
              relation.targetTableId,
              relation.targetColumnIds[0]
            );
          },
          redo: () => {
            const s = get();
            s.deleteRelation(id);
          },
        });
      },

      setSelectedTable: (id) => set({ selectedTableId: id }),

      updateTablePosition: (id, position) => {
        const state = get();
        const oldTable = state.tables.find((t) => t.id === id);
        if (!oldTable) return;
        const oldPosition = { ...oldTable.position };
        set((state) => ({
          tables: state.tables.map((t) => (t.id === id ? { ...t, position } : t)),
        }));
        get()._pushCommand({
          type: 'updateTablePosition',
          description: `Перемещение таблицы ${oldTable.name}`,
          undo: () => {
            const s = get();
            s.updateTablePosition(id, oldPosition);
          },
          redo: () => {
            const s = get();
            s.updateTablePosition(id, position);
          },
        });
      },

      loadSchema: (schema) =>
        set({
          tables: schema.tables,
          relations: schema.relations,
          selectedTableId: null,
          activeBrowserTableId: schema.tables.length > 0 ? schema.tables[0].id : null,
        }),

      exportSchema: () => ({
        tables: get().tables,
        relations: get().relations,
      }),

      setViewMode: (mode) => set({ viewMode: mode }),
      
      setActiveBrowserTableId: (id) => set({ activeBrowserTableId: id }),

      setActiveTab: (tab) => set({ activeTab: tab }),
    }),
    {
      name: 'wintdb-graph-storage',
      // Сериализуем только нужные поля (включая undo/redo стеки)
      partialize: (state) => ({
        tables: state.tables,
        relations: state.relations,
        selectedTableId: state.selectedTableId,
        activeBrowserTableId: state.activeBrowserTableId,
        viewMode: state.viewMode,
        activeTab: state.activeTab,
        undoStack: state.undoStack.map((cmd) => ({
          type: cmd.type,
          description: cmd.description,
          // Функции не сериализуются, при восстановлении стеки будут пусты
        })),
        redoStack: [],
      }),
      // При восстановлении очищаем стеки (так как функции невосстановимы)
      merge: (persisted, current) => {
        return {
          ...current,
          ...(persisted as any),
          undoStack: [],
          redoStack: [],
        };
      },
    }
  )
);

if (typeof window !== 'undefined') {
  (window as any).__wintdbStore = useGraphStore;
}