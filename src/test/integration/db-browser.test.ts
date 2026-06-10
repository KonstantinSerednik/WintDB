import { describe, it, expect, beforeAll } from 'vitest';

// @ts-ignore
import initSqlJs from 'sql.js';

describe('DB Browser Integration', () => {
  let SQL: any;

  beforeAll(async () => {
    SQL = await initSqlJs();
  });

  it('должен создать таблицу и вставить данные через sql.js', () => {
    const db = new SQL.Database();

    // CREATE TABLE
    db.run(`
      CREATE TABLE users (
        id INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        email TEXT UNIQUE
      )
    `);

    // INSERT
    db.run("INSERT INTO users (id, name, email) VALUES (1, 'Alice', 'alice@example.com')");
    db.run("INSERT INTO users (id, name, email) VALUES (2, 'Bob', 'bob@example.com')");

    // SELECT — проверяем что данные вставились
    const result = db.exec('SELECT * FROM users ORDER BY id');
    expect(result).toHaveLength(1);
    expect(result[0].columns).toEqual(['id', 'name', 'email']);
    expect(result[0].values).toHaveLength(2);
    expect(result[0].values[0]).toEqual([1, 'Alice', 'alice@example.com']);
    expect(result[0].values[1]).toEqual([2, 'Bob', 'bob@example.com']);

    db.close();
  });

  it('должен выполнять UPDATE и DELETE', () => {
    const db = new SQL.Database();

    db.run(`
      CREATE TABLE products (
        id INTEGER PRIMARY KEY,
        name TEXT,
        price REAL
      )
    `);
    db.run("INSERT INTO products VALUES (1, 'Laptop', 999.99)");
    db.run("INSERT INTO products VALUES (2, 'Mouse', 25.50)");

    // UPDATE
    db.run("UPDATE products SET price = 899.99 WHERE id = 1");
    let result = db.exec('SELECT price FROM products WHERE id = 1');
    expect(result[0].values[0][0]).toBe(899.99);

    // DELETE
    db.run("DELETE FROM products WHERE id = 2");
    result = db.exec('SELECT COUNT(*) FROM products');
    expect(result[0].values[0][0]).toBe(1);

    db.close();
  });

  it('должен получать метаданные таблиц', () => {
    const db = new SQL.Database();

    db.run(`
      CREATE TABLE test_table (
        id INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        age INTEGER DEFAULT 0
      )
    `);

    // Получаем список таблиц
    const tables = db.exec("SELECT name FROM sqlite_master WHERE type='table'");
    expect(tables[0].values).toContainEqual(['test_table']);

    // Получаем информацию о колонках
    const columns = db.exec('PRAGMA table_info(test_table)');
    expect(columns[0].values).toHaveLength(3);

    const colNames = columns[0].values.map((v: any[]) => v[1]);
    expect(colNames).toContain('id');
    expect(colNames).toContain('name');
    expect(colNames).toContain('age');

    db.close();
  });

  it('должен обрабатывать транзакции', () => {
    const db = new SQL.Database();

    db.run('CREATE TABLE items (id INTEGER PRIMARY KEY, value TEXT)');

    // BEGIN + COMMIT
    db.run('BEGIN');
    db.run("INSERT INTO items VALUES (1, 'first')");
    db.run("INSERT INTO items VALUES (2, 'second')");
    db.run('COMMIT');

    let result = db.exec('SELECT COUNT(*) FROM items');
    expect(result[0].values[0][0]).toBe(2);

    // ROLLBACK
    db.run('BEGIN');
    db.run("INSERT INTO items VALUES (3, 'third')");
    db.run('ROLLBACK');

    result = db.exec('SELECT COUNT(*) FROM items');
    expect(result[0].values[0][0]).toBe(2);

    db.close();
  });
});