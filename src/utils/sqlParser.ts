import { DatabaseSchema, Table, Column, Relation } from '@/types/schema';

export function parseSQL(sqlText: string): DatabaseSchema {
  const tables: Table[] = [];
  const relations: Relation[] = [];
  const tempRelations: { sourceTable: string; sourceCol: string; targetTable: string; targetCol: string }[] = [];

  // Очищаем от комментариев и разбиваем на отдельные команды CREATE TABLE
  const cleanSql = sqlText.replace(/--.*$/gm, '');
  const createTableBlocks = cleanSql.match(/CREATE\s+TABLE\s+[\s\S]*?\);/gi) || [];

  createTableBlocks.forEach((block, index) => {
    // Извлекаем имя таблицы
    const tableNameMatch = block.match(/CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(\w+)/i);
    if (!tableNameMatch) return;
    const tableName = tableNameMatch[1];
    const tableId = crypto.randomUUID();

    // Вытаскиваем тело со списком колонок и ключей (внутри главных скобок)
    const bodyStart = block.indexOf('(');
    const bodyEnd = block.lastIndexOf(')');
    const body = block.substring(bodyStart + 1, bodyEnd);

    // Разбиваем тело по запятым, игнорируя запятые внутри параметров (например, DECIMAL(10,2))
    const lines: string[] = [];
    let currentLine = '';
    let depth = 0;

    for (let i = 0; i < body.length; i++) {
      const char = body[i];
      if (char === '(') depth++;
      if (char === ')') depth--;
      if (char === ',' && depth === 0) {
        lines.push(currentLine.trim());
        currentLine = '';
      } else {
        currentLine += char;
      }
    }
    if (currentLine.trim()) lines.push(currentLine.trim());

    const columns: Column[] = [];

    lines.forEach((line) => {
      // Проверяем FOREIGN KEY на уровне таблицы
      const tableFkMatch = line.match(/FOREIGN\s+KEY\s*\((\w+)\)\s*REFERENCES\s+(\w+)\s*\((\w+)\)/i);
      if (tableFkMatch) {
        const [_, localColName, refTableName, refColName] = tableFkMatch;
        tempRelations.push({
          sourceTable: refTableName,
          sourceCol: refColName,
          targetTable: tableName,
          targetCol: localColName,
        });
        return;
      }

      // CONSTRAINT FOREIGN KEY
      const constraintFkMatch = line.match(/CONSTRAINT\s+\w+\s+FOREIGN\s+KEY\s*\((\w+)\)\s*REFERENCES\s+(\w+)\s*\((\w+)\)/i);
      if (constraintFkMatch) {
        const [_, localColName, refTableName, refColName] = constraintFkMatch;
        tempRelations.push({
          sourceTable: refTableName,
          sourceCol: refColName,
          targetTable: tableName,
          targetCol: localColName,
        });
        return;
      }

      // Парсинг обычной колонки
      const tokens = line.split(/\s+/);
      if (tokens.length < 2) return;
      const colName = tokens[0].replace(/[`"']/g, '');
      const colTypeRaw = tokens.slice(1).find(t => /^[A-Za-z]/.test(t)) || tokens[1];
      const colType = colTypeRaw.toUpperCase();
      const colId = crypto.randomUUID();

      const isPrimaryKey = /PRIMARY\s+KEY/i.test(line);
      const isNotNull = /NOT\s+NULL/i.test(line);
      const isUnique = /UNIQUE/i.test(line);
      const defaultValueMatch = line.match(/DEFAULT\s+(['"]?)([^'",\s]+)\1/i);

      columns.push({
        id: colId,
        name: colName,
        type: colType || 'TEXT',
        isPrimaryKey,
        isForeignKey: false,
        nullable: !isNotNull,
        isUnique,
        defaultValue: defaultValueMatch ? defaultValueMatch[2] : undefined,
      });
    });

    tables.push({
      id: tableId,
      name: tableName,
      columns,
      position: { x: 100 + index * 250, y: 150 + (index % 3) * 100 },
    });
  });

  // Второй проход: создаём связи, сопоставляя имена таблиц и колонок с реальными id
  for (const rel of tempRelations) {
    const sourceTable = tables.find(t => t.name === rel.sourceTable);
    const targetTable = tables.find(t => t.name === rel.targetTable);
    if (!sourceTable || !targetTable) continue;

    const sourceColumn = sourceTable.columns.find(c => c.name === rel.sourceCol);
    const targetColumn = targetTable.columns.find(c => c.name === rel.targetCol);
    if (!sourceColumn || !targetColumn) continue;

    // Помечаем целевую колонку как внешний ключ
    targetColumn.isForeignKey = true;

    relations.push({
      id: crypto.randomUUID(),
      sourceTableId: sourceTable.id,
      sourceColumnIds: [sourceColumn.id],
      targetTableId: targetTable.id,
      targetColumnIds: [targetColumn.id],
      type: 'one-to-many', // по умолчанию, можно улучшить позже
    });
  }

  return { tables, relations };
}