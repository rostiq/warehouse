import { useLanguage } from '@/i18n/useLanguage';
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
  const { t } = useLanguage();
  return (
    <div className="flex justify-end gap-2 pt-2">
      <DialogClose
        render={<Button type="button" variant="ghost" size="sm" />}
        disabled={isPending}
      >
        {t.cancel}
      </DialogClose>
      <Button type="submit" size="sm" disabled={isPending || submitDisabled}>
        {isPending ? t.saving : submitLabel}
      </Button>
    </div>
  );
}
