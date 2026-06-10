import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import ImportSQLModal from './ImportSQLModal';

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
      tables: [],
      relations: [],
      loadSchema: vi.fn(),
    };
    return selector ? selector(state) : state;
  }),
}));

// Мокаем sqlParser
vi.mock('@/utils/sqlParser', () => ({
  parseSQL: vi.fn(() => ({
    tables: [
      { id: '1', name: 'users', columns: [], position: { x: 0, y: 0 } },
    ],
    relations: [],
  })),
}));

describe('ImportSQLModal', () => {
  it('должен рендериться с заголовком', () => {
    render(<ImportSQLModal onClose={vi.fn()} />);
    // В компоненте заголовок: "Импорт структуры SQL (DDL)"
    expect(screen.getByText('Импорт структуры SQL (DDL)')).toBeDefined();
  });

  it('должен отображать текстовое поле для ввода SQL', () => {
    render(<ImportSQLModal onClose={vi.fn()} />);
    // В компоненте плейсхолдер: "CREATE TABLE users (\n  id INTEGER PRIMARY KEY,\n  name TEXT NOT NULL\n);"
    const textarea = screen.getByPlaceholderText(/CREATE TABLE users/i);
    expect(textarea).toBeDefined();
  });

  it('должен иметь кнопку отмены', () => {
    const onClose = vi.fn();
    render(<ImportSQLModal onClose={onClose} />);
    
    const cancelButton = screen.getByText('Отмена');
    expect(cancelButton).toBeDefined();
    
    fireEvent.click(cancelButton);
    expect(onClose).toHaveBeenCalled();
  });
});