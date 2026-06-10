import { DatabaseSchema, Table, Column, Relation } from '@/types/schema';

/**
 * Парсер PlantUML формата для импорта UML диаграмм классов
 * Поддерживает базовый синтаксис PlantUML:
 * - Классы с полями и методами
 * - Связи между классами (ассоциации, наследование, композиции)
 * 
 * Пример формата:
 * @startuml
 * class User {
 *   +id: INTEGER
 *   +name: TEXT
 *   +email: TEXT
 * }
 * class Order {
 *   +id: INTEGER
 *   +user_id: INTEGER
 *   +total: DECIMAL
 * }
 * User ||--o{ Order : places
 * @enduml
 */

export interface UMLClass {
  name: string;
  attributes: UMLAttribute[];
  methods: UMLMethod[];
}

export interface UMLAttribute {
  name: string;
  type: string;
  visibility: 'public' | 'private' | 'protected';
  isPrimaryKey?: boolean;
  isNullable?: boolean;
}

export interface UMLMethod {
  name: string;
  returnType: string;
  parameters: string[];
  visibility: 'public' | 'private' | 'protected';
}

export interface UMLRelation {
  source: string;
  target: string;
  type: 'association' | 'inheritance' | 'composition' | 'aggregation' | 'dependency';
  sourceMultiplicity?: string;
  targetMultiplicity?: string;
  label?: string;
}

/**
 * Парсинг PlantUML текста в промежуточное представление
 */
export function parsePlantUML(plantUmlText: string): { classes: UMLClass[]; relations: UMLRelation[] } {
  const classes: UMLClass[] = [];
  const relations: UMLRelation[] = [];

  // Очищаем от комментариев и лишних пробелов
  const lines = plantUmlText
    .replace(/'.*$/gm, '') // Удаляем комментарии
    .split('\n')
    .map(line => line.trim())
    .filter(line => line.length > 0);

  // Парсинг классов
  let inClass = false;
  let currentClass: UMLClass | null = null;
  let braceDepth = 0;

  for (const line of lines) {
    // Пропускаем @startuml и @enduml
    if (line.startsWith('@startuml') || line.startsWith('@enduml')) continue;

    // Парсинг объявления класса
    const classMatch = line.match(/^class\s+(\w+)\s*\{?/i);
    if (classMatch) {
      if (line.includes('{')) {
        // class Name {
        inClass = true;
        braceDepth = 1;
        currentClass = {
          name: classMatch[1],
          attributes: [],
          methods: [],
        };
      } else {
        // class Name (тело на следующих строках)
        inClass = true;
        braceDepth = 0;
        currentClass = {
          name: classMatch[1],
          attributes: [],
          methods: [],
        };
      }
      continue;
    }

    // Парсинг содержимого класса
    if (inClass && currentClass) {
      if (line.includes('{')) {
        braceDepth++;
        continue;
      }
      if (line.includes('}')) {
        braceDepth--;
        if (braceDepth <= 0) {
          classes.push(currentClass);
          currentClass = null;
          inClass = false;
        }
        continue;
      }

      // Парсинг атрибутов: +id: INTEGER, -name: TEXT и т.д.
      const attrMatch = line.match(/^([+\-#~])?(\w+)\s*:\s*(\w+(?:\([^)]*\))?)/i);
      if (attrMatch && !line.includes('(')) {
        const [, visibility, name, type] = attrMatch;
        const visibilityMap: Record<string, 'public' | 'private' | 'protected'> = {
          '+': 'public',
          '-': 'private',
          '#': 'protected',
          '~': 'public',
        };
        
        currentClass.attributes.push({
          name,
          type: type.toUpperCase(),
          visibility: visibilityMap[visibility || '+'] || 'public',
          isPrimaryKey: name.toLowerCase() === 'id',
        });
        continue;
      }

      // Парсинг методов
      const methodMatch = line.match(/^([+\-#~])?(\w+)\s*\(([^)]*)\)\s*:\s*(\w+)/i);
      if (methodMatch) {
        const [, visibility, name, params, returnType] = methodMatch;
        const visibilityMap: Record<string, 'public' | 'private' | 'protected'> = {
          '+': 'public',
          '-': 'private',
          '#': 'protected',
          '~': 'public',
        };

        currentClass.methods.push({
          name,
          returnType,
          parameters: params.split(',').map(p => p.trim()).filter(p => p),
          visibility: visibilityMap[visibility || '+'] || 'public',
        });
      }
    }

    // Парсинг связей: User -- Order, User *-- Order, User --> Order, User --|> Order, User ||--o{ Order : places
    const relationMatch = line.match(/^(\w+)\s+([\||*#<>o]?[-.]+[|>o*#<>]{0,2})\s+(\w+)(?:\s*:\s*(.+))?$/i);
    if (relationMatch && !inClass) {
      const [, source, arrows, target, label] = relationMatch;
      
      let type: UMLRelation['type'] = 'association';
      
      // Определяем тип связи по стрелкам
      if (arrows.includes('--|>') || arrows.includes('<|--')) {
        type = 'inheritance';
      } else if (arrows.includes('*') || arrows.includes('◆')) {
        type = 'composition';
      } else if (arrows.includes('o') || arrows.includes('◇')) {
        type = 'aggregation';
      } else if (arrows.includes('..')) {
        type = 'dependency';
      }

      relations.push({
        source,
        target,
        type,
        sourceMultiplicity: arrows.includes('||') ? '1' : arrows.includes('|') ? '1' : undefined,
        targetMultiplicity: arrows.includes('{') ? '*' : arrows.includes('o') ? '0..1' : undefined,
        label,
      });
    }
  }

  return { classes, relations };
}

/**
 * Преобразование UML представления в DatabaseSchema
 */
export function umlToDatabaseSchema(
  umlClasses: UMLClass[],
  umlRelations: UMLRelation[]
): DatabaseSchema {
  const tables: Table[] = [];
  const relations: Relation[] = [];

  // Преобразуем классы в таблицы
  for (const umlClass of umlClasses) {
    const columns: Column[] = umlClass.attributes.map(attr => ({
      id: crypto.randomUUID(),
      name: attr.name,
      type: attr.type,
      nullable: !attr.isPrimaryKey,
      isPrimaryKey: attr.isPrimaryKey || false,
      isUnique: attr.isPrimaryKey || false,
      isForeignKey: false,
      defaultValue: undefined,
    }));

    tables.push({
      id: crypto.randomUUID(),
      name: umlClass.name,
      columns,
      position: { x: 0, y: 0 }, // Позиции будут определены при отображении
    });
  }

  // Преобразуем UML связи в отношения БД
  for (const umlRel of umlRelations) {
    if (umlRel.type !== 'association' && umlRel.type !== 'composition' && umlRel.type !== 'aggregation') {
      continue; // Пропускаем наследование и зависимости
    }

    const sourceTable = tables.find(t => t.name === umlRel.source);
    const targetTable = tables.find(t => t.name === umlRel.target);

    if (sourceTable && targetTable) {
      // Находим подходящие колонки для связи
      const sourcePk = sourceTable.columns.find(c => c.isPrimaryKey);
      const targetFk = targetTable.columns.find(c => 
        c.name.toLowerCase().includes(`${sourceTable.name.toLowerCase()}_id`) ||
        c.name.toLowerCase() === `${sourceTable.name.toLowerCase()}id`
      );

      if (sourcePk && targetFk) {
        targetFk.isForeignKey = true;
        relations.push({
          id: crypto.randomUUID(),
          sourceTableId: sourceTable.id,
          sourceColumnIds: [sourcePk.id],
          targetTableId: targetTable.id,
          targetColumnIds: [targetFk.id],
          type: umlRel.targetMultiplicity === '*' ? 'one-to-many' : 'one-to-one',
        });
      }
    }
  }

  return { tables, relations };
}

/**
 * Основная функция парсинга PlantUML в DatabaseSchema
 */
export function parseUML(plantUmlText: string): DatabaseSchema {
  const { classes, relations } = parsePlantUML(plantUmlText);
  return umlToDatabaseSchema(classes, relations);
}