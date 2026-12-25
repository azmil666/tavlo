import type { PageGraphResponse } from '@tavlo/shared';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ConnectionsList } from './ConnectionsList';
import { groupGraphConnections } from './graphUtils';

const mockAddClass = vi.fn();
const mockCyOnHandlers: Record<string, (evt: { target: { id: () => string } }) => void> = {};

const mockCyInstance = {
  on: vi.fn(
    (event: string, _selector: string, cb: (evt: { target: { id: () => string } }) => void) => {
      mockCyOnHandlers[event] = cb;
    },
  ),
  batch: vi.fn((fn: () => void) => fn()),
  elements: vi.fn(() => ({ remove: vi.fn(), removeClass: vi.fn() })),
  add: vi.fn(),
  layout: vi.fn(() => ({ run: vi.fn() })),
  nodes: vi.fn(() => ({
    forEach: (cb: (n: { id: () => string; addClass: typeof mockAddClass }) => void) => {
      cb({ id: () => 'center-1', addClass: mockAddClass });
      cb({ id: () => 'hop1-out', addClass: mockAddClass });
      cb({ id: () => 'hop2-1', addClass: mockAddClass });
    },
  })),
  edges: vi.fn(() => ({
    forEach: vi.fn(),
  })),
  fit: vi.fn(),
  center: vi.fn(),
  getElementById: vi.fn(() => ({ length: 1 })),
  destroy: vi.fn(),
};

vi.mock('cytoscape', () => ({
  default: () => mockCyInstance,
}));

import { LocalGraphCanvas } from './LocalGraphCanvas';

const sampleGraph: PageGraphResponse = {
  centerPageId: 'center-1',
  depth: 2,
  truncated: false,
  nodes: [
    { id: 'center-1', title: 'Architecture Overview', isCenter: true, hop: 0 },
    {
      id: 'hop1-out',
      title: 'Outgoing Spec With Very Long Descriptive Title',
      isCenter: false,
      hop: 1,
    },
    { id: 'hop1-in', title: 'Incoming Note', isCenter: false, hop: 1 },
    { id: 'hop1-in', title: 'Incoming Note', isCenter: false, hop: 1 }, // duplicate node
    { id: 'hop2-1', title: 'Second Degree Reference', isCenter: false, hop: 2 },
  ],
  edges: [
    { source: 'center-1', target: 'hop1-out' },
    { source: 'hop1-in', target: 'center-1' },
    { source: 'hop1-out', target: 'hop2-1' },
  ],
};

describe('groupGraphConnections', () => {
  it('groups center, deduplicates direct and 2-hop connections, and labels edge directions', () => {
    const grouped = groupGraphConnections(sampleGraph);
    expect(grouped.center?.title).toBe('Architecture Overview');
    expect(grouped.directConnections).toHaveLength(2);
    expect(grouped.directConnections[0]?.direction).toBe('Outgoing');
    expect(grouped.directConnections[1]?.direction).toBe('Incoming');
    expect(grouped.secondHopConnections).toHaveLength(1);
  });
});

describe('ConnectionsList', () => {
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

  it('renders center, full titles, grouped hops, selection badges, depth filtering, and navigation', () => {
    const onSelect = vi.fn();
    const onNavigate = vi.fn();

    const { rerender } = render(
      <ConnectionsList
        graph={sampleGraph}
        loading={false}
        error={null}
        depth={2}
        selectedNodeId="hop1-out"
        onSelectNode={onSelect}
        onNavigateNode={onNavigate}
      />,
    );

    // Center & full untruncated title
    expect(screen.getByText('Architecture Overview')).toBeInTheDocument();
    expect(screen.getByText('Center')).toBeInTheDocument();
    expect(screen.getByText('Outgoing Spec With Very Long Descriptive Title')).toBeInTheDocument();

    // Grouped headings & direction semantics
    const hop1Section = screen.getByRole('region', { name: /Direct connections \(1 hop\)/ });
    expect(within(hop1Section).getByText(/1 hop · Outgoing/)).toBeInTheDocument();
    expect(within(hop1Section).getByText(/1 hop · Incoming/)).toBeInTheDocument();
    expect(within(hop1Section).getByText('Selected')).toBeInTheDocument();

    const hop2Section = screen.getByRole('region', {
      name: /Second-degree connections \(2 hops\)/,
    });
    expect(within(hop2Section).getByText('Second Degree Reference')).toBeInTheDocument();

    // Navigation button
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Open Outgoing Spec With Very Long Descriptive Title',
      }),
    );
    expect(onNavigate).toHaveBeenCalledWith('hop1-out');

    // Depth 1 hides 2-hop section
    rerender(
      <ConnectionsList
        graph={{ ...sampleGraph, depth: 1 }}
        loading={false}
        error={null}
        depth={1}
        selectedNodeId="center-1"
        onSelectNode={onSelect}
        onNavigateNode={onNavigate}
      />,
    );
    expect(
      screen.queryByRole('region', { name: /Second-degree connections/ }),
    ).not.toBeInTheDocument();
  });

  it('handles loading, error, and empty states independently of canvas', () => {
    const onRetry = vi.fn();
    const { rerender } = render(
      <ConnectionsList
        graph={null}
        loading={true}
        error={null}
        depth={1}
        selectedNodeId={null}
        onSelectNode={vi.fn()}
        onNavigateNode={vi.fn()}
      />,
    );
    expect(screen.getByLabelText('Loading connections list')).toBeInTheDocument();

    rerender(
      <ConnectionsList
        graph={null}
        loading={false}
        error="Unable to load local graph."
        depth={1}
        selectedNodeId={null}
        onSelectNode={vi.fn()}
        onNavigateNode={vi.fn()}
        onRetry={onRetry}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(onRetry).toHaveBeenCalledTimes(1);

    rerender(
      <ConnectionsList
        graph={{
          centerPageId: 'center-1',
          depth: 1,
          truncated: false,
          nodes: [{ id: 'center-1', title: 'Isolated Page', isCenter: true, hop: 0 }],
          edges: [],
        }}
        loading={false}
        error={null}
        depth={1}
        selectedNodeId="center-1"
        onSelectNode={vi.fn()}
        onNavigateNode={vi.fn()}
      />,
    );
    expect(screen.getByText('No connected pages at 1 hop.')).toBeInTheDocument();
  });

  it('synchronizes selection bidirectionally between ConnectionsList and LocalGraphCanvas', () => {
    function SyncHarness() {
      const [selectedId, setSelectedId] = useState<string | null>('center-1');
      return (
        <>
          <LocalGraphCanvas
            graph={sampleGraph}
            loading={false}
            error={null}
            depth={2}
            onDepthChange={vi.fn()}
            selectedNodeId={selectedId}
            onSelectNode={setSelectedId}
            onNavigateNode={vi.fn()}
          />
          <ConnectionsList
            graph={sampleGraph}
            loading={false}
            error={null}
            depth={2}
            selectedNodeId={selectedId}
            onSelectNode={setSelectedId}
            onNavigateNode={vi.fn()}
          />
        </>
      );
    }

    render(<SyncHarness />);

    // List -> Canvas
    const selectHop2Btn = screen.getByRole('button', { name: /^Second Degree Reference/ });
    fireEvent.click(selectHop2Btn);
    expect(selectHop2Btn).toHaveAttribute('aria-pressed', 'true');
    expect(mockAddClass).toHaveBeenCalledWith('selected-node');

    // Canvas -> List
    act(() => {
      mockCyOnHandlers.tap?.({ target: { id: () => 'hop1-out' } });
    });
    const selectHop1OutBtn = screen.getByRole('button', {
      name: /^Outgoing Spec With Very Long Descriptive Title/,
    });
    expect(selectHop1OutBtn).toHaveAttribute('aria-pressed', 'true');
  });
});
