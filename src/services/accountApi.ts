import { authApi } from './authApi';
import { getApiBaseUrl } from './apiConfig';
import { authStorage } from './authStorage';
import { BackendAccount } from '../types';

export function resolveMobileAvatarUrl(avatarUrl?: string | null): string | null {
  if (!avatarUrl) return null;
  const trimmed = avatarUrl.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/api/')) {
    const base = getApiBaseUrl().replace(/\/+$/, '');
    return `${base}${trimmed}`;
  }
  return trimmed;
}

export interface UpdateProfileRequest {
  fullName?: string;
  phone?: string | null;
  avatarUrl?: string | null;
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

export interface LinkGoogleRequest {
  idToken: string;
  currentPassword: string;
}

export class GoogleLinkError extends Error {
  constructor(public readonly code: string) {
    super('Could not link Google account');
    this.name = 'GoogleLinkError';
  }
}

export const accountApi = {
  /**
   * Lấy thông tin tài khoản hiện tại từ Backend qua JWT
   * Method: GET /api/accounts/me
   */
  async getMe(): Promise<BackendAccount> {
    const res = await authApi.authFetch('/api/accounts/me', {
      method: 'GET',
    });

    const resJson = await res.json().catch(() => null);
    if (!res.ok) {
      const err = new Error(
        resJson?.message || 'Không thể lấy thông tin tài khoản.'
      ) as Error & { status?: number };
      err.status = res.status;
      throw err;
    }

    const account = resJson.data as BackendAccount;
    await authStorage.setBackendAccount(account);
    return account;
  },

  /**
   * Cập nhật thông tin cá nhân (fullName, phone, avatarUrl)
   * Method: PUT /api/accounts/me
   */
  async updateProfile(data: UpdateProfileRequest): Promise<BackendAccount> {
    const res = await authApi.authFetch('/api/accounts/me', {
      method: 'PUT',
      body: JSON.stringify(data),
    });

    const resJson = await res.json().catch(() => null);
    if (!res.ok) {
      throw new Error(resJson?.message || 'Cập nhật thông tin thất bại.');
    }

    const updated = resJson.data as BackendAccount;
    await authStorage.setBackendAccount(updated);

    // Cập nhật lại user profile trong storage
    const current = await authStorage.getUser();
    if (current) {
      current.name = updated.fullName;
      current.phone = updated.phone || '';
      const resolved = resolveMobileAvatarUrl(updated.avatarUrl);
      if (resolved) current.avatar = resolved;
      await authStorage.setUser(current);
    }

    return updated;
  },

  /**
   * Tải ảnh đại diện trực tiếp từ điện thoại lên Backend
   * Method: POST /api/accounts/me/avatar
   */
  async uploadAvatar(asset: { uri: string; name?: string; type?: string }): Promise<BackendAccount> {
    const formData = new FormData();
    const filename = asset.name || 'avatar.jpg';
    const mimeType = asset.type || (/\.png$/i.test(filename) ? 'image/png' : 'image/jpeg');
    formData.append('file', {
      uri: asset.uri,
      name: filename,
      type: mimeType,
    } as unknown as Blob);

    const res = await authApi.authFetch('/api/accounts/me/avatar', {
      method: 'POST',
      body: formData,
    });

    const resJson = await res.json().catch(() => null);
    if (!res.ok) {
      let errorMsg = resJson?.message;
      if (res.status === 413 || resJson?.code === 'FILE_TOO_LARGE') {
        errorMsg = 'Ảnh quá lớn. Vui lòng chọn ảnh tối đa 5 MB.';
      } else if (res.status === 415 || resJson?.code === 'UNSUPPORTED_IMAGE_TYPE') {
        errorMsg = 'Chỉ hỗ trợ ảnh JPG hoặc PNG.';
      }
      throw new Error(errorMsg || 'Không thể tải ảnh đại diện lên.');
    }

    const updated = resJson.data as BackendAccount;
    await authStorage.setBackendAccount(updated);

    const current = await authStorage.getUser();
    if (current) {
      const resolved = resolveMobileAvatarUrl(updated.avatarUrl);
      if (resolved) current.avatar = resolved;
      await authStorage.setUser(current);
    }

    return updated;
  },

  /**
   * Tải ảnh đại diện dạng Data URL / Base64 từ bộ chọn ảnh điện thoại
   * Method: POST /api/accounts/me/avatar (application/json)
   */
  async uploadAvatarBase64(dataUrl: string): Promise<BackendAccount> {
    const res = await authApi.authFetch('/api/accounts/me/avatar', {
      method: 'POST',
      body: JSON.stringify({ dataUrl }),
    });

    const resJson = await res.json().catch(() => null);
    if (!res.ok) {
      let errorMsg = resJson?.message;
      if (res.status === 413 || resJson?.code === 'FILE_TOO_LARGE') {
        errorMsg = 'Ảnh quá lớn. Vui lòng chọn ảnh tối đa 5 MB.';
      } else if (res.status === 415 || resJson?.code === 'UNSUPPORTED_IMAGE_TYPE') {
        errorMsg = 'Chỉ hỗ trợ ảnh JPG hoặc PNG.';
      }
      throw new Error(errorMsg || 'Không thể tải ảnh đại diện lên.');
    }

    const updated = resJson.data as BackendAccount;
    await authStorage.setBackendAccount(updated);

    const current = await authStorage.getUser();
    if (current) {
      const resolved = resolveMobileAvatarUrl(updated.avatarUrl);
      if (resolved) current.avatar = resolved;
      await authStorage.setUser(current);
    }

    return updated;
  },

  /**
   * Đổi mật khẩu tài khoản
   * Method: PUT /api/accounts/me/password
   * Gửi currentPassword và newPassword. Thu hồi mọi refresh token.
   */
  async changePassword(data: ChangePasswordRequest): Promise<string> {
    const res = await authApi.authFetch('/api/accounts/me/password', {
      method: 'PUT',
      body: JSON.stringify(data),
    });

    const resJson = await res.json().catch(() => null);
    if (!res.ok) {
      const code = resJson?.code;
      let errorMsg = resJson?.message;
      if (code === 'INVALID_PASSWORD' || res.status === 400) {
        errorMsg = 'Mật khẩu hiện tại không chính xác.';
      } else if (code === 'PASSWORD_NOT_SET') {
        errorMsg = 'Tài khoản chưa có mật khẩu (đăng nhập bằng Google).';
      }
      throw new Error(errorMsg || 'Đổi mật khẩu không thành công.');
    }

    return resJson?.data?.message || 'Đổi mật khẩu thành công. Vui lòng đăng nhập lại.';
  },

  /**
   * Liên kết Google ID với tài khoản hiện tại
   * Method: POST /api/accounts/me/identities/google
   */
  async linkGoogle(data: LinkGoogleRequest): Promise<void> {
    const res = await authApi.authFetch('/api/accounts/me/identities/google', {
      method: 'POST',
      body: JSON.stringify(data),
    });

    if (!res.ok) {
      const resJson = await res.json().catch(() => null);
      throw new GoogleLinkError(resJson?.code ?? '');
    }
  },
};
