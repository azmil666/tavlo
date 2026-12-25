import { BadRequestException } from '@nestjs/common';

export const MAX_CONTENT_JSON_BYTES = 512 * 1024;
export const MAX_CONTENT_NESTING_DEPTH = 32;

const ALLOWED_NODE_TYPES = new Set([
  'doc',
  'paragraph',
  'heading',
  'bulletList',
  'orderedList',
  'listItem',
  'taskList',
  'taskItem',
  'blockquote',
  'codeBlock',
  'horizontalRule',
  'hardBreak',
  'text',
]);

const CONTAINER_ONLY_TYPES = new Set([
  'doc',
  'paragraph',
  'heading',
  'bulletList',
  'orderedList',
  'listItem',
  'taskList',
  'taskItem',
  'blockquote',
  'codeBlock',
]);

const ALLOWED_MARK_TYPES = new Set(['bold', 'italic', 'strike', 'code', 'link']);

export interface TipTapMark {
  type: string;
  attrs?: Record<string, unknown>;
}

export interface TipTapNode {
  type: string;
  attrs?: Record<string, unknown>;
  content?: TipTapNode[];
  marks?: TipTapMark[];
  text?: string;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isValidHttpUrl(href: unknown): boolean {
  if (typeof href !== 'string' || href.trim().length === 0) return false;
  try {
    const parsed = new URL(href);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function validateMarks(marks: unknown): void {
  if (marks === undefined) return;
  if (!Array.isArray(marks)) {
    throw new BadRequestException('TipTap node marks must be an array');
  }
  for (const mark of marks) {
    if (!isPlainObject(mark) || typeof mark.type !== 'string') {
      throw new BadRequestException('Invalid TipTap mark structure');
    }
    if (!ALLOWED_MARK_TYPES.has(mark.type)) {
      throw new BadRequestException(`Unsupported TipTap mark type: ${mark.type}`);
    }
    if (mark.type === 'link') {
      if (!isPlainObject(mark.attrs) || !isValidHttpUrl(mark.attrs.href)) {
        throw new BadRequestException('Link mark must use a valid http or https URL');
      }
    }
  }
}

function validateNode(node: unknown, depth: number): void {
  if (depth > MAX_CONTENT_NESTING_DEPTH) {
    throw new BadRequestException(
      `Document nesting exceeds maximum depth of ${MAX_CONTENT_NESTING_DEPTH}`,
    );
  }
  if (!isPlainObject(node) || typeof node.type !== 'string') {
    throw new BadRequestException('Invalid TipTap node structure');
  }
  if (!ALLOWED_NODE_TYPES.has(node.type)) {
    throw new BadRequestException(`Unsupported TipTap node type: ${node.type}`);
  }

  if (node.type === 'text') {
    if (typeof node.text !== 'string') {
      throw new BadRequestException('Text node must contain a string text property');
    }
    if (node.content !== undefined) {
      throw new BadRequestException('Text node cannot have child content');
    }
    validateMarks(node.marks);
    return;
  }

  if (node.type === 'heading') {
    const level = isPlainObject(node.attrs) ? node.attrs.level : undefined;
    if (level !== 1 && level !== 2 && level !== 3) {
      throw new BadRequestException('Heading level must be 1, 2, or 3');
    }
  }

  if (node.type === 'taskItem' && node.attrs !== undefined) {
    if (
      !isPlainObject(node.attrs) ||
      (node.attrs.checked !== undefined && typeof node.attrs.checked !== 'boolean')
    ) {
      throw new BadRequestException('Invalid taskItem attributes');
    }
  }

  if (node.marks !== undefined) {
    throw new BadRequestException(`Marks are only supported on text nodes, not ${node.type}`);
  }

  if (node.content !== undefined) {
    if (!CONTAINER_ONLY_TYPES.has(node.type)) {
      throw new BadRequestException(`Node type ${node.type} cannot contain children`);
    }
    if (!Array.isArray(node.content)) {
      throw new BadRequestException('Node content must be an array');
    }
    for (const child of node.content) {
      validateNode(child, depth + 1);
    }
  }
}

export function validateTipTapDocument(doc: unknown): TipTapNode {
  if (!isPlainObject(doc) || doc.type !== 'doc') {
    throw new BadRequestException('Document root must be an object with type "doc"');
  }

  const byteLength = Buffer.byteLength(JSON.stringify(doc), 'utf8');
  if (byteLength > MAX_CONTENT_JSON_BYTES) {
    throw new BadRequestException(
      `Document exceeds maximum allowed size of ${MAX_CONTENT_JSON_BYTES} bytes`,
    );
  }

  validateNode(doc, 1);
  return doc as unknown as TipTapNode;
}

const BLOCK_SEPARATOR_TYPES = new Set([
  'paragraph',
  'heading',
  'listItem',
  'taskItem',
  'blockquote',
  'codeBlock',
  'horizontalRule',
]);

export function extractPlainText(doc: TipTapNode): string {
  const parts: string[] = [];

  const walk = (node: TipTapNode): void => {
    if (node.type === 'text') {
      if (node.text) parts.push(node.text);
      return;
    }

    if (node.type === 'hardBreak') {
      parts.push('\n');
      return;
    }

    if (Array.isArray(node.content)) {
      for (const child of node.content) {
        walk(child);
      }
    }

    if (BLOCK_SEPARATOR_TYPES.has(node.type)) {
      parts.push('\n');
    }
  };

  walk(doc);

  return parts
    .join('')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{2,}/g, '\n')
    .trim();
}
