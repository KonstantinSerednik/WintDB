import { DatabaseAdapter, DatabaseConfig, QueryResult, TableInfo } from '../types';
import mysql from 'mysql2/promise';

let mysqlConnection: any = null;

export const MySQLAdapter: DatabaseAdapter = {
  async connect(config: DatabaseConfig) {
    try {
      mysqlConnection = await mysql.createConnection({
        host: config.host || 'localhost',
        port: config.port || 3306,
        user: config.user || 'root',
        password: config.password || '',
        database: config.database || 'mysql',
      });
    } catch (err: any) {
      mysqlConnection = null;
      throw new Error(`MySQL подключение не удалось: ${err.message}`);
    }
  },

  async disconnect() {
    if (mysqlConnection) {
      await mysqlConnection.end();
      mysqlConnection = null;
    }
  },

  async executeQuery(sql: string): Promise<QueryResult> {
    if (!mysqlConnection) {
      return { success: false, error: 'MySQL не подключён' };
    }
    try {
      const trimmedSql = sql.trim().toUpperCase();
      if (trimmedSql.startsWith('SELECT') || trimmedSql.startsWith('WITH') || trimmedSql.startsWith('SHOW') || trimmedSql.startsWith('DESCRIBE')) {
        const [rows] = await mysqlConnection.query(sql);
        return {
          success: true,
          data: rows,
        };
      } else {
        const [result] = await mysqlConnection.query(sql);
        return {
          success: true,
          affectedRows: result.affectedRows ?? 0,
        };
      }
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  },

  async fetchSchema(): Promise<TableInfo[]> {
    if (!mysqlConnection) {
      throw new Error('MySQL не подключён');
    }
    try {
      // Получаем список таблиц
      const [tablesResult] = await mysqlConnection.query(`
        SELECT table_name 
        FROM information_schema.tables 
        WHERE table_schema = DATABASE() 
        ORDER BY table_name
      `);

      const tables: TableInfo[] = [];

      for (const row of tablesResult) {
        const tableName: string = row.table_name;

        // Получаем колонки для каждой таблицы
        const [columnsResult] = await mysqlConnection.query(`
          SELECT 
            c.column_name,
            c.data_type,
            c.is_nullable,
            c.column_default,
            CASE WHEN pk.column_name IS NOT NULL THEN true ELSE false END as is_primary_key
          FROM information_schema.columns c
          LEFT JOIN (
            SELECT ku.column_name
            FROM information_schema.table_constraints tc
            JOIN information_schema.key_column_usage ku
              ON tc.constraint_name = ku.constraint_name
              AND tc.table_schema = ku.table_schema
            WHERE tc.constraint_type = 'PRIMARY KEY'
              AND tc.table_name = ?
              AND tc.table_schema = DATABASE()
          ) pk ON pk.column_name = c.column_name
          WHERE c.table_name = ?
            AND c.table_schema = DATABASE()
          ORDER BY c.ordinal_position
        `, [tableName, tableName]);

        tables.push({
          name: tableName,
          columns: columnsResult.map((col: any) => ({
            name: col.column_name,
            type: col.data_type,
            nullable: col.is_nullable === 'YES',
            isPrimaryKey: col.is_primary_key === 1 || col.is_primary_key === true,
            defaultValue: col.column_default,
          })),
        });
      }

      return tables;
    } catch (err: any) {
      throw new Error(`Ошибка получения схемы MySQL: ${err.message}`);
    }
  },

  async getTables(): Promise<string[]> {
    if (!mysqlConnection) {
      throw new Error('MySQL не подключён');
    }
    try {
      const [rows] = await mysqlConnection.query(`
        SELECT table_name 
        FROM information_schema.tables 
        WHERE table_schema = DATABASE() 
        ORDER BY table_name
      `);
      return rows.map((row: any) => row.table_name);
    } catch (err: any) {
      throw new Error(`Ошибка получения списка таблиц: ${err.message}`);
    }
  },
};