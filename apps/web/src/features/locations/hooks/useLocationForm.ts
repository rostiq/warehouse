import { useMemo, useState } from 'react';
import {
  CreateLocationSchema,
  type LocationDto,
  type LocationType,
} from '@warehouse/shared';
import { ApiError } from '@/lib/api-client';
import { useCreateLocationMutation } from '../api/locations.queries';

export const NO_PARENT_SENTINEL = '__none__';

interface LocationFormOptions {
  locations: readonly LocationDto[];
  onSelectLocation: (locationId: string | null) => void;
}

export function useLocationForm({
  locations,
  onSelectLocation,
}: LocationFormOptions) {
  const [showForm, setShowForm] = useState(false);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [type, setType] = useState<LocationType>('bin');
  const [parentId, setParentId] = useState<string>(NO_PARENT_SENTINEL);
  const [formError, setFormError] = useState<string | null>(null);

  const createMutation = useCreateLocationMutation();

  const locationLabelMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const loc of locations) {
      map.set(loc.id, `${loc.code} — ${loc.name}`);
    }
    return map;
  }, [locations]);

  function handleCreateLocation(event: React.FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    setFormError(null);

    const parsed = CreateLocationSchema.safeParse({
      code,
      name,
      type,
      parentId: parentId === NO_PARENT_SENTINEL ? null : parentId,
    });

    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      setFormError(firstIssue?.message ?? 'Перевірте поля локації');
      return;
    }

    createMutation.mutate(parsed.data, {
      onSuccess: (created) => {
        setCode('');
        setName('');
        setShowForm(false);
        onSelectLocation(created.id);
      },
      onError: (error: unknown) => {
        if (error instanceof ApiError) {
          setFormError(error.message);
          return;
        }
        setFormError('Помилка створення локації');
      },
    });
  }

  function toggleForm() {
    setShowForm((prev) => !prev);
    setFormError(null);
  }

  return {
    showForm,
    toggleForm,
    code,
    setCode,
    name,
    setName,
    type,
    setType,
    parentId,
    setParentId,
    formError,
    locationLabelMap,
    handleCreateLocation,
    isPending: createMutation.isPending,
  };
}
