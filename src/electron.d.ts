export interface ElectronAPI {
  readSqlFile: () => Promise<string | null>;
  connectAndFetchSchema: () => Promise<{
    success: boolean;
    fileName: string;
    schema: { tables: any[]; relations: any[] };
    error?: string;
  } | null>;
  executeQuery: (sql: string) => Promise<{ success: boolean; data?: any; error?: string }>;
}

declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}