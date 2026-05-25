import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { Table, Relation, Column, DatabaseSchema } from '@/types/schema';

interface GraphStore {
  tables: Table[];
  relations: Relation[];
  selectedTableId: string | null;
  
  // Состояния для Спринта 4 (DB Browser)
  viewMode: 'diagram' | 'browser';
  activeBrowserTableId: string | null;

  addTable: (table: Omit<Table, 'id'>) => void;
  updateTable: (id: string, updates: Partial<Table>) => void;
  deleteTable: (id: string) => void;
  addColumn: (tableId: string, column: Omit<Column, 'id'>) => void;
  updateColumn: (tableId: string, columnId: string, updates: Partial<Column>) => void;
  deleteColumn: (tableId: string, columnId: string) => void;
  addRelation: (relation: Omit<Relation, 'id'>) => void;
  deleteRelation: (id: string) => void;
  setSelectedTable: (id: string | null) => void;
  updateTablePosition: (id: string, position: { x: number; y: number }) => void;
  loadSchema: (schema: DatabaseSchema) => void;
  exportSchema: () => DatabaseSchema;
  
  // Экшены для управления режимами отображения
  setViewMode: (mode: 'diagram' | 'browser') => void;
  setActiveBrowserTableId: (id: string | null) => void;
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

      addTable: (table) =>
        set((state) => ({
          tables: [...state.tables, { ...table, id: crypto.randomUUID() }],
        })),

      updateTable: (id, updates) =>
        set((state) => ({
          tables: state.tables.map((t) => (t.id === id ? { ...t, ...updates } : t)),
        })),

      deleteTable: (id) =>
        set((state) => ({
          tables: state.tables.filter((t) => t.id !== id),
          // Заодно каскадно удаляем связи, где участвовала эта таблица
          relations: state.relations.filter(
            (r) => r.sourceTableId !== id && r.targetTableId !== id
          ),
          selectedTableId: state.selectedTableId === id ? null : state.selectedTableId,
          activeBrowserTableId: state.activeBrowserTableId === id ? null : state.activeBrowserTableId,
        })),

      addColumn: (tableId, column) =>
        set((state) => ({
          tables: state.tables.map((t) =>
            t.id === tableId
              ? { ...t, columns: [...t.columns, { ...column, id: crypto.randomUUID() }] }
              : t
          ),
        })),

      updateColumn: (tableId, columnId, updates) =>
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
        })),

      deleteColumn: (tableId, columnId) =>
        set((state) => ({
          tables: state.tables.map((t) =>
            t.id === tableId
              ? { ...t, columns: t.columns.filter((c) => c.id !== columnId) }
              : t
          ),
          // Убираем связи, если удалили привязанную к ним колонку
          relations: state.relations.filter(
            (r) => r.sourceColumnId !== columnId && r.targetColumnId !== columnId
          ),
        })),

      addRelation: (relation) =>
        set((state) => {
          // Проверяем, существует ли уже точно такая же связь, чтобы избежать дублирования
          const exists = state.relations.some(
            (r) =>
              r.sourceTableId === relation.sourceTableId &&
              r.sourceColumnId === relation.sourceColumnId &&
              r.targetTableId === relation.targetTableId &&
              r.targetColumnId === relation.targetColumnId
          );
          if (exists) return {};

          const newRelationId = crypto.randomUUID();

          // Автоматически проставляем флаг isForeignKey у дочерней колонки
          const updatedTables = state.tables.map((t) => {
            if (t.id === relation.targetTableId) {
              return {
                ...t,
                columns: t.columns.map((c) =>
                  c.id === relation.targetColumnId ? { ...c, isForeignKey: true } : c
                ),
              };
            }
            return t;
          });

          return {
            tables: updatedTables,
            relations: [...state.relations, { ...relation, id: newRelationId }],
          };
        }),

      deleteRelation: (id) =>
        set((state) => {
          const relation = state.relations.find((r) => r.id === id);
          if (!relation) return {};

          // Проверяем, есть ли другие связи, указывающие на эту же колонку
          const hasOtherFk = state.relations.some(
            (r) => r.id !== id && r.targetColumnId === relation.targetColumnId
          );

          // Если других связей нет, снимаем флаг isForeignKey с колонки
          const updatedTables = state.tables.map((t) => {
            if (!hasOtherFk && t.id === relation.targetTableId) {
              return {
                ...t,
                columns: t.columns.map((c) =>
                  c.id === relation.targetColumnId ? { ...c, isForeignKey: false } : c
                ),
              };
            }
            return t;
          });

          return {
            tables: updatedTables,
            relations: state.relations.filter((r) => r.id !== id),
          };
        }),

      setSelectedTable: (id) => set({ selectedTableId: id }),

      updateTablePosition: (id, position) =>
        set((state) => ({
          tables: state.tables.map((t) => (t.id === id ? { ...t, position } : t)),
        })),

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
    }),
    {
      name: 'wintdb-graph-storage', // Ключ в LocalStorage для сохранения состояния схемы
    }
  )
);