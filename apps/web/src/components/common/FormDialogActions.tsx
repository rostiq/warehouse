import { DialogClose } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

interface FormDialogActionsProps {
  isPending: boolean;
  submitLabel: string;
  submitDisabled?: boolean;
}

export function FormDialogActions({
  isPending,
  submitLabel,
  submitDisabled,
}: FormDialogActionsProps) {
  return (
    <div className="flex justify-end gap-2 pt-2">
      <DialogClose
        render={<Button type="button" variant="ghost" size="sm" />}
        disabled={isPending}
      >
        Скасувати
      </DialogClose>
      <Button type="submit" size="sm" disabled={isPending || submitDisabled}>
        {isPending ? 'Збереження...' : submitLabel}
      </Button>
    </div>
  );
}
