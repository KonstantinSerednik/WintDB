import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('electronAPI', {
  readSqlFile: () => ipcRenderer.invoke('fs:readSqlFile'),
  connectAndFetchSchema: () => ipcRenderer.invoke('db:connectAndFetchSchema'),
  executeQuery: (sql: string) => ipcRenderer.invoke('db:executeQuery'),
});