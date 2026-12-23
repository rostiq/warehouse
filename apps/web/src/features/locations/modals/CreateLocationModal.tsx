import { useLanguage } from '@/i18n/useLanguage';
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
  const { t } = useLanguage();
  const form = useLocationForm({ locations, onClose, onSelectLocation });

  return (
    <FormDialog
      open={open}
      onClose={form.handleClose}
      isPending={form.isPending}
      title={t.newLocation}
      description={t.locationDetails}
    >
      <LocationForm locations={locations} form={form} />
    </FormDialog>
  );
}
