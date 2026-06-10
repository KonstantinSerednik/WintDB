export interface ElectronAPI {
  readSqlFile: () => Promise<string | null>;
  readUmlFile: () => Promise<string | null>;
  connectAndFetchSchema: () => Promise<{
    success: boolean;
    fileName: string;
    schema: { tables: any[]; relations: any[] };
    error?: string;
  } | null>;
  executeQuery: (sql: string) => Promise<{ success: boolean; data?: any; error?: string }>;
  saveNewDatabase: () => Promise<{
    success: boolean;
    fileName: string;
    error?: string;
  } | null>;
  connectExternal: (config: {
    type: 'postgresql' | 'mysql';
    host?: string;
    port?: number;
    user?: string;
    password?: string;
    database?: string;
  }) => Promise<{
    success: boolean;
    fileName: string;
    schema: { tables: any[]; relations: any[] };
    error?: string;
  }>;
  disconnectExternal: () => Promise<{ success: boolean; error?: string }>;
}

declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}