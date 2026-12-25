import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Button } from './Button';
import { Dialog } from './Dialog';

function DialogHarness({ onCloseSpy }: { onCloseSpy: () => void }) {
  const [open, setOpen] = useState(false);

  return (
    <div>
      <Button onClick={() => setOpen(true)}>Open modal</Button>
      <Dialog
        open={open}
        onClose={() => {
          setOpen(false);
          onCloseSpy();
        }}
        title="Confirm action"
        description="Keyboard and focus management test."
      >
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button variant="primary">Confirm</Button>
        </div>
      </Dialog>
    </div>
  );
}

describe('Dialog', () => {
  it('moves focus inside when opened, traps Tab, closes on Escape, and restores focus', async () => {
    const user = userEvent.setup();
    const onCloseSpy = vi.fn();

    render(<DialogHarness onCloseSpy={onCloseSpy} />);

    const trigger = screen.getByRole('button', { name: 'Open modal' });
    await user.click(trigger);

    const dialog = screen.getByRole('dialog', { name: 'Confirm action' });
    expect(dialog).toBeInTheDocument();
    expect(dialog).toHaveAttribute('aria-modal', 'true');

    const closeBtn = screen.getByRole('button', { name: 'Close dialog' });
    const cancelBtn = screen.getByRole('button', { name: 'Cancel' });
    const confirmBtn = screen.getByRole('button', { name: 'Confirm' });

    // Initial focus moves to first focusable element inside the dialog
    expect(closeBtn).toHaveFocus();

    // Tab cycles through focusable controls and wraps back to first
    await user.tab();
    expect(cancelBtn).toHaveFocus();
    await user.tab();
    expect(confirmBtn).toHaveFocus();
    await user.tab();
    expect(closeBtn).toHaveFocus();

    // Shift+Tab wraps backward to last focusable control
    await user.tab({ shift: true });
    expect(confirmBtn).toHaveFocus();

    // Escape closes dialog and restores focus to trigger
    await user.keyboard('{Escape}');
    expect(onCloseSpy).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });
});
