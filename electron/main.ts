import { app, BrowserWindow, ipcMain, dialog } from 'electron';
import * as path from 'path';
import * as fs from 'fs';
import Database from 'better-sqlite3';

let mainWindow: BrowserWindow | null = null;
let dbInstance: any = null;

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

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (dbInstance) dbInstance.close();
  if (process.platform !== 'darwin') app.quit();
});

// Нативные IPC обработчики
ipcMain.handle('db:connectAndFetchSchema', async () => {
  if (!mainWindow) return null;

  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Выберите базу данных SQLite',
    properties: ['openFile'],
    filters: [{ name: 'SQLite', extensions: ['db', 'sqlite', 'sqlite3'] }]
  });

  if (result.canceled || result.filePaths.length === 0) return null;
  const filePath = result.filePaths[0];

  try {
    if (dbInstance) dbInstance.close();
    dbInstance = new Database(filePath);

    const tablesList: any[] = dbInstance.prepare(
      "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%';"
    ).all();

    const parsedTables = tablesList.map((tRow: any, index: number) => {
      const tableName = tRow.name;
      const columnsInfo: any[] = dbInstance.prepare(`PRAGMA table_info(${tableName});`).all();
      
      const columns = columnsInfo.map((cRow: any) => ({
        id: `${tableName}_${cRow.name}`,
        name: cRow.name,
        type: cRow.type || 'TEXT',
        isPrimaryKey: cRow.pk === 1,
        isForeignKey: false,
        nullable: cRow.notnull === 0
      }));

      return {
        id: `table_${tableName}`,
        name: tableName,
        columns,
        position: { x: 100 + index * 300, y: 150 + (index % 2) * 60 }
      };
    });

    return {
      success: true,
      fileName: path.basename(filePath),
      schema: { tables: parsedTables, relations: [] }
    };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('db:executeQuery', async (_, sqlQuery: string) => {
  if (!dbInstance) {
    return { error: 'База данных не подключена. Откройте файл .sqlite через навигатор.' };
  }
  try {
    const trimmedQuery = sqlQuery.trim().toUpperCase();
    if (trimmedQuery.startsWith('SELECT') || trimmedQuery.startsWith('PRAGMA')) {
      const rows = dbInstance.prepare(sqlQuery).all();
      return { success: true, data: rows };
    } else {
      const result = dbInstance.prepare(sqlQuery).run();
      return { success: true, data: { affectedRows: result.changes, lastInsertRowid: result.lastInsertRowid } };
    }
  } catch (error: any) {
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