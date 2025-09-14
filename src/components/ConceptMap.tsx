'use client';
import React, { useRef, useState } from 'react';
import { GraphData } from '@/app/types';
import { GitBranch, Shuffle } from 'lucide-react';

interface ConceptMapProps {
  graphData: GraphData;
  onConceptClick: (conceptId: string) => void;
  selectedConcept: string | null;
  viewMode: 'semantic' | 'topological';
  setViewMode: (mode: 'semantic' | 'topological') => void;
}

// Quadratic Bézier midpoint and tangent helpers
function quadBezierPoint(t: number, p0: [number, number], p1: [number, number], p2: [number, number]) {
  const x = (1-t)*(1-t)*p0[0] + 2*(1-t)*t*p1[0] + t*t*p2[0];
  const y = (1-t)*(1-t)*p0[1] + 2*(1-t)*t*p1[1] + t*t*p2[1];
  return [x, y];
}
function quadBezierTangent(t: number, p0: [number, number], p1: [number, number], p2: [number, number]) {
  const dx = 2*(1-t)*(p1[0]-p0[0]) + 2*t*(p2[0]-p1[0]);
  const dy = 2*(1-t)*(p1[1]-p0[1]) + 2*t*(p2[1]-p1[1]);
  return Math.atan2(dy, dx) * 180 / Math.PI;
}

export const ConceptMap: React.FC<ConceptMapProps> = ({
  graphData,
  onConceptClick,
  selectedConcept,
  viewMode,
  setViewMode
}) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const isDragging = useRef(false);
  const dragStart = useRef({ x: 0, y: 0 });
  const panStart = useRef({ x: 0, y: 0 });
  const [hoveredNode, setHoveredNode] = useState<string | null>(null);

  const allCoords = [...graphData.layout.centroids, ...graphData.layout.chunks];
  const allX = allCoords.map(c => c.x);
  const allY = allCoords.map(c => c.y);
  const minX = Math.min(...allX);
  const maxX = Math.max(...allX);
  const minY = Math.min(...allY);
  const maxY = Math.max(...allY);

  const normalize = (x: number, y: number) => {
    const normX = (x - minX) / (maxX - minX || 1);
    const normY = (y - minY) / (maxY - minY || 1);
    return { x: normX, y: normY };
  };

  const width = 1200;
  const height = 800;

  const conceptColors: Record<string, string> = {
    'concept_0': '#3B82F6',
    'concept_1': '#10B981',
    'concept_2': '#8B5CF6',
    'concept_3': '#F59E0B',
    'concept_4': '#EF4444',
    'concept_5': '#6366F1',
    'concept_6': '#14B8A6',
    'concept_7': '#E11D48',
    'concept_8': '#84CC16',
    'concept_9': '#0EA5E9',
  };

  const getNodeColor = (conceptId: string, isSelected: boolean, isHovered: boolean) => {
    const baseColor = conceptColors[conceptId] || '#6B7280';
    if (isSelected) return '#F59E0B';
    if (isHovered) return '#EC4899';
    return baseColor;
  };

  const handleMouseDown = (e: React.MouseEvent<SVGSVGElement>) => {
    isDragging.current = true;
    dragStart.current = { x: e.clientX, y: e.clientY };
    panStart.current = { ...pan };
  };

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!isDragging.current) return;
    const dx = e.clientX - dragStart.current.x;
    const dy = e.clientY - dragStart.current.y;
    setPan({
      x: panStart.current.x + dx,
      y: panStart.current.y + dy
    });
  };

  const handleMouseUp = () => {
    isDragging.current = false;
  };

  const toSVG = (x: number, y: number) => {
    const { x: nx, y: ny } = normalize(x, y);
    return {
      x: nx * width * 0.8 + width * 0.1,
      y: ny * height * 0.8 + height * 0.1
    };
  };

  return (
    <div className="h-full bg-slate-900/50 relative">
      {/* Header Controls */}
      <div className="absolute top-4 left-4 right-4 z-10 flex flex-col space-y-2 items-start">
        <div className="flex items-center space-x-4">
          <h2 className="text-2xl font-bold text-white">Concept Map</h2>
          <div className="flex items-center space-x-2 bg-white/10 backdrop-blur-md rounded-lg p-1">
            <button
              onClick={() => setViewMode('semantic')}
              className={`px-3 py-1 rounded-md text-sm transition-all ${
                viewMode === 'semantic' ? 'bg-white/20 text-white' : 'text-white/70 hover:text-white'
              }`}
            >
              <GitBranch className="w-4 h-4 inline mr-1" />
              Semantic
            </button>
            <button
              onClick={() => setViewMode('topological')}
              className={`px-3 py-1 rounded-md text-sm transition-all ${
                viewMode === 'topological' ? 'bg-white/20 text-white' : 'text-white/70 hover:text-white'
              }`}
            >
              <Shuffle className="w-4 h-4 inline mr-1" />
              Topological
            </button>
          </div>
        </div>
      </div>

      {/* SVG Graph */}
      <svg
        ref={svgRef}
        width="100%"
        height="100%"
        viewBox={`0 0 ${width} ${height}`}
        className="cursor-move"
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
      >
        <defs>
          <filter id="glow">
            <feGaussianBlur stdDeviation="3" result="coloredBlur" />
            <feMerge>
              <feMergeNode in="coloredBlur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Background Grid */}
        <pattern id="grid" width="50" height="50" patternUnits="userSpaceOnUse">
          <path d="M 50 0 L 0 0 0 50" fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="1" />
        </pattern>
        <rect width="100%" height="100%" fill="url(#grid)" />

        {/* Graph Content */}
        <g
          transform={`translate(${pan.x}, ${pan.y})`}
          style={{
            transition: isDragging.current ? 'none' : 'transform 0.1s ease',
          }}
        >
          {/* Edges */}
          {(viewMode === 'semantic' ? graphData.edges : graphData.directed_edges).map((edge, index) => {
            const sourceCentroid = graphData.layout.centroids.find(c => c.concept_id === edge.source);
            const targetCentroid = graphData.layout.centroids.find(c => c.concept_id === edge.target);
            if (!sourceCentroid || !targetCentroid) return null;

            const sourcePos = toSVG(sourceCentroid.x, sourceCentroid.y);
            const targetPos = toSVG(targetCentroid.x, targetCentroid.y);
            const strokeColor = conceptColors[edge.source] || '#6B7280';

            if (viewMode === 'topological') {
  const dx = targetPos.x - sourcePos.x;
  const dy = targetPos.y - sourcePos.y;
  const curveOffset = 0.15;
  const cx = sourcePos.x + dx * 0.5 - dy * curveOffset;
  const cy = sourcePos.y + dy * 0.5 + dx * curveOffset;
  const pathData = `M ${sourcePos.x} ${sourcePos.y} Q ${cx} ${cy} ${targetPos.x} ${targetPos.y}`;

  // Midpoint + tangent
  const [mx, my] = quadBezierPoint(0.5, [sourcePos.x, sourcePos.y], [cx, cy], [targetPos.x, targetPos.y]);
  const angleDeg = quadBezierTangent(0.5, [sourcePos.x, sourcePos.y], [cx, cy], [targetPos.x, targetPos.y]);

  return (
    <g key={`edge-${index}`}>
      <path
        d={pathData}
        fill="none"
        stroke={strokeColor}
        strokeWidth={Math.max(1.0, edge.weight * 1.2)}
        opacity={0.8}
      />
      <path
        d="M -6 -4 L 6 0 L -6 4 Z"
        fill="white"
        transform={`translate(${mx},${my}) rotate(${angleDeg})`}
      />
    </g>
  );
}
 else {
              // Straight edges for semantic view
              return (
                <line
                  key={`edge-${index}`}
                  x1={sourcePos.x}
                  y1={sourcePos.y}
                  x2={targetPos.x}
                  y2={targetPos.y}
                  stroke={strokeColor}
                  strokeWidth={Math.max(1.0, edge.weight * 1.5)}
                  opacity={0.8}
                />
              );
            }
          })}

          {/* Chunk Nodes */}
          {graphData.layout.chunks.map((chunk, index) => {
            const pos = toSVG(chunk.x, chunk.y);
            const isSelected = selectedConcept === chunk.concept_id;
            const isHovered = hoveredNode === `chunk-${chunk.concept_id}-${index}`;
            return (
              <g key={`chunk-${index}`}>
                <circle
                  cx={pos.x}
                  cy={pos.y}
                  r={isSelected ? 8 : 6}
                  fill={getNodeColor(chunk.concept_id, isSelected, isHovered)}
                  stroke="rgba(255,255,255,0.2)"
                  strokeWidth="1"
                  opacity={0.7}
                  className="transition-all duration-200 cursor-pointer"
                  filter={isSelected ? 'url(#glow)' : undefined}
                  onMouseEnter={() => setHoveredNode(`chunk-${chunk.concept_id}-${index}`)}
                  onMouseLeave={() => setHoveredNode(null)}
                  onClick={() => onConceptClick(chunk.concept_id)}
                />
                {(isHovered || isSelected) && (
                  <text
                    x={pos.x}
                    y={pos.y - 15}
                    textAnchor="middle"
                    fontSize="12"
                    fill="white"
                    className="pointer-events-none"
                  >
                    {chunk.chunk_meta?.file_name || 'Chunk'}
                  </text>
                )}
              </g>
            );
          })}

          {/* Centroid Nodes */}
          {graphData.layout.centroids.map((centroid, index) => {
            const pos = toSVG(centroid.x, centroid.y);
            const concept = graphData.concepts.find(c => c.concept_id === centroid.concept_id);
            const isSelected = selectedConcept === centroid.concept_id;
            const isHovered = hoveredNode === `centroid-${centroid.concept_id}`;
            return (
              <g key={`centroid-${index}`}>
                <circle
                  cx={pos.x}
                  cy={pos.y}
                  r={isSelected ? 25 : 20}
                  fill={getNodeColor(centroid.concept_id, isSelected, isHovered)}
                  stroke="rgba(255,255,255,0.4)"
                  strokeWidth="2"
                  className="transition-all duration-200 cursor-pointer"
                  filter={isSelected ? 'url(#glow)' : undefined}
                  onMouseEnter={() => setHoveredNode(`centroid-${centroid.concept_id}`)}
                  onMouseLeave={() => setHoveredNode(null)}
                  onClick={() => onConceptClick(centroid.concept_id)}
                />
                <text
                  x={pos.x}
                  y={pos.y + 5}
                  textAnchor="middle"
                  fontSize="14"
                  fontWeight="bold"
                  fill="white"
                  className="pointer-events-none"
                >
                  {concept?.label[0] || centroid.concept_id}
                </text>
                <text
                  x={pos.x}
                  y={pos.y + 35}
                  textAnchor="middle"
                  fontSize="12"
                  fill="rgba(255,255,255,0.7)"
                  className="pointer-events-none"
                >
                  {concept?.num_chunks} chunks
                </text>
              </g>
            );
          })}
        </g>
      </svg>

      {/* Legend */}
      <div className="absolute bottom-4 left-4 bg-white/10 backdrop-blur-md rounded-xl p-4 max-h-64 overflow-y-auto">
        <h3 className="text-sm font-semibold text-white mb-3">Legend</h3>
        <div className="space-y-2">
          {graphData.concepts.map((concept) => {
            const color = conceptColors[concept.concept_id] || '#6B7280';
            const label = concept.label?.[0] || concept.concept_id;

            return (
              <div key={concept.concept_id} className="flex items-center space-x-2">
                <div
                  className="w-4 h-4 rounded-full"
                  style={{ backgroundColor: color }}
                ></div>
                <span className="text-xs text-white/70 truncate max-w-[10rem]">{label}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Stats */}
      <div className="absolute bottom-4 right-4 bg-white/10 backdrop-blur-md rounded-xl p-4">
        <div className="text-center">
          <div className="text-2xl font-bold text-white">{graphData.num_concepts}</div>
          <div className="text-xs text-white/70">Concepts</div>
        </div>
      </div>
    </div>
  );
};
