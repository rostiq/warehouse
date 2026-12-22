import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { LoginInput } from '@warehouse/shared';
import { warehouseRoot } from '@/lib/query-keys';
import { fetchCurrentUser, loginUser, logoutUser } from './auth.api';

const authKeys = {
  auth: () => [...warehouseRoot, 'auth'] as const,
};

export function useSessionQuery() {
  return useQuery({
    queryKey: authKeys.auth(),
    queryFn: fetchCurrentUser,
    retry: false,
    staleTime: 60_000,
  });
}

export function useLoginMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: LoginInput) => loginUser(input),
    onSuccess: (user) => {
      queryClient.setQueryData(authKeys.auth(), user);
    },
  });
}

export function useLogoutMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: logoutUser,
    onSuccess: () => {
      queryClient.setQueryData(authKeys.auth(), null);
      queryClient.removeQueries({
        queryKey: warehouseRoot,
        predicate: (query) => query.queryKey[1] !== 'auth',
      });
    },
  });
}
