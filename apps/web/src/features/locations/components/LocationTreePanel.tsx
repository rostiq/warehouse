import { useLanguage } from '@/i18n/useLanguage';
import { useMemo, useState } from 'react';
import { type LocationDto, type LocationType } from '@warehouse/shared';
import {
  Archive,
  Box,
  ChevronRight,
  FolderTree,
  Layers,
  Plus,
  Warehouse,
} from 'lucide-react';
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
import { CreateLocationModal } from '../modals/CreateLocationModal';
import {
  buildLocationTree,
  type LocationTreeNode,
} from '@/lib/hierarchy';

interface LocationTreePanelProps {
  locations: readonly LocationDto[];
  isLoading: boolean;
  isError: boolean;
  errorMessage: string | null;
  selectedLocationId: string | null;
  canManage: boolean;
  onSelectLocation: (locationId: string | null) => void;
}

function LocationTypeIcon({ type, selected }: { type: LocationType; selected: boolean }) {
  const active = 'size-3.5 text-primary-foreground';
  switch (type) {
    case 'warehouse':
      return <Warehouse className={selected ? active : "size-3.5 text-primary"} />;
    case 'rack':
      return <Layers className={selected ? active : "size-3.5 text-amber-700 dark:text-amber-300"} />;
    case 'bin':
      return <Box className={selected ? active : "size-3.5 text-emerald-700 dark:text-emerald-300"} />;
    case 'virtual':
      return <Archive className={selected ? active : "size-3.5 text-muted-foreground"} />;
  }
}

interface TreeBranchProps {
  nodes: readonly LocationTreeNode[];
  selectedLocationId: string | null;
  onSelectLocation: (locationId: string | null) => void;
}

function LocationTreeBranch({
  nodes,
  selectedLocationId,
  onSelectLocation,
}: TreeBranchProps) {
  const { t } = useLanguage();
  return (
    <ul className="space-y-1">
      {nodes.map((node) => {
        const isSelected = selectedLocationId === node.location.id;
        return (
          <li key={node.location.id}>
            <button
              type="button"
              onClick={() => onSelectLocation(node.location.id)}
              className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors ${
                isSelected
                  ? 'bg-primary text-primary-foreground'
                  : 'hover:bg-muted'
              }`}
              style={{ paddingLeft: `${node.depth * 14 + 10}px` }}
            >
              <span className="flex min-w-0 items-center gap-1.5">
                {node.depth > 0 ? (
                  <ChevronRight className="size-3 shrink-0 opacity-60" />
                ) : null}
                <LocationTypeIcon type={node.location.type} selected={isSelected} />
                <span className="truncate font-medium">
                  {node.location.name}
                </span>
                <span
                  className={`shrink-0 font-mono text-[11px] ${
                    isSelected
                      ? 'text-primary-foreground/80'
                      : 'text-muted-foreground'
                  }`}
                >
                  {node.location.code}
                </span>
              </span>

              <Badge
                variant={isSelected ? 'secondary' : 'outline'}
                className="shrink-0 text-[10px]"
              >
                {t.locationTypes[node.location.type]}
              </Badge>
            </button>

            {node.children.length > 0 ? (
              <div className="mt-1">
                <LocationTreeBranch
                  nodes={node.children}
                  selectedLocationId={selectedLocationId}
                  onSelectLocation={onSelectLocation}
                />
              </div>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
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
  const { t } = useLanguage();
  const [showModal, setShowModal] = useState(false);
  const tree = useMemo(() => buildLocationTree(locations), [locations]);

  return (
    <Card className="min-w-0 lg:min-h-0">
      <CardHeader className="shrink-0 border-b">
        <div className="flex items-center gap-2">
          <FolderTree className="size-4 text-muted-foreground" />
          <CardTitle>{t.locations}</CardTitle>
        </div>
        <CardDescription>{t.tree}</CardDescription>
        {canManage ? (
          <CardAction>
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={() => setShowModal(true)}
            >
              <Plus className="size-3" />
              {t.newLocation}
            </Button>
          </CardAction>
        ) : null}
      </CardHeader>

      <CardContent className="space-y-4 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
        {isLoading ? (
          <p className="py-4 text-center text-xs text-muted-foreground">
            {t.loadingLocations}
          </p>
        ) : isError ? (
          <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
            {errorMessage ?? t.locationsFailed}
          </div>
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
              <span>{t.allLocations}</span>
              <Badge
                variant={selectedLocationId === null ? 'secondary' : 'outline'}
              >
                {locations.length}
              </Badge>
            </button>

            {tree.length === 0 ? (
              <p className="py-4 text-center text-xs text-muted-foreground">
                {t.noLocations}
              </p>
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

      {canManage ? (
        <CreateLocationModal
          open={showModal}
          onClose={() => setShowModal(false)}
          locations={locations}
          onSelectLocation={onSelectLocation}
        />
      ) : null}
    </Card>
  );
}
