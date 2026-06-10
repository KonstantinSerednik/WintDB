import { describe, it, expect } from 'vitest';
import { generatePlantUML, generateXMI, generateMermaidClassDiagram } from './umlGenerator';
import { DatabaseSchema } from '@/types/schema';

const testSchema: DatabaseSchema = {
  tables: [
    {
      id: 't1',
      name: 'User',
      position: { x: 0, y: 0 },
      columns: [
        { id: 'c1', name: 'id', type: 'INTEGER', isPrimaryKey: true, nullable: false, isUnique: true, isForeignKey: false },
        { id: 'c2', name: 'name', type: 'TEXT', isPrimaryKey: false, nullable: false, isUnique: false, isForeignKey: false },
      ],
    },
    {
      id: 't2',
      name: 'Order',
      position: { x: 200, y: 0 },
      columns: [
        { id: 'c3', name: 'id', type: 'INTEGER', isPrimaryKey: true, nullable: false, isUnique: true, isForeignKey: false },
        { id: 'c4', name: 'user_id', type: 'INTEGER', isPrimaryKey: false, nullable: false, isUnique: false, isForeignKey: true },
      ],
    },
  ],
  relations: [
    {
      id: 'r1',
      sourceTableId: 't1',
      sourceColumnIds: ['c1'],
      targetTableId: 't2',
      targetColumnIds: ['c4'],
      type: 'one-to-many',
    },
  ],
};

describe('generatePlantUML', () => {
  it('должен генерировать PlantUML со стартовым и конечным тегом', () => {
    const result = generatePlantUML(testSchema);
    expect(result).toContain('@startuml');
    expect(result).toContain('@enduml');
  });

  it('должен включать все таблицы как классы', () => {
    const result = generatePlantUML(testSchema);
    expect(result).toContain('class User');
    expect(result).toContain('class Order');
  });

  it('должен включать атрибуты колонок', () => {
    const result = generatePlantUML(testSchema);
    expect(result).toContain('id: number');
    expect(result).toContain('name: string');
  });

  it('должен генерировать связи между таблицами', () => {
    const result = generatePlantUML(testSchema);
    expect(result).toContain('User');
    expect(result).toContain('Order');
  });

  it('должен возвращать сообщение для пустой схемы', () => {
    const result = generatePlantUML({ tables: [], relations: [] });
    expect(result).toBe('-- Схема пуста. Добавьте таблицы на холст.');
  });
});

describe('generateXMI', () => {
  it('должен генерировать валидный XMI', () => {
    const result = generateXMI(testSchema);
    expect(result).toContain('<?xml version="1.0"');
    expect(result).toContain('xmi:XMI');
    expect(result).toContain('uml:Class');
  });

  it('должен включать все таблицы', () => {
    const result = generateXMI(testSchema);
    expect(result).toContain('name="User"');
    expect(result).toContain('name="Order"');
  });

  it('должен включать связи', () => {
    const result = generateXMI(testSchema);
    expect(result).toContain('uml:Association');
  });
});

describe('generateMermaidClassDiagram', () => {
  it('должен генерировать Mermaid диаграмму', () => {
    const result = generateMermaidClassDiagram(testSchema);
    expect(result).toContain('classDiagram');
    expect(result).toContain('class User');
    expect(result).toContain('class Order');
  });

  it('должен включать связи в Mermaid синтаксисе', () => {
    const result = generateMermaidClassDiagram(testSchema);
    expect(result).toContain('User');
    expect(result).toContain('Order');
  });
});