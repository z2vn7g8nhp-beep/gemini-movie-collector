import { useEffect, useId, useMemo, useState } from 'react';
import { ArrowUpRight, ChevronDown, Network } from 'lucide-react';
import type { ArchiveItem } from '../types/archive';
import { CATEGORY_LABELS } from '../utils/archive';
import {
  buildRelationGraph,
  getDetailEdgeVisualStyle,
  getDetailNodeVisualStyle,
  type GraphNode,
} from '../utils/relationGraph';

interface DetailRelationGraphProps {
  item: ArchiveItem;
  allItems: ArchiveItem[];
  onSelectItem: (item: ArchiveItem) => void;
  onOpenGlobalMap?: () => void;
  compactMobile?: boolean;
}

function shortNodeLabel(title: string, maxLen = 7): string {
  const clean = title.replace(/／.*$/, '').trim();
  const chars = Array.from(clean);
  if (chars.length <= maxLen) return clean;
  return `${chars.slice(0, maxLen - 1).join('')}…`;
}

function nodeMonogram(title: string): string {
  const clean = title.trim();
  return Array.from(clean)[0] || '影';
}

function getDetailNodeRadius(node: GraphNode): number {
  if (node.hop === 0) return 23;
  if (node.hop === 1) return node.strength === 3 ? 19 : 17;
  return node.strength >= 2 ? 15.5 : 14;
}

export function DetailRelationGraph({
  item,
  allItems,
  onSelectItem,
  onOpenGlobalMap,
  compactMobile = false,
}: DetailRelationGraphProps) {
  const uid = useId().replace(/:/g, '');
  const [graphExpanded, setGraphExpanded] = useState(false);

  useEffect(() => {
    setGraphExpanded(false);
  }, [item.id]);

  const fullGraph = useMemo(
    () => buildRelationGraph(item, allItems, 8),
    [item, allItems]
  );

  const graph = useMemo(
    () =>
      compactMobile && !graphExpanded
        ? buildRelationGraph(item, allItems, 4)
        : fullGraph,
    [compactMobile, graphExpanded, fullGraph, item, allItems]
  );

  const canExpandFullNetwork =
    compactMobile && fullGraph.nodes.length > 5;
  const hiddenCount = Math.max(0, fullGraph.nodes.length - graph.nodes.length);

  const nodeById = useMemo(
    () => new Map(graph.nodes.map((n) => [n.item.id, n])),
    [graph.nodes]
  );

  const neighborNodes = useMemo(
    () => graph.nodes.filter((n) => n.hop > 0),
    [graph.nodes]
  );

  const handleNodeActivate = (node: GraphNode) => {
    if (node.hop === 0) return;
    onSelectItem(node.item);
  };

  return (
    <section
      aria-label="深度关联图谱"
      data-testid="detail-relation-graph"
      className={`${compactMobile ? 'mt-0' : 'mt-7'} max-w-full overflow-hidden rounded-2xl border border-[#3B352D] bg-[#1C1A17] text-[#F5F1E8]`}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2 border-b border-white/10 px-4 py-3.5">
        <div className="min-w-0">
          <h3 className="flex items-center gap-1.5 font-editorial text-[17px] font-medium text-[#FAF7F0] md:text-base">
            <Network
              className="h-4 w-4 shrink-0 text-[#D4AF6A]"
              aria-hidden="true"
            />
            <span>深度关联图谱</span>
          </h3>
          <p className="mt-0.5 text-[12px] text-[#B8AE9E] tabular-nums md:text-[11px]">
            {neighborNodes.length > 0
              ? compactMobile && !graphExpanded && hiddenCount > 0
                ? `核心 ${neighborNodes.length} 项 · 展开可看全部 ${fullGraph.nodes.length - 1} 项`
                : `直连 ${graph.directCount} 项 · 延伸 ${
                    graph.deepCount + graph.tagLinkCount
                  } 项 · 点击节点直接跳转`
              : '可视化展示当前档案与馆内其他条目的深层脉络'}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {canExpandFullNetwork ? (
            <button
              type="button"
              data-testid="detail-relation-graph-expand-btn"
              onClick={() => setGraphExpanded((prev) => !prev)}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#D4AF6A]/45 bg-[#D4AF6A]/15 px-2.5 text-[12px] font-medium text-[#F5DC9B] whitespace-nowrap cursor-pointer hover:bg-[#D4AF6A]/25"
            >
              <span>{graphExpanded ? '收起' : '展开'}</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform ${
                  graphExpanded ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>
          ) : (
            <span className="whitespace-nowrap font-mono text-[12px] tabular-nums text-[#E4C37A] md:text-[11px]">
              {graph.nodes.length} 节点
            </span>
          )}
          {onOpenGlobalMap && (
            <button
              type="button"
              onClick={onOpenGlobalMap}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-white/15 bg-white/8 px-2.5 text-[11px] font-medium text-[#FAF7F0] whitespace-nowrap cursor-pointer hover:bg-white/15"
            >
              <span>全馆星图</span>
              <ArrowUpRight className="h-3 w-3 text-[#D4AF6A]" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Compact Interactive SVG Network */}
      <div className="relative bg-[#161411] px-2 py-2">
        <svg
          viewBox={`0 0 ${graph.width} ${graph.height}`}
          role="img"
          aria-label={`${item.title}的深度关联网络图，共 ${neighborNodes.length} 个关联条目`}
          className="h-auto w-full select-none"
        >
          <defs>
            <radialGradient
              id={`graph-glow-${uid}`}
              cx="50%"
              cy="50%"
              r="55%"
            >
              <stop offset="0%" stopColor="#C9A45C" stopOpacity="0.14" />
              <stop offset="100%" stopColor="#161411" stopOpacity="0" />
            </radialGradient>

            {graph.nodes.map((node) => {
              const r = getDetailNodeRadius(node);
              return (
                <clipPath
                  key={`clip-${node.item.id}`}
                  id={`node-clip-${uid}-${node.item.id}`}
                >
                  <circle cx={node.x} cy={node.y} r={r} />
                </clipPath>
              );
            })}
          </defs>

          {/* Subtle Atmospheric Field + Architectural Orbital Guides */}
          <rect
            x="0"
            y="0"
            width={graph.width}
            height={graph.height}
            fill={`url(#graph-glow-${uid})`}
          />
          <ellipse
            cx={graph.center.x}
            cy={graph.center.y}
            rx={88}
            ry={54}
            fill="none"
            stroke="rgba(255,255,255,0.06)"
            strokeWidth="1"
            strokeDasharray="3 4"
          />
          {neighborNodes.some((n) => n.hop === 2) && (
            <ellipse
              cx={graph.center.x}
              cy={graph.center.y}
              rx={130}
              ry={68}
              fill="none"
              stroke="rgba(255,255,255,0.04)"
              strokeWidth="1"
              strokeDasharray="2 5"
            />
          )}

          {/* Network Edges Encoded by Relation Strength & Depth */}
          <g>
            {graph.edges.map((edge) => {
              const src = nodeById.get(edge.sourceId);
              const dst = nodeById.get(edge.targetId);
              if (!src || !dst) return null;

              const style = getDetailEdgeVisualStyle(edge);

              // Route bridge arcs cleanly away from the center node to prevent visual overlap
              const mx = (src.x + dst.x) / 2;
              const my = (src.y + dst.y) / 2;
              const isBridgeArc = edge.kind === 'bridge';
              const curveUp = my <= graph.center.y;
              const arcLift = Math.abs(mx - graph.center.x) < 60 ? 38 : 24;
              const ctrlY = isBridgeArc
                ? Math.max(
                    16,
                    Math.min(
                      graph.height - 16,
                      curveUp ? my - arcLift : my + arcLift
                    )
                  )
                : my;

              const pathD = isBridgeArc
                ? `M ${src.x} ${src.y} Q ${mx} ${ctrlY} ${dst.x} ${dst.y}`
                : `M ${src.x} ${src.y} L ${dst.x} ${dst.y}`;

              return (
                <g
                  key={edge.id}
                  data-detail-edge-kind={edge.kind}
                  data-detail-edge-strength={edge.strength}
                  data-detail-edge-width={style.strokeWidth}
                >
                  {style.haloWidth > 0 && style.haloOpacity > 0 && (
                    <path
                      d={pathD}
                      fill="none"
                      stroke={style.stroke}
                      strokeWidth={style.haloWidth}
                      strokeOpacity={style.haloOpacity}
                      strokeLinecap="round"
                    />
                  )}
                  <path
                    d={pathD}
                    fill="none"
                    stroke={style.stroke}
                    strokeWidth={style.strokeWidth}
                    strokeDasharray={style.dashArray}
                    strokeOpacity={style.strokeOpacity}
                    strokeLinecap="round"
                  />
                </g>
              );
            })}
          </g>

          {/* Network Nodes (color depth & ring weight scaled by hop depth and strength) */}
          <g>
            {graph.nodes.map((node) => {
              const isCenter = node.hop === 0;
              const r = getDetailNodeRadius(node);
              const nodeStyle = getDetailNodeVisualStyle(node);
              const label = shortNodeLabel(
                node.item.title,
                isCenter ? 9 : 8
              );

              return (
                <g
                  key={node.item.id}
                  data-testid={`graph-node-${node.item.id}`}
                  data-node-tier={isCenter ? 3 : node.intensityTier}
                  data-node-strength={node.strength}
                  role={isCenter ? undefined : 'button'}
                  tabIndex={isCenter ? undefined : 0}
                  aria-label={
                    isCenter
                      ? undefined
                      : `跳转查看${CATEGORY_LABELS[node.item.category]}「${node.item.title}」（${node.reason}）`
                  }
                  onClick={() => handleNodeActivate(node)}
                  onKeyDown={(e) => {
                    if (isCenter) return;
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleNodeActivate(node);
                    }
                  }}
                  className={isCenter ? '' : 'cursor-pointer group'}
                >
                  {/* Invisible 44px-equivalent hit circle for mobile thumb accuracy */}
                  {!isCenter && (
                    <circle
                      cx={node.x}
                      cy={node.y}
                      r={25}
                      fill="transparent"
                    />
                  )}

                  {/* Center Focal Halo or Strong 1-Hop Aura */}
                  {isCenter ? (
                    <circle
                      cx={node.x}
                      cy={node.y}
                      r={r + 5.5}
                      fill="none"
                      stroke="#E4C37A"
                      strokeOpacity="0.46"
                      strokeWidth="1.3"
                      strokeDasharray="2.5 2.5"
                    />
                  ) : nodeStyle.auraOpacity > 0 ? (
                    <circle
                      cx={node.x}
                      cy={node.y}
                      r={r + 4}
                      fill="none"
                      stroke={nodeStyle.auraColor}
                      strokeOpacity={nodeStyle.auraOpacity}
                      strokeWidth="1.2"
                    />
                  ) : null}

                  {/* Node Base Circle */}
                  <circle
                    cx={node.x}
                    cy={node.y}
                    r={r}
                    fill={nodeStyle.baseFill}
                    stroke={nodeStyle.ringColor}
                    strokeWidth={nodeStyle.ringWidth}
                  />

                  {/* Clipped Cover Image or Editorial Monogram */}
                  {node.item.coverUrl ? (
                    <image
                      href={node.item.coverUrl}
                      x={node.x - r}
                      y={node.y - r}
                      width={r * 2}
                      height={r * 2}
                      opacity={nodeStyle.imageOpacity}
                      preserveAspectRatio="xMidYMid slice"
                      clipPath={`url(#node-clip-${uid}-${node.item.id})`}
                    />
                  ) : (
                    <text
                      x={node.x}
                      y={node.y + 4.5}
                      textAnchor="middle"
                      fill={nodeStyle.labelColor}
                      fontSize={isCenter ? 13 : 11}
                      fontFamily="Songti SC, Noto Serif SC, Georgia, serif"
                    >
                      {nodeMonogram(node.item.title)}
                    </text>
                  )}

                  {/* Ring Outline Over Image */}
                  <circle
                    cx={node.x}
                    cy={node.y}
                    r={r}
                    fill="none"
                    stroke={nodeStyle.ringColor}
                    strokeWidth={nodeStyle.ringWidth}
                  />

                  {/* Crisp Label Under Node */}
                  <text
                    x={node.x}
                    y={node.y + r + 14}
                    textAnchor="middle"
                    fill={nodeStyle.labelColor}
                    fontSize={isCenter ? 10.5 : node.strength === 3 ? 10 : 9.5}
                    fontWeight={isCenter || node.strength === 3 ? 600 : 500}
                    stroke="#161411"
                    strokeWidth="3.2"
                    paintOrder="stroke"
                    fontFamily="PingFang SC, Noto Sans SC, sans-serif"
                  >
                    {label}
                  </text>
                </g>
              );
            })}
          </g>
        </svg>

        {/* Quiet Inline Legend (strength thickness + depth tiers) */}
        <div className="mt-1 flex flex-wrap items-center justify-center gap-x-3.5 gap-y-1 px-2 pb-1 text-[11px] text-[#A59D90] md:text-[10px]">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-[3px] w-4 rounded-full bg-[#E8634E]" aria-hidden="true" />
            <span>强直连</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-[1.8px] w-3.5 rounded-full bg-[#D4AF6A]" aria-hidden="true" />
            <span>直连</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="inline-block h-0 w-3.5 border-t border-dashed border-[#CFA95E]"
              aria-hidden="true"
            />
            <span>二度延伸</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="inline-block h-0 w-3.5 border-t border-dotted border-[#9E9587]"
              aria-hidden="true"
            />
            <span>共同标签</span>
          </span>
        </div>
      </div>

      {/* Thumb-Friendly Quick Jump Strip for Graphed Neighbors */}
      {neighborNodes.length > 0 ? (
        <div className="border-t border-white/10 px-3.5 py-3">
          <div className="h-scroll-rail no-scrollbar flex gap-2 pb-0.5">
            {neighborNodes.map((node) => {
              const nodeStyle = getDetailNodeVisualStyle(node);
              return (
                <button
                  key={`jump-${node.item.id}`}
                  type="button"
                  data-testid={`graph-jump-${node.item.id}`}
                  onClick={() => onSelectItem(node.item)}
                  className={`inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-xl border px-3 py-1.5 text-left transition-colors active:scale-[0.98] cursor-pointer md:min-h-[40px] ${
                    node.strength === 3
                      ? 'border-[#E8634E]/35 bg-[#E8634E]/[0.07] hover:border-[#E8634E]/70 hover:bg-[#E8634E]/[0.12]'
                      : node.strength === 2
                        ? 'border-[#D4AF6A]/25 bg-white/[0.05] hover:border-[#D4AF6A]/60 hover:bg-white/[0.09]'
                        : 'border-white/10 bg-white/[0.03] hover:border-white/25 hover:bg-white/[0.07]'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="max-w-[146px] truncate text-[13px] font-medium text-[#FAF7F0] md:text-xs">
                      {node.item.title}
                    </p>
                    <p className="text-[11px] text-[#A59D90] whitespace-nowrap md:text-[10px]">
                      <span style={{ color: nodeStyle.ringColor }}>
                        {CATEGORY_LABELS[node.item.category]}
                      </span>
                      <span aria-hidden="true"> · </span>
                      <span>{node.strengthLabel}</span>
                    </p>
                  </div>
                  <ArrowUpRight
                    className="h-3.5 w-3.5 shrink-0 text-[#D4AF6A]"
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="border-t border-white/10 px-4 py-3 text-center text-[13px] text-[#A59D90] md:text-xs">
          暂无馆内关联节点，在上方关联其他条目或添加共同主题标签后，将自动连线成网。
        </div>
      )}
    </section>
  );
}
