import { DatabaseAdapter, DatabaseConfig, QueryResult, TableInfo } from '../types';
import { Pool } from 'pg';

let pgPool: any = null;

export const PostgreSQLAdapter: DatabaseAdapter = {
  async connect(config: DatabaseConfig) {
    try {
      pgPool = new Pool({
        host: config.host || 'localhost',
        port: config.port || 5432,
        user: config.user || 'postgres',
        password: config.password || '',
        database: config.database || 'postgres',
      });
      // Проверка подключения
      const client = await pgPool.connect();
      client.release();
    } catch (err: any) {
      pgPool = null;
      throw new Error(`PostgreSQL подключение не удалось: ${err.message}`);
    }
  },

  async disconnect() {
    if (pgPool) {
      await pgPool.end();
      pgPool = null;
    }
  },

  async executeQuery(sql: string): Promise<QueryResult> {
    if (!pgPool) {
      return { success: false, error: 'PostgreSQL не подключён' };
    }
    try {
      const trimmedSql = sql.trim().toUpperCase();
      if (trimmedSql.startsWith('SELECT') || trimmedSql.startsWith('WITH') || trimmedSql.startsWith('RETURNING')) {
        const result = await pgPool.query(sql);
        return {
          success: true,
          data: result.rows,
        };
      } else {
        const result = await pgPool.query(sql);
        return {
          success: true,
          affectedRows: result.rowCount ?? 0,
        };
      }
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  },

  async fetchSchema(): Promise<TableInfo[]> {
    if (!pgPool) {
      throw new Error('PostgreSQL не подключён');
    }
    try {
      // Получаем список таблиц
      const tablesResult = await pgPool.query(`
        SELECT table_name 
        FROM information_schema.tables 
        WHERE table_schema = 'public' 
        ORDER BY table_name
      `);

      const tables: TableInfo[] = [];

      for (const row of tablesResult.rows) {
        const tableName: string = row.table_name;

        // Получаем колонки для каждой таблицы
        const columnsResult = await pgPool.query(`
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
              AND tc.table_name = $1
              AND tc.table_schema = 'public'
          ) pk ON pk.column_name = c.column_name
          WHERE c.table_name = $1
            AND c.table_schema = 'public'
          ORDER BY c.ordinal_position
        `, [tableName]);

        tables.push({
          name: tableName,
          columns: columnsResult.rows.map((col: any) => ({
            name: col.column_name,
            type: col.data_type,
            nullable: col.is_nullable === 'YES',
            isPrimaryKey: col.is_primary_key,
            defaultValue: col.column_default,
          })),
        });
      }

      return tables;
    } catch (err: any) {
      throw new Error(`Ошибка получения схемы PostgreSQL: ${err.message}`);
    }
  },

  async getTables(): Promise<string[]> {
    if (!pgPool) {
      throw new Error('PostgreSQL не подключён');
    }
    try {
      const result = await pgPool.query(`
        SELECT table_name 
        FROM information_schema.tables 
        WHERE table_schema = 'public' 
        ORDER BY table_name
      `);
      return result.rows.map((row: any) => row.table_name);
    } catch (err: any) {
      throw new Error(`Ошибка получения списка таблиц: ${err.message}`);
    }
  },
};