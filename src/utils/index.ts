// Утилиты и сервисы
export { parseSQL } from './sqlParser';
export { generateSQL, generateAlterSQL } from './sqlGenerator';
export { compareSchemas } from './ShemaDiff';
export { applyDagreLayout, applyGridLayout } from './dagreLayout';
export { getBrowserDb, setBrowserDb, getSqlJs } from './browserDb';

// UML утилиты
export { parseUML, parsePlantUML, umlToDatabaseSchema } from './umlParser';
export { generatePlantUML, generateXMI, generateMermaidClassDiagram } from './umlGenerator';
export type { UMLClass, UMLAttribute, UMLMethod, UMLRelation } from './umlParser';
export type { UMLGeneratorOptions } from './umlGenerator';
