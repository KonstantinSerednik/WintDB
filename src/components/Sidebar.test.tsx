import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import Sidebar from './Sidebar';

// Мокаем crypto.randomUUID
if (!globalThis.crypto) {
  (globalThis as any).crypto = {};
}
if (!globalThis.crypto.randomUUID) {
  (globalThis.crypto as any).randomUUID = () => Math.random().toString(36).substring(2);
}

// Мокаем useGraphStore
vi.mock('@/stores/graphStore', () => ({
  useGraphStore: vi.fn((selector: any) => {
    const state = {
      tables: [
        { id: '1', name: 'users', columns: [], position: { x: 0, y: 0 } },
        { id: '2', name: 'orders', columns: [], position: { x: 0, y: 0 } },
      ],
      relations: [],
      selectedTableId: null,
      activeTab: 'canvas',
      viewMode: 'diagram',
      activeBrowserTableId: null,
      loadSchema: vi.fn(),
      setActiveTab: vi.fn(),
      setSelectedTable: vi.fn(),
      setViewMode: vi.fn(),
      setActiveBrowserTableId: vi.fn(),
    };
    return selector ? selector(state) : state;
  }),
}));

// Мокаем sqlGenerator
vi.mock('@/utils/sqlGenerator', () => ({
  generateSQL: vi.fn(() => '-- mock sql'),
}));

// Мокаем browserDb
vi.mock('@/utils/browserDb', () => ({
  getSqlJs: vi.fn(),
  setBrowserDb: vi.fn(),
}));

describe('Sidebar', () => {
  beforeEach(() => {
    // Мокаем window.electronAPI
    (window as any).electronAPI = undefined;
  });

  it('должен рендериться и отображать информацию о таблицах', () => {
    render(<Sidebar />);
    
    // Проверяем что заголовок отображается
    expect(screen.getByText('WintDB Navigator')).toBeDefined();
    
    // Проверяем что информация о таблицах отображается
    expect(screen.getByText('Таблицы в схеме')).toBeDefined();
    expect(screen.getByText('Активные связи')).toBeDefined();
  });

  it('должен отображать кнопки действий', () => {
    render(<Sidebar />);
    
    // Проверяем наличие кнопок
    const buttons = screen.getAllByRole('button');
    expect(buttons.length).toBeGreaterThan(0);
  });

  it('должен отображать количество таблиц', () => {
    render(<Sidebar />);
    
    // Должно быть 2 таблицы
    expect(screen.getByText('2')).toBeDefined();
  });
});