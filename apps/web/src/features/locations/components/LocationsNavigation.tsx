import { useState, useSyncExternalStore } from 'react';
import { ChevronRight, FolderTree } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import { useLanguage } from '@/i18n/useLanguage';
import { LocationTreePanel, type LocationTreePanelProps } from './LocationTreePanel';

const DESKTOP_LOCATIONS_MEDIA = '(min-width: 80rem)';

function subscribeDesktop(callback: () => void) {
  const media = window.matchMedia(DESKTOP_LOCATIONS_MEDIA);
  media.addEventListener('change', callback);
  return () => media.removeEventListener('change', callback);
}

function isDesktop() {
  return window.matchMedia(DESKTOP_LOCATIONS_MEDIA).matches;
}

type LocationsNavigationProps = Omit<LocationTreePanelProps, 'collapsedIds' | 'onToggleBranch' | 'drawer'>;

function LocationsDrawer(props: LocationTreePanelProps) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const selected = props.locations.find((location) => location.id === props.selectedLocationId);
  const label = selected ? `${selected.code} — ${selected.name}` : t.allLocations;

  function selectLocation(id: string | null) {
    props.onSelectLocation(id);
    setOpen(false);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="outline" className="w-fit max-w-full min-w-0 justify-self-start gap-2" />}
        aria-label={`${t.selectLocation}: ${label}`}>
        <span className="flex min-w-0 items-center gap-2">
          <FolderTree aria-hidden="true" className="size-4 shrink-0" />
          <span className="truncate">{label}</span>
        </span>
        <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
      </DialogTrigger>
      <DialogContent placement="left" showCloseButton={false}>
        <LocationTreePanel {...props} drawer onSelectLocation={selectLocation} />
      </DialogContent>
    </Dialog>
  );
}

export function LocationsNavigation(props: LocationsNavigationProps) {
  const desktop = useSyncExternalStore(subscribeDesktop, isDesktop, () => false);
  const [collapsedIds, setCollapsedIds] = useState<ReadonlySet<string>>(() => new Set());

  function toggleBranch(id: string) {
    setCollapsedIds((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const panelProps = { ...props, collapsedIds, onToggleBranch: toggleBranch };
  return desktop ? <LocationTreePanel {...panelProps} /> : <LocationsDrawer {...panelProps} />;
}
