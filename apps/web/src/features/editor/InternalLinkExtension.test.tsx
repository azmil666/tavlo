import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { RichTextEditor } from './RichTextEditor';
import {
  buildLinkSuggestionOptions,
  findInternalLinkTrigger,
  resolveInternalLinkDisplay,
} from './internalLinkUtils';

describe('internalLinkUtils', () => {
  it('detects open [[ trigger and ignores closed or newline-broken brackets', () => {
    expect(findInternalLinkTrigger('See [[Arch')).toEqual({
      query: 'Arch',
      matchLength: 6,
    });
    expect(findInternalLinkTrigger('See [[')).toEqual({
      query: '',
      matchLength: 2,
    });
    expect(findInternalLinkTrigger('See [[Done]] and more')).toBeNull();
    expect(findInternalLinkTrigger('See [[Line\nBreak')).toBeNull();
  });

  it('filters pages, excludes current page, and includes Create option when no exact match', () => {
    const pages = [
      { id: '1', title: 'Architecture Notes' },
      { id: '2', title: 'Design System' },
      { id: '3', title: 'Current Page' },
    ];

    const options = buildLinkSuggestionOptions(pages, 'Arch', '3');
    expect(options).toEqual([
      { kind: 'page', page: { id: '1', title: 'Architecture Notes' } },
      { kind: 'create', title: 'Arch' },
    ]);

    const exactOptions = buildLinkSuggestionOptions(pages, 'Design System', '3');
    expect(exactOptions).toEqual([{ kind: 'page', page: { id: '2', title: 'Design System' } }]);
  });

  it('resolves active, trashed, and missing internalLink targets gracefully', () => {
    const active = new Map([['p1', { id: 'p1', title: 'Renamed Target' }]]);
    const trashed = new Map([['p2', { id: 'p2', title: 'Deleted Target' }]]);

    expect(resolveInternalLinkDisplay('p1', 'Old Title', active, trashed)).toEqual({
      title: 'Renamed Target',
      status: 'active',
    });
    expect(resolveInternalLinkDisplay('p2', 'Old Title', active, trashed)).toEqual({
      title: 'Deleted Target',
      status: 'trashed',
    });
    expect(resolveInternalLinkDisplay('p3', 'Captured Title', active, trashed)).toEqual({
      title: 'Captured Title',
      status: 'missing',
    });
    expect(resolveInternalLinkDisplay(null, null, active, trashed)).toEqual({
      title: 'Untitled',
      status: 'missing',
    });
  });
});

describe('RichTextEditor internalLink rendering', () => {
  it('renders internalLink nodes with live title, (In Trash) state, and fallback', async () => {
    render(
      <RichTextEditor
        pageId="source-1"
        contentRevisionKey={1}
        activePages={[{ id: 'target-active', title: 'Updated Live Title' }]}
        trashedPages={[{ id: 'target-trashed', title: 'Old Note' }]}
        contentJson={{
          type: 'doc',
          content: [
            {
              type: 'paragraph',
              content: [
                {
                  type: 'internalLink',
                  attrs: { targetPageId: 'target-active', labelFallback: 'Stale Title' },
                },
                { type: 'text', text: ' and ' },
                {
                  type: 'internalLink',
                  attrs: { targetPageId: 'target-trashed', labelFallback: 'Old Note' },
                },
                { type: 'text', text: ' and ' },
                {
                  type: 'internalLink',
                  attrs: { targetPageId: 'target-missing', labelFallback: 'Gone Forever' },
                },
              ],
            },
          ],
        }}
        onChange={vi.fn()}
      />,
    );

    expect(await screen.findByRole('button', { name: /Updated Live Title/ })).toBeInTheDocument();
    expect(
      await screen.findByRole('button', { name: /Old Note \(In Trash\)/ }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole('button', { name: /Gone Forever \(Unavailable\)/ }),
    ).toBeInTheDocument();
  });
});
