import React, { useMemo, useState } from 'react';
import { useNexus } from '../../context/NexusContext';
import { useTheme } from '../../context/ThemeContext';
import { formatDateShort } from '../../utils/formatters';
import {
  DataNoticeBar,
  ExternalPortalLink,
  PageHeader,
  StatusLabel,
} from '../../components/common/Primitives';
import type { GraphEdge, GraphNode, RelationshipStatus } from '../../types';

export function ImpactGraphPage() {
  const { graphNodes, graphEdges } = useNexus();
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const nodeColors = useMemo<Record<GraphNode['type'], { fill: string; stroke: string; label: string; text: string; subtext: string }>>(
    () =>
      isDark
        ? {
            project: { fill: '#FF5A4E', stroke: '#FF5A4E', label: 'Project', text: '#FFFFFF', subtext: '#FFE4E1' },
            tender: { fill: '#24324A', stroke: '#38C98A', label: 'Tender', text: '#F4F1EA', subtext: '#B5BECE' },
            company: { fill: '#24324A', stroke: '#76A9F5', label: 'Listed Company', text: '#F4F1EA', subtext: '#B5BECE' },
            vendor: { fill: '#24324A', stroke: '#FFB454', label: 'Vendor / Supplier', text: '#F4F1EA', subtext: '#B5BECE' },
            material: { fill: '#141B2D', stroke: '#66748B', label: 'Material', text: '#DCE1EA', subtext: '#B5BECE' },
          }
        : {
            project: { fill: '#0F5C45', stroke: '#0F5C45', label: 'Project', text: '#FFFFFF', subtext: '#DCE8E0' },
            tender: { fill: '#FFFFFF', stroke: '#0F5C45', label: 'Tender', text: '#17251F', subtext: '#68746E' },
            company: { fill: '#FFFFFF', stroke: '#168653', label: 'Listed Company', text: '#17251F', subtext: '#68746E' },
            vendor: { fill: '#FFFFFF', stroke: '#F28C28', label: 'Vendor / Supplier', text: '#17251F', subtext: '#68746E' },
            material: { fill: '#F7F9F7', stroke: '#68746E', label: 'Material', text: '#17251F', subtext: '#68746E' },
          },
    [isDark]
  );

  const edgeColors = useMemo<Record<RelationshipStatus, string>>(
    () =>
      isDark
        ? {
            confirmed: '#38C98A',
            inferred: '#FFB454',
            candidate: '#66748B',
            needs_review: '#FFB454',
            rejected: '#FF5A4E',
          }
        : {
            confirmed: '#168653',
            inferred: '#F28C28',
            candidate: '#68746E',
            needs_review: '#F28C28',
            rejected: '#D94848',
          },
    [isDark]
  );

  const [statusFilter, setStatusFilter] = useState<'all' | 'confirmed' | 'inferred' | 'candidate'>('all');
  const [selectedEdgeId, setSelectedEdgeId] = useState<string>(graphEdges[1]?.id || graphEdges[0].id);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  const visibleEdges = useMemo(() => {
    return graphEdges.filter((e) => {
      if (statusFilter !== 'all' && e.status !== statusFilter) return false;
      return true;
    });
  }, [graphEdges, statusFilter]);

  const activeEdge: GraphEdge | undefined =
    graphEdges.find((e) => e.id === selectedEdgeId) || visibleEdges[0];
  const activeNode: GraphNode | undefined = selectedNodeId
    ? graphNodes.find((n) => n.id === selectedNodeId)
    : undefined;

  const nodeMap = useMemo(() => new Map(graphNodes.map((n) => [n.id, n])), [graphNodes]);

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Investor & Analyst Intelligence · Impact Graph"
        title="Project ↔ Tender ↔ Company ↔ Material Graph"
        description="Explore connected supply-chain and award relationships. Click any edge or node to inspect underlying evidence, source dates, and verification status."
        actions={
          <div className="flex items-center gap-1 p-1 bg-[var(--bg-subtle)] border border-[var(--border-primary)] rounded-lg">
            {(['all', 'confirmed', 'inferred', 'candidate'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                  statusFilter === st
                    ? 'bg-[var(--brand-primary)] text-white shadow-sm'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {st.charAt(0).toUpperCase() + st.slice(1)}
              </button>
            ))}
          </div>
        }
      />

      <DataNoticeBar text="Solid edges indicate confirmed filings. Dashed amber/slate edges indicate inferred or candidate links — never collapse into a confirmed contract." />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Interactive SVG Canvas */}
        <section className="xl:col-span-8 bg-[var(--bg-card)] border border-[var(--border-primary)] rounded-xl p-4 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-[var(--border-primary)] text-xs text-[var(--text-secondary)]">
            <div className="flex flex-wrap items-center gap-4">
              <span><strong className="text-[var(--text-primary)]">Columns:</strong> Project → Tender → Entity → Material</span>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-[var(--success)] font-medium">— Confirmed</span>
              <span className="text-[var(--warning)] font-medium">- - Inferred</span>
              <span className="text-[var(--text-secondary)] font-medium">· · Candidate</span>
            </div>
          </div>

          <div className="sm:hidden text-[11px] text-[var(--text-secondary)] mb-2">
            Swipe graph horizontally to inspect all columns →
          </div>
          <div className="overflow-x-auto">
            <svg
              viewBox="0 0 1010 520"
              className="w-full min-w-[780px] h-auto select-none"
              role="img"
              aria-label="Interactive Project to Material Impact Graph"
            >
              {/* Column Labels */}
              {[
                { x: 130, text: 'Government Projects' },
                { x: 375, text: 'Tenders' },
                { x: 640, text: 'Contractors / Listed' },
                { x: 880, text: 'Materials' },
              ].map((col) => (
                <text
                  key={col.text}
                  x={col.x}
                  y={28}
                  textAnchor="middle"
                  fill={isDark ? '#B5BECE' : '#68746E'}
                  fontSize="11"
                  fontWeight={500}
                >
                  {col.text}
                </text>
              ))}

              {/* Edges */}
              {visibleEdges.map((edge) => {
                const from = nodeMap.get(edge.from);
                const to = nodeMap.get(edge.to);
                if (!from || !to) return null;

                const isSelected = activeEdge?.id === edge.id && !selectedNodeId;
                const x1 = from.x + 88;
                const y1 = from.y;
                const x2 = to.x - 88;
                const y2 = to.y;
                const midX = (x1 + x2) / 2;
                const midY = (y1 + y2) / 2;
                const stroke = edgeColors[edge.status] || (isDark ? '#66748B' : '#68746E');
                const dash =
                  edge.status === 'confirmed'
                    ? undefined
                    : edge.status === 'inferred'
                      ? '6 4'
                      : '2 4';

                return (
                  <g
                    key={edge.id}
                    onClick={() => {
                      setSelectedNodeId(null);
                      setSelectedEdgeId(edge.id);
                    }}
                    className="cursor-pointer"
                  >
                    <path
                      d={`M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`}
                      fill="none"
                      stroke="transparent"
                      strokeWidth="16"
                    />
                    <path
                      d={`M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`}
                      fill="none"
                      stroke={stroke}
                      strokeWidth={isSelected ? 3 : 1.75}
                      strokeDasharray={dash}
                      opacity={isSelected ? 1 : 0.78}
                    />
                    {isSelected && (
                      <g>
                        <rect
                          x={midX - 58}
                          y={midY - 10}
                          width="116"
                          height="20"
                          rx="4"
                          fill={isDark ? '#FF5A4E' : '#17251F'}
                        />
                        <text
                          x={midX}
                          y={midY + 3.5}
                          textAnchor="middle"
                          fill="#FFFFFF"
                          fontSize="9.5"
                          className="font-mono"
                        >
                          {edge.label}
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}

              {/* Nodes */}
              {graphNodes.map((node) => {
                const style = nodeColors[node.type];
                const isSelected = selectedNodeId === node.id;
                return (
                  <g
                    key={node.id}
                    transform={`translate(${node.x - 88}, ${node.y - 26})`}
                    onClick={() => setSelectedNodeId(node.id)}
                    className="cursor-pointer"
                  >
                    <rect
                      width="176"
                      height="52"
                      rx="8"
                      fill={style.fill}
                      stroke={isSelected ? (isDark ? '#F4F1EA' : '#F28C28') : style.stroke}
                      strokeWidth={isSelected ? 2.5 : 1.25}
                    />
                    <text
                      x="12"
                      y="22"
                      fill={style.text}
                      fontSize="11"
                      fontWeight={600}
                    >
                      {node.label.length > 24 ? `${node.label.slice(0, 23)}…` : node.label}
                    </text>
                    <text
                      x="12"
                      y="38"
                      fill={style.subtext}
                      fontSize="10"
                      className="font-mono"
                    >
                      {node.sublabel}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </section>

        {/* Right Evidence Inspector */}
        <aside className="xl:col-span-4 bg-[var(--bg-card)] border border-[var(--border-primary)] rounded-xl p-5 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-[var(--text-primary)]">Evidence Inspector</h2>
            <p className="text-xs text-[var(--text-secondary)]">Provenance, confidence, and source filing behind the selected link</p>
          </div>

          {activeNode ? (
            <div className="space-y-4">
              <div className="pb-3 border-b border-[var(--border-primary)]">
                <div className="text-xs text-[var(--text-secondary)]">{nodeColors[activeNode.type].label}</div>
                <div className="text-base font-semibold text-[var(--text-primary)] mt-0.5">{activeNode.label}</div>
                <div className="text-xs font-mono text-[var(--text-body)] mt-0.5">{activeNode.sublabel}</div>
              </div>
              <dl className="space-y-2 text-xs">
                {Object.entries(activeNode.meta).map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-3">
                    <dt className="text-[var(--text-secondary)] capitalize">{k}</dt>
                    <dd className="font-mono text-[var(--text-primary)] text-right">{v}</dd>
                  </div>
                ))}
              </dl>
              <div className="pt-3 border-t border-[var(--border-primary)]">
                <div className="text-xs font-medium text-[var(--text-secondary)] mb-2">Connected Edges</div>
                <div className="space-y-2">
                  {graphEdges
                    .filter((e) => e.from === activeNode.id || e.to === activeNode.id)
                    .map((e) => (
                      <button
                        key={e.id}
                        type="button"
                        onClick={() => {
                          setSelectedNodeId(null);
                          setSelectedEdgeId(e.id);
                        }}
                        className="w-full text-left p-2.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] text-xs cursor-pointer transition-colors"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-medium text-[var(--text-primary)]">{e.label}</span>
                          <StatusLabel status={e.status} showIcon={false} />
                        </div>
                        <div className="text-[var(--text-secondary)] mt-0.5">
                          {nodeMap.get(e.from)?.label} → {nodeMap.get(e.to)?.label}
                        </div>
                      </button>
                    ))}
                </div>
              </div>
            </div>
          ) : activeEdge ? (
            <div className="space-y-4">
              <div className="pb-3 border-b border-[var(--border-primary)] space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-[var(--text-primary)]">{activeEdge.label}</span>
                  <StatusLabel status={activeEdge.status} />
                </div>
                <div className="text-sm font-medium text-[var(--text-primary)]">
                  {nodeMap.get(activeEdge.from)?.label} → {nodeMap.get(activeEdge.to)?.label}
                </div>
              </div>

              <div className="p-3 bg-[var(--bg-subtle)] border border-[var(--border-primary)] rounded-lg text-xs text-[var(--text-body)] leading-relaxed">
                "{activeEdge.evidence.excerpt}"
              </div>

              <dl className="space-y-2 text-xs">
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--text-secondary)]">Source Document</dt>
                  <dd className="font-mono text-[var(--text-primary)] truncate max-w-[200px]">{activeEdge.evidence.documentTitle}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--text-secondary)]">Page Reference</dt>
                  <dd className="font-mono tabular-nums text-[var(--text-primary)]">p. {activeEdge.evidence.pageNo ?? '—'}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--text-secondary)]">Published / Checked</dt>
                  <dd className="font-mono tabular-nums text-[var(--text-primary)]">
                    {formatDateShort(activeEdge.evidence.publishedAt)} / {formatDateShort(activeEdge.evidence.checkedAt)}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--text-secondary)]">Extraction Method</dt>
                  <dd className="font-mono text-[var(--text-primary)]">{activeEdge.evidence.extractionMethod}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--text-secondary)]">Confidence</dt>
                  <dd className="font-mono tabular-nums font-medium text-[var(--text-primary)]">
                    {(activeEdge.confidence * 100).toFixed(0)}%
                  </dd>
                </div>
              </dl>

              <div className="pt-2 border-t border-[var(--border-primary)]">
                <ExternalPortalLink href={activeEdge.evidence.sourceUrl} label={`Open ${activeEdge.evidence.sourceName}`} className="text-xs" />
              </div>
            </div>
          ) : (
            <p className="text-xs text-[var(--text-secondary)]">Select an edge or node on the graph to inspect its evidence.</p>
          )}
        </aside>
      </div>
    </div>
  );
}
