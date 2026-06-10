import { DatabaseSchema, Table, Column, Relation } from '@/types/schema';

export function parseSQL(sqlText: string): DatabaseSchema {
  const tables: Table[] = [];
  const relations: Relation[] = [];
  // Временное хранилище для FOREIGN KEY (по именам таблиц и колонок)
  const tempRelations: { sourceTable: string; sourceCol: string; targetTable: string; targetCol: string }[] = [];

  // Удаляем комментарии
  const cleanSql = sqlText.replace(/--.*$/gm, '');
  // Ищем все CREATE TABLE
  const createTableBlocks = cleanSql.match(/CREATE\s+TABLE\s+[\s\S]*?\);/gi) || [];

  createTableBlocks.forEach((block, idx) => {
    // Имя таблицы
    const tableNameMatch = block.match(/CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(\w+)/i);
    if (!tableNameMatch) return;
    const tableName = tableNameMatch[1];
    const tableId = crypto.randomUUID();

    // Тело между скобками
    const bodyStart = block.indexOf('(');
    const bodyEnd = block.lastIndexOf(')');
    const body = block.substring(bodyStart + 1, bodyEnd);

    // Разбиваем на строки, учитывая вложенные скобки
    const lines: string[] = [];
    let current = '';
    let depth = 0;
    for (let i = 0; i < body.length; i++) {
      const ch = body[i];
      if (ch === '(') depth++;
      if (ch === ')') depth--;
      if (ch === ',' && depth === 0) {
        lines.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    if (current.trim()) lines.push(current.trim());

    const columns: Column[] = [];

    for (const line of lines) {
      // Проверяем FOREIGN KEY на уровне таблицы
      const fkMatch = line.match(/FOREIGN\s+KEY\s*\((\w+)\)\s*REFERENCES\s+(\w+)\s*\((\w+)\)/i);
      if (fkMatch) {
        const [_, localCol, refTable, refCol] = fkMatch;
        tempRelations.push({
          sourceTable: refTable,
          sourceCol: refCol,
          targetTable: tableName,
          targetCol: localCol,
        });
        continue;
      }

      // CONSTRAINT ... FOREIGN KEY ...
      const constrMatch = line.match(/CONSTRAINT\s+\w+\s+FOREIGN\s+KEY\s*\((\w+)\)\s*REFERENCES\s+(\w+)\s*\((\w+)\)/i);
      if (constrMatch) {
        const [_, localCol, refTable, refCol] = constrMatch;
        tempRelations.push({
          sourceTable: refTable,
          sourceCol: refCol,
          targetTable: tableName,
          targetCol: localCol,
        });
        continue;
      }

      // Обычная колонка
      const tokens = line.split(/\s+/);
      if (tokens.length < 2) continue;
      const colName = tokens[0].replace(/[`"']/g, '');
      const colTypeRaw = tokens.slice(1).find(t => /^[A-Za-z]/.test(t)) || tokens[1];
      const colType = colTypeRaw.toUpperCase();
      const colId = crypto.randomUUID();

      const isPrimaryKey = /PRIMARY\s+KEY/i.test(line);
      const isNotNull = /NOT\s+NULL/i.test(line);
      const isUnique = /UNIQUE/i.test(line);
      const defaultMatch = line.match(/DEFAULT\s+(['"]?)([^'",\s]+)\1/i);

      columns.push({
        id: colId,
        name: colName,
        type: colType,
        isPrimaryKey,
        isForeignKey: false,
        nullable: !isNotNull,
        isUnique,
        defaultValue: defaultMatch ? defaultMatch[2] : undefined,
      });
    }

    tables.push({
      id: tableId,
      name: tableName,
      columns,
      position: { x: 100 + (idx % 4) * 260, y: 150 + Math.floor(idx / 4) * 120 },
    });
  });

  // Второй проход: создаём связи на основе имён таблиц и колонок
  for (const rel of tempRelations) {
    const srcTable = tables.find(t => t.name === rel.sourceTable);
    const tgtTable = tables.find(t => t.name === rel.targetTable);
    if (!srcTable || !tgtTable) continue;

    const srcCol = srcTable.columns.find(c => c.name === rel.sourceCol);
    const tgtCol = tgtTable.columns.find(c => c.name === rel.targetCol);
    if (!srcCol || !tgtCol) continue;

    // Помечаем целевую колонку как внешний ключ
    tgtCol.isForeignKey = true;

    relations.push({
      id: crypto.randomUUID(),
      sourceTableId: srcTable.id,
      sourceColumnIds: [srcCol.id],
      targetTableId: tgtTable.id,
      targetColumnIds: [tgtCol.id],
      type: 'one-to-many',
    });
  }

  console.log('[parseSQL] Создано таблиц:', tables.length, 'связей:', relations.length);
  return { tables, relations };
}