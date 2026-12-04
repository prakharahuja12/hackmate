import * as Dialog from '@radix-ui/react-dialog';
import { AlertTriangle } from 'lucide-react';
import { Button } from './Button.js';

export function ConflictDialog({
  open,
  title = 'Edit conflict detected',
  description = 'Another member saved a newer version while you were editing.',
  onReloadTheirs,
  onApplyMine,
  onCancel,
}: {
  open: boolean;
  title?: string;
  description?: string;
  onReloadTheirs: () => void;
  onApplyMine: () => void;
  onCancel: () => void;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={(v) => !v && onCancel()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/50 z-50" />
        <Dialog.Content className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-[92vw] max-w-md rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-xl space-y-4">
          <div className="flex items-center gap-2 text-[var(--warn)]">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <Dialog.Title className="text-base font-semibold text-[var(--text)]">
              {title}
            </Dialog.Title>
          </div>
          <p className="text-sm text-[var(--text-muted)]">{description}</p>
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={onReloadTheirs}>
              Reload theirs
            </Button>
            <Button size="sm" onClick={onApplyMine}>
              Apply mine on top
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
