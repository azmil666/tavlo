import { BadRequestException } from '@nestjs/common';
import {
  MAX_CONTENT_JSON_BYTES,
  MAX_CONTENT_NESTING_DEPTH,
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
});
