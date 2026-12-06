import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router-dom';
import { api } from '../../api/client';
import type { Comparison, ShoppingList } from '../../types';
import type { SearchPreferences } from '../shopping-list/Preferences';

type Search = { requestId: string; preferences: SearchPreferences };
type Job = { id: string; status: 'RUNNING' | 'COMPLETE' | 'FAILED'; result: Comparison | null; error: string | null };
export function useComparisonSearch(listId?: string) {
  const location = useLocation(), nav = useNavigate(), qc = useQueryClient();
  const search = (location.state as {search?: Search} | null)?.search;
  const start = useQuery({
    queryKey: ['comparison-start', listId, search?.requestId],
    enabled: !!search && !!listId, retry: false, staleTime: Infinity,
    queryFn: async () => {
      await api(`/shopping-lists/${listId}/preferences`, 'PUT', search!.preferences);
      qc.invalidateQueries({queryKey: ['search-preferences', listId]});
      return api<Job>(`/shopping-lists/${listId}/comparison-jobs`, 'POST', {
        requestId: search!.requestId, location: search!.preferences,
      });
    },
  });
  const poll = useQuery({
    queryKey: ['comparison-job', start.data?.id], enabled: !!search && !!start.data,
    queryFn: () => api<Job>(`/comparison-jobs/${start.data!.id}`), retry: 2,
    refetchInterval: query => query.state.error || (query.state.data && query.state.data.status !== 'RUNNING') ? false : 350,
    refetchIntervalInBackground: true,
  });
  const job = poll.data || start.data;
  useEffect(() => {
    if (!search || job?.status !== 'COMPLETE' || !job.result) return;
    qc.setQueryData(['comparison', 'list-' + listId], job.result);
    qc.setQueryData(['comparison', String(job.result.id)], job.result);
    nav(location.pathname, {replace: true, state: null});
  }, [job, search, listId, qc, nav, location.pathname]);
  const error = start.error || poll.error || (job?.status === 'FAILED' ? new Error(job.error || 'Search failed') : null);
  const preferences = search?.preferences;
  const placeholder: Comparison | undefined = preferences ? {
    id: 0, shoppingList: qc.getQueryData<ShoppingList>(['shopping-list', listId]) || {id: Number(listId), title: '', version: 0, status: 'RESOLVED', items: []},
    latitude: preferences.latitude, longitude: preferences.longitude, radiusKm: preferences.radius,
    baskets: [], bestTotal: null, baselineStore: null, savings: null,
  } : undefined;
  return {
    active: !!search, busy: !!search && !error && job?.status !== 'COMPLETE',
    data: search ? job?.result || placeholder : undefined, error,
    retry: () => nav(location.pathname, {replace: true, state: {search: {...search, requestId: crypto.randomUUID()}}}),
  };
}
