import { useCallback, useEffect, useState } from 'react';
import { getDashboard, GetDashboardOutputType } from '../local/client';
import { toast } from 'sonner';
import { errMsg } from './me';

export function useDashboard() {
  const [data, setData] = useState<GetDashboardOutputType | null>(null);
  const load = useCallback(() => getDashboard({}).then(setData).catch((e) => toast.error(errMsg(e))), []);
  useEffect(() => { load(); }, [load]);
  return { data, reload: load };
}
