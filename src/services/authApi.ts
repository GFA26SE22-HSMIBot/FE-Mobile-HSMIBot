import { getApiBaseUrl } from './apiConfig';
import { authStorage } from './authStorage';
import { BackendAccount, MobileUserProfile } from '../types';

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

/**
 * Chuẩn hóa account trả về từ Backend thành model mà các màn hình mobile dùng.
 * Một số BE version có thể trả thêm role/member fields ngoài account contract;
 * các field này được đọc an toàn nhưng vẫn giữ fallback cho account cũ.
 */
export function accountToMobileUser(account: BackendAccount): MobileUserProfile {
  const raw = account as BackendAccount & Record<string, unknown>;
  const rawRole = String(raw.role ?? raw.accountRole ?? raw.memberRole ?? '').toLowerCase();
  const role = rawRole.includes('member') || rawRole.includes('family')
    ? 'member'
    : 'admin';

  return {
    id: `usr_${account.accountId}`,
    name: account.fullName || account.email,
    email: account.email,
    role,
    avatar: account.avatarUrl || DEFAULT_AVATAR,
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

async function safeFetch(url: string, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(url, init);
  } catch (err: any) {
    const raw = err?.message || String(err);
    if (
      raw.includes('ConnectException') ||
      raw.includes('Network request failed') ||
      raw.includes('Failed to connect') ||
      raw.includes('fetch failed')
    ) {
      throw new Error(
        `Không thể kết nối tới máy chủ Backend tại:\n${url}\n\nVui lòng kiểm tra:\n1. Backend đang chạy ở cổng 8080\n2. Điện thoại và máy tính kết nối chung mạng Wi-Fi\n3. Địa chỉ IP máy tính đã đúng (xem bằng ipconfig)`
      );
    }
    throw err;
  }
}

export const authApi = {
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

    if (accessToken) await authStorage.setAccessToken(accessToken);
    if (refreshToken) await authStorage.setRefreshToken(refreshToken);
    if (account) await authStorage.setBackendAccount(account);

    const user = accountToMobileUser(account);

    await authStorage.setUser(user);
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
        errorMsg = 'Google ID Token không hợp lệ hoặc đã hết hạn.';
      } else if (!errorMsg) {
        errorMsg = 'Đăng nhập bằng Google không thành công.';
      }
      throw new Error(errorMsg);
    }

    const { accessToken, refreshToken, account } = resJson.data;

    if (accessToken) await authStorage.setAccessToken(accessToken);
    if (refreshToken) await authStorage.setRefreshToken(refreshToken);
    if (account) await authStorage.setBackendAccount(account);

    const user = accountToMobileUser(account);

    await authStorage.setUser(user);
    return { user, accessToken, refreshToken, account };
  },

  /**
   * Cấp mới Access Token bằng Refresh Token (Mobile transport)
   * Method: POST /api/auth/refresh
   * Body: { refreshToken }
   */
  async refresh(): Promise<string> {
    const refreshToken = await authStorage.getRefreshToken();
    if (!refreshToken) {
      await authStorage.clearAll();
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
      await authStorage.clearAll();
      throw new Error(resJson?.message || 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.');
    }

    const { accessToken, refreshToken: newRefreshToken } = resJson.data;
    if (accessToken) await authStorage.setAccessToken(accessToken);
    if (newRefreshToken) await authStorage.setRefreshToken(newRefreshToken);

    return accessToken;
  },

  /**
   * Đăng xuất phiên làm việc hiện tại
   * Method: POST /api/auth/logout
   */
  async logout(): Promise<void> {
    try {
      const refreshToken = await authStorage.getRefreshToken();
      const baseUrl = getApiBaseUrl();
      if (refreshToken) {
        await safeFetch(`${baseUrl}/api/auth/logout`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Client-Type': 'mobile',
          },
          body: JSON.stringify({ refreshToken }),
        });
      }
    } catch {
      // Bỏ qua lỗi network khi logout
    } finally {
      await authStorage.clearAll();
    }
  },

  /**
   * Fetch helper tự động kèm Bearer Token và tự động refresh nếu nhận 401
   */
  async authFetch(input: string, init?: RequestInit): Promise<Response> {
    let token = await authStorage.getAccessToken();
    const baseUrl = getApiBaseUrl();
    const fullUrl = input.startsWith('http') ? input : `${baseUrl}${input.startsWith('/') ? '' : '/'}${input}`;

    const headers = new Headers(init?.headers || {});
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
    if (!headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    headers.set('X-Client-Type', 'mobile');

    let response = await safeFetch(fullUrl, {
      ...init,
      headers,
    });

    if (response.status === 401) {
      try {
        const newToken = await this.refresh();
        headers.set('Authorization', `Bearer ${newToken}`);
        response = await safeFetch(fullUrl, {
          ...init,
          headers,
        });
      } catch (err) {
        await authStorage.clearAll();
        throw err;
      }
    }

    return response;
  },
};
