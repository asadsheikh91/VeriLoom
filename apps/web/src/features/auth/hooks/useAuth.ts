import { ROUTES } from '@veriloom/shared-config';
import { useAuth as useAuthContext } from '@/providers/AuthProvider';

export const authRoutes = ROUTES;

export function useAuth() {
  return useAuthContext();
}

