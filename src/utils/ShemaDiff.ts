import { DatabaseSchema, Table, Column } from '@/types/schema';

export interface DiffResult {
  type: 'CREATE_TABLE' | 'DROP_TABLE' | 'ADD_COLUMN' | 'DROP_COLUMN' | 'MODIFY_COLUMN';
  tableName: string;
  columnName?: string;
  sql: string;
}

/**
 * Сравнивает две схемы данных (например, текущую на холсте и загруженную из файла .sqlite)
 * и генерирует набор DDL SQL-инструкций для приведения целевой схемы к исходному виду.
 */
export function compareSchemas(currentSchema: DatabaseSchema, targetSchema: DatabaseSchema): DiffResult[] {
  const diffs: DiffResult[] = [];

  // 1. Проверяем новые или измененные таблицы
  currentSchema.tables.forEach((currTable) => {
    const targetTable = targetSchema.tables.find((t) => t.name.toLowerCase() === currTable.name.toLowerCase());

    if (!targetTable) {
      // Таблицы нет в целевой БД — генерируем полную команду создания
      const columnDefs = currTable.columns.map((col) => {
        let def = `  ${col.name} ${col.type}`;
        if (col.isPrimaryKey) def += ' PRIMARY KEY';
        if (col.isNotNull) def += ' NOT NULL';
        if (col.isUnique) def += ' UNIQUE';
        return def;
      });

      diffs.push({
        type: 'CREATE_TABLE',
        tableName: currTable.name,
        sql: `CREATE TABLE ${currTable.name} (\n${columnDefs.join(',\n')}\n);`
      });
      return;
    }

    // Таблица существует, проверяем её колонки на добавление
    currTable.columns.forEach((currCol) => {
      const targetCol = targetTable.columns.find((c) => c.name.toLowerCase() === currCol.name.toLowerCase());

      if (!targetCol) {
        // Колонки нет — генерируем ALTER TABLE ADD COLUMN
        let def = `${currCol.name} ${currCol.type}`;
        if (currCol.isNotNull) def += ' NOT NULL DEFAULT ""'; // SQLite требует дефолтное значение при добавлении NOT NULL поля
        if (currCol.isUnique) def += ' UNIQUE';

        diffs.push({
          type: 'ADD_COLUMN',
          tableName: currTable.name,
          columnName: currCol.name,
          sql: `ALTER TABLE ${currTable.name} ADD COLUMN ${def};`
        });
      } else {
        // Колонка есть, проверяем изменение типа данных или ограничений
        if (currCol.type !== targetCol.type || currCol.isNotNull !== targetCol.isNotNull || currCol.isUnique !== targetCol.isUnique) {
          // В SQLite ALTER COLUMN не поддерживается напрямую, 
          // но мы подготавливаем SQL-комментарий или универсальный синтаксис
          diffs.push({
            type: 'MODIFY_COLUMN',
            tableName: currTable.name,
            columnName: currCol.name,
            sql: `-- Изменение поля ${currTable.name}.${currCol.name} (${targetCol.type} -> ${currCol.type})\n-- Обратите внимание: для полной миграции в SQLite может потребоваться пересоздание таблицы.`
          });
        }
      }
    });
  });

  // 2. Проверяем удаленные таблицы (которые есть в целевой схеме, но удалены на холсте)
  targetSchema.tables.forEach((targetTable) => {
    const currTable = currentSchema.tables.find((t) => t.name.toLowerCase() === targetTable.name.toLowerCase());

    if (!currTable) {
      diffs.push({
        type: 'DROP_TABLE',
        tableName: targetTable.name,
        sql: `DROP TABLE ${targetTable.name};`
      });
    }
  });

  return diffs;
}