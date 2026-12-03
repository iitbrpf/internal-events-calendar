import { useMemo } from 'react';
import { useAuth } from './useAuth';
import { resolveUserPermissions } from '../utils/permissions';

export function usePermissions() {
  const { profile } = useAuth();
  return useMemo(() => resolveUserPermissions(profile), [profile]);
}
