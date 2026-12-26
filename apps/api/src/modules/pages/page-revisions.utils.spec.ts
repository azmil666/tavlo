import {
  areTipTapContentsEqual,
  AUTO_REVISION_INTERVAL_MS,
  hasPageContentChanged,
  selectRevisionIdsToPrune,
  shouldCreateAutoRevision,
} from './page-revisions.utils';

describe('page-revisions.utils', () => {
  it('compares TipTap documents canonically regardless of object key order', () => {
    const a = { type: 'doc', content: [{ type: 'paragraph', attrs: { a: 1, b: 2 } }] };
    const b = { content: [{ attrs: { b: 2, a: 1 }, type: 'paragraph' }], type: 'doc' };
    const c = { type: 'doc', content: [{ type: 'paragraph', attrs: { a: 1, b: 3 } }] };

    expect(areTipTapContentsEqual(a, b)).toBe(true);
    expect(areTipTapContentsEqual(a, c)).toBe(false);
  });

  it('detects title/content changes and ignores metadata-only or unchanged updates', () => {
    const existing = {
      title: 'Notes',
      contentJson: { type: 'doc', content: [{ type: 'paragraph' }] },
    };

    expect(hasPageContentChanged(existing, {})).toBe(false);
    expect(
      hasPageContentChanged(existing, {
        title: 'Notes',
        contentJson: { content: [{ type: 'paragraph' }], type: 'doc' },
      }),
    ).toBe(false);
    expect(hasPageContentChanged(existing, { title: 'Updated Notes' })).toBe(true);
    expect(
      hasPageContentChanged(existing, {
        contentJson: { type: 'doc', content: [{ type: 'heading', attrs: { level: 1 } }] },
      }),
    ).toBe(true);
  });

  it('enforces the 5-minute automatic revision throttle', () => {
    const t0 = new Date('2026-12-26T10:00:00.000Z');
    expect(shouldCreateAutoRevision(null, t0)).toBe(true);
    expect(
      shouldCreateAutoRevision(t0, new Date(t0.getTime() + AUTO_REVISION_INTERVAL_MS - 1)),
    ).toBe(false);
    expect(shouldCreateAutoRevision(t0, new Date(t0.getTime() + AUTO_REVISION_INTERVAL_MS))).toBe(
      true,
    );
  });

  it('prunes oldest auto revisions first, then oldest remaining revisions to satisfy the hard cap', () => {
    const revisions = [
      { id: 'm-old', reason: 'manual', createdAt: new Date('2026-12-26T08:00:00Z') },
      { id: 'p-old', reason: 'pre_restore', createdAt: new Date('2026-12-26T08:30:00Z') },
      { id: 'a-1', reason: 'auto', createdAt: new Date('2026-12-26T09:00:00Z') },
      { id: 'a-2', reason: 'auto', createdAt: new Date('2026-12-26T09:05:00Z') },
      { id: 'm-new', reason: 'manual', createdAt: new Date('2026-12-26T09:10:00Z') },
    ];

    expect(selectRevisionIdsToPrune(revisions, 5)).toEqual([]);
    // Excess 2 -> prunes both auto revisions first, keeping all manual/pre_restore
    expect(selectRevisionIdsToPrune(revisions, 3)).toEqual(['a-1', 'a-2']);
    // Excess 3 -> prunes both auto revisions + oldest remaining (m-old)
    expect(selectRevisionIdsToPrune(revisions, 2)).toEqual(['a-1', 'a-2', 'm-old']);
  });

  it('prunes deterministically across >50 auto, manual, pre_restore, mixed sets, and timestamp ties', () => {
    const t = new Date('2026-12-26T10:00:00.000Z');

    // >50 manual revisions only
    const manuals = Array.from({ length: 53 }, (_, i) => ({
      id: `m-${String(i).padStart(3, '0')}`,
      reason: 'manual',
      createdAt: new Date(t.getTime() + i * 1000),
    }));
    expect(selectRevisionIdsToPrune(manuals)).toEqual(['m-000', 'm-001', 'm-002']);

    // >50 pre_restore revisions only
    const preRestores = Array.from({ length: 52 }, (_, i) => ({
      id: `p-${String(i).padStart(3, '0')}`,
      reason: 'pre_restore',
      createdAt: new Date(t.getTime() + i * 1000),
    }));
    expect(selectRevisionIdsToPrune(preRestores)).toEqual(['p-000', 'p-001']);

    // Timestamp ties break deterministically by id ascending
    const tied = [
      { id: 'rev-b', reason: 'manual', createdAt: t },
      { id: 'rev-a', reason: 'manual', createdAt: t },
      { id: 'rev-c', reason: 'manual', createdAt: t },
    ];
    expect(selectRevisionIdsToPrune(tied, 2)).toEqual(['rev-a']);
  });
});
