import { getDataAdapter } from './dataAdapter';
import type { LoginPayload } from './types';

export const authApi = {
  login: (payload: LoginPayload) => getDataAdapter().login(payload),
  logout: () => getDataAdapter().logout(),
  getSession: () => getDataAdapter().getSession(),
};
