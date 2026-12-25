import { BadRequestException } from '@nestjs/common';
import {
  MAX_CONTENT_JSON_BYTES,
  MAX_CONTENT_NESTING_DEPTH,
  extractInternalLinks,
  extractPlainText,
  validateTipTapDocument,
} from './tiptap-content.utils';

describe('tiptap-content.utils', () => {
  it('validates a structured TipTap document and extracts plain text', () => {
    const doc = {
      type: 'doc',
      content: [
        {
          type: 'heading',
          attrs: { level: 1 },
          content: [{ type: 'text', text: 'Architecture Notes' }],
        },
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: 'Hello ' },
            { type: 'text', text: 'world', marks: [{ type: 'bold' }] },
            {
              type: 'text',
              text: ' link',
              marks: [{ type: 'link', attrs: { href: 'https://example.com' } }],
            },
          ],
        },
        {
          type: 'taskList',
          content: [
            {
              type: 'taskItem',
              attrs: { checked: true },
              content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Done item' }] }],
            },
          ],
        },
        {
          type: 'codeBlock',
          content: [{ type: 'text', text: 'const x = 1;' }],
        },
        {
          type: 'blockquote',
          content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Quoted text' }] }],
        },
      ],
    };

    const validated = validateTipTapDocument(doc);
    expect(validated.type).toBe('doc');
    expect(extractPlainText(validated)).toBe(
      'Architecture Notes\nHello world link\nDone item\nconst x = 1;\nQuoted text',
    );
  });

  it('handles empty documents cleanly', () => {
    const empty = validateTipTapDocument({ type: 'doc', content: [] });
    expect(extractPlainText(empty)).toBe('');
  });

  it('rejects malformed documents, unsupported node types, and unsupported marks', () => {
    expect(() => validateTipTapDocument(null)).toThrow(BadRequestException);
    expect(() => validateTipTapDocument({ type: 'paragraph' })).toThrow(BadRequestException);
    expect(() =>
      validateTipTapDocument({
        type: 'doc',
        content: [{ type: 'scriptTag' }],
      }),
    ).toThrow(BadRequestException);
    expect(() =>
      validateTipTapDocument({
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [{ type: 'text', text: 'bad', marks: [{ type: 'highlight' }] }],
          },
        ],
      }),
    ).toThrow(BadRequestException);
    expect(() =>
      validateTipTapDocument({
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [
              {
                type: 'text',
                text: 'xss',
                marks: [{ type: 'link', attrs: { href: 'javascript:alert(1)' } }],
              },
            ],
          },
        ],
      }),
    ).toThrow(BadRequestException);
  });

  it('rejects excessive nesting beyond MAX_CONTENT_NESTING_DEPTH', () => {
    let node: Record<string, unknown> = { type: 'paragraph', content: [] };
    for (let i = 0; i < MAX_CONTENT_NESTING_DEPTH + 2; i += 1) {
      node = { type: 'blockquote', content: [node] };
    }
    expect(() => validateTipTapDocument({ type: 'doc', content: [node] })).toThrow(
      BadRequestException,
    );
  });

  it('rejects documents exceeding 512 KB', () => {
    const hugeText = 'a'.repeat(MAX_CONTENT_JSON_BYTES + 100);
    expect(() =>
      validateTipTapDocument({
        type: 'doc',
        content: [{ type: 'paragraph', content: [{ type: 'text', text: hugeText }] }],
      }),
    ).toThrow(BadRequestException);
  });

  it('validates internalLink nodes, extracts plain text, and deduplicates links with context snippets', () => {
    const targetA = '11111111-1111-4111-8111-111111111111';
    const targetB = '22222222-2222-4222-8222-222222222222';
    const doc = validateTipTapDocument({
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: 'See ' },
            {
              type: 'internalLink',
              attrs: { targetPageId: targetA, labelFallback: 'Architecture' },
            },
            { type: 'text', text: ' for details.' },
          ],
        },
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: 'Also check ' },
            {
              type: 'internalLink',
              attrs: { targetPageId: targetA, labelFallback: 'Architecture' },
            },
            { type: 'text', text: ' and ' },
            {
              type: 'internalLink',
              attrs: { targetPageId: targetB, labelFallback: 'Design' },
            },
          ],
        },
      ],
    });

    expect(extractPlainText(doc)).toBe(
      'See Architecture for details.\nAlso check Architecture and Design',
    );
    expect(extractInternalLinks(doc)).toEqual([
      { targetPageId: targetA, contextSnippet: 'See [[Architecture]] for details.' },
      { targetPageId: targetB, contextSnippet: 'Also check [[Architecture]] and [[Design]]' },
    ]);
  });

  it('rejects internalLink nodes with missing or invalid targetPageId', () => {
    expect(() =>
      validateTipTapDocument({
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [{ type: 'internalLink', attrs: { targetPageId: 'not-a-uuid' } }],
          },
        ],
      }),
    ).toThrow(BadRequestException);
  });
});
