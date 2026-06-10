import { describe, it, expect, beforeEach } from 'vitest';
import { useGraphStore } from './graphStore';
import type { Column } from '@/types/schema';

// Helper to create a full column with generated id
const createColumn = (overrides: Partial<Column> = {}): Column => ({
  id: crypto.randomUUID(),
  name: 'col',
  type: 'INTEGER',
  nullable: true,
  isPrimaryKey: false,
  isUnique: false,
  ...overrides,
});

describe('Graph Store', () => {
  beforeEach(() => {
    // Reset store state before each test
    useGraphStore.setState({
      tables: [],
      relations: [],
      selectedTableId: null,
      activeBrowserTableId: null,
      undoStack: [],
      redoStack: [],
    });
  });

  describe('Table operations', () => {
    it('should add a new table', () => {
      const state = useGraphStore.getState();
      
      state.addTable({
        name: 'users',
        columns: [
          createColumn({ name: 'id', type: 'INTEGER', isPrimaryKey: true, nullable: false }),
          createColumn({ name: 'name', type: 'VARCHAR(255)', nullable: false }),
        ],
        position: { x: 0, y: 0 },
      });

      const updatedState = useGraphStore.getState();
      expect(updatedState.tables).toHaveLength(1);
      expect(updatedState.tables[0].name).toBe('users');
      expect(updatedState.tables[0].columns).toHaveLength(2);
    });

    it('should update a table', () => {
      const state = useGraphStore.getState();
      
      state.addTable({
        name: 'users',
        columns: [createColumn({ name: 'id', type: 'INTEGER', isPrimaryKey: true, nullable: false })],
        position: { x: 0, y: 0 },
      });

      const tableId = useGraphStore.getState().tables[0].id;
      useGraphStore.getState().updateTable(tableId, { name: 'accounts' });

      const updatedState = useGraphStore.getState();
      expect(updatedState.tables[0].name).toBe('accounts');
    });

    it('should delete a table', () => {
      const state = useGraphStore.getState();
      
      state.addTable({
        name: 'users',
        columns: [createColumn({ name: 'id', type: 'INTEGER', isPrimaryKey: true, nullable: false })],
        position: { x: 0, y: 0 },
      });

      const tableId = useGraphStore.getState().tables[0].id;
      useGraphStore.getState().deleteTable(tableId);

      const updatedState = useGraphStore.getState();
      expect(updatedState.tables).toHaveLength(0);
    });

    it('should update table position', () => {
      const state = useGraphStore.getState();
      
      state.addTable({
        name: 'users',
        columns: [createColumn({ name: 'id', type: 'INTEGER', isPrimaryKey: true, nullable: false })],
        position: { x: 0, y: 0 },
      });

      const tableId = useGraphStore.getState().tables[0].id;
      useGraphStore.getState().updateTablePosition(tableId, { x: 100, y: 200 });

      const updatedState = useGraphStore.getState();
      expect(updatedState.tables[0].position).toEqual({ x: 100, y: 200 });
    });
  });

  describe('Column operations', () => {
    it('should add a column to a table', () => {
      const state = useGraphStore.getState();
      
      state.addTable({
        name: 'users',
        columns: [createColumn({ name: 'id', type: 'INTEGER', isPrimaryKey: true, nullable: false })],
        position: { x: 0, y: 0 },
      });

      const tableId = useGraphStore.getState().tables[0].id;
      useGraphStore.getState().addColumn(tableId, createColumn({
        name: 'email',
        type: 'VARCHAR(255)',
        nullable: false,
        isUnique: true,
      }));

      const updatedState = useGraphStore.getState();
      expect(updatedState.tables[0].columns).toHaveLength(2);
      expect(updatedState.tables[0].columns[1].name).toBe('email');
    });

    it('should update a column', () => {
      const state = useGraphStore.getState();
      
      state.addTable({
        name: 'users',
        columns: [createColumn({ name: 'id', type: 'INTEGER', isPrimaryKey: true, nullable: false })],
        position: { x: 0, y: 0 },
      });

      const tableId = useGraphStore.getState().tables[0].id;
      const columnId = useGraphStore.getState().tables[0].columns[0].id;
      
      useGraphStore.getState().updateColumn(tableId, columnId, { type: 'BIGINT' });

      const updatedState = useGraphStore.getState();
      expect(updatedState.tables[0].columns[0].type).toBe('BIGINT');
    });

    it('should delete a column', () => {
      const state = useGraphStore.getState();
      
      state.addTable({
        name: 'users',
        columns: [
          createColumn({ name: 'id', type: 'INTEGER', isPrimaryKey: true, nullable: false }),
          createColumn({ name: 'email', type: 'VARCHAR(255)', nullable: false }),
        ],
        position: { x: 0, y: 0 },
      });

      const tableId = useGraphStore.getState().tables[0].id;
      const columnId = useGraphStore.getState().tables[0].columns[1].id;
      
      useGraphStore.getState().deleteColumn(tableId, columnId);

      const updatedState = useGraphStore.getState();
      expect(updatedState.tables[0].columns).toHaveLength(1);
      expect(updatedState.tables[0].columns[0].name).toBe('id');
    });
  });

  describe('Relation operations', () => {
    it('should create a relation between tables', () => {
      const state = useGraphStore.getState();
      
      // Create two tables
      state.addTable({
        name: 'users',
        columns: [createColumn({ name: 'id', type: 'INTEGER', isPrimaryKey: true, nullable: false })],
        position: { x: 0, y: 0 },
      });

      state.addTable({
        name: 'orders',
        columns: [
          createColumn({ name: 'id', type: 'INTEGER', isPrimaryKey: true, nullable: false }),
          createColumn({ name: 'user_id', type: 'INTEGER', nullable: false }),
        ],
        position: { x: 200, y: 0 },
      });

      const usersTable = useGraphStore.getState().tables[0];
      const ordersTable = useGraphStore.getState().tables[1];
      const userIdColumn = ordersTable.columns.find(c => c.name === 'user_id')!;

      useGraphStore.getState().addRelation(
        usersTable.id,
        usersTable.columns[0].id,
        ordersTable.id,
        userIdColumn.id
      );

      const updatedState = useGraphStore.getState();
      expect(updatedState.relations).toHaveLength(1);
      expect(updatedState.relations[0].sourceTableId).toBe(usersTable.id);
      expect(updatedState.relations[0].targetTableId).toBe(ordersTable.id);
    });

    it('should delete a relation', () => {
      const state = useGraphStore.getState();
      
      // Create tables and relation
      state.addTable({
        name: 'users',
        columns: [createColumn({ name: 'id', type: 'INTEGER', isPrimaryKey: true, nullable: false })],
        position: { x: 0, y: 0 },
      });

      state.addTable({
        name: 'orders',
        columns: [
          createColumn({ name: 'id', type: 'INTEGER', isPrimaryKey: true, nullable: false }),
          createColumn({ name: 'user_id', type: 'INTEGER', nullable: false }),
        ],
        position: { x: 200, y: 0 },
      });

      const usersTable = useGraphStore.getState().tables[0];
      const ordersTable = useGraphStore.getState().tables[1];
      const userIdColumn = ordersTable.columns.find(c => c.name === 'user_id')!;

      useGraphStore.getState().addRelation(
        usersTable.id,
        usersTable.columns[0].id,
        ordersTable.id,
        userIdColumn.id
      );

      const relationId = useGraphStore.getState().relations[0].id;
      useGraphStore.getState().deleteRelation(relationId);

      const updatedState = useGraphStore.getState();
      expect(updatedState.relations).toHaveLength(0);
    });
  });

  describe('Schema operations', () => {
    it('should load a schema', () => {
      const state = useGraphStore.getState();
      
      state.loadSchema({
        tables: [
          {
            id: '1',
            name: 'users',
            columns: [{ id: 'c1', name: 'id', type: 'INTEGER', isPrimaryKey: true, nullable: false, isUnique: false }],
            position: { x: 0, y: 0 },
          },
        ],
        relations: [],
      });

      const updatedState = useGraphStore.getState();
      expect(updatedState.tables).toHaveLength(1);
      expect(updatedState.tables[0].name).toBe('users');
    });

    it('should export a schema', () => {
      const state = useGraphStore.getState();
      
      state.addTable({
        name: 'users',
        columns: [createColumn({ name: 'id', type: 'INTEGER', isPrimaryKey: true, nullable: false })],
        position: { x: 0, y: 0 },
      });

      const schema = useGraphStore.getState().exportSchema();
      expect(schema.tables).toHaveLength(1);
      expect(schema.tables[0].name).toBe('users');
    });
  });

  describe('Undo/Redo operations', () => {
    it('должен пушить команду в undoStack при addTable', () => {
      const state = useGraphStore.getState();
      state.addTable({
        name: 'test',
        columns: [createColumn({ name: 'id', type: 'INTEGER', isPrimaryKey: true, nullable: false })],
        position: { x: 0, y: 0 },
      });

      const updatedState = useGraphStore.getState();
      expect(updatedState.undoStack.length).toBeGreaterThan(0);
      expect(updatedState.undoStack[0].type).toBe('addTable');
    });

    it('должен очищать redoStack при новом действии', () => {
      const store = useGraphStore.getState();

      store.addTable({
        name: 'test',
        columns: [createColumn({ name: 'id', type: 'INTEGER', isPrimaryKey: true, nullable: false })],
        position: { x: 0, y: 0 },
      });

      // Делаем undo
      useGraphStore.getState().undo();
      let state = useGraphStore.getState();
      expect(state.redoStack.length).toBeGreaterThan(0);

      // Новое действие должно очистить redoStack
      state.addTable({
        name: 'test2',
        columns: [createColumn({ name: 'id', type: 'INTEGER', isPrimaryKey: true, nullable: false })],
        position: { x: 0, y: 0 },
      });

      state = useGraphStore.getState();
      expect(state.redoStack.length).toBe(0);
    });

    it('должен корректно выполнять undo для addTable', () => {
      const store = useGraphStore.getState();
      store.addTable({
        name: 'test',
        columns: [createColumn({ name: 'id', type: 'INTEGER', isPrimaryKey: true, nullable: false })],
        position: { x: 0, y: 0 },
      });

      expect(useGraphStore.getState().tables).toHaveLength(1);

      useGraphStore.getState().undo();
      expect(useGraphStore.getState().tables).toHaveLength(0);
    });

    it('должен корректно выполнять redo после undo', () => {
      const store = useGraphStore.getState();
      store.addTable({
        name: 'test',
        columns: [createColumn({ name: 'id', type: 'INTEGER', isPrimaryKey: true, nullable: false })],
        position: { x: 0, y: 0 },
      });

      useGraphStore.getState().undo();
      expect(useGraphStore.getState().tables).toHaveLength(0);

      useGraphStore.getState().redo();
      expect(useGraphStore.getState().tables).toHaveLength(1);
    });

    it('должен корректно выполнять undo для updateTable', () => {
      const store = useGraphStore.getState();
      store.addTable({
        name: 'test',
        columns: [createColumn({ name: 'id', type: 'INTEGER', isPrimaryKey: true, nullable: false })],
        position: { x: 0, y: 0 },
      });

      const tableId = useGraphStore.getState().tables[0].id;
      useGraphStore.getState().updateTable(tableId, { name: 'renamed' });
      expect(useGraphStore.getState().tables[0].name).toBe('renamed');

      useGraphStore.getState().undo();
      expect(useGraphStore.getState().tables[0].name).toBe('test');
    });

    it('должен корректно выполнять undo для deleteTable', () => {
      const store = useGraphStore.getState();
      store.addTable({
        name: 'test',
        columns: [createColumn({ name: 'id', type: 'INTEGER', isPrimaryKey: true, nullable: false })],
        position: { x: 0, y: 0 },
      });

      const tableId = useGraphStore.getState().tables[0].id;
      useGraphStore.getState().deleteTable(tableId);
      expect(useGraphStore.getState().tables).toHaveLength(0);

      useGraphStore.getState().undo();
      expect(useGraphStore.getState().tables).toHaveLength(1);
      expect(useGraphStore.getState().tables[0].name).toBe('test');
    });

    it('не должен ломаться при пустых стеках', () => {
      expect(() => useGraphStore.getState().undo()).not.toThrow();
      expect(() => useGraphStore.getState().redo()).not.toThrow();
    });
  });
});