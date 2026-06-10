import initSqlJs, { Database } from 'sql.js';

let activeBrowserDb: Database | null = null;
let sqlJsInstance: any = null;

export function getBrowserDb(): Database | null {
  return activeBrowserDb;
}

export function setBrowserDb(db: Database | null) {
  if (activeBrowserDb) {
    try {
      activeBrowserDb.close();
    } catch (e) {
      console.error('Error closing old database:', e);
    }
  }
  activeBrowserDb = db;
}

export async function getSqlJs() {
  if (!sqlJsInstance) {
    // Определяем путь к wasm в зависимости от окружения
    const locateFile = (file: string) => {
      if (window.electronAPI) {
        // В Electron: файл лежит в ресурсах (или в public при разработке)
        return '/sql-wasm.wasm';
      } else {
        // В браузере: используем CDN
        return `https://sql.js.org/dist/${file}`;
      }
    };
    sqlJsInstance = await initSqlJs({ locateFile });
  }
  return sqlJsInstance;
}