import { useState } from 'react';
import { useGraphStore } from '@/stores/graphStore';
import { AlertCircle, Upload, Download, Code } from 'lucide-react';
import { parseUML } from '@/utils/umlParser';
import { generatePlantUML, generateXMI, generateMermaidClassDiagram } from '@/utils/umlGenerator';

interface ImportUMLModalProps {
  onClose: () => void;
  onImportSuccess?: () => void;
}

type ExportFormat = 'plantuml' | 'xmi' | 'mermaid';

export default function ImportUMLModal({ onClose, onImportSuccess }: ImportUMLModalProps) {
  const { tables, relations, loadSchema } = useGraphStore();
  const [umlText, setUmlText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [exportFormat, setExportFormat] = useState<ExportFormat>('plantuml');
  const [activeTab, setActiveTab] = useState<'import' | 'export'>('import');

  // Обработка импорта PlantUML
  const handleImport = () => {
    if (!umlText.trim()) {
      setError('Введите PlantUML код или выберите файл');
      return;
    }

    try {
      const schema = parseUML(umlText);
      
      if (schema.tables.length === 0) {
        throw new Error('Не найдено валидных классов UML. Проверьте синтаксис PlantUML.');
      }

      // Применяем автоматическое выравнивание при импорте
      const tablesWithPositions = schema.tables.map((table, index) => ({
        ...table,
        position: { x: 100 + (index % 4) * 300, y: 100 + Math.floor(index / 4) * 200 }
      }));

      loadSchema({ tables: tablesWithPositions, relations: schema.relations });
      
      if (onImportSuccess) onImportSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Ошибка синтаксического анализа UML');
    }
  };

  // Обработка экспорта в выбранный формат
  const handleExport = () => {
    if (tables.length === 0) {
      setError('Нет таблиц для экспорта.');
      return;
    }

    try {
      let content: string;
      let filename: string;
      let mimeType: string;

      switch (exportFormat) {
        case 'plantuml':
          content = generatePlantUML({ tables, relations });
          filename = 'wintdb_schema.puml';
          mimeType = 'text/plain';
          break;
        case 'xmi':
          content = generateXMI({ tables, relations });
          filename = 'wintdb_schema.xmi';
          mimeType = 'application/xml';
          break;
        case 'mermaid':
          content = generateMermaidClassDiagram({ tables, relations });
          filename = 'wintdb_schema.mmd';
          mimeType = 'text/plain';
          break;
        default:
          content = generatePlantUML({ tables, relations });
          filename = 'wintdb_schema.puml';
          mimeType = 'text/plain';
      }

      const blob = new Blob([content], { type: `${mimeType};charset=utf-8` });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err: any) {
      setError('Не удалось экспортировать UML диаграмму.');
    }
  };

  // Загрузка файла через нативный диалог Electron или браузер
  const handleOpenFile = async () => {
    if (window.electronAPI) {
      try {
        const result: any = await window.electronAPI.readUmlFile();
        if (result && typeof result === 'string') {
          setUmlText(result);
          setError(null);
        }
      } catch (err: any) {
        setError(`Ошибка чтения файла: ${err.message}`);
      }
    } else {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.puml,.plantuml,.uml,.txt';
      input.onchange = async (e: any) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (event) => {
          const content = event.target?.result;
          if (typeof content === 'string') {
            setUmlText(content);
            setError(null);
          }
        };
        reader.readAsText(file);
      };
      input.click();
    }
  };

  // Пример PlantUML для демонстрации
  const loadExample = () => {
    setUmlText(`@startuml
class User {
  +id: INTEGER
  +username: TEXT
  +email: TEXT
  +created_at: DATETIME
}

class Order {
  +id: INTEGER
  +user_id: INTEGER
  +total: DECIMAL
  +status: TEXT
  +created_at: DATETIME
}

class OrderItem {
  +id: INTEGER
  +order_id: INTEGER
  +product_id: INTEGER
  +quantity: INTEGER
  +price: DECIMAL
}

class Product {
  +id: INTEGER
  +name: TEXT
  +description: TEXT
  +price: DECIMAL
  +stock: INTEGER
}

User ||--o{ Order : places
Order ||--o{ OrderItem : contains
Product ||--o{ OrderItem : included_in
@enduml`);
    setError(null);
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-gray-800 border border-gray-700 rounded-xl w-full max-w-3xl flex flex-col shadow-2xl text-gray-100 max-h-[90vh]">
        
        {/* Шапка */}
        <div className="p-4 border-b border-gray-700 flex justify-between items-center">
          <div className="flex items-center gap-2">
            <Code className="text-purple-400" size={20} />
            <h3 className="font-semibold text-lg">Импорт/Экспорт UML диаграмм</h3>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-200 text-lg">✕</button>
        </div>

        {/* Вкладки */}
        <div className="flex border-b border-gray-700">
          <button
            onClick={() => setActiveTab('import')}
            className={`px-4 py-2 text-sm font-medium transition-colors ${
              activeTab === 'import'
                ? 'text-purple-400 border-b-2 border-purple-400'
                : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            <Upload size={14} className="inline mr-1" />
            Импорт
          </button>
          <button
            onClick={() => setActiveTab('export')}
            className={`px-4 py-2 text-sm font-medium transition-colors ${
              activeTab === 'export'
                ? 'text-purple-400 border-b-2 border-purple-400'
                : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            <Download size={14} className="inline mr-1" />
            Экспорт
          </button>
        </div>

        {/* Контент */}
        <div className="p-4 flex-1 space-y-4 overflow-y-auto">
          {activeTab === 'import' ? (
            <>
              <div className="flex justify-between items-center">
                <p className="text-xs text-gray-400">
                  Вставьте PlantUML код или загрузите файл:
                </p>
                <div className="flex gap-2">
                  <button
                    onClick={loadExample}
                    className="bg-gray-700 hover:bg-gray-600 text-gray-200 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors border border-gray-600"
                  >
                    Загрузить пример
                  </button>
                  <button
                    onClick={handleOpenFile}
                    className="bg-gray-700 hover:bg-gray-600 text-gray-200 px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors border border-gray-600"
                  >
                    <Upload size={14} />
                    Выбрать файл
                  </button>
                </div>
              </div>

              <textarea
                value={umlText}
                onChange={(e) => { setUmlText(e.target.value); setError(null); }}
                placeholder={`@startuml\nclass User {\n  +id: INTEGER\n  +name: TEXT\n}\n@enduml`}
                className="w-full h-80 bg-gray-900 border border-gray-700 rounded-lg p-3 text-xs font-mono focus:outline-none focus:border-purple-500 resize-none text-purple-300"
              />

              {error && (
                <div className="flex items-center gap-2 text-xs bg-red-500/10 border border-red-500/20 text-red-400 p-2.5 rounded-lg">
                  <AlertCircle size={14} />
                  <span>{error}</span>
                </div>
              )}

              <div className="text-xs text-gray-500">
                <p className="font-semibold mb-1">Поддерживаемый синтаксис:</p>
                <ul className="list-disc list-inside space-y-0.5 font-mono">
                  <li>class ClassName {'{'} ... {'}'}</li>
                  <li>+attribute: TYPE</li>
                  <li>Class1 ||--o{'{'} Class2 : label</li>
                </ul>
              </div>
            </>
          ) : (
            <>
              <div className="space-y-4">
                <div>
                  <label className="text-xs font-semibold text-gray-300 mb-2 block">
                    Выберите формат экспорта:
                  </label>
                  <div className="grid grid-cols-3 gap-3">
                    <button
                      onClick={() => setExportFormat('plantuml')}
                      className={`p-3 rounded-lg border text-xs font-medium transition-all ${
                        exportFormat === 'plantuml'
                          ? 'bg-purple-600/20 border-purple-500 text-purple-300'
                          : 'bg-gray-700/50 border-gray-600 text-gray-300 hover:bg-gray-700'
                      }`}
                    >
                      <div className="font-bold mb-1">PlantUML</div>
                      <div className="text-[10px] text-gray-400">.puml файл</div>
                    </button>
                    <button
                      onClick={() => setExportFormat('xmi')}
                      className={`p-3 rounded-lg border text-xs font-medium transition-all ${
                        exportFormat === 'xmi'
                          ? 'bg-purple-600/20 border-purple-500 text-purple-300'
                          : 'bg-gray-700/50 border-gray-600 text-gray-300 hover:bg-gray-700'
                      }`}
                    >
                      <div className="font-bold mb-1">XMI</div>
                      <div className="text-[10px] text-gray-400">Стандарт UML</div>
                    </button>
                    <button
                      onClick={() => setExportFormat('mermaid')}
                      className={`p-3 rounded-lg border text-xs font-medium transition-all ${
                        exportFormat === 'mermaid'
                          ? 'bg-purple-600/20 border-purple-500 text-purple-300'
                          : 'bg-gray-700/50 border-gray-600 text-gray-300 hover:bg-gray-700'
                      }`}
                    >
                      <div className="font-bold mb-1">Mermaid</div>
                      <div className="text-[10px] text-gray-400">.mmd файл</div>
                    </button>
                  </div>
                </div>

                <div className="bg-gray-900 border border-gray-700 rounded-lg p-3">
                  <div className="text-xs text-gray-400 mb-2">Предпросмотр:</div>
                  <pre className="text-[10px] font-mono text-gray-300 overflow-auto max-h-48">
                    {tables.length > 0 ? (
                      exportFormat === 'plantuml' ? generatePlantUML({ tables, relations }).substring(0, 1000) + '...' :
                      exportFormat === 'xmi' ? generateXMI({ tables, relations }).substring(0, 1000) + '...' :
                      generateMermaidClassDiagram({ tables, relations }).substring(0, 1000) + '...'
                    ) : (
                      <span className="text-gray-500">Нет данных для предпросмотра</span>
                    )}
                  </pre>
                </div>

                <div className="text-xs text-gray-500 space-y-1">
                  <p>• <strong>PlantUML</strong> — текстовый язык для создания UML диаграмм</p>
                  <p>• <strong>XMI</strong> — стандартный XML формат для обмена UML моделями</p>
                  <p>• <strong>Mermaid</strong> — популярный формат для визуализации в вебе</p>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Подвал */}
        <div className="p-4 border-t border-gray-700 flex justify-end gap-2">
          <button onClick={onClose} className="px-4 py-2 bg-gray-700 hover:bg-gray-600 rounded-lg text-xs font-medium transition-colors">
            Отмена
          </button>
          {activeTab === 'import' ? (
            <button 
              onClick={handleImport} 
              className="px-4 py-2 bg-purple-600 hover:bg-purple-700 rounded-lg text-xs font-semibold shadow transition-colors"
            >
              Импортировать UML
            </button>
          ) : (
            <button 
              onClick={handleExport} 
              disabled={tables.length === 0}
              className={`px-4 py-2 rounded-lg text-xs font-semibold shadow transition-colors ${
                tables.length === 0
                  ? 'bg-gray-700 text-gray-500 cursor-not-allowed'
                  : 'bg-purple-600 hover:bg-purple-700 text-white'
              }`}
            >
              Экспортировать
            </button>
          )}
        </div>
      </div>
    </div>
  );
}