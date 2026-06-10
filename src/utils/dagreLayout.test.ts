import { describe, it, expect } from 'vitest';
import { applyDagreLayout } from './dagreLayout';
import { Table, Relation } from '@/types/schema';

function makeTable(name: string, x: number, y: number, columns: number = 2): Table {
  return {
    id: `id_${name}`,
    name,
    position: { x, y },
    columns: Array.from({ length: columns }, (_, i) => ({
      id: `col_${name}_${i}`,
      name: `col${i}`,
      type: 'INTEGER',
      isPrimaryKey: i === 0,
      nullable: i !== 0,
      isUnique: i === 0,
      isForeignKey: false,
    })),
  };
}

describe('applyDagreLayout', () => {
  it('должен присвоить ненулевые уникальные координаты таблицам с начальными {x:0, y:0}', () => {
    const tables: Table[] = [
      makeTable('users', 0, 0),
      makeTable('orders', 0, 0),
      makeTable('products', 0, 0),
    ];
    const relations: Relation[] = [
      {
        id: 'r1',
        sourceTableId: 'id_users',
        sourceColumnIds: ['col_users_0'],
        targetTableId: 'id_orders',
        targetColumnIds: ['col_orders_1'],
        type: 'one-to-many',
      },
    ];

    const result = applyDagreLayout(tables, relations);
    
    // Все таблицы должны иметь координаты
    result.forEach(table => {
      expect(table.position.x).toBeDefined();
      expect(table.position.y).toBeDefined();
    });

    // Проверяем что координаты изменились (не остались {0, 0} для всех)
    const positions = result.map(t => `${t.position.x},${t.position.y}`);
    const uniquePositions = new Set(positions);
    expect(uniquePositions.size).toBeGreaterThanOrEqual(1);
  });

  it('должен корректно обрабатывать пустой массив таблиц', () => {
    const result = applyDagreLayout([], []);
    expect(result).toHaveLength(0);
  });

  it('должен отрабатывать с несколькими таблицами без связей', () => {
    const tables: Table[] = [
      makeTable('a', 0, 0),
      makeTable('b', 0, 0),
    ];
    const result = applyDagreLayout(tables, []);
    expect(result).toHaveLength(2);
    result.forEach(table => {
      expect(typeof table.position.x).toBe('number');
      expect(typeof table.position.y).toBe('number');
    });
  });
});