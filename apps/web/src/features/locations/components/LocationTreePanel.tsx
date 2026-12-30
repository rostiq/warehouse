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
  Search,
  X,
  Warehouse,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { DialogClose, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { filterLocationTree } from './location-tree-search';
import { CreateLocationModal } from '../modals/CreateLocationModal';
import {
  buildLocationTree,
  type LocationTreeNode,
} from '@/lib/hierarchy';

export interface LocationTreePanelProps {
  locations: readonly LocationDto[];
  isLoading: boolean;
  isError: boolean;
  errorMessage: string | null;
  selectedLocationId: string | null;
  canManage: boolean;
  onSelectLocation: (locationId: string | null) => void;
  collapsedIds: ReadonlySet<string>;
  onToggleBranch: (id: string) => void;
  drawer?: boolean;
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
  collapsedIds: ReadonlySet<string>;
  onToggleBranch: (id: string) => void;
  searching: boolean;
}

function LocationTreeBranch({
  nodes,
  selectedLocationId,
  onSelectLocation,
  collapsedIds,
  onToggleBranch,
  searching,
}: TreeBranchProps) {
  const { t } = useLanguage();
  return (
    <ul className="space-y-1">
      {nodes.map((node) => {
        const isSelected = selectedLocationId === node.location.id;
        const expanded = searching || !collapsedIds.has(node.location.id);
        return (
          <li key={node.location.id}>
            <div className="flex min-w-0 items-center gap-0.5">
              {node.children.length > 0 && !searching ? (
                <Button type="button" variant="ghost" size="icon-xs"
                  aria-label={`${expanded ? t.collapseLocation : t.expandLocation}: ${node.location.name}`}
                  aria-expanded={expanded} onClick={() => onToggleBranch(node.location.id)}
                  className="max-xl:size-8">
                  <ChevronRight aria-hidden="true" className={`size-3 transition-transform motion-reduce:transition-none ${expanded ? 'rotate-90' : ''}`} />
                </Button>
              ) : null}
              <button
                type="button"
                aria-pressed={isSelected}
                onClick={() => onSelectLocation(node.location.id)}
                className={`flex min-w-0 flex-1 items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring ${
                  isSelected
                    ? 'bg-primary text-primary-foreground'
                    : 'hover:bg-muted'
                }`}
              >
                <span className="flex min-w-0 items-center gap-1.5">
                  <LocationTypeIcon type={node.location.type} selected={isSelected} />
                  <span className="flex min-w-0 flex-col xl:flex-row xl:items-center xl:gap-1.5">
                    <span className="truncate font-medium" title={node.location.name}>{node.location.name}</span>
                    <span title={node.location.code}
                      className={`truncate font-mono text-[11px] ${
                      isSelected
                        ? 'text-primary-foreground/80'
                        : 'text-muted-foreground'
                    }`}
                    >
                      {node.location.code}
                    </span>
                  </span>
                </span>

                <Badge
                  variant={isSelected ? 'secondary' : 'outline'}
                  className="shrink-0 text-[10px]"
                >
                  {t.locationTypes[node.location.type]}
                </Badge>
              </button>
            </div>

            {node.children.length > 0 && expanded ? (
              <div className="mt-1 pl-3">
                <LocationTreeBranch
                  nodes={node.children}
                  selectedLocationId={selectedLocationId}
                  onSelectLocation={onSelectLocation}
                  collapsedIds={collapsedIds}
                  onToggleBranch={onToggleBranch}
                  searching={searching}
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
  collapsedIds,
  onToggleBranch,
  drawer = false,
}: LocationTreePanelProps) {
  const { t } = useLanguage();
  const [showModal, setShowModal] = useState(false);
  const [search, setSearch] = useState('');
  const tree = useMemo(() => buildLocationTree(locations), [locations]);
  const filteredTree = filterLocationTree(tree, search);
  const searching = search.trim() !== '';

  return (
    <Card className={drawer ? "h-full min-h-0 min-w-0 rounded-none ring-0" : "min-w-0 lg:min-h-0"}>
      <CardHeader className="shrink-0 border-b">
        <div className="flex items-center gap-2">
          <FolderTree className="size-4 text-muted-foreground" />
          {drawer ? <DialogTitle className="text-base leading-snug">{t.locations}</DialogTitle> : <CardTitle>{t.locations}</CardTitle>}
        </div>
        {drawer ? <CardDescription><DialogDescription>{t.tree}</DialogDescription></CardDescription> : <CardDescription>{t.tree}</CardDescription>}
        {canManage || drawer ? (
          <CardAction className="flex items-center gap-1">
            {canManage ? <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={() => setShowModal(true)}
            >
              <Plus className="size-3" />
              {t.newLocation}
            </Button> : null}
            {drawer ? (
              <DialogClose render={<Button variant="ghost" size="icon-sm" />} aria-label={t.close}>
                <X aria-hidden="true" className="size-4" />
              </DialogClose>
            ) : null}
          </CardAction>
        ) : null}
      </CardHeader>

      {drawer ? (
        <div className="relative mx-4 shrink-0">
          <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input aria-label={t.searchLocations} placeholder={t.searchLocations} value={search}
            onChange={(event) => setSearch(event.target.value)} className="pl-8" />
        </div>
      ) : null}
      <CardContent className={drawer ? "min-h-0 flex-1 space-y-4 overflow-x-hidden overflow-y-auto overscroll-contain" : "space-y-4 lg:min-h-0 lg:flex-1 lg:overflow-y-auto"}>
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
              aria-pressed={selectedLocationId === null}
              onClick={() => onSelectLocation(null)}
              className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring ${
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

            {filteredTree.length === 0 ? (
              <p className="py-4 text-center text-xs text-muted-foreground">
                {searching ? t.noMatchingLocations : t.noLocations}
              </p>
            ) : (
              <LocationTreeBranch
                nodes={filteredTree}
                selectedLocationId={selectedLocationId}
                onSelectLocation={onSelectLocation}
                collapsedIds={collapsedIds}
                onToggleBranch={onToggleBranch}
                searching={searching}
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
