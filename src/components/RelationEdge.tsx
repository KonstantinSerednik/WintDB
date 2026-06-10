import {
  BaseEdge,
  EdgeLabelRenderer,
  getBezierPath,
  type EdgeProps,
  type Edge,
} from '@reactflow/core';

export type RelationEdgeType = Edge<{
  relationType: 'one-to-one' | 'one-to-many' | 'many-to-many';
  label?: string;
}>;

/**
 * Crow's foot нотация для ER-диаграмм.
 *
 * Маркеры на концах линии:
 *   one-to-one:    ||──||
 *   one-to-many:   ||──}o
 *   many-to-many:  }o──o{
 *
 * Визуализация:
 *   ||  = один (две короткие параллельные линии)
 *   }o  = много (разветвление + кружок)
 *   |o  = ноль или один (линия + кружок)
 *   }|  = один или много (разветвление + линия)
 */
export default function RelationEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  data,
  selected,
}: EdgeProps<RelationEdgeType>) {
  const relationType = (data as RelationEdgeType['data'])?.relationType ?? 'one-to-many';
  const label = (data as RelationEdgeType['data'])?.label ?? '';

  const [edgePath, labelX, labelY] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
  });

  // Цвет линии
  const strokeColor = selected ? '#60a5fa' : '#3b82f6';
  const strokeWidth = selected ? 2.5 : 2;

  // Размеры маркеров crow's foot
  const markerSize = 10;
  const gap = 3;

  /**
   * Генерация SVG-маркера для источника (source)
   */
  const renderSourceMarker = () => {
    switch (relationType) {
      case 'one-to-one':
        // ||  — две параллельные линии
        return (
          <g transform={`translate(${sourceX}, ${sourceY})`}>
            <line
              x1={-gap}
              y1={-markerSize}
              x2={-gap}
              y2={markerSize}
              stroke={strokeColor}
              strokeWidth={2}
            />
            <line
              x1={gap}
              y1={-markerSize}
              x2={gap}
              y2={markerSize}
              stroke={strokeColor}
              strokeWidth={2}
            />
          </g>
        );
      case 'one-to-many':
        // ||  — две параллельные линии (один)
        return (
          <g transform={`translate(${sourceX}, ${sourceY})`}>
            <line
              x1={-gap}
              y1={-markerSize}
              x2={-gap}
              y2={markerSize}
              stroke={strokeColor}
              strokeWidth={2}
            />
            <line
              x1={gap}
              y1={-markerSize}
              x2={gap}
              y2={markerSize}
              stroke={strokeColor}
              strokeWidth={2}
            />
          </g>
        );
      case 'many-to-many':
        // }o  — разветвление + кружок (много)
        return (
          <g transform={`translate(${sourceX}, ${sourceY})`}>
            <line
              x1={0}
              y1={-markerSize}
              x2={gap + 4}
              y2={0}
              stroke={strokeColor}
              strokeWidth={2}
            />
            <line
              x1={0}
              y1={markerSize}
              x2={gap + 4}
              y2={0}
              stroke={strokeColor}
              strokeWidth={2}
            />
            <circle
              cx={gap + 8}
              cy={0}
              r={3}
              fill="none"
              stroke={strokeColor}
              strokeWidth={2}
            />
          </g>
        );
      default:
        return null;
    }
  };

  /**
   * Генерация SVG-маркера для цели (target)
   */
  const renderTargetMarker = () => {
    switch (relationType) {
      case 'one-to-one':
        // ||  — две параллельные линии
        return (
          <g transform={`translate(${targetX}, ${targetY})`}>
            <line
              x1={-gap}
              y1={-markerSize}
              x2={-gap}
              y2={markerSize}
              stroke={strokeColor}
              strokeWidth={2}
            />
            <line
              x1={gap}
              y1={-markerSize}
              x2={gap}
              y2={markerSize}
              stroke={strokeColor}
              strokeWidth={2}
            />
          </g>
        );
      case 'one-to-many':
        // }o  — разветвление + кружок (много)
        return (
          <g transform={`translate(${targetX}, ${targetY})`}>
            <line
              x1={0}
              y1={-markerSize}
              x2={-gap - 4}
              y2={0}
              stroke={strokeColor}
              strokeWidth={2}
            />
            <line
              x1={0}
              y1={markerSize}
              x2={-gap - 4}
              y2={0}
              stroke={strokeColor}
              strokeWidth={2}
            />
            <circle
              cx={-gap - 8}
              cy={0}
              r={3}
              fill="none"
              stroke={strokeColor}
              strokeWidth={2}
            />
          </g>
        );
      case 'many-to-many':
        // }o  — разветвление + кружок (много)
        return (
          <g transform={`translate(${targetX}, ${targetY})`}>
            <line
              x1={0}
              y1={-markerSize}
              x2={-gap - 4}
              y2={0}
              stroke={strokeColor}
              strokeWidth={2}
            />
            <line
              x1={0}
              y1={markerSize}
              x2={-gap - 4}
              y2={0}
              stroke={strokeColor}
              strokeWidth={2}
            />
            <circle
              cx={-gap - 8}
              cy={0}
              r={3}
              fill="none"
              stroke={strokeColor}
              strokeWidth={2}
            />
          </g>
        );
      default:
        return null;
    }
  };

  return (
    <>
      {/* Маркер на источнике (source) */}
      {renderSourceMarker()}

      {/* Основная линия связи */}
      <BaseEdge
        id={id}
        path={edgePath}
        style={{
          stroke: strokeColor,
          strokeWidth,
        }}
      />

      {/* Маркер на цели (target) */}
      {renderTargetMarker()}

      {/* Подпись связи (по центру ребра) */}
      {label && (
        <EdgeLabelRenderer>
          <div
            style={{
              position: 'absolute',
              transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
              background: '#1f2937',
              padding: '2px 8px',
              borderRadius: 4,
              fontSize: 11,
              color: '#9ca3af',
              border: '1px solid #374151',
              pointerEvents: 'none',
              whiteSpace: 'nowrap',
            }}
          >
            {label}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
}