# Промт для завершения разработки WintDB

Ты разрабатываешь десктопное приложение WintDB — визуальный проектировщик баз данных на Electron + React + TypeScript. Сейчас MVP функционально готов, осталось доделать следующее. Выполни все пункты по порядку.

---

## 1. Undo/Redo система

Добавь в `src/stores/graphStore.ts` поддержку Undo/Redo через command pattern. Требования:
- Храни два стека: `undoStack` и `redoStack` (массивы объектов-действий)
- Каждое мутирующее действие (addTable, deleteTable, updateTable, addColumn, deleteColumn, updateColumn, addRelation, deleteRelation, updateTablePosition) должно пушить в `undoStack` обратное действие (команду) и очищать `redoStack`
- Добавь методы `undo()` и `redo()` — выполняют верхнюю команду из стека, переносят в другой стек
- Сохраняй стеки в `persist` middleware (в localStorage), ограничь глубину 50 действиями на стек
- Добавь горячие клавиши Ctrl+Z и Ctrl+Y/Ctrl+Shift+Z через глобальный `useEffect` с `keydown` в `App.tsx` или хуке
- Добавь кнопки Undo/Redo в `Toolbar.tsx` с иконками `Undo2` и `Redo2` из lucide-react, кнопки серые/неактивные если стек пуст

## 2. Контекстное меню

Реализуй контекстное меню на холсте в `Canvas.tsx` (или отдельный компонент `ContextMenu.tsx`):
- ПКМ по узлу таблицы → меню с пунктами: «Редактировать» (открывает EditTableModal), «Добавить колонку» (открывает EditTableModal с фокусом на колонки), «Удалить таблицу»
- ПКМ по ребру связи → меню с пунктом «Удалить связь»
- ПКМ по пустому пространству холста → меню с пунктами: «Создать таблицу» (открывает EditTableModal), «Авто-выравнивание» (вызывает `applyDagreLayout`), «Импорт SQL»
- Меню должно закрываться по клику вне него и по Escape
- Стилизация: тёмный фон `bg-gray-800`, белый текст, закруглённые углы, тень

## 3. Тестирование

Напиши недостающие тесты. Для запуска используй `npx vitest`. Файлы тестов:

- `src/utils/umlParser.test.ts` — тесты для `parsePlantUML()`: парсинг классов с атрибутами, связей `--`, `*--`, `-->`, `--|>`
- `src/utils/umlGenerator.test.ts` — тесты для генерации PlantUML, XMI, Mermaid из схемы
- `src/utils/ShemaDiff.test.ts` — тесты сравнения схем: добавлена таблица, удалена таблица, изменена колонка, генерация миграционного скрипта
- `src/utils/dagreLayout.test.ts` — тест: таблицы с позициями {x:0,y:0} после `applyDagreLayout` получают ненулевые уникальные координаты
- Интеграционный тест `src/test/integration/sql-roundtrip.test.ts`:
  - Парсим SQL со сложной схемой (2+ таблицы, FK, NOT NULL, UNIQUE) через `parseSQL`
  - Загружаем результат в `useGraphStore` через `loadSchema`
  - Экспортируем через `generateSQL`
  - Снова парсим результат и проверяем что структура идентична исходной
- Интеграционный тест `src/test/integration/db-browser.test.ts`:
  - Инициализируем sql.js базу в памяти
  - Выполняем CREATE TABLE + INSERT через `browserDb`
  - Проверяем что SELECT возвращает данные
  - Выполняем UPDATE/DELETE и проверяем изменения
- Компонентные тесты (React Testing Library):
  - `src/components/Sidebar.test.tsx` — рендерится, все кнопки кликабельны
  - `src/components/ImportSQLModal.test.tsx` — открывается, отображает парсенный результат
  - `src/stores/graphStore.test.ts` (дополнить) — добавить тесты для undo/redo после реализации пункта 1

После написания всех тестов выполни `npm run test` и убедись что все проходят.

## 4. Сборка и дистрибуция

- Выполни `npm run build && npm run electron:build`, убедись что сборка проходит без ошибок
- Возьми полученный `.exe` из папки `release/`, запусти на чистой Windows (виртуалка или второй ПК без Node.js), убедись что приложение открывается и работает импорт/экспорт SQL, создание таблиц, браузер данных
- Настрой code signing: добавь в `package.json` в секцию `build` поле `win.certificateFile` и `win.certificatePassword` (или используй `CSC_LINK` и `CSC_KEY_PASSWORD` переменные окружения)
- Установи `electron-updater` и добавь в `electron/main.ts` вызов `autoUpdater.checkForUpdatesAndNotify()` после создания окна, настрой `publish` в `package.json` → `build.publish` на GitHub Releases

## 5. Кастомные Edge-компоненты (визуализация связей)

Создай `src/components/RelationEdge.tsx` — кастомный edge для React Flow, который отображает тип связи:
- Используй `BaseEdge` из `@reactflow/core` для рендеринга линии
- Для `one-to-many` рисуй линию с «вороньей лапкой» (crow's foot) на стороне many
- Для `one-to-one` рисуй прямую линию с чёрточкой на обоих концах
- Для `many-to-many` рисуй «воронью лапку» с обоих сторон
- Добавь label над линией с названием связи (если есть)
- При наведении на edge подсвечивай его жёлтым/оранжевым цветом и делай толще
- При наведении на узел таблицы подсвечивай все связанные с ним edges
- Зарегистрируй `RelationEdge` в React Flow через `edgeTypes` в `Canvas.tsx`
- Добавь анимацию появления/исчезновения edge через CSS transition

## 6. Расширенный SQL-редактор

Установи `@codemirror/lang-sql` и `@uiw/react-codemirror`:
```bash
npm install @codemirror/lang-sql @uiw/react-codemirror
```
- Замени текущий `<textarea>` в SQL-консоли `DbBrowser.tsx` на `CodeMirror` с SQL-подсветкой и темой `githubDark`
- Добавь под консолью блок «История запросов» — список последних 20 выполненных запросов (храни в localStorage), с возможностью кликнуть для повторного выполнения
- Реализуй автодополнение: доставай список таблиц и колонок из `useGraphStore.tables` и передавай в `sql()` расширение CodeMirror как `schema` для автокомплита
- Добавь кнопку «Форматировать SQL» рядом с консолью — используй библиотеку `sql-formatter` (`npm install sql-formatter`), по нажатию форматируй содержимое редактора

## 7. Поддержка PostgreSQL и MySQL

- Создай `src/types/databaseAdapter.ts` — абстрактный интерфейс `DatabaseAdapter` с методами: `connect(config)`, `disconnect()`, `executeQuery(sql)`, `fetchSchema()`, `getTables()`
- Создай `src/utils/adapters/PostgreSQLAdapter.ts` — реализуй через `pg` (установи `npm install pg`):
  - `connect` принимает `{host, port, user, password, database}`, создаёт Pool
  - `fetchSchema` выполняет `information_schema.tables` + `information_schema.columns`
  - `executeQuery` для SELECT возвращает rows, для мутирующих — affected rows
- Создай `src/utils/adapters/MySQLAdapter.ts` — через `mysql2` (`npm install mysql2`), аналогично
- Добавь UI в `DbBrowser.tsx` или Sidebar: выпадающий список типов БД (SQLite / PostgreSQL / MySQL), при выборе PostgreSQL/MySQL показывай поля: host, port, user, password, database, кнопка «Подключиться»
- Напиши тесты для обоих адаптеров с мок-сервером (или in-memory)
- Проверь что Reverse Engineering (импорт схемы из живой БД) и Forward Engineering (генерация DDL под диалект) работают для обоих диалектов

## 8. Валидация данных

- Создай `src/utils/irValidator.ts` — функция `validateSchema(schema: DatabaseSchema): ValidationError[]`:
  - Проверяет что у каждой связи `sourceTableId` и `targetTableId` ссылаются на существующие таблицы
  - Проверяет что `sourceColumnIds` и `targetColumnIds` ссылаются на существующие колонки в соответствующих таблицах
  - Проверяет что нет дублирующихся таблиц по `name`
  - Проверяет что нет дублирующихся колонок по `name` внутри одной таблицы
  - Возвращает массив ошибок `{type, message, entityId}`
- Вызывай `validateSchema` в `graphStore.loadSchema` и показывай ошибки в UI (toast-уведомление)
- В `DbBrowser.tsx` при inline-редактировании ячеек валидируй ввод: для числовых типов только цифры, для дат — формат даты, NOT NULL колонки не могут быть пустыми
- При удалении таблицы через контекстное меню показывай предупреждение если на неё ссылаются FK других таблиц: «На таблицу X ссылаются таблицы A, B. Удалить вместе со связями?»

## 9. Оптимизация производительности

- В `Canvas.tsx` оберни `TableNode` в `React.memo` с кастомным компаратором (перерисовка только при изменении данных конкретной таблицы)
- Для списка таблиц в Sidebar используй `useMemo` для фильтрации/сортировки
- В `DbBrowser.tsx` добавь виртуализацию строк через `react-window` (`npm install react-window`): при >100 строк рендери только видимые
- Добавь ленивую загрузку: `DbBrowser` и `ImportUMLModal` грузи через `React.lazy()` + `Suspense`
- В `graphStore.ts` для операций с массивами (map, filter) используй `immer` middleware Zustand (`npm install immer`) для иммутабельных обновлений без лишних копирований
- Настрой кэширование в `browserDb.ts`: результаты `getTables()` и `getColumns()` кэшируй до следующей мутации

## 10. Расширенные возможности холста

- Добавь маркеры изменения размера (resize handles) на `TableNode`: при драге за правый нижний угол меняется ширина/высота узла, сохраняется в `Table.size`
- Реализуй группировку таблиц: выделение нескольких узлов (Shift+клик или рамкой), ПКМ → «Сгруппировать», создаётся визуальный bounding box, группы можно сворачивать/разворачивать
- Добавь в Toolbar зум-контролы: кнопки `+`/`-`/`Fit`, выпадающий список с масштабами 25%, 50%, 75%, 100%, 150%, 200%, «По размеру»
- Добавь `MiniMap` компонент из React Flow в правый нижний угол `Canvas.tsx` для навигации по большому графу

## 11. Дополнительные функции

- Реализуй переключатель Light/Dark темы в Toolbar (иконка `Sun`/`Moon`). Состояние храни в `localStorage`. Добавь CSS-переменные для цветов и переключай класс на `body`
- Экспорт диаграммы как изображение: используй `html-to-image` (`npm install html-to-image`), добавь в Toolbar кнопку «Экспорт PNG» и «Экспорт SVG», которые делают скриншот `.react-flow` контейнера и скачивают файл
- Добавь печать диаграммы: кнопка «Печать» в Toolbar, открывает `window.print()` для контейнера холста
- Drag & drop `.sql` файла: в `Canvas` добавь обработчики `onDragOver`/`onDrop`, при дропе SQL-файла парси его содержимое и загружай схему
- В `browserDb.ts` добавь методы `beginTransaction()`, `commit()`, `rollback()` через `db.run('BEGIN')/COMMIT/ROLLBACK'`. Используй в `DbBrowser` при массовых операциях
- Создай `src/utils/logger.ts` — простой логгер, который пишет ошибки в файл через Electron IPC `fs.appendFile`. Замени все `console.error` на вызовы логгера
- Создай компонент `Toast.tsx` — система уведомлений в правом верхнем углу: успех (зелёный), ошибка (красный), предупреждение (жёлтый). Авто-исчезновение через 5 сек. Используй в коде вместо `console.log` для пользовательских уведомлений

## 12. CI/CD и инфраструктура

- Обнови `.github/workflows/ci.yml`:
  - Добавь шаг сборки для macOS (`macos-latest`) и Linux (`ubuntu-latest`) параллельно с Windows
  - Добавь `npm run test` в CI (сейчас только lint)
  - Добавь `npm run electron:build` для каждой платформы и артефакты сборки
- Настрой `electron-updater` в `electron/main.ts` с провайдером `github` — авто-проверка обновлений при запуске
- Создай иконку приложения: подготовь `.png` 512x512, сконвертируй в `.ico` (Windows) и `.icns` (macOS), положи в `public/`, укажи в `build.win.icon`, `build.mac.icon`, `build.linux.icon`
- Добавь splash screen: при старте Electron показывай окно с логотипом и версией на 2 секунды, затем открывай основное окно, закрывай splash

---

Весь код на русском языке (надписи кнопок, сообщения, логи). Запускай `npm run lint` и `npm run test` после каждого пункта чтобы не ломать сборку.