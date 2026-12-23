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
import { LOCATION_TYPE_LABELS } from '@/lib/hierarchy';
import {
  NO_PARENT_SENTINEL,
  type useLocationForm,
} from '../hooks/useLocationForm';

interface LocationFormProps {
  locations: readonly LocationDto[];
  form: ReturnType<typeof useLocationForm>;
}

export function LocationForm({ locations, form }: LocationFormProps) {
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
            Код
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
            Тип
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
                    ? LOCATION_TYPE_LABELS[val as LocationType]
                    : 'Тип'
                }
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {LOCATION_TYPES.map((locType) => (
                <SelectItem key={locType} value={locType}>
                  {LOCATION_TYPE_LABELS[locType]}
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
          Назва
        </label>
        <Input
          id="loc-name"
          placeholder="Комірка A2"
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
          Батьківська локація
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
                  return 'Без батьківської (корінь)';
                }
                return locationLabelMap.get(val) ?? val;
              }}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={NO_PARENT_SENTINEL}>
              Без батьківської (корінь)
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

      <FormDialogActions isPending={isPending} submitLabel="Створити локацію" />
    </form>
  );
}
