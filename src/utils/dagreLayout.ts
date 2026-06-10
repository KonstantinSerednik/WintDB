import dagre from '@dagrejs/dagre';
import { Table, Relation } from '@/types/schema';

interface LayoutOptions {
  nodeWidth?: number;
  nodeHeight?: number;
  nodeGap?: number;
  direction?: 'TB' | 'LR' | 'BT' | 'RL';
}

/**
 * Автоматическое выравнивание таблиц с использованием алгоритма Dagre
 * @param tables Массив таблиц для расстановки
 * @param relations Массив связей между таблицами
 * @param options Опции настройки макета
 * @returns Новый массив таблиц с обновленными позициями
 */
export function applyDagreLayout(
  tables: Table[],
  relations: Relation[],
  options: LayoutOptions = {}
): Table[] {
  const {
    nodeWidth = 250,
    nodeHeight = 40,
    nodeGap = 80,
    direction = 'LR',
  } = options;

  // Создаем граф Dagre
  const g = new dagre.graphlib.Graph();
  g.setGraph({
    rankdir: direction,
    nodesep: nodeGap,
    ranksep: nodeGap,
    marginx: 80,
    marginy: 80,
  });

  g.setDefaultEdgeLabel(() => ({}));

  // Добавляем узлы (таблицы)
  tables.forEach((table) => {
    // Высота узла зависит от количества колонок
    const tableHeight = Math.max(100, 60 + table.columns.length * 24);
    g.setNode(table.id, {
      width: nodeWidth,
      height: tableHeight,
      label: table.name,
    });
  });

  // Добавляем ребра (связи)
  relations.forEach((relation) => {
    g.setEdge(relation.sourceTableId, relation.targetTableId);
  });

  // Выполняем расстановку
  dagre.layout(g);

  // Создаем новый массив таблиц с обновленными позициями
  const laidOutTables: Table[] = tables.map((table) => {
    const node = g.node(table.id);
    return {
      ...table,
      position: {
        x: node.x - nodeWidth / 2,
        y: node.y - nodeHeight / 2,
      },
    };
  });

  return laidOutTables;
}

/**
 * Выравнивание таблиц в сетку (простая альтернатива Dagre)
 */
export function applyGridLayout(
  tables: Table[],
  gapX: number = 320,
  gapY: number = 240,
  startX: number = 80,
  startY: number = 80
): Table[] {
  if (tables.length === 0) return tables;

  const cols = Math.ceil(Math.sqrt(tables.length));
  const tableHeight = 100;

  return tables.map((table, index) => {
    const col = index % cols;
    const row = Math.floor(index / cols);

    return {
      ...table,
      position: {
        x: startX + col * (gapX + 250),
        y: startY + row * (gapY + tableHeight),
      },
    };
  });
}
