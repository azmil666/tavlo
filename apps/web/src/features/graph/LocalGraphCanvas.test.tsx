import type { PageGraphResponse } from '@tavlo/shared';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  buildCytoscapeElements,
  getCytoscapeStylesheet,
  getDirectNeighborIds,
  truncateGraphLabel,
} from './graphUtils';

const mockLayoutRun = vi.fn();
const mockLayout = vi.fn(() => ({ run: mockLayoutRun }));
const mockFit = vi.fn();
const mockCenter = vi.fn();
const mockDestroy = vi.fn();
const mockBatch = vi.fn((fn: () => void) => fn());
const mockRemove = vi.fn();
const mockAdd = vi.fn();
const mockRemoveClass = vi.fn();
const mockAddClass = vi.fn();

const mockCyInstance = {
  on: vi.fn(),
  batch: mockBatch,
  elements: vi.fn(() => ({ remove: mockRemove, removeClass: mockRemoveClass })),
  add: mockAdd,
  layout: mockLayout,
  nodes: vi.fn(() => ({
    forEach: (cb: (n: { id: () => string; addClass: typeof mockAddClass }) => void) => {
      cb({ id: () => 'center-1', addClass: mockAddClass });
      cb({ id: () => 'hop1-1', addClass: mockAddClass });
      cb({ id: () => 'hop2-1', addClass: mockAddClass });
    },
  })),
  edges: vi.fn(() => ({
    forEach: (
      cb: (e: {
        source: () => { id: () => string };
        target: () => { id: () => string };
        addClass: typeof mockAddClass;
      }) => void,
    ) => {
      cb({
        source: () => ({ id: () => 'center-1' }),
        target: () => ({ id: () => 'hop1-1' }),
        addClass: mockAddClass,
      });
      cb({
        source: () => ({ id: () => 'hop1-1' }),
        target: () => ({ id: () => 'hop2-1' }),
        addClass: mockAddClass,
      });
    },
  })),
  fit: mockFit,
  center: mockCenter,
  getElementById: vi.fn(() => ({ length: 1 })),
  destroy: mockDestroy,
};

const mockCytoscapeFactory = vi.fn(() => mockCyInstance);

vi.mock('cytoscape', () => ({
  default: () => mockCytoscapeFactory(),
}));

import { LocalGraphCanvas } from './LocalGraphCanvas';

const sampleGraph: PageGraphResponse = {
  centerPageId: 'center-1',
  depth: 2,
  truncated: false,
  nodes: [
    { id: 'center-1', title: 'Center Note', isCenter: true, hop: 0 },
    { id: 'hop1-1', title: 'Direct Neighbor', isCenter: false, hop: 1 },
    {
      id: 'hop2-1',
      title: 'Very Long Second Hop Page Title That Needs Truncation',
      isCenter: false,
      hop: 2,
    },
  ],
  edges: [
    { source: 'center-1', target: 'hop1-1' },
    { source: 'hop1-1', target: 'hop2-1' },
  ],
};

describe('graphUtils', () => {
  it('maps PageGraphResponse to Cytoscape elements and truncates long labels', () => {
    expect(truncateGraphLabel('Short', 22)).toBe('Short');
    expect(truncateGraphLabel('A very long page title exceeding limit', 22)).toBe(
      'A very long page titl…',
    );

    const elements = buildCytoscapeElements(sampleGraph);
    expect(elements).toHaveLength(5);
    expect(elements[0]?.data).toMatchObject({
      id: 'center-1',
      isCenter: true,
      hop: 0,
    });
    expect(elements[2]?.data).toMatchObject({
      id: 'hop2-1',
      hop: 2,
      label: 'Very Long Second Hop…',
    });

    const neighbors = getDirectNeighborIds('center-1', sampleGraph.edges);
    expect(Array.from(neighbors).sort()).toEqual(['center-1', 'hop1-1']);
  });

  it('defines Tavlo palette styles for center, hop 1, hop 2, and edges', () => {
    const styles = getCytoscapeStylesheet();
    const centerStyle = styles.find((s) => s.selector === 'node[?isCenter]')?.style as Record<
      string,
      unknown
    >;
    const hop1Style = styles.find((s) => s.selector === 'node')?.style as Record<string, unknown>;
    const hop2Style = styles.find((s) => s.selector === 'node[hop = 2]')?.style as Record<
      string,
      unknown
    >;
    const edgeStyle = styles.find((s) => s.selector === 'edge')?.style as Record<string, unknown>;

    expect(centerStyle['background-color']).toBe('#223A5E');
    expect(hop1Style['background-color']).toBe('#FAF7F2');
    expect(hop1Style['border-color']).toBe('#1C1B19');
    expect(hop2Style['background-color']).toBe('#F3EFE6');
    expect(edgeStyle['line-color']).toBe('#C8BFA8');
  });
});

describe('LocalGraphCanvas', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query === '(prefers-reduced-motion: reduce)',
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));
  });

  it('renders loading, error, and empty states gracefully', () => {
    const onRetry = vi.fn();
    const { rerender } = render(
      <LocalGraphCanvas
        graph={null}
        loading={true}
        error={null}
        depth={1}
        onDepthChange={vi.fn()}
        selectedNodeId={null}
        onSelectNode={vi.fn()}
        onNavigateNode={vi.fn()}
      />,
    );
    expect(screen.getByLabelText('Loading local graph')).toBeInTheDocument();

    rerender(
      <LocalGraphCanvas
        graph={null}
        loading={false}
        error="Unable to load local graph."
        depth={1}
        onDepthChange={vi.fn()}
        selectedNodeId={null}
        onSelectNode={vi.fn()}
        onNavigateNode={vi.fn()}
        onRetry={onRetry}
      />,
    );
    expect(screen.getByText('Unable to load local graph.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(onRetry).toHaveBeenCalledTimes(1);

    rerender(
      <LocalGraphCanvas
        graph={{
          centerPageId: 'center-1',
          depth: 1,
          truncated: false,
          nodes: [{ id: 'center-1', title: 'Alone', isCenter: true, hop: 0 }],
          edges: [],
        }}
        loading={false}
        error={null}
        depth={1}
        onDepthChange={vi.fn()}
        selectedNodeId="center-1"
        onSelectNode={vi.fn()}
        onNavigateNode={vi.fn()}
      />,
    );
    expect(screen.getByText(/No connected pages yet at 1 hop/)).toBeInTheDocument();
  });

  it('handles controls, reduced-motion layout, selection highlighting without re-init, and unmount cleanup', () => {
    const onDepthChange = vi.fn();
    const onSelectNode = vi.fn();
    const onNavigateNode = vi.fn();
    const onExpand = vi.fn();

    const { rerender, unmount } = render(
      <LocalGraphCanvas
        graph={sampleGraph}
        loading={false}
        error={null}
        depth={2}
        onDepthChange={onDepthChange}
        selectedNodeId="center-1"
        onSelectNode={onSelectNode}
        onNavigateNode={onNavigateNode}
        onExpand={onExpand}
      />,
    );

    expect(mockCytoscapeFactory).toHaveBeenCalledTimes(1);
    expect(mockLayout).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'concentric',
        animate: false,
      }),
    );

    // Selecting another node updates highlight classes without recreating Cytoscape
    rerender(
      <LocalGraphCanvas
        graph={sampleGraph}
        loading={false}
        error={null}
        depth={2}
        onDepthChange={onDepthChange}
        selectedNodeId="hop1-1"
        onSelectNode={onSelectNode}
        onNavigateNode={onNavigateNode}
        onExpand={onExpand}
      />,
    );
    expect(mockCytoscapeFactory).toHaveBeenCalledTimes(1);
    expect(mockAddClass).toHaveBeenCalledWith('selected-node');

    fireEvent.click(screen.getByRole('button', { name: '1 hop' }));
    expect(onDepthChange).toHaveBeenCalledWith(1);

    fireEvent.click(screen.getByRole('button', { name: 'Re-center' }));
    expect(onSelectNode).toHaveBeenCalledWith('center-1');
    expect(mockCenter).toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Fit to View' }));
    expect(mockFit).toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Expand' }));
    expect(onExpand).toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Open page' }));
    expect(onNavigateNode).toHaveBeenCalledWith('hop1-1');

    unmount();
    expect(mockDestroy).toHaveBeenCalledTimes(1);
  });
});
