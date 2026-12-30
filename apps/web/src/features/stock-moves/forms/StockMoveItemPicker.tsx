import { useState } from 'react';
import { ITEM_SEARCH_MAX_LENGTH, type ItemMoveOptionDto } from '@warehouse/shared';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { getErrorMessage } from '@/i18n/errors';
import { useLanguage } from '@/i18n/useLanguage';
import { useDebouncedSearch } from '@/lib/useDebouncedSearch';
import { useItemMoveOptionsPageQuery } from '@/queries/warehouse-queries';
import { MoveSelect } from './MoveSelect';

interface StockMoveItemPickerProps {
  value: ItemMoveOptionDto;
  onChange: (item: ItemMoveOptionDto) => void;
}

function optionLabel({ sku, name, quantity, unit }: ItemMoveOptionDto) {
  return `${sku} — ${name} (${quantity} ${unit})`;
}

export function StockMoveItemPicker({ value, onChange }: StockMoveItemPickerProps) {
  const { t, language } = useLanguage();
  const [search, setSearch] = useState('');
  const trimmedSearch = search.trim();
  const debouncedSearch = useDebouncedSearch(trimmedSearch);
  const searchReady = trimmedSearch === '' || trimmedSearch === debouncedSearch;
  const query = useItemMoveOptionsPageQuery(trimmedSearch, searchReady);
  const matches = searchReady ? query.data?.pages.flatMap((page) => page.items) ?? [] : [];
  const options = matches.some((item) => item.id === value.id)
    ? matches.map((item) => item.id === value.id ? value : item)
    : [value, ...matches];
  const errorMessage = query.isError && searchReady
    ? getErrorMessage(query.error, language) ?? t.itemsFailed
    : null;
  const loading = !searchReady || query.isPending || query.isFetchingNextPage;

  return (
    <div className="min-w-0 space-y-1">
      <Input
        value={search}
        placeholder={t.search}
        aria-label={t.search}
        maxLength={ITEM_SEARCH_MAX_LENGTH}
        onChange={(event) => setSearch(event.target.value)}
      />
      <MoveSelect
        label={t.item}
        placeholder={t.chooseItem}
        value={value.id}
        options={options.map((item) => ({ id: item.id, label: optionLabel(item) }))}
        onChange={(id) => {
          const item = options.find((entry) => entry.id === id);
          if (item) onChange(item);
        }}
      />
      {loading ? (
        <p role="status" className="text-xs text-muted-foreground">{t.loadingItems}</p>
      ) : errorMessage ? (
        <div role="alert" className="space-y-1 text-xs text-destructive">
          <p>{errorMessage}</p>
          <Button type="button" variant="outline" size="sm"
            onClick={() => void (query.isFetchNextPageError ? query.fetchNextPage() : query.refetch())}>
            {t.retry}
          </Button>
        </div>
      ) : matches.length === 0 ? (
        <p role="status" className="text-xs text-muted-foreground">{t.noItems}</p>
      ) : null}
      {searchReady && query.hasNextPage && !errorMessage ? (
        <Button type="button" variant="outline" size="sm"
          aria-label={`${t.loadMoreItems}: ${t.item}`}
          disabled={query.isFetching}
          onClick={() => void query.fetchNextPage()}>
          {t.loadMoreItems}
        </Button>
      ) : null}
    </div>
  );
}
