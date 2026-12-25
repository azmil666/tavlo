import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { RichTextEditor } from './RichTextEditor';

describe('RichTextEditor', () => {
  it('renders accessible formatting toolbar and initial document content', () => {
    render(
      <RichTextEditor
        pageId="page-1"
        contentRevisionKey={1}
        contentJson={{
          type: 'doc',
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'text', text: 'Initial editorial note' }],
            },
          ],
        }}
        onChange={vi.fn()}
      />,
    );

    expect(screen.getByRole('toolbar', { name: 'Formatting options' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Heading 1/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Bold/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Task list/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Code block/ })).toBeInTheDocument();
    expect(screen.getByText('Initial editorial note')).toBeInTheDocument();
  });

  it('toggles Heading 1 when toolbar button is clicked', () => {
    const { container } = render(
      <RichTextEditor
        pageId="page-1"
        contentRevisionKey={1}
        contentJson={{
          type: 'doc',
          content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Hello' }] }],
        }}
        onChange={vi.fn()}
      />,
    );

    const h1Button = screen.getByRole('button', { name: /Heading 1/ });
    fireEvent.click(h1Button);

    expect(h1Button).toHaveAttribute('aria-pressed', 'true');
    expect(container.querySelector('.ProseMirror h1')).toHaveTextContent('Hello');
  });
});
