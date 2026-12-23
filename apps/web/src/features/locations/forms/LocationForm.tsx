import { useLanguage } from '@/i18n/useLanguage';
import {
  LOCATION_TYPES,
  type LocationDto,
  type LocationType,
} from '@warehouse/shared';
import { FormDialogActions } from '@/components/common/FormDialogActions';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  NO_PARENT_SENTINEL,
  type useLocationForm,
} from '../hooks/useLocationForm';

interface LocationFormProps {
  locations: readonly LocationDto[];
  form: ReturnType<typeof useLocationForm>;
}

export function LocationForm({ locations, form }: LocationFormProps) {
  const { t } = useLanguage();
  const {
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
    isPending,
  } = form;
  return (
    <form onSubmit={handleCreateLocation} className="space-y-3">
      <div className="grid gap-2 sm:grid-cols-2">
        <div className="space-y-1">
          <label
            htmlFor="loc-code"
            className="block text-[11px] text-muted-foreground"
          >
            {t.code}
          </label>
          <Input
            id="loc-code"
            placeholder="BIN-A2"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            required
          />
        </div>

        <div className="space-y-1">
          <label
            htmlFor="loc-type"
            className="block text-[11px] text-muted-foreground"
          >
            {t.type}
          </label>
          <Select
            value={type}
            onValueChange={(value) => {
              if (
                value !== null &&
                LOCATION_TYPES.includes(value as LocationType)
              ) {
                setType(value as LocationType);
              }
            }}
          >
            <SelectTrigger id="loc-type" className="w-full">
              <SelectValue>
                {(val: unknown) =>
                  typeof val === 'string' &&
                  LOCATION_TYPES.includes(val as LocationType)
                    ? t.locationTypes[val as LocationType]
                    : t.type
                }
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {LOCATION_TYPES.map((locType) => (
                <SelectItem key={locType} value={locType}>
                  {t.locationTypes[locType]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-1">
        <label
          htmlFor="loc-name"
          className="block text-[11px] text-muted-foreground"
        >
          {t.name}
        </label>
        <Input
          id="loc-name"
          placeholder={t.binExample}
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
      </div>

      <div className="space-y-1">
        <label
          htmlFor="loc-parent"
          className="block text-[11px] text-muted-foreground"
        >
          {t.parentLocation}
        </label>
        <Select
          value={parentId}
          onValueChange={(value) => {
            setParentId(value ?? NO_PARENT_SENTINEL);
          }}
        >
          <SelectTrigger id="loc-parent" className="w-full">
            <SelectValue>
              {(val: unknown) => {
                if (typeof val !== 'string' || val === NO_PARENT_SENTINEL) {
                  return t.root;
                }
                return locationLabelMap.get(val) ?? val;
              }}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={NO_PARENT_SENTINEL}>
              {t.root}
            </SelectItem>
            {locations.map((loc) => (
              <SelectItem key={loc.id} value={loc.id}>
                {loc.code} — {loc.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {formError ? (
        <p className="text-xs text-destructive" role="alert">
          {formError}
        </p>
      ) : null}

      <FormDialogActions isPending={isPending} submitLabel={t.createLocation} />
    </form>
  );
}
