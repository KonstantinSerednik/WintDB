import { describe, it, expect } from 'vitest';
import { compareSchemas } from './ShemaDiff';
import { DatabaseSchema } from '@/types/schema';

function makeTable(name: string, columns: { name: string; type: string; pk?: boolean; nullable?: boolean; unique?: boolean }[]) {
  return {
    id: `id_${name}`,
    name,
    position: { x: 0, y: 0 },
    columns: columns.map((c, i) => ({
      id: `col_${name}_${i}`,
      name: c.name,
      type: c.type,
      isPrimaryKey: c.pk || false,
      nullable: c.nullable !== false,
      isUnique: c.unique || false,
      isForeignKey: false,
    })),
  };
}

describe('compareSchemas', () => {
  it('должен обнаружить добавленную таблицу', () => {
    const current: DatabaseSchema = {
      tables: [makeTable('users', [{ name: 'id', type: 'INTEGER', pk: true, nullable: false }])],
      relations: [],
    };
    const target: DatabaseSchema = { tables: [], relations: [] };
    const diffs = compareSchemas(current, target);
    expect(diffs).toHaveLength(1);
    expect(diffs[0].type).toBe('CREATE_TABLE');
    expect(diffs[0].tableName).toBe('users');
    expect(diffs[0].sql).toContain('CREATE TABLE users');
    expect(diffs[0].sql).toContain('PRIMARY KEY');
  });

  it('должен обнаружить удалённую таблицу', () => {
    const current: DatabaseSchema = { tables: [], relations: [] };
    const target: DatabaseSchema = {
      tables: [makeTable('old_table', [{ name: 'id', type: 'INTEGER', pk: true }])],
      relations: [],
    };
    const diffs = compareSchemas(current, target);
    expect(diffs).toHaveLength(1);
    expect(diffs[0].type).toBe('DROP_TABLE');
    expect(diffs[0].tableName).toBe('old_table');
    expect(diffs[0].sql).toContain('DROP TABLE');
  });

  it('должен обнаружить добавленную колонку', () => {
    const current: DatabaseSchema = {
      tables: [makeTable('users', [
        { name: 'id', type: 'INTEGER', pk: true, nullable: false },
        { name: 'email', type: 'TEXT' },
      ])],
      relations: [],
    };
    const target: DatabaseSchema = {
      tables: [makeTable('users', [
        { name: 'id', type: 'INTEGER', pk: true, nullable: false },
      ])],
      relations: [],
    };
    const diffs = compareSchemas(current, target);
    const addCols = diffs.filter(d => d.type === 'ADD_COLUMN');
    expect(addCols).toHaveLength(1);
    expect(addCols[0].columnName).toBe('email');
    expect(addCols[0].sql).toContain('ADD COLUMN');
  });

  it('должен обнаружить изменённую колонку', () => {
    const current: DatabaseSchema = {
      tables: [makeTable('users', [
        { name: 'id', type: 'BIGINT', pk: true, nullable: false },
      ])],
      relations: [],
    };
    const target: DatabaseSchema = {
      tables: [makeTable('users', [
        { name: 'id', type: 'INTEGER', pk: true, nullable: false },
      ])],
      relations: [],
    };
    const diffs = compareSchemas(current, target);
    const modCols = diffs.filter(d => d.type === 'MODIFY_COLUMN');
    expect(modCols).toHaveLength(1);
    expect(modCols[0].columnName).toBe('id');
  });

  it('должен вернуть пустой массив для идентичных схем', () => {
    const schema: DatabaseSchema = {
      tables: [makeTable('users', [{ name: 'id', type: 'INTEGER', pk: true }])],
      relations: [],
    };
    const diffs = compareSchemas(schema, schema);
    expect(diffs).toHaveLength(0);
  });

  it('должен генерировать миграционный скрипт', () => {
    const current: DatabaseSchema = {
      tables: [
        makeTable('users', [
          { name: 'id', type: 'INTEGER', pk: true, nullable: false },
          { name: 'name', type: 'TEXT', nullable: false },
        ]),
        makeTable('posts', [
          { name: 'id', type: 'INTEGER', pk: true, nullable: false },
          { name: 'title', type: 'TEXT' },
        ]),
      ],
      relations: [],
    };
    const target: DatabaseSchema = {
      tables: [
        makeTable('users', [
          { name: 'id', type: 'INTEGER', pk: true, nullable: false },
        ]),
      ],
      relations: [],
    };
    const diffs = compareSchemas(current, target);
    expect(diffs.length).toBeGreaterThan(0);
    const allSQL = diffs.map(d => d.sql).join('\n');
    expect(allSQL).toContain('CREATE TABLE');
    expect(allSQL).toContain('ALTER TABLE');
  });
});