import { authApi } from './authApi';
import { createRuntimeClient } from './runtimeClient';

export const runtimeApi = createRuntimeClient((path, init) => authApi.authFetch(path, init));
