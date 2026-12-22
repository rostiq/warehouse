import type { LocationType } from '@warehouse/shared';
import { Archive, Box, ChevronRight, Layers, Warehouse } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import {
  LOCATION_TYPE_LABELS,
  type LocationTreeNode,
} from '../lib/location-tree';

function LocationTypeIcon({ type }: { type: LocationType }) {
  switch (type) {
    case 'warehouse':
      return <Warehouse className="size-3.5 text-primary" />;
    case 'rack':
      return <Layers className="size-3.5 text-amber-600" />;
    case 'bin':
      return <Box className="size-3.5 text-emerald-600" />;
    case 'virtual':
      return <Archive className="size-3.5 text-muted-foreground" />;
  }
}

interface TreeBranchProps {
  nodes: readonly LocationTreeNode[];
  selectedLocationId: string | null;
  onSelectLocation: (locationId: string | null) => void;
}

export function LocationTreeBranch({
  nodes,
  selectedLocationId,
  onSelectLocation,
}: TreeBranchProps) {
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
                <LocationTypeIcon type={node.location.type} />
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
                {LOCATION_TYPE_LABELS[node.location.type]}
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
