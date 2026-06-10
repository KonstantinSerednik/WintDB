import { app, BrowserWindow, ipcMain, dialog } from 'electron';
import * as path from 'path';
import * as fs from 'fs';
import initSqlJs, { Database } from 'sql.js';
import { Pool } from 'pg';
import mysql from 'mysql2/promise';

// Импорты адаптеров (оставьте свои пути, если они другие)
import { PostgreSQLAdapter } from './adapters/PostgreSQLAdapter';
import { MySQLAdapter } from './adapters/MySQLAdapter';
import { DatabaseAdapter, DatabaseConfig } from './types';

let mainWindow: BrowserWindow | null = null;
let dbInstance: Database | null = null;
let currentDbPath: string | null = null;
let SQL: any = null;

// Текущий адаптер для внешних БД (PostgreSQL/MySQL)
let currentAdapter: DatabaseAdapter | null = null;
let currentAdapterType: 'sqlite' | 'postgresql' | 'mysql' = 'sqlite';

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1300,
    height: 900,
    title: 'WintDB - Database Designer',
    backgroundColor: '#0f172a',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }
}

app.whenReady().then(async () => {
  // Инициализация sql.js с локальным файлом wasm
  try {
    let wasmPath: string;
    if (process.env.VITE_DEV_SERVER_URL) {
      // Режим разработки: wasm лежит в public/
      wasmPath = path.join(__dirname, '../public/sql-wasm.wasm');
    } else {
      // Production: wasm скопирован в extraResources
      wasmPath = path.join(process.resourcesPath, 'sql-wasm.wasm');
    }
    SQL = await initSqlJs({
      locateFile: () => wasmPath
    });
    console.log('sql.js initialized with local wasm:', wasmPath);
  } catch (error) {
    console.error('Failed to initialize sql.js:', error);
  }
  createWindow();
});

app.on('window-all-closed', () => {
  // Сохраняем базу данных перед выходом
  if (dbInstance && currentDbPath) {
    try {
      const data = dbInstance.export();
      const buffer = Buffer.from(data);
      fs.writeFileSync(currentDbPath, buffer);
      console.log('Database saved to:', currentDbPath);
    } catch (error) {
      console.error('Failed to save database:', error);
    }
  }
  
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
  if (process.platform !== 'darwin') app.quit();
});

// Нативные IPC обработчики
ipcMain.handle('db:connectAndFetchSchema', async () => {
  if (!mainWindow || !SQL) return null;

  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Выберите базу данных SQLite',
    properties: ['openFile'],
    filters: [{ name: 'SQLite', extensions: ['db', 'sqlite', 'sqlite3'] }]
  });

  if (result.canceled || result.filePaths.length === 0) return null;
  const filePath = result.filePaths[0];
  currentDbPath = filePath;

  try {
    // Читаем файл базы данных
    const fileBuffer = fs.readFileSync(filePath);
    
    // Закрываем старую базу если есть
    if (dbInstance) {
      dbInstance.close();
    }
    
    // Создаем новую базу данных из файла
    dbInstance = new SQL.Database(fileBuffer);

    // Получаем список таблиц
    const tablesResult = dbInstance!.exec(
      "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name;"
    );
    
    const tablesList: any[] = tablesResult[0]?.values || [];

    const parsedTables = tablesList.map((tRow: any[], index: number) => {
      const tableName = tRow[0];
      
      // Получаем информацию о колонках через PRAGMA
      const columnsResult = dbInstance!.exec(`PRAGMA table_info("${tableName}");`);
      const columnsInfo: any[] = columnsResult?.[0]?.values || [];
      
      const columns = columnsInfo.map((cRow: any[]) => ({
        id: `${tableName}_${cRow[1]}`,
        name: cRow[1],
        type: cRow[2] || 'TEXT',
        isPrimaryKey: cRow[5] === 1,
        isForeignKey: false,
        nullable: cRow[3] === 0,
        defaultValue: cRow[4]
      }));

      return {
        id: `table_${tableName}`,
        name: tableName,
        columns,
        position: { x: 100 + index * 300, y: 150 + (index % 2) * 60 }
      };
    });

    console.log(`Loaded ${parsedTables.length} tables from ${filePath}`);

    return {
      success: true,
      fileName: path.basename(filePath),
      schema: { tables: parsedTables, relations: [] }
    };
  } catch (error: any) {
    console.error('Error loading database:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('db:executeQuery', async (_, sqlQuery: string) => {
  // Если подключена внешняя БД (PostgreSQL/MySQL), используем адаптер
  if (currentAdapter) {
    return await currentAdapter.executeQuery(sqlQuery);
  }

  // Иначе используем SQLite
  if (!dbInstance) {
    return { success: false, error: 'База данных не подключена. Откройте файл .sqlite через навигатор.' };
  }
  
  try {
    const trimmedQuery = sqlQuery.trim();
    const upperQuery = trimmedQuery.toUpperCase();
    
    // SELECT запросы - возвращаем данные
    if (upperQuery.startsWith('SELECT') || upperQuery.startsWith('PRAGMA')) {
      const result = dbInstance.exec(trimmedQuery);
      
      if (result.length === 0) {
        return { success: true, data: [] };
      }
      
      const columns = result[0].columns;
      const rows = result[0].values.map((row: any[]) => {
        const obj: any = {};
        columns.forEach((col: string, idx: number) => {
          obj[col] = row[idx];
        });
        return obj;
      });
      
      return { success: true, data: rows };
    }
    // INSERT, UPDATE, DELETE, CREATE, ALTER, DROP - мутирующие операции
    else if (['INSERT', 'UPDATE', 'DELETE', 'CREATE', 'ALTER', 'DROP', 'TRUNCATE'].some(cmd => upperQuery.startsWith(cmd))) {
      // Выполняем запрос
      const stmt = dbInstance.prepare(trimmedQuery);
      stmt.run();
      stmt.free();
      
      // Получаем lastInsertRowid
      const lastInsertRowid = dbInstance.exec("SELECT last_insert_rowid();")[0]?.values[0]?.[0];
      
      // Сохраняем изменения в файл
      if (currentDbPath) {
        const data = dbInstance.export();
        const buffer = Buffer.from(data);
        fs.writeFileSync(currentDbPath, buffer);
      }
      
      return {
        success: true,
        data: {
          affectedRows: 1,
          lastInsertRowid: lastInsertRowid
        }
      };
    }
    // Другие команды
    else {
      dbInstance.run(trimmedQuery);
      return { success: true, data: { affectedRows: 0, lastInsertRowid: null } };
    }
  } catch (error: any) {
    console.error('Query execution error:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('fs:readSqlFile', async () => {
  if (!mainWindow) return null;
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Импортировать SQL Скрипт',
    properties: ['openFile'],
    filters: [{ name: 'SQL Scripts', extensions: ['sql'] }]
  });
  if (result.canceled || result.filePaths.length === 0) return null;
  return fs.readFileSync(result.filePaths[0], 'utf-8');
});

ipcMain.handle('fs:readUmlFile', async () => {
  if (!mainWindow) return null;
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Импортировать UML диаграмму',
    properties: ['openFile'],
    filters: [
      { name: 'PlantUML Files', extensions: ['puml', 'plantuml', 'uml', 'txt'] }
    ]
  });
  if (result.canceled || result.filePaths.length === 0) return null;
  return fs.readFileSync(result.filePaths[0], 'utf-8');
});

ipcMain.handle('db:connectExternal', async (_, config: DatabaseConfig) => {
  try {
    // Закрываем предыдущее подключение если есть
    if (currentAdapter) {
      await currentAdapter.disconnect();
      currentAdapter = null;
    }
    if (dbInstance) {
      dbInstance.close();
      dbInstance = null;
    }

    if (config.type === 'postgresql') {
      currentAdapter = PostgreSQLAdapter;
      currentAdapterType = 'postgresql';
    } else if (config.type === 'mysql') {
      currentAdapter = MySQLAdapter;
      currentAdapterType = 'mysql';
    } else {
      return { success: false, error: 'Неподдерживаемый тип базы данных' };
    }

    await currentAdapter.connect(config);
    const schema = await currentAdapter.fetchSchema();

    const parsedTables = schema.map((table, index) => ({
      id: `table_${table.name}`,
      name: table.name,
      columns: table.columns.map(col => ({
        id: `${table.name}_${col.name}`,
        name: col.name,
        type: col.type,
        isPrimaryKey: col.isPrimaryKey,
        isForeignKey: false,
        nullable: col.nullable,
        defaultValue: col.defaultValue,
      })),
      position: { x: 100 + index * 300, y: 150 + (index % 2) * 60 },
    }));

    return {
      success: true,
      fileName: `${config.database} (${config.type})`,
      schema: { tables: parsedTables, relations: [] },
    };
  } catch (error: any) {
    console.error('Error connecting to external database:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('db:disconnectExternal', async () => {
  try {
    if (currentAdapter) {
      await currentAdapter.disconnect();
      currentAdapter = null;
    }
    currentAdapterType = 'sqlite';
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('db:saveNewDatabase', async () => {
  if (!mainWindow || !SQL) return null;

  const result = await dialog.showSaveDialog(mainWindow, {
    title: 'Создать новую базу данных',
    defaultPath: 'new_database.db',
    filters: [{ name: 'SQLite Database', extensions: ['db', 'sqlite'] }]
  });

  if (result.canceled || !result.filePath) return null;

  try {
    // Закрываем старую базу если есть
    if (dbInstance) {
      dbInstance.close();
    }

    // Создаем новую пустую базу данных
    dbInstance = new SQL.Database();
    currentDbPath = result.filePath;

    // Сразу сохраняем пустую базу
    const data = dbInstance!.export();
    const buffer = Buffer.from(data);
    fs.writeFileSync(result.filePath, buffer);

    console.log('New database created:', result.filePath);

    return {
      success: true,
      fileName: path.basename(result.filePath)
    };
  } catch (error: any) {
    console.error('Error creating database:', error);
    return { success: false, error: error.message };
  }
});