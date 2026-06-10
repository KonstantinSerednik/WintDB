import { describe, it, expect } from 'vitest';
import { parseSQL } from '../../utils/sqlParser';
import { generateSQL } from '../../utils/sqlGenerator';
import { useGraphStore } from '../../stores/graphStore';

describe('SQL Roundtrip Integration', () => {
  beforeEach(() => {
    useGraphStore.setState({
      tables: [],
      relations: [],
      selectedTableId: null,
      activeBrowserTableId: null,
      undoStack: [],
      redoStack: [],
    });
  });

  it('должен выполнить полный roundtrip: парсинг → загрузка → генерация → повторный парсинг', () => {
    const inputSQL = `
CREATE TABLE users (
  id INTEGER PRIMARY KEY NOT NULL UNIQUE,
  name TEXT NOT NULL,
  email TEXT UNIQUE
);

CREATE TABLE orders (
  id INTEGER PRIMARY KEY NOT NULL UNIQUE,
  user_id INTEGER NOT NULL,
  total DECIMAL(10,2),
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE products (
  id INTEGER PRIMARY KEY NOT NULL UNIQUE,
  name TEXT NOT NULL,
  price DECIMAL(10,2) NOT NULL
);
`;

    // Шаг 1: Парсим SQL
    const schema1 = parseSQL(inputSQL);
    expect(schema1.tables.length).toBeGreaterThanOrEqual(3);
    expect(schema1.relations.length).toBeGreaterThanOrEqual(1);

    // Шаг 2: Загружаем в store
    useGraphStore.getState().loadSchema(schema1);
    const stateAfterLoad = useGraphStore.getState();
    expect(stateAfterLoad.tables.length).toBe(schema1.tables.length);

    // Шаг 3: Экспортируем и генерируем SQL
    const exportedSchema = useGraphStore.getState().exportSchema();
    const generatedSQL = generateSQL(exportedSchema.tables, exportedSchema.relations, { dialect: 'sqlite' });

    // Шаг 4: Парсим результат снова
    const schema2 = parseSQL(generatedSQL);

    // Проверяем что структура идентична
    expect(schema2.tables.length).toBe(schema1.tables.length);

    // Проверяем имена таблиц
    const names1 = schema1.tables.map(t => t.name).sort();
    const names2 = schema2.tables.map(t => t.name).sort();
    expect(names2).toEqual(names1);

    // Проверяем колонки в каждой таблице
    schema1.tables.forEach(t1 => {
      const t2 = schema2.tables.find(t => t.name === t1.name);
      expect(t2).toBeDefined();
      expect(t2!.columns.length).toBe(t1.columns.length);

      t1.columns.forEach(c1 => {
        const c2 = t2!.columns.find(c => c.name === c1.name);
        expect(c2).toBeDefined();
        expect(c2!.type).toBe(c1.type);
        expect(c2!.isPrimaryKey).toBe(c1.isPrimaryKey);
        expect(c2!.nullable).toBe(c1.nullable);
        expect(c2!.isUnique).toBe(c1.isUnique);
      });
    });

    // Проверяем связи
    expect(schema2.relations.length).toBe(schema1.relations.length);
  });

  it('должен корректно обрабатывать схему с NOT NULL и UNIQUE', () => {
    const sql = `
CREATE TABLE test_table (
  id INTEGER PRIMARY KEY NOT NULL UNIQUE,
  name TEXT NOT NULL,
  email TEXT UNIQUE,
  age INTEGER
);
`;
    const schema = parseSQL(sql);
    expect(schema.tables).toHaveLength(1);

    const columns = schema.tables[0].columns;
    const idCol = columns.find(c => c.name === 'id');
    const nameCol = columns.find(c => c.name === 'name');
    const emailCol = columns.find(c => c.name === 'email');
    const ageCol = columns.find(c => c.name === 'age');

    expect(idCol?.isPrimaryKey).toBe(true);
    expect(idCol?.nullable).toBe(false);
    expect(idCol?.isUnique).toBe(true);

    expect(nameCol?.nullable).toBe(false);
    expect(nameCol?.isUnique).toBe(false);

    expect(emailCol?.nullable).toBe(true);
    expect(emailCol?.isUnique).toBe(true);

    expect(ageCol?.nullable).toBe(true);
    expect(ageCol?.isUnique).toBe(false);
  });

  it('должен обрабатывать пустой SQL', () => {
    const schema = parseSQL('');
    expect(schema.tables).toHaveLength(0);
    expect(schema.relations).toHaveLength(0);
  });
});