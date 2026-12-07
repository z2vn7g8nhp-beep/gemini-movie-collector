import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import {
  ArrowUpRight,
  ChevronDown,
  Compass,
  Film,
  Loader2,
  Maximize2,
  Minus,
  Plus,
  RefreshCw,
  Users,
  X,
} from 'lucide-react';
import type { ArchiveItem, OnlineSearchResult } from '../types/archive';
import type { OnlineRelationsResponse } from '../services/archiveApi';
import { loadFilmCredits } from '../services/filmCredits';
import { readCachedRelations } from '../utils/relationsCache';
import {
  type PersonNetworkEdge,
  type PersonNetworkFilterMode,
  type PersonNetworkGraphModel,
  type PersonNetworkNode,
  type PersonNetworkScope,
  buildPersonNetworkGraph,
  collectPersonFilmCandidates,
  computePersonNetworkRingRadii,
  filterPersonNetworkGraph,
  getPersonNetworkFocusContext,
  resolvePersonNetworkLimits,
} from '../utils/personNetworkGraph';

interface PersonNetworkGraphProps {
  person: ArchiveItem;
  allItems: ArchiveItem[];
  onlineRelations?: OnlineRelationsResponse | null;
  relationsLoading?: boolean;
  onSelectItem: (item: ArchiveItem) => void;
  onCollectAndLink: (
    sourceItem: ArchiveItem,
    candidate: OnlineSearchResult
  ) => Promise<void>;
  onOpenGlobalMap?: () => void;
  compactMobile?: boolean;
}

interface SimNode extends d3.SimulationNodeDatum {
  id: string;
  data: PersonNetworkNode;
}

interface SimLink extends d3.SimulationLinkDatum<SimNode> {
  id: string;
  data: PersonNetworkEdge;
}

function truncateGraphLabel(label: string, max = 9): string {
  const clean = label.trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 1)}…`;
}

function getNodeMonogram(label: string): string {
  const clean = label.trim();
  if (!clean) return '影';
  return clean.slice(0, 1).toUpperCase();
}

function computeCurvedPath(
  sx: number,
  sy: number,
  tx: number,
  ty: number,
  curvature: number
): string {
  if (curvature === 0) {
    return `M ${sx.toFixed(1)} ${sy.toFixed(1)} L ${tx.toFixed(1)} ${ty.toFixed(1)}`;
  }
  const mx = (sx + tx) / 2;
  const my = (sy + ty) / 2;
  const dx = tx - sx;
  const dy = ty - sy;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const offset = Math.min(44, len * curvature);
  const cx = mx + nx * offset;
  const cy = my + ny * offset;
  return `M ${sx.toFixed(1)} ${sy.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${tx.toFixed(1)} ${ty.toFixed(1)}`;
}

interface PersonNetworkCanvasProps {
  graph: PersonNetworkGraphModel;
  selectedNodeId: string | null;
  hoveredNodeId: string | null;
  onSelectNode: (nodeId: string) => void;
  onHoverNode: (nodeId: string | null) => void;
  expanded?: boolean;
  reheatTick: number;
  zoomCommand: { seq: number; kind: 'in' | 'out' | 'reset' } | null;
}

function PersonNetworkCanvas({
  graph,
  selectedNodeId,
  hoveredNodeId,
  onSelectNode,
  onHoverNode,
  expanded = false,
  reheatTick,
  zoomCommand,
}: PersonNetworkCanvasProps) {
  const uid = useId().replace(/:/g, '');
  const containerRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const zoomBehaviorRef = useRef<d3.ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const simulationRef = useRef<d3.Simulation<SimNode, SimLink> | null>(null);
  const [size, setSize] = useState<{ width: number; height: number }>({
    width: expanded ? 920 : 520,
    height: expanded ? 540 : 368,
  });

  const onSelectNodeRef = useRef(onSelectNode);
  onSelectNodeRef.current = onSelectNode;
  const onHoverNodeRef = useRef(onHoverNode);
  onHoverNodeRef.current = onHoverNode;

  // Measure container width/height responsively
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 80 && rect.height > 80) {
        setSize((prev) =>
          Math.abs(prev.width - rect.width) > 4 ||
          Math.abs(prev.height - rect.height) > 4
            ? { width: Math.round(rect.width), height: Math.round(rect.height) }
            : prev
        );
      }
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [expanded]);

  const activeFocusId = hoveredNodeId || selectedNodeId;
  const focusContext = useMemo(
    () => getPersonNetworkFocusContext(graph, activeFocusId),
    [graph, activeFocusId]
  );

  // Build & run D3 force simulation whenever graph topology, viewport size, or reheatTick changes
  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl) return;

    const { width, height } = size;
    const halfW = width / 2;
    const halfH = height / 2;
    const reducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();

    const defs = svg.append('defs');

    // Warm obsidian radial backdrop gradient
    const bgGrad = defs
      .append('radialGradient')
      .attr('id', `png-bg-${uid}`)
      .attr('cx', '50%')
      .attr('cy', '50%')
      .attr('r', '62%');
    bgGrad.append('stop').attr('offset', '0%').attr('stop-color', '#24201A');
    bgGrad.append('stop').attr('offset', '65%').attr('stop-color', '#181613');
    bgGrad.append('stop').attr('offset', '100%').attr('stop-color', '#12100E');

    // Subtle warm gold glow for center & recurring close-collaboration edges
    const glowFilter = defs
      .append('filter')
      .attr('id', `png-gold-glow-${uid}`)
      .attr('x', '-35%')
      .attr('y', '-35%')
      .attr('width', '170%')
      .attr('height', '170%');
    glowFilter
      .append('feGaussianBlur')
      .attr('stdDeviation', '2.8')
      .attr('result', 'blur');
    const feMerge = glowFilter.append('feMerge');
    feMerge.append('feMergeNode').attr('in', 'blur');
    feMerge.append('feMergeNode').attr('in', 'SourceGraphic');

    // Circular clip paths per node
    for (const node of graph.nodes) {
      defs
        .append('clipPath')
        .attr('id', `png-clip-${uid}-${node.id.replace(/[^a-zA-Z0-9_-]/g, '_')}`)
        .append('circle')
        .attr('r', Math.max(8, node.radius - 2.2))
        .attr('cx', 0)
        .attr('cy', 0);
    }

    // Background rect
    svg
      .append('rect')
      .attr('width', width)
      .attr('height', height)
      .attr('fill', `url(#png-bg-${uid})`);

    // Root zoomable group centered at (halfW, halfH)
    const rootG = svg.append('g').attr('class', 'png-zoom-root');
    const sceneG = rootG
      .append('g')
      .attr('transform', `translate(${halfW}, ${halfH})`);

    // Subtle celestial compass rings & crosshair guides (viewport-safe on 370px screens)
    const { scaleFactor, innerRingR, outerRingR } = computePersonNetworkRingRadii(
      width,
      height,
      expanded
    );
    const isNarrowCanvas = !expanded && width < 440;

    const guidesG = sceneG
      .append('g')
      .attr('class', 'png-guides')
      .attr('pointer-events', 'none');

    guidesG
      .append('circle')
      .attr('r', innerRingR)
      .attr('fill', 'none')
      .attr('stroke', '#E8634E')
      .attr('stroke-opacity', 0.14)
      .attr('stroke-width', 1)
      .attr('stroke-dasharray', '3 5');

    guidesG
      .append('circle')
      .attr('r', outerRingR)
      .attr('fill', 'none')
      .attr('stroke', '#E4C37A')
      .attr('stroke-opacity', 0.14)
      .attr('stroke-width', 1)
      .attr('stroke-dasharray', '2 6');

    guidesG
      .append('line')
      .attr('x1', -outerRingR - 20)
      .attr('x2', outerRingR + 20)
      .attr('y1', 0)
      .attr('y2', 0)
      .attr('stroke', '#F5F1E8')
      .attr('stroke-opacity', 0.045)
      .attr('stroke-width', 1);

    guidesG
      .append('line')
      .attr('x1', 0)
      .attr('x2', 0)
      .attr('y1', -outerRingR - 20)
      .attr('y2', outerRingR + 20)
      .attr('stroke', '#F5F1E8')
      .attr('stroke-opacity', 0.045)
      .attr('stroke-width', 1);

    // Clone nodes & links for D3 simulation mutation safety.
    // On focused narrow mobile graphs, interleave inner film and outer collaborator angles
    // so no satellite starts directly under the center person's name label.
    const isFocusedNarrow = isNarrowCanvas && graph.nodes.length <= 9;
    const filmNodes = graph.nodes.filter((n) => n.kind === 'film');
    const collabNodes = graph.nodes.filter((n) => n.kind === 'collaborator');
    const simNodes: SimNode[] = graph.nodes.map((node) => {
      if (node.kind === 'center') {
        return { id: node.id, data: node, x: 0, y: 0, fx: 0, fy: 0 };
      }
      if (isFocusedNarrow) {
        if (node.kind === 'film') {
          const idx = Math.max(0, filmNodes.findIndex((n) => n.id === node.id));
          const count = Math.max(1, filmNodes.length);
          const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / count;
          return {
            id: node.id,
            data: node,
            x: Math.cos(angle) * innerRingR,
            y: Math.sin(angle) * innerRingR,
          };
        }
        const idx = Math.max(0, collabNodes.findIndex((n) => n.id === node.id));
        const count = Math.max(1, collabNodes.length);
        const angle = -Math.PI / 6 + (idx * 2 * Math.PI) / count;
        return {
          id: node.id,
          data: node,
          x: Math.cos(angle) * outerRingR,
          y: Math.sin(angle) * outerRingR,
        };
      }
      return {
        id: node.id,
        data: node,
        x: node.initialX * scaleFactor,
        y: node.initialY * scaleFactor,
      };
    });

    const simNodeIds = new Set(simNodes.map((n) => n.id));
    const simLinks: SimLink[] = graph.edges
      .filter((e) => simNodeIds.has(e.source) && simNodeIds.has(e.target))
      .map((edge) => ({
        id: edge.id,
        source: edge.source,
        target: edge.target,
        data: edge,
      }));

    const edgesLayer = sceneG.append('g').attr('class', 'png-edges');
    const edgeLabelsLayer = sceneG
      .append('g')
      .attr('class', 'png-edge-labels')
      .attr('pointer-events', 'none');
    const nodesLayer = sceneG.append('g').attr('class', 'png-nodes');

    const linkSelection = edgesLayer
      .selectAll<SVGPathElement, SimLink>('path')
      .data(simLinks, (d) => d.id)
      .join('path')
      .attr('data-edge-id', (d) => d.id)
      .attr('data-edge-kind', (d) => d.data.kind)
      .attr('fill', 'none')
      .attr('stroke-linecap', 'round')
      .attr('stroke', (d) => {
        if (d.data.kind === 'participated') return '#E8634E';
        if (d.data.kind === 'collaborated') return '#E4C37A';
        return '#8D8476';
      })
      .attr('stroke-width', (d) => {
        if (d.data.kind === 'collaborated') {
          return Math.min(3.2, 1.35 + d.data.weight * 0.42);
        }
        if (d.data.kind === 'participated') {
          return d.data.weight >= 2 ? 2.1 : 1.5;
        }
        return 1.15;
      })
      .attr('stroke-dasharray', (d) => {
        if (d.data.kind === 'co_worked') return '3 3';
        if (d.data.kind === 'participated' && d.data.weight < 2) return '5 3.5';
        return null;
      })
      .attr('stroke-opacity', (d) => {
        if (d.data.kind === 'collaborated') return 0.72;
        if (d.data.kind === 'participated') return 0.68;
        return 0.42;
      })
      .attr('filter', (d) =>
        d.data.kind === 'collaborated' && d.data.weight >= 2.8
          ? `url(#png-gold-glow-${uid})`
          : null
      );

    const edgeLabelSelection = edgeLabelsLayer
      .selectAll<SVGTextElement, SimLink>('text')
      .data(
        simLinks.filter((l) => l.data.label && l.data.kind !== 'co_worked'),
        (d) => d.id
      )
      .join('text')
      .attr('data-edge-label-id', (d) => d.id)
      .attr('text-anchor', 'middle')
      .attr('dominant-baseline', 'central')
      .attr('font-size', expanded ? '10.5px' : '9.5px')
      .attr('font-weight', '500')
      .attr('fill', (d) =>
        d.data.kind === 'collaborated' ? '#F3D68C' : '#F4B6AA'
      )
      .attr('paint-order', 'stroke')
      .attr('stroke', '#141210')
      .attr('stroke-width', '3.5px')
      .attr('stroke-linejoin', 'round')
      .attr('opacity', 0)
      .text((d) => d.data.label || '');

    const nodeSelection = nodesLayer
      .selectAll<SVGGElement, SimNode>('g')
      .data(simNodes, (d) => d.id)
      .join('g')
      .attr('data-node-id', (d) => d.id)
      .attr('data-node-kind', (d) => d.data.kind)
      .attr(
        'data-testid',
        (d) => `person-graph-node-${d.data.kind}-${d.data.label.replace(/\s+/g, '-')}`
      )
      .attr('role', 'button')
      .attr('tabindex', '0')
      .attr(
        'aria-label',
        (d) =>
          `${
            d.data.kind === 'center'
              ? '当前影人'
              : d.data.kind === 'film'
                ? '参演影视'
                : '合作影人'
          } ${d.data.label}`
      )
      .style('cursor', 'grab');

    // Outer ambient ring for center & close tier-3 collaborators
    nodeSelection
      .filter((d) => d.data.kind === 'center' || d.data.closenessTier === 3)
      .append('circle')
      .attr('r', (d) => d.data.radius + (d.data.kind === 'center' ? 6.5 : 4))
      .attr('fill', 'none')
      .attr('stroke', (d) =>
        d.data.kind === 'film' ? '#E8634E' : '#E4C37A'
      )
      .attr('stroke-opacity', (d) => (d.data.kind === 'center' ? 0.34 : 0.22))
      .attr('stroke-width', (d) => (d.data.kind === 'center' ? 1.4 : 1));

    // Base disk
    nodeSelection
      .append('circle')
      .attr('class', 'png-node-ring')
      .attr('r', (d) => d.data.radius)
      .attr('fill', (d) => {
        if (d.data.kind === 'center') return '#2C2316';
        if (d.data.kind === 'film') return '#2A1A17';
        return '#231F19';
      })
      .attr('stroke', (d) => {
        if (d.data.kind === 'center') return '#F5D688';
        if (d.data.kind === 'film') {
          return d.data.collected ? '#E8634E' : '#C97B6C';
        }
        return d.data.closenessTier === 3 || d.data.collected
          ? '#E4C37A'
          : '#A89F91';
      })
      .attr('stroke-width', (d) => {
        if (d.data.kind === 'center') return 2.4;
        if (d.data.collected) return 2;
        return 1.5;
      })
      .attr('stroke-dasharray', (d) =>
        d.data.kind !== 'center' && !d.data.collected ? '3.5 2.5' : null
      )
      .attr('filter', (d) =>
        d.data.kind === 'center' ? `url(#png-gold-glow-${uid})` : null
      );

    // Monogram fallback (always behind cover image in case remote cover fails)
    nodeSelection
      .append('text')
      .attr('text-anchor', 'middle')
      .attr('dominant-baseline', 'central')
      .attr('font-size', (d) =>
        d.data.kind === 'center' ? '15px' : d.data.radius >= 19 ? '12px' : '10.5px'
      )
      .attr('font-weight', '600')
      .attr('fill', (d) => {
        if (d.data.kind === 'center') return '#F5DC9B';
        if (d.data.kind === 'film') return '#F5ABA0';
        return '#E8D29D';
      })
      .attr('pointer-events', 'none')
      .text((d) => getNodeMonogram(d.data.label));

    // Clipped cover / portrait image when available
    nodeSelection
      .filter((d) => Boolean(d.data.coverUrl))
      .append('image')
      .attr('href', (d) => d.data.coverUrl!)
      .attr('x', (d) => -(d.data.radius - 2))
      .attr('y', (d) => -(d.data.radius - 2))
      .attr('width', (d) => (d.data.radius - 2) * 2)
      .attr('height', (d) => (d.data.radius - 2) * 2)
      .attr('preserveAspectRatio', 'xMidYMid slice')
      .attr(
        'clip-path',
        (d) => `url(#png-clip-${uid}-${d.id.replace(/[^a-zA-Z0-9_-]/g, '_')})`
      )
      .attr('pointer-events', 'none');

    // Recurring collaboration badge (`×N`) on collaborator nodes with 2+ shared works
    const badgeNodes = nodeSelection.filter(
      (d) => d.data.kind === 'collaborator' && d.data.collaborationCount >= 2
    );
    const badgeG = badgeNodes
      .append('g')
      .attr('transform', (d) => {
        const offset = d.data.radius * 0.72;
        return `translate(${offset.toFixed(1)}, ${(-offset).toFixed(1)})`;
      })
      .attr('pointer-events', 'none');
    badgeG
      .append('rect')
      .attr('x', -11)
      .attr('y', -7.5)
      .attr('width', 22)
      .attr('height', 15)
      .attr('rx', 7.5)
      .attr('fill', '#E4C37A')
      .attr('stroke', '#141210')
      .attr('stroke-width', 1.4);
    badgeG
      .append('text')
      .attr('text-anchor', 'middle')
      .attr('dominant-baseline', 'central')
      .attr('font-size', '9px')
      .attr('font-weight', '700')
      .attr('font-family', 'ui-monospace, SFMono-Regular, Menlo, monospace')
      .attr('fill', '#181410')
      .text((d) => `×${d.data.collaborationCount}`);

    // Node label below disk
    nodeSelection
      .append('text')
      .attr('class', 'png-node-label')
      .attr('y', (d) => d.data.radius + 14)
      .attr('text-anchor', 'middle')
      .attr('font-size', (d) =>
        d.data.kind === 'center' ? '12.5px' : expanded ? '11.5px' : '10.8px'
      )
      .attr('font-weight', (d) =>
        d.data.kind === 'center' || d.data.collected ? '600' : '500'
      )
      .attr('fill', (d) => {
        if (d.data.kind === 'center') return '#F8E3AA';
        if (d.data.kind === 'film') return '#F6ECE4';
        return d.data.closenessTier === 3 ? '#F4E3BC' : '#DBD3C6';
      })
      .attr('paint-order', 'stroke')
      .attr('stroke', '#141210')
      .attr('stroke-width', '3.6px')
      .attr('stroke-linejoin', 'round')
      .attr('pointer-events', 'none')
      .text((d) =>
        truncateGraphLabel(
          d.data.label,
          expanded ? 12 : isNarrowCanvas && d.data.kind !== 'center' ? 7 : 9
        )
      );

    // Sub-caption for center or film year
    nodeSelection
      .filter((d) => d.data.kind === 'film' && Boolean(d.data.year))
      .append('text')
      .attr('y', (d) => d.data.radius + 26)
      .attr('text-anchor', 'middle')
      .attr('font-size', '9.5px')
      .attr('font-family', 'ui-monospace, SFMono-Regular, Menlo, monospace')
      .attr('fill', '#A99F92')
      .attr('paint-order', 'stroke')
      .attr('stroke', '#141210')
      .attr('stroke-width', '3px')
      .attr('pointer-events', 'none')
      .text((d) => d.data.year || '');

    // Tick updater (clamps satellite positions inside narrow mobile canvas so labels never clip)
    const clampPadX = 36;
    const clampPadTop = 28;
    const clampPadBottom = 46;
    const renderPositions = () => {
      if (isNarrowCanvas) {
        const minX = -halfW + clampPadX;
        const maxX = halfW - clampPadX;
        const minY = -halfH + clampPadTop;
        const maxY = halfH - clampPadBottom;
        for (const n of simNodes) {
          if (n.data.kind === 'center') continue;
          if (typeof n.x === 'number') {
            n.x = Math.max(minX, Math.min(maxX, n.x));
          }
          if (typeof n.y === 'number') {
            n.y = Math.max(minY, Math.min(maxY, n.y));
          }
        }
      }

      linkSelection.attr('d', (d) => {
        const s = d.source as SimNode;
        const t = d.target as SimNode;
        const sx = s.x ?? 0;
        const sy = s.y ?? 0;
        const tx = t.x ?? 0;
        const ty = t.y ?? 0;
        const curve =
          d.data.kind === 'collaborated'
            ? 0.16
            : d.data.kind === 'co_worked'
              ? -0.1
              : 0;
        return computeCurvedPath(sx, sy, tx, ty, curve);
      });

      edgeLabelSelection
        .attr('x', (d) => {
          const s = d.source as SimNode;
          const t = d.target as SimNode;
          return ((s.x ?? 0) + (t.x ?? 0)) / 2;
        })
        .attr('y', (d) => {
          const s = d.source as SimNode;
          const t = d.target as SimNode;
          return ((s.y ?? 0) + (t.y ?? 0)) / 2 - 6;
        });

      nodeSelection.attr(
        'transform',
        (d) => `translate(${(d.x ?? 0).toFixed(1)}, ${(d.y ?? 0).toFixed(1)})`
      );
    };

    // Configure D3 force simulation
    const simulation = d3
      .forceSimulation<SimNode>(simNodes)
      .force(
        'link',
        d3
          .forceLink<SimNode, SimLink>(simLinks)
          .id((d) => d.id)
          .distance((l) => {
            if (l.data.kind === 'participated') return innerRingR;
            if (l.data.kind === 'collaborated') {
              return Math.round(
                l.data.weight >= 2.8 ? outerRingR * 0.84 : outerRingR * 0.96
              );
            }
            return Math.round(innerRingR * 0.78);
          })
          .strength((l) => {
            if (l.data.kind === 'participated') return 0.72;
            if (l.data.kind === 'collaborated') return 0.45;
            return 0.38;
          })
      )
      .force(
        'charge',
        d3.forceManyBody<SimNode>().strength((d) => {
          const chargeScale = isNarrowCanvas ? scaleFactor * 0.82 : scaleFactor;
          if (d.data.kind === 'center') return -360 * chargeScale;
          if (d.data.kind === 'film') return -260 * chargeScale;
          return -210 * chargeScale;
        })
      )
      .force(
        'collide',
        d3
          .forceCollide<SimNode>()
          .radius((d) => {
            if (expanded) return d.data.radius + 24;
            if (isFocusedNarrow) {
              return d.data.radius + (d.data.kind === 'center' ? 32 : 28);
            }
            return d.data.radius + (isNarrowCanvas ? 16 : 20);
          })
          .strength(0.95)
      )
      .force(
        'radial',
        d3
          .forceRadial<SimNode>(
            (d) => {
              if (d.data.kind === 'center') return 0;
              if (d.data.kind === 'film') return innerRingR;
              return d.data.closenessTier === 3
                ? outerRingR * 0.88
                : outerRingR;
            },
            0,
            0
          )
          .strength((d) => (d.data.kind === 'center' ? 0.9 : isNarrowCanvas ? 0.46 : 0.34))
      )
      .alphaDecay(0.036)
      .velocityDecay(0.36);

    simulationRef.current = simulation;

    // D3 zoom (wheel-zoom enabled in expanded modal or with Ctrl/Meta so drawer scroll stays silky)
    const zoom = d3
      .zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.55, 2.4])
      .filter((event: Event) => {
        if (event.type === 'wheel') {
          const we = event as WheelEvent;
          return expanded || we.ctrlKey || we.metaKey;
        }
        if (event.type === 'dblclick') return false;
        return true;
      })
      .on('zoom', (event: d3.D3ZoomEvent<SVGSVGElement, unknown>) => {
        rootG.attr('transform', event.transform.toString());
      });

    zoomBehaviorRef.current = zoom;
    svg.call(zoom);
    svg.call(zoom.transform, d3.zoomIdentity);

    // D3 drag with click vs drag discrimination
    let dragStartX = 0;
    let dragStartY = 0;
    let movedDuringDrag = false;

    const drag = d3
      .drag<SVGGElement, SimNode>()
      .on('start', (event: d3.D3DragEvent<SVGGElement, SimNode, SimNode>, d) => {
        event.sourceEvent?.stopPropagation?.();
        dragStartX = event.x;
        dragStartY = event.y;
        movedDuringDrag = false;
        if (!event.active && !reducedMotion) {
          simulation.alphaTarget(0.24).restart();
        }
        d.fx = d.x;
        d.fy = d.y;
      })
      .on('drag', (event: d3.D3DragEvent<SVGGElement, SimNode, SimNode>, d) => {
        if (Math.hypot(event.x - dragStartX, event.y - dragStartY) > 4) {
          movedDuringDrag = true;
        }
        d.fx = event.x;
        d.fy = event.y;
        if (reducedMotion) {
          d.x = event.x;
          d.y = event.y;
          renderPositions();
        }
      })
      .on('end', (event: d3.D3DragEvent<SVGGElement, SimNode, SimNode>, d) => {
        if (!event.active && !reducedMotion) {
          simulation.alphaTarget(0);
        }
        // Keep center node gently re-anchored if clicked, or release dragged satellite nodes
        if (d.data.kind === 'center') {
          if (!movedDuringDrag) {
            d.fx = 0;
            d.fy = 0;
          }
        } else {
          d.fx = null;
          d.fy = null;
        }
        if (!movedDuringDrag) {
          onSelectNodeRef.current(d.id);
        }
      });

    nodeSelection.call(drag);

    // Hover & keyboard interactions
    nodeSelection
      .on('mouseenter', (_event, d) => {
        onHoverNodeRef.current(d.id);
      })
      .on('mouseleave', () => {
        onHoverNodeRef.current(null);
      })
      .on('keydown', (event: KeyboardEvent, d) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onSelectNodeRef.current(d.id);
        }
      });

    // Warm up initial layout slightly so Frame 1 already looks balanced, then animate smoothly
    if (reducedMotion) {
      simulation.stop();
      for (let i = 0; i < 160; i += 1) simulation.tick();
      renderPositions();
    } else {
      for (let i = 0; i < 42; i += 1) simulation.tick();
      renderPositions();
      simulation.on('tick', renderPositions);
    }

    return () => {
      simulation.stop();
      simulationRef.current = null;
    };
  }, [graph, size, expanded, reheatTick, uid]);

  // Apply hover/selection emphasis declaratively without restarting D3 physics
  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl) return;
    const svg = d3.select(svgEl);
    const hasFocus = Boolean(focusContext.focusedNode);

    svg
      .selectAll<SVGGElement, SimNode>('.png-nodes g[data-node-id]')
      .transition()
      .duration(160)
      .attr('opacity', function () {
        if (!hasFocus) return 1;
        const id = this.getAttribute('data-node-id') || '';
        return focusContext.highlightedNodeIds.has(id) ? 1 : 0.24;
      });

    svg
      .selectAll<SVGCircleElement, SimNode>('.png-nodes circle.png-node-ring')
      .attr('stroke-width', function () {
        const parent = this.parentElement;
        const id = parent?.getAttribute('data-node-id') || '';
        const kind = parent?.getAttribute('data-node-kind') || '';
        if (id && id === selectedNodeId) return 3;
        if (kind === 'center') return 2.4;
        return 1.8;
      });

    svg
      .selectAll<SVGPathElement, SimLink>('.png-edges path[data-edge-id]')
      .transition()
      .duration(160)
      .attr('stroke-opacity', function () {
        const id = this.getAttribute('data-edge-id') || '';
        const kind = this.getAttribute('data-edge-kind') || '';
        if (!hasFocus) {
          if (kind === 'collaborated') return 0.72;
          if (kind === 'participated') return 0.68;
          return 0.42;
        }
        return focusContext.highlightedEdgeIds.has(id) ? 0.96 : 0.1;
      });

    svg
      .selectAll<SVGTextElement, SimLink>('.png-edge-labels text[data-edge-label-id]')
      .transition()
      .duration(160)
      .attr('opacity', function () {
        if (!hasFocus) return 0;
        const id = this.getAttribute('data-edge-label-id') || '';
        return focusContext.highlightedEdgeIds.has(id) ? 0.95 : 0;
      });
  }, [focusContext, selectedNodeId]);

  // Handle programmatic zoom commands from toolbar buttons
  useEffect(() => {
    if (!zoomCommand || !svgRef.current || !zoomBehaviorRef.current) return;
    const svg = d3.select(svgRef.current);
    const zoom = zoomBehaviorRef.current;
    if (zoomCommand.kind === 'in') {
      svg.transition().duration(220).call(zoom.scaleBy, 1.24);
    } else if (zoomCommand.kind === 'out') {
      svg.transition().duration(220).call(zoom.scaleBy, 0.8);
    } else {
      svg.transition().duration(260).call(zoom.transform, d3.zoomIdentity);
    }
  }, [zoomCommand]);

  return (
    <div
      ref={containerRef}
      className={`relative w-full overflow-hidden rounded-xl border border-[#342E27] bg-[#141210] select-none ${
        expanded ? 'h-[62dvh] min-h-[380px] max-h-[640px]' : 'h-[348px] sm:h-[368px]'
      }`}
    >
      <svg
        ref={svgRef}
        data-testid={expanded ? 'person-network-svg-expanded' : 'person-network-svg'}
        width={size.width}
        height={size.height}
        viewBox={`0 0 ${size.width} ${size.height}`}
        role="img"
        aria-label="影人影视作品与合作影人动态关联图谱"
        className="block h-full w-full touch-none"
      />
    </div>
  );
}

export function PersonNetworkGraph({
  person,
  allItems,
  onlineRelations,
  relationsLoading = false,
  onSelectItem,
  onCollectAndLink,
  onOpenGlobalMap,
  compactMobile = false,
}: PersonNetworkGraphProps) {
  const [mode, setMode] = useState<PersonNetworkFilterMode>('all');
  const [scope, setScope] = useState<PersonNetworkScope>('all');
  const [creditsByFilmKey, setCreditsByFilmKey] = useState<
    Record<string, OnlineRelationsResponse>
  >({});
  const [enrichingCredits, setEnrichingCredits] = useState(false);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [collectingNodeId, setCollectingNodeId] = useState<string | null>(null);
  const [networkExpanded, setNetworkExpanded] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [reheatTick, setReheatTick] = useState(0);
  const [zoomCommand, setZoomCommand] = useState<{
    seq: number;
    kind: 'in' | 'out' | 'reset';
  } | null>(null);

  // Reset UI state when switching to a different person
  useEffect(() => {
    setMode('all');
    setScope('all');
    setSelectedNodeId(null);
    setHoveredNodeId(null);
    setNetworkExpanded(false);
    setExpanded(false);
    setReheatTick(0);
    setZoomCommand(null);
  }, [person.id]);

  // Extract film candidates so we can enrich collaborators from zero-latency local Wikidata credit shards
  const filmCandidates = useMemo(
    () => collectPersonFilmCandidates(person, allItems, onlineRelations),
    [person, allItems, onlineRelations]
  );

  const filmLookupSignature = useMemo(
    () =>
      filmCandidates
        .slice(0, 8)
        .map((c) => `${c.key}|${c.imdbId || ''}|${c.title}|${c.year || ''}`)
        .join(';;'),
    [filmCandidates]
  );

  useEffect(() => {
    const targets = filmCandidates.slice(0, 8);
    if (targets.length === 0) {
      setCreditsByFilmKey({});
      setEnrichingCredits(false);
      return;
    }

    let cancelled = false;
    setEnrichingCredits(true);

    Promise.all(
      targets.map(async (film): Promise<[string, OnlineRelationsResponse] | null> => {
        const cached =
          film.archiveItem && film.archiveItem.category !== 'character'
            ? readCachedRelations({
                ...film.archiveItem,
                category: film.archiveItem.category,
              })
            : null;
        const local = await loadFilmCredits(
          film.sourceUrl || (film.imdbId ? `https://www.imdb.com/title/${film.imdbId}/` : undefined),
          film.title,
          film.originalTitle,
          film.year
        ).catch(() => null);

        if (local && cached && cached.people.length > 0) {
          return [
            film.key,
            {
              ...local,
              people: [...local.people, ...cached.people],
              sources: Array.from(new Set([...local.sources, ...cached.sources])),
            },
          ];
        }
        const resolved = local || cached;
        return resolved ? [film.key, resolved] : null;
      })
    )
      .then((entries) => {
        if (cancelled) return;
        const next: Record<string, OnlineRelationsResponse> = {};
        for (const entry of entries) {
          if (entry && entry[1].people.length > 0) {
            next[entry[0]] = entry[1];
          }
        }
        setCreditsByFilmKey(next);
      })
      .finally(() => {
        if (!cancelled) setEnrichingCredits(false);
      });

    return () => {
      cancelled = true;
    };
  }, [person.id, filmLookupSignature]);

  const densityLimits = useMemo(
    () =>
      resolvePersonNetworkLimits({
        compactMobile,
        networkExpanded,
        modalExpanded: expanded,
      }),
    [compactMobile, networkExpanded, expanded]
  );

  const fullGraph = useMemo(
    () =>
      buildPersonNetworkGraph({
        person,
        allItems,
        onlineRelations,
        creditsByFilmKey,
        maxFilms: densityLimits.maxFilms,
        maxCollaborators: densityLimits.maxCollaborators,
      }),
    [person, allItems, onlineRelations, creditsByFilmKey, densityLimits]
  );

  const completeGraphPreview = useMemo(() => {
    if (!compactMobile || networkExpanded || expanded) return fullGraph;
    return buildPersonNetworkGraph({
      person,
      allItems,
      onlineRelations,
      creditsByFilmKey,
      maxFilms: 8,
      maxCollaborators: 12,
    });
  }, [
    compactMobile,
    networkExpanded,
    expanded,
    fullGraph,
    person,
    allItems,
    onlineRelations,
    creditsByFilmKey,
  ]);

  const hiddenSatelliteCount = Math.max(
    0,
    completeGraphPreview.nodes.length - fullGraph.nodes.length
  );
  const canToggleInlineExpand =
    compactMobile && (networkExpanded || hiddenSatelliteCount > 0);

  const visibleGraph = useMemo(
    () => filterPersonNetworkGraph(fullGraph, mode, scope),
    [fullGraph, mode, scope]
  );

  const hasUncollectedNodes = useMemo(
    () => fullGraph.nodes.some((n) => n.kind !== 'center' && !n.collected),
    [fullGraph]
  );
  const hasCollectedSatellites = useMemo(
    () => fullGraph.nodes.some((n) => n.kind !== 'center' && n.collected),
    [fullGraph]
  );

  // Pick a sensible default inspector node if current selection disappeared after filtering.
  // In compactMobile mode, default to the center person when nothing is tapped yet so the
  // entire core constellation stays crisp and bright instead of dimming out the protagonist.
  const resolvedSelectedNode = useMemo(() => {
    if (selectedNodeId) {
      const found = visibleGraph.nodes.find((n) => n.id === selectedNodeId);
      if (found) return found;
    }
    if (compactMobile) {
      const centerNode = visibleGraph.nodes.find((n) => n.kind === 'center');
      if (centerNode) return centerNode;
    }
    const firstCollab = visibleGraph.nodes.find((n) => n.kind === 'collaborator');
    if (firstCollab) return firstCollab;
    const firstFilm = visibleGraph.nodes.find((n) => n.kind === 'film');
    if (firstFilm) return firstFilm;
    return visibleGraph.nodes[0] || null;
  }, [visibleGraph, selectedNodeId, compactMobile]);

  const inspectedNode = useMemo(() => {
    if (hoveredNodeId) {
      const hovered = visibleGraph.nodes.find((n) => n.id === hoveredNodeId);
      if (hovered) return hovered;
    }
    return resolvedSelectedNode;
  }, [visibleGraph, hoveredNodeId, resolvedSelectedNode]);

  const quickRailNodes = useMemo(() => {
    const collabs = visibleGraph.nodes
      .filter((n) => n.kind === 'collaborator')
      .slice(0, 6);
    const films = visibleGraph.nodes
      .filter((n) => n.kind === 'film')
      .slice(0, 4);
    return [...collabs, ...films];
  }, [visibleGraph]);

  const triggerZoom = useCallback((kind: 'in' | 'out' | 'reset') => {
    setZoomCommand((prev) => ({ seq: (prev?.seq ?? 0) + 1, kind }));
  }, []);

  const handleReheatAndReset = useCallback(() => {
    setReheatTick((t) => t + 1);
    triggerZoom('reset');
  }, [triggerZoom]);

  const handleCollectNode = useCallback(
    async (node: PersonNetworkNode) => {
      if (!node.onlineCandidate || collectingNodeId) return;
      setCollectingNodeId(node.id);
      try {
        await onCollectAndLink(person, node.onlineCandidate);
      } finally {
        setCollectingNodeId(null);
      }
    },
    [collectingNodeId, onCollectAndLink, person]
  );

  const handleOpenArchiveNode = useCallback(
    (node: PersonNetworkNode) => {
      if (!node.archiveItem) return;
      setExpanded(false);
      onSelectItem(node.archiveItem);
    },
    [onSelectItem]
  );

  // Close expanded dialog on Escape
  useEffect(() => {
    if (!expanded) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        e.stopImmediatePropagation();
        setExpanded(false);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [expanded]);

  const isLoadingNetwork = relationsLoading || enrichingCredits;
  const hasSatelliteNodes = visibleGraph.nodes.length > 1;

  const renderControlsBar = (inModal = false) => (
    <div className="flex flex-wrap items-center justify-between gap-2">
      {/* Mode switcher: 全景 / 影视 / 影人 */}
      <div
        role="group"
        aria-label="图谱视角切换"
        className="inline-flex items-center rounded-lg border border-[#342E27] bg-[#141210] p-0.5"
      >
        {(
          [
            { id: 'all', label: '全景' },
            { id: 'films', label: `影视 ${fullGraph.stats.totalFilms}` },
            { id: 'collaborators', label: `影人 ${fullGraph.stats.totalCollaborators}` },
          ] as const
        ).map((tab) => {
          const active = mode === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              data-testid={
                inModal
                  ? `person-graph-modal-mode-${tab.id}`
                  : `person-graph-mode-${tab.id}`
              }
              aria-pressed={active}
              onClick={() => setMode(tab.id)}
              className={`min-h-[30px] rounded-md px-2.5 text-[11.5px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                active
                  ? 'bg-[#E4C37A] text-[#17130E]'
                  : 'text-[#B5ACA0] hover:text-[#F5F1E8]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Right side: Scope toggle + Canvas zoom controls */}
      <div className="flex items-center gap-1.5">
        {hasUncollectedNodes &&
          hasCollectedSatellites &&
          (!compactMobile || networkExpanded || inModal) && (
          <div
            role="group"
            aria-label="数据范围筛选"
            className="inline-flex items-center rounded-lg border border-[#342E27] bg-[#141210] p-0.5"
          >
            {(
              [
                { id: 'all', label: '全部脉络' },
                { id: 'collected', label: '仅馆藏' },
              ] as const
            ).map((opt) => {
              const active = scope === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={
                    inModal
                      ? `person-graph-modal-scope-${opt.id}`
                      : `person-graph-scope-${opt.id}`
                  }
                  aria-pressed={active}
                  onClick={() => setScope(opt.id)}
                  className={`min-h-[30px] rounded-md px-2 text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#2E2922] text-[#F5DC9B]'
                      : 'text-[#9A9184] hover:text-[#EFE9DE]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        )}

        <div className="inline-flex items-center rounded-lg border border-[#342E27] bg-[#141210] p-0.5">
          <button
            type="button"
            data-testid={inModal ? 'person-graph-modal-zoom-in' : 'person-graph-zoom-in'}
            onClick={() => triggerZoom('in')}
            aria-label="放大图谱"
            title="放大"
            className="flex h-[30px] w-[30px] items-center justify-center rounded-md text-[#B5ACA0] transition-colors hover:bg-[#26221C] hover:text-[#F5F1E8] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            data-testid={inModal ? 'person-graph-modal-zoom-out' : 'person-graph-zoom-out'}
            onClick={() => triggerZoom('out')}
            aria-label="缩小图谱"
            title="缩小"
            className="flex h-[30px] w-[30px] items-center justify-center rounded-md text-[#B5ACA0] transition-colors hover:bg-[#26221C] hover:text-[#F5F1E8] cursor-pointer"
          >
            <Minus className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            data-testid={inModal ? 'person-graph-modal-reheat' : 'person-graph-reheat'}
            onClick={handleReheatAndReset}
            aria-label="重新力学排布并重置视角"
            title="重置布局"
            className="flex h-[30px] w-[30px] items-center justify-center rounded-md text-[#B5ACA0] transition-colors hover:bg-[#26221C] hover:text-[#F5F1E8] cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );

  const renderInspector = (inModal = false) => {
    if (!inspectedNode) return null;
    const isCenter = inspectedNode.kind === 'center';
    const isFilm = inspectedNode.kind === 'film';
    const isCollecting = collectingNodeId === inspectedNode.id;

    return (
      <div
        data-testid={inModal ? 'person-graph-modal-inspector' : 'person-graph-inspector'}
        className="mt-3 flex flex-col gap-3 rounded-xl border border-[#322C25] bg-[#161411] p-3 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex min-w-0 items-center gap-3">
          {inspectedNode.coverUrl ? (
            <img
              src={inspectedNode.coverUrl}
              alt={inspectedNode.label}
              referrerPolicy="no-referrer"
              className="h-11 w-11 shrink-0 rounded-full border border-[#443C32] object-cover"
            />
          ) : (
            <div
              aria-hidden="true"
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border text-sm font-semibold ${
                isCenter
                  ? 'border-[#E4C37A] bg-[#2C2316] text-[#F5DC9B]'
                  : isFilm
                    ? 'border-[#E8634E]/70 bg-[#2A1A17] text-[#F5ABA0]'
                    : 'border-[#E4C37A]/55 bg-[#231F19] text-[#E8D29D]'
              }`}
            >
              {getNodeMonogram(inspectedNode.label)}
            </div>
          )}

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#9E9588]">
              <span
                className={
                  isCenter
                    ? 'font-medium text-[#F2D58C]'
                    : isFilm
                      ? 'font-medium text-[#F08876]'
                      : 'font-medium text-[#E4C37A]'
                }
              >
                {isCenter
                  ? '中心影人'
                  : isFilm
                    ? '参演影视'
                    : inspectedNode.closenessTier === 3
                      ? '密切合作影人'
                      : '合作影人'}
              </span>
              {!isCenter && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{inspectedNode.collected ? '已入馆藏' : '演职表发现'}</span>
                </>
              )}
              {inspectedNode.year && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{inspectedNode.year}</span>
                </>
              )}
              {inspectedNode.roleLabel && !isCenter && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="truncate text-[#CBC2B4]">
                    {inspectedNode.roleLabel}
                  </span>
                </>
              )}
            </div>

            <p className="mt-0.5 truncate font-editorial text-[15px] font-medium text-[#F5F1E8]">
              {inspectedNode.label}
              {inspectedNode.originalTitle &&
                inspectedNode.originalTitle !== inspectedNode.label && (
                  <span className="ml-2 font-sans text-[11.5px] font-normal text-[#8E8578]">
                    {inspectedNode.originalTitle}
                  </span>
                )}
            </p>

            {inspectedNode.kind === 'collaborator' &&
              inspectedNode.sharedFilms.length > 0 && (
                <p className="mt-0.5 truncate text-[11.5px] text-[#B5ACA0]">
                  共同作品（{inspectedNode.collaborationCount} 部）：
                  {inspectedNode.sharedFilms
                    .slice(0, 3)
                    .map((t) => `《${t}》`)
                    .join(' ')}
                </p>
              )}

            {inspectedNode.kind === 'film' && (
              <p className="mt-0.5 truncate text-[11.5px] text-[#B5ACA0]">
                {inspectedNode.collaborationCount > 0
                  ? `串联图中 ${inspectedNode.collaborationCount} 位合作影人`
                  : inspectedNode.subtitle || '点击拖拽节点可实时调整图谱重心'}
              </p>
            )}

            {isCenter && (
              <p className="mt-0.5 truncate text-[11.5px] text-[#B5ACA0]">
                已映射 {fullGraph.stats.totalFilms} 部影视作品与{' '}
                {fullGraph.stats.totalCollaborators} 位合作影人，支持拖拽与缩放探索
              </p>
            )}
          </div>
        </div>

        {/* Action Button */}
        {!isCenter && (
          <div className="flex shrink-0 items-center gap-2">
            {inspectedNode.collected && inspectedNode.archiveItem ? (
              <button
                type="button"
                data-testid={
                  inModal
                    ? 'person-graph-modal-open-archive'
                    : 'person-graph-open-archive'
                }
                onClick={() => handleOpenArchiveNode(inspectedNode)}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-[#E4C37A] px-3 text-[12px] font-medium text-[#17130E] transition-colors hover:bg-[#F0D38F] cursor-pointer"
              >
                <span>查看档案</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            ) : inspectedNode.onlineCandidate ? (
              <button
                type="button"
                data-testid={
                  inModal
                    ? 'person-graph-modal-collect-node'
                    : 'person-graph-collect-node'
                }
                disabled={isCollecting}
                onClick={() => void handleCollectNode(inspectedNode)}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#564B3D] bg-[#24201B] px-3 text-[12px] font-medium text-[#F5DC9B] transition-colors hover:border-[#E4C37A] hover:bg-[#2F2920] disabled:opacity-60 cursor-pointer"
              >
                {isCollecting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{isCollecting ? '收录中…' : '收录并关联'}</span>
              </button>
            ) : null}
          </div>
        )}
      </div>
    );
  };

  return (
    <section
      aria-label="影人动态关联图谱"
      data-testid="person-network-graph"
      data-node-count={visibleGraph.nodes.length}
      data-film-count={visibleGraph.stats.totalFilms}
      data-collaborator-count={visibleGraph.stats.totalCollaborators}
      data-network-expanded={networkExpanded ? 'true' : 'false'}
      className={`${
        compactMobile ? 'mt-0 p-3.5' : 'mt-7 p-4'
      } rounded-2xl border border-[#3B352D] bg-[#1C1A17] text-[#F5F1E8] shadow-xs`}
    >
      {/* Header Row */}
      <div>
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <h3 className="truncate font-editorial text-[16px] font-medium tracking-[0.02em] text-[#F5F1E8]">
              动态关联图谱
            </h3>
            {isLoadingNetwork && (
              <span className="inline-flex shrink-0 items-center gap-1 text-[11px] text-[#B8AEA0]">
                <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                <span>构建脉络</span>
              </span>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {canToggleInlineExpand && (
              <button
                type="button"
                data-testid="person-graph-inline-expand-btn"
                aria-expanded={networkExpanded}
                onClick={() => setNetworkExpanded((prev) => !prev)}
                className={`inline-flex min-h-[32px] items-center gap-1 rounded-lg border px-2.5 text-[12px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  networkExpanded
                    ? 'border-[#544B3F] bg-[#26221C] text-[#EAE3D6] hover:border-[#E4C37A]'
                    : 'border-[#E4C37A]/55 bg-[#E4C37A]/18 text-[#F7E0A3] hover:bg-[#E4C37A]/28'
                }`}
              >
                <span>{networkExpanded ? '收起' : '展开'}</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform ${
                    networkExpanded ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>
            )}
            {hasSatelliteNodes && (
              <button
                type="button"
                data-testid="person-graph-expand-btn"
                onClick={() => setExpanded(true)}
                aria-label="全屏放大探索动态关联图谱"
                title="全屏探索"
                className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[#3B352D] bg-[#25221D] px-2 text-[11.5px] font-medium text-[#EAE3D6] transition-colors hover:border-[#E4C37A] hover:text-[#F5DC9B] cursor-pointer"
              >
                <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                {!compactMobile && <span>放大探索</span>}
              </button>
            )}
            {onOpenGlobalMap && !compactMobile && (
              <button
                type="button"
                onClick={onOpenGlobalMap}
                aria-label="打开全馆星图"
                className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[#3B352D] bg-[#161411] px-2.5 text-[11.5px] font-medium text-[#B8AEA0] transition-colors hover:border-[#595044] hover:text-[#F5F1E8] cursor-pointer"
              >
                <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">全馆星图</span>
              </button>
            )}
          </div>
        </div>

        <p className="mt-1 flex flex-wrap items-center gap-x-2 text-[11.5px] text-[#A8A095]">
          {compactMobile && !networkExpanded && hiddenSatelliteCount > 0 ? (
            <>
              <span className="text-[#D8CFC2]">核心脉络</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <Film className="h-3 w-3 text-[#E8634E]" aria-hidden="true" />
                <span className="font-mono tabular-nums text-[#EAE3D6]">
                  {fullGraph.stats.totalFilms}
                </span>
              </span>
              <span className="inline-flex items-center gap-1">
                <Users className="h-3 w-3 text-[#E4C37A]" aria-hidden="true" />
                <span className="font-mono tabular-nums text-[#EAE3D6]">
                  {fullGraph.stats.totalCollaborators}
                </span>
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-[#C8B998]">另藏 {hiddenSatelliteCount} 项</span>
            </>
          ) : (
            <>
              <span className="inline-flex items-center gap-1">
                <Film className="h-3 w-3 text-[#E8634E]" aria-hidden="true" />
                <span className="font-mono tabular-nums text-[#EAE3D6]">
                  {fullGraph.stats.totalFilms}
                </span>
                <span>部影视</span>
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <Users className="h-3 w-3 text-[#E4C37A]" aria-hidden="true" />
                <span className="font-mono tabular-nums text-[#EAE3D6]">
                  {fullGraph.stats.totalCollaborators}
                </span>
                <span>位合作影人</span>
              </span>
              {fullGraph.stats.closeCollaborators > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    密切合作{' '}
                    <span className="font-mono tabular-nums text-[#F2D58C]">
                      {fullGraph.stats.closeCollaborators}
                    </span>{' '}
                    位
                  </span>
                </>
              )}
            </>
          )}
        </p>
      </div>

      {/* Controls Bar */}
      <div className="mt-2.5">{renderControlsBar(false)}</div>

      {/* D3 Force-Directed Canvas */}
      <div className="relative mt-2.5">
        {hasSatelliteNodes ? (
          <>
            <PersonNetworkCanvas
              graph={visibleGraph}
              selectedNodeId={
                compactMobile ? selectedNodeId : (resolvedSelectedNode?.id ?? null)
              }
              hoveredNodeId={hoveredNodeId}
              onSelectNode={(id) =>
                setSelectedNodeId((prev) =>
                  compactMobile && prev === id ? null : id
                )
              }
              onHoverNode={setHoveredNodeId}
              reheatTick={reheatTick}
              zoomCommand={zoomCommand}
            />

            {/* Minimal Archival Legend Overlay */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute bottom-2.5 left-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-white/8 bg-[#12100E]/82 px-2.5 py-1 text-[10.5px] text-[#B8AFA2]"
            >
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full border border-[#E8634E] bg-[#2A1A17]" />
                <span>影视作品</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full border border-[#E4C37A] bg-[#231F19]" />
                <span>合作影人</span>
              </span>
              <span className="hidden text-[#8E8578] sm:inline">
                实圈馆藏 · 虚圈发现 · 可拖拽
              </span>
            </div>
          </>
        ) : (
          <div className="flex h-[210px] flex-col items-center justify-center rounded-xl border border-dashed border-[#3A342C] bg-[#151310] px-5 text-center">
            <p className="font-editorial text-[14px] text-[#EAE3D6]">
              {isLoadingNetwork
                ? `正在解析「${person.title}」的影视作品与合作网络…`
                : `暂未发现「${person.title}」的影视或合作影人脉络`}
            </p>
            <p className="mt-1.5 max-w-xs text-[12px] leading-relaxed text-[#9A9184]">
              可在下方补充代表作品、关联馆藏影视，或一键收录联网作品名单后自动展开动态网络。
            </p>
          </div>
        )}
      </div>

      {/* Docked Node Inspector */}
      {hasSatelliteNodes && renderInspector(false)}

      {/* Quick-Focus Collaborator & Film Strip */}
      {quickRailNodes.length > 0 && (
        <div
          aria-label="快速定位图谱节点"
          className="no-scrollbar mt-2.5 flex items-center gap-1.5 overflow-x-auto pb-0.5"
        >
          {quickRailNodes.map((node) => {
            const active = resolvedSelectedNode?.id === node.id;
            return (
              <button
                key={node.id}
                type="button"
                data-testid={`person-graph-quick-${node.kind}-${node.label.replace(/\s+/g, '-')}`}
                aria-pressed={active}
                onClick={() => setSelectedNodeId(node.id)}
                onMouseEnter={() => setHoveredNodeId(node.id)}
                onMouseLeave={() => setHoveredNodeId(null)}
                className={`inline-flex min-h-[30px] shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-[11.5px] whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? node.kind === 'film'
                      ? 'border-[#E8634E] bg-[#2C1B18] text-[#FBD5CE]'
                      : 'border-[#E4C37A] bg-[#2B2418] text-[#F7E0A3]'
                    : 'border-[#322C25] bg-[#161411] text-[#C8BFB2] hover:border-[#52493D] hover:text-[#F5F1E8]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                    node.kind === 'film' ? 'bg-[#E8634E]' : 'bg-[#E4C37A]'
                  }`}
                />
                <span>{node.label}</span>
                {node.kind === 'collaborator' && node.collaborationCount >= 2 && (
                  <span className="font-mono text-[10px] text-[#E4C37A]">
                    ×{node.collaborationCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Expanded Full-Screen Exploration Modal */}
      {expanded && (
        <div
          data-testid="person-graph-expanded-modal"
          role="dialog"
          aria-modal="true"
          aria-label={`${person.title}动态关联图谱全屏探索`}
          onClick={() => setExpanded(false)}
          className="fixed inset-0 z-[75] flex items-center justify-center bg-black/78 p-3 sm:p-6"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[92dvh] w-full max-w-[1040px] flex-col overflow-hidden rounded-2xl border border-[#3E372E] bg-[#1A1815] p-4 text-[#F5F1E8] shadow-2xl sm:p-5"
          >
            <div className="flex items-center justify-between gap-3 border-b border-[#2E2923] pb-3">
              <div className="min-w-0">
                <p className="font-mono text-[11px] tracking-[0.08em] text-[#A8A095]">
                  D3 FORCE NETWORK · {person.accessionNo}
                </p>
                <h4 className="mt-0.5 truncate font-editorial text-[19px] font-medium text-[#F5F1E8]">
                  {person.title} · 影视与合作影人动态图谱
                </h4>
              </div>
              <button
                type="button"
                data-testid="person-graph-modal-close"
                onClick={() => setExpanded(false)}
                aria-label="关闭全屏图谱"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#3B352D] bg-[#24201B] text-[#CBC2B4] transition-colors hover:border-[#E4C37A] hover:text-[#F5F1E8] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-3">{renderControlsBar(true)}</div>

            <div className="relative mt-3 flex-1">
              <PersonNetworkCanvas
                graph={visibleGraph}
                selectedNodeId={resolvedSelectedNode?.id ?? null}
                hoveredNodeId={hoveredNodeId}
                onSelectNode={(id) => setSelectedNodeId(id)}
                onHoverNode={setHoveredNodeId}
                expanded
                reheatTick={reheatTick}
                zoomCommand={zoomCommand}
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute bottom-3 left-3 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-white/10 bg-[#12100E]/86 px-3 py-1.5 text-[11px] text-[#B8AFA2]"
              >
                <span>滚轮缩放 · 拖拽画布平移 · 拖动节点实时力学排布</span>
              </div>
            </div>

            {renderInspector(true)}
          </div>
        </div>
      )}
    </section>
  );
}
