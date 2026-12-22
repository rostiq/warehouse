import { useEffect, useId } from 'react';
import type { ItemWithRelationsDto, LocationDto } from '@warehouse/shared';
import { ItemForm } from '../forms/ItemForm';
import { useItemForm } from '../hooks/useItemForm';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface CreateItemModalProps {
  open: boolean;
  onClose: () => void;
  locations: readonly LocationDto[];
  allItemsForParentPicker: readonly ItemWithRelationsDto[];
  defaultLocationId: string | null;
}

export function CreateItemModal({
  open,
  onClose,
  locations,
  allItemsForParentPicker,
  defaultLocationId,
}: CreateItemModalProps) {
  const titleId = useId();
  const form = useItemForm({
    locations,
    allItemsForParentPicker,
    defaultLocationId,
    onClose,
  });
  const { isPending, handleClose } = form;
  useEffect(() => {
    if (!open) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent): void {
      if (event.key === 'Escape' && !isPending) {
        onClose();
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose, isPending]);

  if (!open) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          handleClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border bg-background p-5 shadow-lg"
      >
        <div className="mb-4 flex items-start justify-between gap-2">
          <div>
            <h2 id={titleId} className="text-sm font-semibold">
              Нова позиція
            </h2>
            <p className="text-xs text-muted-foreground">
              Заповніть дані айтема
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Закрити"
            onClick={handleClose}
            disabled={isPending}
          >
            <X className="size-4" />
          </Button>
        </div>

        <ItemForm form={form} />
      </div>
    </div>
  );
}
