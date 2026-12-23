import { useQuery } from '@tanstack/react-query';
import { get } from '@/shared/api/client';

/** Everything the home screen shows, in one small request. enabled: read it now. */
export const useHomeSummary = ({ enabled = true } = {}) => useQuery({ queryKey: ['home'], queryFn: () => get('/reports/home'), enabled });
