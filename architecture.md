# Архитектура WintDB

## Общая схема архитектуры

```mermaid
graph TB
    subgraph "UI/Presentation Layer"
        UI[Пользовательский интерфейс]
        Canvas[Холст ER-диаграммы]
        DataBrowser[Браузер данных]
        SQLConsole[SQL Консоль]
        Toolbar[Панель инструментов]
    end

    subgraph "Visual Engine"
        GraphStore[Хранилище состояния графа]
        NodeController[Контроллер узлов]
        EdgeController[Контроллер связей]
        AutoLayout[Автоматическое выравнивание]
        UndoRedo[Система undo/redo]
    end

    subgraph "Translation Layer"
        SQLParser[SQL Парсер]
        SQLGenerator[SQL Генератор]
        IR[Intermediate Representation]
        ImportExport[Импорт/Экспорт]
    end

    subgraph "Database Adapter"
        DBInterface[Интерфейс БД]
        SQLiteAdapter[SQLite Адаптер]
        PGAdapter[PostgreSQL Адаптер]
        MySQLAdapter[MySQL Адаптер]
        QueryExecutor[Исполнитель запросов]
    end

    subgraph "Infrastructure"
        Tauri[Tauri Runtime]
        FS[Файловая система]
        IPC[Межпроцессное взаимодействие]
        Config[Конфигурация]
    end

    UI --> Canvas
    UI --> DataBrowser
    UI --> SQLConsole
    
    Canvas --> GraphStore
    GraphStore --> NodeController
    GraphStore --> EdgeController
    NodeController --> AutoLayout
    
    SQLParser --> IR
    IR --> SQLGenerator
    ImportExport --> IR
    
    DBInterface --> SQLiteAdapter
    DBInterface --> PGAdapter
    DBInterface --> MySQLAdapter
    SQLiteAdapter --> QueryExecutor
    
    Tauri --> FS
    Tauri --> IPC
    
    GraphStore --> IR
    IR --> GraphStore
    QueryExecutor --> DataBrowser
    SQLConsole --> QueryExecutor
```

## Детализация слоев

### 1. UI/Presentation Layer
**Ответственность**: Рендеринг интерфейса, обработка пользовательского ввода, отображение данных.

**Компоненты**:
- `AppLayout`: Основной макет приложения
- `CanvasView`: Компонент холста с React Flow
- `TableNode`: Кастомный узел для отображения таблиц
- `RelationEdge`: Кастомное ребро для отображения связей
- `DataTableView`: Табличное представление данных
- `SQLEditor`: Редактор SQL с подсветкой синтаксиса
- `Toolbar`: Панель инструментов с действиями
- `Sidebar`: Боковая панель для навигации

### 2. Visual Engine (Graph Controller)
**Ответственность**: Управление состоянием графа, координация узлов и связей, автоматическое выравнивание.

**Модули**:
- `GraphStore`: Центральное хранилище состояния (Zustand)
- `NodeManager`: Управление созданием, удалением, перемещением узлов
- `EdgeManager`: Управление созданием, удалением, маршрутизацией связей
- `LayoutEngine`: Интеграция с Dagre.js для автоматического выравнивания
- `SelectionManager`: Управление выделением элементов
- `UndoRedoManager`: Система отмены/повтора действий

### 3. Translation Layer
**Ответственность**: Преобразование между SQL, Intermediate Representation и визуальным представлением.

**Модули**:
- `SQLParser`: Парсинг SQL скриптов в AST
- `ASTTransformer`: Преобразование AST в Intermediate Representation
- `IRValidator`: Валидация корректности IR
- `SQLGenerator`: Генерация SQL из IR
- `ImportService`: Импорт из .sql и .sqlite файлов
- `ExportService`: Экспорт в .sql и .sqlite файлы

### 4. Database Adapter
**Ответственность**: Абстракция над различными СУБД, выполнение запросов, управление соединениями.

**Модули**:
- `DatabaseAdapter`: Базовый интерфейс адаптера
- `SQLiteAdapter`: Реализация для SQLite
- `PostgreSQLAdapter`: Реализация для PostgreSQL
- `MySQLAdapter`: Реализация для MySQL
- `ConnectionPool`: Управление пулом соединений
- `QueryExecutor`: Выполнение SQL запросов
- `MetadataService`: Получение метаданных БД

### 5. Intermediate Representation (IR)
**Структура данных**:
```typescript
interface DatabaseSchema {
  tables: Table[];
  relations: Relation[];
  enums: EnumType[];
}

interface Table {
  id: string;
  name: string;
  columns: Column[];
  indexes: Index[];
  constraints: Constraint[];
  position: { x: number; y: number };
  size: { width: number; height: number };
}

interface Column {
  id: string;
  name: string;
  type: string;
  nullable: boolean;
  defaultValue?: string;
  isPrimaryKey: boolean;
  isUnique: boolean;
  isAutoIncrement: boolean;
}

interface Relation {
  id: string;
  name: string;
  sourceTableId: string;
  sourceColumnIds: string[];
  targetTableId: string;
  targetColumnIds: string[];
  type: 'one-to-one' | 'one-to-many' | 'many-to-many';
  onDelete: 'CASCADE' | 'SET NULL' | 'RESTRICT' | 'NO ACTION';
  onUpdate: 'CASCADE' | 'SET NULL' | 'RESTRICT' | 'NO ACTION';
}
```

## Поток данных

### Reverse Engineering (SQL → Визуал)
1. Пользователь загружает .sql файл
2. `ImportService` читает файл
3. `SQLParser` парсит SQL в AST
4. `ASTTransformer` конвертирует AST в IR
5. `GraphStore` обновляет состояние на основе IR
6. `CanvasView` перерисовывает диаграмму

### Forward Engineering (Визуал → SQL)
1. Пользователь редактирует диаграмму
2. `GraphStore` обновляет IR
3. Пользователь нажимает "Экспорт"
4. `SQLGenerator` генерирует SQL из IR
5. `ExportService` сохраняет SQL в файл

### Работа с данными
1. Пользователь открывает вкладку "Данные"
2. `DataTableView` запрашивает данные через `DatabaseAdapter`
3. `QueryExecutor` выполняет SELECT запрос
4. Данные отображаются в таблице
5. Пользователь редактирует ячейку
6. `QueryExecutor` выполняет UPDATE запрос
7. `DataTableView` обновляет отображение

## Коммуникация между слоями

### Событийная модель
```
Пользовательское действие → UI Event → Graph Store Update → IR Update → Visual Update
```

### IPC в Tauri
- Frontend (React) ↔ Backend (Rust) через команды Tauri
- Файловые операции через Tauri API
- Нативные диалоги через Tauri диалоги

### State Management
- Глобальное состояние: Zustand stores
- Локальное состояние: React useState/useReducer
- Кэширование: React Query для данных БД

## Масштабируемость

### Поддержка новых СУБД
1. Создать новый класс, реализующий `DatabaseAdapter`
2. Зарегистрировать в фабрике адаптеров
3. Добавить UI для выбора типа БД

### Плагинная система
1. Определить интерфейс плагина
2. Система загрузки плагинов во время выполнения
3. Хук-система для расширения функциональности

### Коллаборативные функции
1. WebSocket соединение для синхронизации
2. Operational Transform для конфликт-фри редактирования
3. Сериализация/десериализация операций

## Безопасность

### Защита данных
- Шифрование чувствительных данных (пароли БД)
- Санитизация SQL запросов
- Валидация пользовательского ввода

### Безопасность выполнения
- Изоляция запросов в песочнице
- Лимиты на выполнение запросов
- Мониторинг ресурсов

## Производительность

### Оптимизации
- Виртуализация рендеринга больших графов
- Ленивая загрузка данных таблиц
- Кэширование парсинга SQL
- Оптимизация перерисовок React

### Мониторинг
- Профилирование рендеринга
- Мониторинг использования памяти
- Логгирование медленных операций