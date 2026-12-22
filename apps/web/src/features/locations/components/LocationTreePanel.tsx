import { LoadingState } from '@/components/common/LoadingState';
import { ErrorState } from '@/components/common/ErrorState';
import { useMemo } from 'react';
import type { LocationDto } from '@warehouse/shared';
import { FolderTree, Plus, X } from 'lucide-react';
import { useLocationForm } from '../hooks/useLocationForm';
import { LocationForm } from '../forms/LocationForm';
import { LocationTreeBranch } from './LocationTreeBranch';
import { buildLocationTree } from '../lib/location-tree';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

interface LocationTreePanelProps {
  locations: readonly LocationDto[];
  isLoading: boolean;
  isError: boolean;
  errorMessage: string | null;
  selectedLocationId: string | null;
  canManage: boolean;
  onSelectLocation: (locationId: string | null) => void;
}

export function LocationTreePanel({
  locations,
  isLoading,
  isError,
  errorMessage,
  selectedLocationId,
  canManage,
  onSelectLocation,
}: LocationTreePanelProps) {
  const form = useLocationForm({ locations, onSelectLocation });
  const { showForm, toggleForm } = form;
  const tree = useMemo(() => buildLocationTree(locations), [locations]);

  return (
    <Card className="h-fit">
      <CardHeader className="border-b">
        <div className="flex items-center gap-2">
          <FolderTree className="size-4 text-muted-foreground" />
          <CardTitle>Локації складу</CardTitle>
        </div>
        <CardDescription>Дерево: Склад → Стелаж → Комірка</CardDescription>
        {canManage ? (
          <CardAction>
            <Button
              type="button"
              variant={showForm ? 'ghost' : 'outline'}
              size="xs"
              onClick={toggleForm}
            >
              {showForm ? (
                <>
                  <X className="size-3" />
                  Скасувати
                </>
              ) : (
                <>
                  <Plus className="size-3" />
                  Локація
                </>
              )}
            </Button>
          </CardAction>
        ) : null}
      </CardHeader>

      <CardContent className="space-y-4">
        {canManage && showForm ? (
          <LocationForm locations={locations} form={form} />
        ) : null}

        {isLoading ? (
          <LoadingState compact>Завантаження локацій...</LoadingState>
        ) : isError ? (
          <ErrorState>
            {errorMessage ?? 'Не вдалося завантажити локації'}
          </ErrorState>
        ) : (
          <div className="space-y-1.5">
            <button
              type="button"
              onClick={() => onSelectLocation(null)}
              className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition-colors ${
                selectedLocationId === null
                  ? 'bg-primary text-primary-foreground'
                  : 'hover:bg-muted'
              }`}
            >
              <span>Усі локації</span>
              <Badge
                variant={selectedLocationId === null ? 'secondary' : 'outline'}
              >
                {locations.length}
              </Badge>
            </button>

            {tree.length === 0 ? (
              <LoadingState compact>Локації ще не створені</LoadingState>
            ) : (
              <LocationTreeBranch
                nodes={tree}
                selectedLocationId={selectedLocationId}
                onSelectLocation={onSelectLocation}
              />
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
