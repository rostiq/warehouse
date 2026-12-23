import { useId } from 'react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

interface MoveSelectProps {
  label: string;
  placeholder: string;
  options: readonly { id: string; label: string }[];
  value: string | null | undefined;
  disabled?: boolean;
  onChange: (id: string) => void;
}

export function MoveSelect({
  label,
  placeholder,
  options,
  value,
  disabled,
  onChange,
}: MoveSelectProps) {
  const id = useId();
  const selected = options.find((option) => option.id === value);
  return (
    <div className="min-w-0 space-y-1">
      <label htmlFor={id} className="block text-xs font-medium">
        {label}
      </label>
      <Select
        disabled={disabled}
        value={selected?.id ?? null}
        onValueChange={(next) => {
          if (next !== null) onChange(next);
        }}
      >
        <SelectTrigger id={id} className="w-full">
          <SelectValue className="min-w-0">
            <span className="truncate">{selected?.label ?? placeholder}</span>
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.id} value={option.id}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
