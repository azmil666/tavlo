import {
  rankRelatedCandidates,
  scoreRelatedCandidate,
  type RelatedCandidateInput,
} from './related-pages.utils';

function makeCandidate(overrides: Partial<RelatedCandidateInput> = {}): RelatedCandidateInput {
  return {
    pageId: '00000000-0000-4000-8000-000000000001',
    title: 'Candidate Page',
    updatedAt: new Date('2026-12-25T10:00:00.000Z'),
    sharedTagNames: [],
    sharedCollectionNames: [],
    bridges: [],
    lexicalRank: 0,
    ...overrides,
  };
}

describe('related-pages.utils', () => {
  it('scores shared tags (+3 first, +1 each additional, capped at +6) and formats reasons', () => {
    const one = scoreRelatedCandidate(makeCandidate({ sharedTagNames: ['Design'] }));
    expect(one).toMatchObject({ score: 3, signalCount: 1, reasons: ['Shares 1 tag: Design'] });

    const two = scoreRelatedCandidate(makeCandidate({ sharedTagNames: ['Systems', 'Design'] }));
    expect(two).toMatchObject({
      score: 4,
      signalCount: 1,
      reasons: ['Shares 2 tags: Design, Systems'],
    });

    const capped = scoreRelatedCandidate(
      makeCandidate({ sharedTagNames: ['A', 'B', 'C', 'D', 'E', 'F'] }),
    );
    expect(capped).toMatchObject({
      score: 6,
      signalCount: 1,
      reasons: ['Shares 6 tags: A, B, C, +3 more'],
    });
  });

  it('scores shared collections (+3 first, +1 each additional, capped at +6)', () => {
    const one = scoreRelatedCandidate(makeCandidate({ sharedCollectionNames: ['Research'] }));
    expect(one).toMatchObject({
      score: 3,
      signalCount: 1,
      reasons: ['In same collection: Research'],
    });

    const capped = scoreRelatedCandidate(
      makeCandidate({ sharedCollectionNames: ['C1', 'C2', 'C3', 'C4', 'C5'] }),
    );
    expect(capped).toMatchObject({
      score: 6,
      signalCount: 1,
      reasons: ['In 5 shared collections: C1, C2, C3, +2 more'],
    });
  });

  it('scores distinct two-hop bridges (+2 each, capped at +6) and deduplicates bridge IDs', () => {
    const deduped = scoreRelatedCandidate(
      makeCandidate({
        bridges: [
          { id: 'b1', title: 'Bridge Alpha' },
          { id: 'b1', title: 'Bridge Alpha' },
          { id: 'b2', title: 'Bridge Beta' },
        ],
      }),
    );
    expect(deduped).toMatchObject({
      score: 4,
      signalCount: 1,
      reasons: ['Connected via Bridge Alpha and Bridge Beta'],
    });

    const capped = scoreRelatedCandidate(
      makeCandidate({
        bridges: [
          { id: 'b1', title: 'B1' },
          { id: 'b2', title: 'B2' },
          { id: 'b3', title: 'B3' },
          { id: 'b4', title: 'B4' },
        ],
      }),
    );
    expect(capped).toMatchObject({
      score: 6,
      signalCount: 1,
      reasons: ['Connected via B1 and 3 more'],
    });
  });

  it('enforces minimum score threshold of 2 for weak lexical-only matches', () => {
    const weakOnly = scoreRelatedCandidate(makeCandidate({ lexicalRank: 0.05 }));
    expect(weakOnly).toBeNull();

    const strongLexical = scoreRelatedCandidate(makeCandidate({ lexicalRank: 0.15 }));
    expect(strongLexical).toMatchObject({
      score: 2,
      signalCount: 1,
      reasons: ['Similar topic keywords'],
    });
  });

  it('combines multiple signals and sorts deterministically by score, signalCount, updatedAt, id', () => {
    const multiSignal = makeCandidate({
      pageId: '00000000-0000-4000-8000-000000000010',
      title: 'Multi Signal',
      updatedAt: new Date('2026-12-20T00:00:00.000Z'),
      sharedTagNames: ['Design'],
      lexicalRank: 0.05, // +3 + 1 = 4, signalCount = 2
    });

    const singleSignalOlder = makeCandidate({
      pageId: '00000000-0000-4000-8000-000000000020',
      title: 'Single Signal Older',
      updatedAt: new Date('2026-12-19T00:00:00.000Z'),
      sharedTagNames: ['Design', 'Systems'], // +4, signalCount = 1
    });

    const tieNewer = makeCandidate({
      pageId: '00000000-0000-4000-8000-000000000030',
      title: 'Tie Newer',
      updatedAt: new Date('2026-12-25T00:00:00.000Z'),
      sharedCollectionNames: ['Notes'], // +3, signalCount = 1
    });

    const tieIdA = makeCandidate({
      pageId: '00000000-0000-4000-8000-000000000001',
      title: 'Tie ID A',
      updatedAt: new Date('2026-12-24T00:00:00.000Z'),
      sharedCollectionNames: ['Notes'],
    });

    const tieIdB = makeCandidate({
      pageId: '00000000-0000-4000-8000-000000000002',
      title: 'Tie ID B',
      updatedAt: new Date('2026-12-24T00:00:00.000Z'),
      sharedCollectionNames: ['Notes'],
    });

    const ranked = rankRelatedCandidates(
      [tieIdB, singleSignalOlder, tieIdA, multiSignal, tieNewer],
      6,
    );

    expect(ranked.map((r) => r.pageId)).toEqual([
      multiSignal.pageId,
      singleSignalOlder.pageId,
      tieNewer.pageId,
      tieIdA.pageId,
      tieIdB.pageId,
    ]);
    expect(ranked[0]?.reasons).toEqual(['Shares 1 tag: Design', 'Similar topic keywords']);
  });
});
