import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('electronAPI', {
  readSqlFile: () => ipcRenderer.invoke('fs:readSqlFile'),
  readUmlFile: () => ipcRenderer.invoke('fs:readUmlFile'),
  connectAndFetchSchema: () => ipcRenderer.invoke('db:connectAndFetchSchema'),
  executeQuery: (sql: string) => ipcRenderer.invoke('db:executeQuery', sql),
  saveNewDatabase: () => ipcRenderer.invoke('db:saveNewDatabase'),
  connectExternal: (config: any) => ipcRenderer.invoke('db:connectExternal', config),
  disconnectExternal: () => ipcRenderer.invoke('db:disconnectExternal'),
});
