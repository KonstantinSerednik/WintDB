import { DatabaseSchema, Table, Column, Relation } from '@/types/schema';

export function parseSQL(sqlText: string): DatabaseSchema {
  const tables: Table[] = [];
  const relations: Relation[] = [];

  // Очищаем от комментариев и разбиваем на отдельные команды CREATE TABLE
  const cleanSql = sqlText.replace(/--.*$/gm, '');
  const createTableBlocks = cleanSql.match(/CREATE\s+TABLE\s+[\s\S]*?\);/gi) || [];

  createTableBlocks.forEach((block, index) => {
    // Извлекаем имя таблицы
    const tableNameMatch = block.match(/CREATE\s+TABLE\s+(\w+)/i);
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
      // Проверяем, является ли строка объявлением FOREIGN KEY на уровне таблицы
      if (/^FOREIGN\s+KEY/i.test(line)) {
        const fkMatch = line.match(/FOREIGN\s+KEY\s*\((\w+)\)\s*REFERENCES\s*(\w+)\s*\((\w+)\)/i);
        if (fkMatch) {
          const [_, localColName, refTableName, refColName] = fkMatch;
          // Сохраняем информацию о связи для последующей сборки id
          relations.push({
            id: crypto.randomUUID(),
            sourceTableId: refTableName, // Временно пишем имя, заменим на ID на втором проходе
            sourceColumnId: refColName,  // Временно пишем имя
            targetTableId: tableId,      // Здесь ID текущей таблицы уже известен
            targetColumnId: localColName, // Временно пишем имя
            type: '1:N'
          });
        }
        return;
      }

      // Парсинг обычной колонки
      const tokens = line.split(/\s+/);
      if (tokens.length < 2) return;

      const colName = tokens[0].replace(/[`"']/g, '');
      const colType = tokens[1].toUpperCase();
      const colId = crypto.randomUUID();

      const isPrimaryKey = /PRIMARY\s+KEY/i.test(line);
      const isNotNull = /NOT\s+NULL/i.test(line);
      const isUnique = /UNIQUE/i.test(line);

      columns.push({
        id: colId,
        name: colName,
        type: colType,
        isPrimaryKey,
        isForeignKey: false, // Выставим на втором проходе при связывании ребер
        isNotNull,
        isUnique
      });
    });

    // Стартовая позиция по умолчанию (выравнивание сработает позже)
    tables.push({
      id: tableId,
      name: tableName,
      columns,
      position: { x: index * 40, y: index * 40 }
    });
  });

  // Второй проход: связываем строковые имена таблиц/колонок в объектах реляций с реальными сгенерированными UUID
  const validRelations: Relation[] = [];

  relations.forEach((rel) => {
    const sourceTable = tables.find(t => t.name === rel.sourceTableId);
    const targetTable = tables.find(t => t.id === rel.targetTableId);

    if (sourceTable && targetTable) {
      const sourceCol = sourceTable.columns.find(c => c.name === rel.sourceColumnId);
      const targetCol = targetTable.columns.find(c => c.name === rel.targetColumnId);

      if (sourceCol && targetCol) {
        targetCol.isForeignKey = true; // Маркируем колонку как FK
        
        validRelations.push({
          ...rel,
          sourceTableId: sourceTable.id,
          sourceColumnId: sourceCol.id,
          targetColumnId: targetCol.id
        });
      }
    }
  });

  return { tables, relations: validRelations };
}