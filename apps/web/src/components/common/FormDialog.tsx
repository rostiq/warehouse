import { useLanguage } from '@/i18n/useLanguage';
import type { ReactNode } from 'react';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface FormDialogProps {
  open: boolean;
  onClose: () => void;
  isPending: boolean;
  title: string;
  description: string;
  children: ReactNode;
  wide?: boolean;
}

export function FormDialog({
  open,
  onClose,
  isPending,
  title,
  description,
  children,
  wide = false,
}: FormDialogProps) {
  const { t } = useLanguage();
  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && !isPending) {
          onClose();
        }
      }}
    >
      <DialogContent
        showCloseButton={false}
        className={`max-h-[90dvh] overflow-y-auto border bg-background p-5 shadow-lg ring-0 ${wide ? 'sm:max-w-5xl' : 'sm:max-w-lg'}`}
      >
        <DialogHeader className="flex-row items-start justify-between">
          <div>
            <DialogTitle className="text-sm font-semibold">{title}</DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              {description}
            </DialogDescription>
          </div>
          <DialogClose
            render={<Button variant="ghost" size="icon-sm" />}
            aria-label={t.close}
            disabled={isPending}
          >
            <X className="size-4" />
          </DialogClose>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}
