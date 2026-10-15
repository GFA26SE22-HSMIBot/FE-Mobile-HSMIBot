import { authApi } from './authApi';
import { authStorage } from './authStorage';
import { BackendAccount } from '../types';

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
      throw new Error(resJson?.message || 'Không thể lấy thông tin tài khoản.');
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
      if (updated.avatarUrl) current.avatar = updated.avatarUrl;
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
  async linkGoogle(data: LinkGoogleRequest): Promise<string> {
    const res = await authApi.authFetch('/api/accounts/me/identities/google', {
      method: 'POST',
      body: JSON.stringify(data),
    });

    const resJson = await res.json().catch(() => null);
    if (!res.ok) {
      const code = resJson?.code;
      let errorMsg = resJson?.message;
      if (code === 'INVALID_PASSWORD' || res.status === 400) {
        errorMsg = 'Mật khẩu hiện tại không chính xác.';
      } else if (code === 'GOOGLE_MISMATCH') {
        errorMsg = 'Email của tài khoản Google không trùng khớp với tài khoản hiện tại.';
      } else if (code === 'IDENTITY_CONFLICT') {
        errorMsg = 'Tài khoản Google này đã được liên kết với một tài khoản khác.';
      }
      throw new Error(errorMsg || 'Liên kết Google không thành công.');
    }

    return resJson?.data?.message || 'Đã liên kết tài khoản Google thành công.';
  },
};
