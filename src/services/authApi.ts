import { getApiBaseUrl } from './apiConfig';
import { authStorage } from './authStorage';
import { singleFlight } from './singleFlight';
import { nativeAuthFetch } from './nativeAuthFetch';
import { BackendAccount, MobileUserProfile } from '../types';
import { fetchWithConnectivity } from './backendConnectivity';

export interface RegisterRequest {
  email: string;
  password: string;
  fullName: string;
  phone?: string | null;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface AuthSessionResult {
  user: MobileUserProfile;
  accessToken: string;
  refreshToken?: string;
  account: BackendAccount;
}

const DEFAULT_AVATAR =
  'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80';

const sessionExpiredListeners = new Set<() => void>();

function notifySessionExpired() {
  for (const listener of sessionExpiredListeners) {
    try {
      listener();
    } catch {
      // Ignore listener errors
    }
  }
}

const resolveAvatar = (avatarUrl?: string | null): string => {
  if (!avatarUrl) return DEFAULT_AVATAR;
  const trimmed = avatarUrl.trim();
  if (!trimmed) return DEFAULT_AVATAR;
  if (trimmed.startsWith('/api/')) {
    return `${getApiBaseUrl().replace(/\/+$/, '')}${trimmed}`;
  }
  return trimmed;
};

/**
 * Chuẩn hóa account trả về từ Backend thành model mà các màn hình mobile dùng.
 * Một số BE version có thể trả thêm role/member fields ngoài account contract;
 * các field này được đọc an toàn nhưng vẫn giữ fallback cho account cũ.
 */
export function accountToMobileUser(account: BackendAccount): MobileUserProfile {
  const raw = account as BackendAccount & Record<string, unknown>;
  const rawRole = String(raw.role ?? raw.accountRole ?? raw.memberRole ?? '').toLowerCase();
  const role = rawRole.includes('owner') || rawRole.includes('admin')
    ? 'admin'
    : 'member';

  return {
    id: `usr_${account.accountId}`,
    name: account.fullName || account.email,
    email: account.email,
    role,
    avatar: resolveAvatar(account.avatarUrl),
    phone: account.phone || '',
    robotId: String(raw.robotId ?? 'HSMI-BOT-9042-X'),
    robotName: String(raw.robotName ?? 'HSMIBot Alpha Sentry'),
    memberSince: account.createdAt
      ? new Date(account.createdAt).toLocaleDateString('vi-VN')
      : '—',
    twoFactorEnabled: Boolean(raw.twoFactorEnabled ?? false),
    relationship: typeof raw.relationship === 'string' ? raw.relationship : undefined,
    accessLevel: raw.accessLevel === 'view_only' || raw.accessLevel === 'standard'
      ? raw.accessLevel
      : role === 'admin' ? 'full' : 'standard',
    lastActive: typeof raw.lastActive === 'string' ? raw.lastActive : 'Vừa xong',
  };
}

async function persistAuthSession(
  accessToken: string,
  refreshToken: string | undefined,
  account: BackendAccount
): Promise<MobileUserProfile> {
  const user = accountToMobileUser(account);
  await Promise.all([
    accessToken ? authStorage.setAccessToken(accessToken) : Promise.resolve(),
    refreshToken ? authStorage.setRefreshToken(refreshToken) : Promise.resolve(),
    account ? authStorage.setBackendAccount(account) : Promise.resolve(),
    authStorage.setUser(user),
  ]);
  return user;
}

async function safeFetch(url: string, init?: RequestInit): Promise<Response> {
  try {
    return await fetchWithConnectivity(url, init, (signal) => {
      // Use the original API origin and only the session header. No refresh,
      // persistence, or nested connectivity checks for this read-only probe.
      const token = new Headers(init?.headers).get('Authorization');
      const headers = new Headers({ 'X-Client-Type': 'mobile', 'Cache-Control': 'no-cache' });
      if (token) headers.set('Authorization', token);
      return fetch(new URL('/api/accounts/me', url).toString(), {
        method: 'GET', credentials: 'omit', headers, signal,
      });
    });
  } catch (err: any) {
    const raw = err?.message || String(err);
    if (
      raw.includes('ConnectException') ||
      raw.includes('Network request failed') ||
      raw.includes('Failed to connect') ||
      raw.includes('fetch failed')
    ) {
      throw new Error(
        'Không thể kết nối tới hệ thống HSMIBot. Vui lòng kiểm tra kết nối mạng (Wi-Fi / 4G) và thử lại.'
      );
    }
    throw err;
  }
}

export const authApi = {
  async recoverPassword(email: string, reset?: { otp: string; newPassword: string }) {
    const action = reset ? 'reset' : 'request';
    const res = await safeFetch(`${getApiBaseUrl()}/api/auth/email/password/${action}`, {
      method: 'POST', credentials: 'omit',
      headers: { 'X-Client-Type': 'mobile', 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, ...reset }),
    });
    if (res.status !== (reset ? 200 : 202) || !res.headers.get('content-type')?.includes('json')) {
      throw Object.assign(new Error('Could not complete recovery'), { status: res.status });
    }
  },

  /**
   * Kiểm tra kết nối tới Backend server
   */
  async pingServer(targetUrl?: string): Promise<{ ok: boolean; status?: number; error?: string }> {
    const baseUrl = targetUrl ? targetUrl.trim().replace(/\/+$/, '') : getApiBaseUrl();
    try {
      const res = await fetch(`${baseUrl}/swagger-ui/index.html`, {
        method: 'GET',
      });
      return { ok: res.ok || res.status < 500, status: res.status };
    } catch (e: any) {
      return { ok: false, error: e?.message || 'Không thể kết nối' };
    }
  },

  /**
   * Đăng ký tài khoản độc lập mới
   * Method: POST /api/auth/register
   * Body: { email, password, fullName, phone }
   * Header: X-Client-Type: mobile
   */
  async register(data: RegisterRequest): Promise<BackendAccount> {
    const baseUrl = getApiBaseUrl();
    const res = await safeFetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Client-Type': 'mobile',
      },
      body: JSON.stringify({
        email: data.email.trim().toLowerCase(),
        password: data.password,
        fullName: data.fullName.trim(),
        phone: data.phone?.trim() || null,
      }),
    });

    const resJson = await res.json().catch(() => null);

    if (!res.ok) {
      const code = resJson?.code;
      let errorMsg = resJson?.message;
      if (res.status === 409 || code === 'DUPLICATE_EMAIL') {
        errorMsg = 'Email này đã tồn tại trong hệ thống.';
      } else if (!errorMsg) {
        errorMsg = 'Đăng ký tài khoản không thành công. Vui lòng thử lại.';
      }
      throw new Error(errorMsg);
    }

    return resJson.data as BackendAccount;
  },

  /**
   * Yêu cầu gửi hoặc gửi lại mã OTP xác minh email
   * Method: POST /api/auth/email/otp/request (Public)
   * Header: X-Client-Type: mobile
   */
  async requestOtp(email: string): Promise<string> {
    const baseUrl = getApiBaseUrl();
    const res = await safeFetch(`${baseUrl}/api/auth/email/otp/request`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Client-Type': 'mobile',
      },
      body: JSON.stringify({
        email: email.trim().toLowerCase(),
      }),
    });

    const resJson = await res.json().catch(() => null);

    if (!res.ok) {
      const errorMsg = resJson?.message || 'Không thể gửi mã xác minh. Vui lòng thử lại sau.';
      throw new Error(errorMsg);
    }

    return resJson?.data?.message || 'Yêu cầu gửi mã xác minh đã được tiếp nhận.';
  },

  /**
   * Xác thực mã OTP email 6 số
   * Method: POST /api/auth/email/verify (Public)
   * Header: X-Client-Type: mobile
   */
  async verifyEmail(email: string, otp: string): Promise<string> {
    const baseUrl = getApiBaseUrl();
    const res = await safeFetch(`${baseUrl}/api/auth/email/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Client-Type': 'mobile',
      },
      body: JSON.stringify({
        email: email.trim().toLowerCase(),
        otp: otp.trim(),
      }),
    });

    const resJson = await res.json().catch(() => null);

    if (!res.ok) {
      const code = resJson?.code;
      let errorMsg = resJson?.message;
      if (res.status === 400 || code === 'INVALID_OTP') {
        errorMsg = 'Mã OTP không đúng, đã hết hạn hoặc đã được sử dụng.';
      } else if (res.status === 429 || code === 'OTP_RATE_LIMITED') {
        errorMsg = 'Bạn đã nhập sai quá số lần quy định. Vui lòng thử lại sau.';
      } else if (!errorMsg) {
        errorMsg = 'Xác minh email không thành công.';
      }
      throw new Error(errorMsg);
    }

    return resJson?.data?.message || 'Xác minh email thành công. Vui lòng đăng nhập.';
  },

  /**
   * Đăng nhập bằng email và mật khẩu (Mobile transport)
   * Method: POST /api/auth/login
   * Native Mobile nhận refreshToken trong JSON body.
   */
  async login(data: LoginRequest): Promise<AuthSessionResult> {
    const baseUrl = getApiBaseUrl();
    const res = await safeFetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Client-Type': 'mobile',
      },
      body: JSON.stringify({
        email: data.email.trim().toLowerCase(),
        password: data.password,
      }),
    });

    const resJson = await res.json().catch(() => null);

    if (!res.ok) {
      const code = resJson?.code;
      let errorMsg = resJson?.message;
      if (res.status === 401 || code === 'INVALID_CREDENTIALS') {
        errorMsg = 'Email hoặc mật khẩu không chính xác.';
      } else if (res.status === 403 || code === 'EMAIL_NOT_VERIFIED') {
        errorMsg = 'Tài khoản chưa được kích hoạt hoặc chưa xác minh email.';
      } else if (!errorMsg) {
        errorMsg = 'Đăng nhập không thành công.';
      }
      throw new Error(errorMsg);
    }

    const { accessToken, refreshToken, account } = resJson.data;
    const user = await persistAuthSession(accessToken, refreshToken, account);
    return { user, accessToken, refreshToken, account };
  },

  /**
   * Đăng nhập bằng Google ID Token (Mobile transport)
   * Method: POST /api/auth/google
   */
  async loginWithGoogle(idToken: string): Promise<AuthSessionResult> {
    const baseUrl = getApiBaseUrl();
    const res = await safeFetch(`${baseUrl}/api/auth/google`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Client-Type': 'mobile',
      },
      body: JSON.stringify({ idToken: idToken.trim() }),
    });

    const resJson = await res.json().catch(() => null);

    if (!res.ok) {
      const code = resJson?.code;
      let errorMsg = resJson?.message;
      if (res.status === 409 || code === 'GOOGLE_LINK_REQUIRED') {
        errorMsg = 'Email tài khoản Google này đã tồn tại trong hệ thống. Vui lòng đăng nhập bằng mật khẩu trước để liên kết Google.';
      } else if (res.status === 401 || code === 'INVALID_GOOGLE_TOKEN') {
        errorMsg = 'Phiên đăng nhập Google đã hết hạn hoặc không hợp lệ. Vui lòng thử lại.';
      } else if (!errorMsg) {
        errorMsg = 'Đăng nhập bằng Google không thành công.';
      }
      throw new Error(errorMsg);
    }

    const { accessToken, refreshToken, account } = resJson.data;
    const user = await persistAuthSession(accessToken, refreshToken, account);
    return { user, accessToken, refreshToken, account };
  },

  /**
   * Cấp mới Access Token bằng Refresh Token (Mobile transport)
   * Method: POST /api/auth/refresh
   * Body: { refreshToken }
   */
  refresh: singleFlight(async (): Promise<string> => {
    const refreshToken = await authStorage.getRefreshToken();
    if (!refreshToken) {
      if (await authStorage.clearAll(null)) notifySessionExpired();
      throw new Error('Phiên đăng nhập đã hết hạn.');
    }

    const baseUrl = getApiBaseUrl();
    const res = await safeFetch(`${baseUrl}/api/auth/refresh`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Client-Type': 'mobile',
      },
      body: JSON.stringify({ refreshToken }),
    });

    const resJson = await res.json().catch(() => null);

    if (!res.ok) {
      if ((res.status === 401 || res.status === 403) && await authStorage.clearAll(refreshToken)) {
        notifySessionExpired();
      }
      throw new Error(resJson?.message || 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.');
    }

    const { accessToken, refreshToken: newRefreshToken } = resJson?.data ?? {};
    if (!await authStorage.rotateTokens(refreshToken, accessToken, newRefreshToken)) {
      throw new Error('Phiên đăng nhập đã thay đổi.');
    }
    return accessToken;
  }),

  onSessionExpired(listener: () => void): () => void {
    sessionExpiredListeners.add(listener);
    return () => {
      sessionExpiredListeners.delete(listener);
    };
  },

  /**
   * Đăng xuất phiên làm việc hiện tại: xóa local storage ngay lập tức và thu hồi token ở nền.
   * Method: POST /api/auth/logout
   */
  async logout(): Promise<void> {
    const refreshToken = await authStorage.getRefreshToken();
    const baseUrl = getApiBaseUrl();
    await authStorage.clearAll();
    if (refreshToken) {
      void safeFetch(`${baseUrl}/api/auth/logout`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Client-Type': 'mobile',
        },
        body: JSON.stringify({ refreshToken }),
      }).catch(() => {
        // Bỏ qua lỗi network khi logout ở nền
      });
    }
  },

  /**
   * Fetch helper tự động kèm Bearer Token và tự động refresh nếu nhận 401
   */
  async authFetch(input: string, init?: RequestInit): Promise<Response> {
    return nativeAuthFetch(input, init, {
      baseUrl: getApiBaseUrl(), getAccessToken: () => authStorage.getAccessToken(),
      refresh: () => this.refresh(), fetch: safeFetch,
    });
  },
};
