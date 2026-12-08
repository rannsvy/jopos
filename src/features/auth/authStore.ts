import { create } from 'zustand';
import { authApi, setApiAuthToken, type LoginPayload } from '@/api';
import type { AuthSession } from '@/types/domain';

interface AuthState {
  session: AuthSession | null;
  isLoading: boolean;
  login: (payload: LoginPayload) => Promise<AuthSession>;
  logout: () => Promise<void>;
  setSession: (session: AuthSession | null) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  session: null,
  isLoading: false,
  login: async (payload) => {
    set({ isLoading: true });
    try {
      const session = await authApi.login(payload);
      setApiAuthToken(session.token);
      set({ session, isLoading: false });
      return session;
    } catch (error) {
      set({ isLoading: false });
      throw error;
    }
  },
  logout: async () => {
    try {
      await authApi.logout();
    } finally {
      setApiAuthToken(null);
      set({ session: null });
    }
  },
  setSession: (session) => {
    setApiAuthToken(session?.token ?? null);
    set({ session });
  },
}));
