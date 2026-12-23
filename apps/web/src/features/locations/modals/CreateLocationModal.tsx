import type { LocationDto } from '@warehouse/shared';
import { FormDialog } from '@/components/common/FormDialog';
import { LocationForm } from '../forms/LocationForm';
import { useLocationForm } from '../hooks/useLocationForm';

interface CreateLocationModalProps {
  open: boolean;
  onClose: () => void;
  locations: readonly LocationDto[];
  onSelectLocation: (locationId: string) => void;
}

export function CreateLocationModal({
  open,
  onClose,
  locations,
  onSelectLocation,
}: CreateLocationModalProps) {
  const form = useLocationForm({ locations, onClose, onSelectLocation });

  return (
    <FormDialog
      open={open}
      onClose={form.handleClose}
      isPending={form.isPending}
      title="Нова локація"
      description="Заповніть дані локації"
    >
      <LocationForm locations={locations} form={form} />
    </FormDialog>
  );
}
