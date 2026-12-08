declare const process: {
  env: Record<string, string | undefined>;
};

export const googleAuthConfig = {
  androidClientId: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID,
  iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
  webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
};

export const hasGoogleAuthConfig = Boolean(
  googleAuthConfig.androidClientId || googleAuthConfig.iosClientId || googleAuthConfig.webClientId
);

// expo-auth-session validates that a client ID exists while rendering its hook.
// The actual login button still blocks when the app has not been configured.
export const googleClientIdFallback = 'google-client-id-not-configured';

/** Build the Google reversed-client-ID redirect URI required on Android custom URI schemes. */
export function getAndroidGoogleRedirectUri(androidClientId?: string): string | undefined {
  const normalized = androidClientId?.trim();
  const suffix = '.apps.googleusercontent.com';
  if (!normalized || !normalized.endsWith(suffix)) {
    return undefined;
  }
  const prefix = normalized.slice(0, -suffix.length);
  return prefix ? `com.googleusercontent.apps.${prefix}:/oauth2redirect` : undefined;
}

export const googleAndroidRedirectUri = getAndroidGoogleRedirectUri(
  googleAuthConfig.androidClientId
);
