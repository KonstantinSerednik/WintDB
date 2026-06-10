# 🛠 Руководство разработчика WintDB

Это руководство предназначено для разработчиков, которые хотят внести вклад в проект или понять его внутреннее устройство.

## 📋 Быстрый старт

### Требования
- Node.js 18+
- npm 9+
- Современный браузер (Chrome, Firefox, Edge)

### Установка
```bash
# Клонировать репозиторий
git clone https://github.com/your-org/wintdb.git

# Перейти в директорию проекта
cd wintdb

# Установить зависимости
npm install

# Запустить в режиме разработки
npm run dev
```

## 🏗 Структура проекта

```
wintdb/
├── src/                      # Исходный код приложения
│   ├── components/           # React компоненты
│   │   ├── Canvas.tsx        # Холст с React Flow
│   │   ├── TableNode.tsx     # Кастомный узел таблицы
│   │   ├── Toolbar.tsx       # Верхняя панель инструментов
│   │   ├── Sidebar.tsx       # Боковая панель навигации
│   │   ├── DbBrowser.tsx     # Браузер данных
│   │   ├── EditTableModal.tsx # Редактор таблиц
│   │   └── ImportSQLModal.tsx # Импорт SQL
│   ├── stores/               # State Management (Zustand)
│   │   └── graphStore.ts     # Глобальное состояние
│   ├── types/                # TypeScript типы
│   │   └── schema.ts         # Схемы данных
│   ├── utils/                # Утилиты и сервисы
│   │   ├── sqlParser.ts      # Парсер SQL
│   │   ├── sqlGenerator.ts   # Генератор SQL
│   │   ├── dagreLayout.ts    # Алгоритмы выравнивания
│   │   └── ShemaDiff.ts      # Сравнение схем
│   ├── hooks/                # Кастомные React hooks
│   ├── styles/               # Глобальные стили
│   └── App.tsx               # Корневой компонент
├── electron/                 # Electron основной процесс
│   ├── main.ts               # Основной процесс
│   └── preload.ts            # Preload скрипт
├── public/                   # Статические ресурсы
├── package.json              # Зависимости и скрипты
├── tsconfig.json             # TypeScript конфигурация
├── vite.config.ts            # Vite конфигурация
└── tailwind.config.js        # Tailwind конфигурация
```

## 🎨 Ключевые концепции

### 1. State Management с Zustand

Глобальное состояние приложения хранится в `graphStore.ts`. Основные состояния:

```typescript
interface GraphStore {
  tables: Table[];           // Список таблиц
  relations: Relation[];     // Связи между таблицами
  selectedTableId: string | null;
  activeTab: 'canvas' | 'browser';
  viewMode: 'diagram' | 'browser';
  
  // CRUD операции
  addTable: (table) => void;
  updateTable: (id, updates) => void;
  deleteTable: (id) => void;
  addRelation: (tableId, colId, targetTableId, targetColId) => void;
  // ... другие методы
}
```

### 2. Визуализация с React Flow

Холст построен на основе React Flow. Основные компоненты:

- **Canvas:** Контейнер с ReactFlowProvider
- **TableNode:** Кастомный узел для отображения таблиц
- **Handles:** Порты для создания связей (слева - FK, справа - PK)

### 3. Парсинг SQL

`sqlParser.ts` преобразует SQL CREATE TABLE statements в внутреннюю модель:

```typescript
// Пример входных данных
CREATE TABLE users (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT UNIQUE,
  FOREIGN KEY (id) REFERENCES users(id)
);

// Преобразуется в:
{
  tables: [{
    id: 'uuid',
    name: 'users',
    columns: [
      { id: 'uuid', name: 'id', type: 'INTEGER', isPrimaryKey: true, ... },
      { id: 'uuid', name: 'name', type: 'TEXT', nullable: false, ... }
    ],
    position: { x: 0, y: 0 }
  }],
  relations: [...]
}
```

### 4. Генерация SQL

`sqlGenerator.ts` конвертирует внутреннюю модель обратно в SQL:

```typescript
const sql = generateSQL(tables, relations, {
  dialect: 'sqlite',
  includeComments: true,
  includeForeignKeys: true
});
```

Поддерживаемые диалекты: `sqlite`, `postgresql`, `mysql`

### 5. Автоматическое выравнивание

`dagreLayout.ts` использует алгоритмы направленных ациклических графов для расстановки таблиц:

```typescript
const laidOutTables = applyDagreLayout(tables, relations, {
  nodeWidth: 250,
  nodeHeight: 100,
  nodeGap: 80,
  direction: 'LR' // Left-to-Right
});
```

## 🔧 Добавление новых функций

### Добавление нового компонента

1. Создайте файл в `src/components/MyComponent.tsx`
2. Экспортируйте в `src/components/index.ts`

```typescript
// src/components/MyComponent.tsx
export default function MyComponent() {
  return <div>My Component</div>;
}

// src/components/index.ts
export { default as MyComponent } from './MyComponent';
```

### Добавление нового типа данных

1. Обновите `src/types/schema.ts`
2. При необходимости обновите парсеры/генераторы

### Добавление новой утилиты

1. Создайте файл в `src/utils/myUtils.ts`
2. Экспортируйте в `src/utils/index.ts`

## 🧪 Тестирование

Проект использует Vitest для unit-тестирования и React Testing Library для тестирования компонентов.

### Запуск тестов

```bash
# Запустить все тесты
npm run test

# Запустить тесты в режиме наблюдения (watch mode)
npm run test -- --watch

# Запустить тесты с покрытием
npm run test:coverage

# Запустить тесты с UI
npm run test:ui
```

### Структура тестов

Тестовые файлы должны находиться рядом с тестируемым кодом и иметь суффикс `.test.ts` или `.spec.ts`:

```
src/
├── utils/
│   ├── sqlParser.ts
│   └── sqlParser.test.ts    # Тесты для парсера
├── stores/
│   ├── graphStore.ts
│   └── graphStore.test.ts   # Тесты для store
└── components/
    ├── MyComponent.tsx
    └── MyComponent.test.tsx # Тесты для компонента
```

### Пример теста

```typescript
import { describe, it, expect } from 'vitest';
import { parseSQL } from './sqlParser';

describe('SQL Parser', () => {
  it('should parse a simple CREATE TABLE statement', () => {
    const sql = `CREATE TABLE users (id INTEGER PRIMARY KEY);`;
    const result = parseSQL(sql);
    
    expect(result.tables).toHaveLength(1);
    expect(result.tables[0].name).toBe('users');
  });
});
```

### Написание тестов для компонентов

```typescript
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import MyComponent from './MyComponent';

describe('MyComponent', () => {
  it('should render correctly', () => {
    render(<MyComponent />);
    expect(screen.getByText('Hello')).toBeInTheDocument();
  });
});
```

## 📝 Стиль кода

- **TypeScript:** Строгая типизация, noUnusedLocals, noUnusedParameters
- **React:** Function компоненты, Hooks, функциональный подход
- **Стилизация:** Tailwind CSS, utility-first подход
- **Именование:** PascalCase для компонентов, camelCase для функций/переменных

## 🚀 Сборка для продакшена

```bash
# Сборка frontend
npm run build

# Сборка Electron приложения
npm run electron:build
```

Результат будет в папке `release/`

## 🐛 Отладка

### React Developer Tools
Установите расширение для браузера для отладки React компонентов.

### Electron DevTools
Открывается автоматически при запуске `npm run dev`

### Логирование
Используйте `console.log` для отладки. В продакшене замените на специализированный логгер.

## 🔄 Workflow

1. Fork репозитория
2. Создайте feature branch (`git checkout -b feature/amazing-feature`)
3. Commit изменения (`git commit -m 'Add some amazing feature'`)
4. Push в branch (`git push origin feature/amazing-feature`)
5. Откройте Pull Request

## 📚 Полезные ссылки

- [React Flow Docs](https://reactflow.dev/docs/)
- [Zustand Docs](https://github.com/pmndrs/zustand)
- [Dagre Docs](https://github.com/dagrejs/dagre)
- [sql.js Docs](https://sql.js.org/documentation/)
- [Electron Docs](https://www.electronjs.org/docs)
- [Tailwind CSS](https://tailwindcss.com/docs)

## 🤝 Вопросы и проблемы

Если у вас есть вопросы или вы нашли баг, пожалуйста, откройте Issue в GitHub репозитории.

---

Последнее обновление: 2024
