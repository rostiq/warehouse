import { useState } from 'react';
import { ITEM_SEARCH_MAX_LENGTH, type ItemParentSummaryDto } from '@warehouse/shared';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { getErrorMessage } from '@/i18n/errors';
import { useLanguage } from '@/i18n/useLanguage';
import { useDebouncedSearch } from '@/lib/useDebouncedSearch';
import { useItemParentOptionsPageQuery } from '@/queries/warehouse-queries';

interface ParentItemPickerProps {
  value: ItemParentSummaryDto | null;
  onChange: (value: ItemParentSummaryDto | null) => void;
}

const NO_PARENT_ITEM_SENTINEL = '__none__';

function optionLabel(item: ItemParentSummaryDto) {
  return `${item.sku} — ${item.name}`;
}

export function ParentItemPicker({ value, onChange }: ParentItemPickerProps) {
  const { t, language } = useLanguage();
  const [search, setSearch] = useState('');
  const trimmedSearch = search.trim();
  const debouncedSearch = useDebouncedSearch(trimmedSearch);
  const searchReady = trimmedSearch === '' || trimmedSearch === debouncedSearch;
  const query = useItemParentOptionsPageQuery(trimmedSearch, searchReady);
  const matches = searchReady ? query.data?.pages.flatMap((page) => page.items) ?? [] : [];
  const options = value && !matches.some((item) => item.id === value.id)
    ? [value, ...matches]
    : matches;
  const errorMessage = query.isError && searchReady ? getErrorMessage(query.error, language) ?? t.itemsFailed : null;
  const loading = !searchReady || query.isPending || query.isFetchingNextPage;

  function handleSelection(id: string | null) {
    onChange(id === NO_PARENT_ITEM_SENTINEL || id === null
      ? null
      : options.find((item) => item.id === id) ?? value);
  }

  function retry() {
    void (query.isFetchNextPageError ? query.fetchNextPage() : query.refetch());
  }

  return (
    <div className="space-y-1">
      <label className="block text-[11px] text-muted-foreground">{t.parentItem}</label>
      <Input
        value={search}
        placeholder={t.search}
        aria-label={t.search}
        maxLength={ITEM_SEARCH_MAX_LENGTH}
        onChange={(event) => setSearch(event.target.value)}
      />
      <Select value={value?.id ?? NO_PARENT_ITEM_SENTINEL} onValueChange={handleSelection}>
        <SelectTrigger className="w-full" aria-label={t.parentItem}>
          <SelectValue>{value ? optionLabel(value) : t.topLevel}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={NO_PARENT_ITEM_SENTINEL}>{t.topLevel}</SelectItem>
          {options.map((item) => (
            <SelectItem key={item.id} value={item.id}>{optionLabel(item)}</SelectItem>
          ))}
        </SelectContent>
      </Select>
      {loading ? (
        <p role="status" className="text-xs text-muted-foreground">{t.loadingItems}</p>
      ) : errorMessage ? (
        <div role="alert" className="space-y-1 text-xs text-destructive">
          <p>{errorMessage}</p>
          <Button type="button" variant="outline" size="sm" onClick={retry}>{t.retry}</Button>
        </div>
      ) : matches.length === 0 ? (
        <p role="status" className="text-xs text-muted-foreground">{t.noItems}</p>
      ) : null}
      {searchReady && query.hasNextPage && !errorMessage ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label={`${t.loadMoreItems}: ${t.parentItem}`}
          disabled={query.isFetching}
          onClick={() => void query.fetchNextPage()}
        >
          {t.loadMoreItems}
        </Button>
      ) : null}
    </div>
  );
}
