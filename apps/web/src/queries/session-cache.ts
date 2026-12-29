import type { QueryClient, QueryFilters, QueryKey } from '@tanstack/react-query';
import type { UserDto } from '@warehouse/shared';

export async function replaceSessionState(
  queryClient: QueryClient,
  authKey: QueryKey,
  privateQueries: QueryFilters,
  user: UserDto | null,
): Promise<void> {
  await queryClient.cancelQueries({ queryKey: authKey, exact: true }, { revert: false });
  queryClient.removeQueries(privateQueries);
  queryClient.setQueryData(authKey, user);
}
