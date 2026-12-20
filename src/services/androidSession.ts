import type * as SecureStore from 'expo-secure-store';
import type AsyncStorage from '@react-native-async-storage/async-storage';

export const ACCESS_TOKEN_KEY = 'hsmibot_mobile_access_token';
export const REFRESH_TOKEN_KEY = 'hsmibot_mobile_refresh_token';
const SESSION_KEY = 'hsmibot_mobile_session';
const OPTIONS = { keychainService: 'hsmibot.mobile.auth.v2' };

type Tokens = { access: string | null; refresh: string | null };
type Secure = Pick<typeof SecureStore, 'getItemAsync' | 'setItemAsync' | 'deleteItemAsync'>;
type Legacy = Pick<typeof AsyncStorage, 'getItem' | 'multiRemove'>;

// Called inside authStorage's queue. Keep the pair in one encrypted entry so a
// failed write cannot leave credentials from two different sign-ins.
export function createAndroidSession(secure: Secure, legacy: Legacy) {
  let temporary: Tokens | null = null;

  async function removeStoredTokens(includeCurrent: boolean) {
    // Finish every deletion before allowing the next queued sign-in to write.
    const results = await Promise.allSettled([
      legacy.multiRemove([ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY]),
      secure.deleteItemAsync(ACCESS_TOKEN_KEY),
      secure.deleteItemAsync(REFRESH_TOKEN_KEY),
      ...(includeCurrent ? [secure.deleteItemAsync(SESSION_KEY, OPTIONS)] : []),
    ]);
    const failure = results.find(result => result.status === 'rejected');
    if (failure) throw failure.reason;
  }

  async function save(tokens: Tokens) {
    const value = JSON.stringify(tokens);
    try {
      await secure.setItemAsync(SESSION_KEY, value, OPTIONS);
      if (await secure.getItemAsync(SESSION_KEY, OPTIONS) === value) {
        temporary = null;
        return;
      }
    } catch {
      // Some Android devices reject even a new key. Never persist plaintext.
    }
    // Remove any previous session before switching to process-only storage.
    try {
      await secure.deleteItemAsync(SESSION_KEY, OPTIONS);
    } catch {
      // Broken Android keystores can reject delete too; fall back to memory only.
    }
    temporary = tokens;
  }

  async function read(): Promise<Tokens> {
    if (temporary) return temporary;
    const value = await secure.getItemAsync(SESSION_KEY, OPTIONS);
    if (value !== null) {
      try {
        const tokens = JSON.parse(value);
        return {
          access: typeof tokens?.access === 'string' ? tokens.access : null,
          refresh: typeof tokens?.refresh === 'string' ? tokens.refresh : null,
        };
      } catch {
        try {
          await secure.deleteItemAsync(SESSION_KEY, OPTIONS);
        } catch {
          // Ignore delete failure on corrupted entry.
        }
        return { access: null, refresh: null };
      }
    }

    let access = await secure.getItemAsync(ACCESS_TOKEN_KEY);
    let refresh = await secure.getItemAsync(REFRESH_TOKEN_KEY);
    if (!access && !refresh) {
      access = await legacy.getItem(ACCESS_TOKEN_KEY);
      refresh = await legacy.getItem(REFRESH_TOKEN_KEY);
    }
    const tokens = { access, refresh };
    if (access || refresh) {
      await save(tokens);
      await removeStoredTokens(false);
    }
    return tokens;
  }

  return {
    read,
    isTemporary: () => temporary !== null,
    async signIn(access: string, refresh?: string) {
      await removeStoredTokens(false);
      await save({ access, refresh: refresh || null });
    },
    async rotate(expected: string, access: string, refresh?: string) {
      if (!access || (await read()).refresh !== expected) return false;
      await save({ access, refresh: refresh || expected });
      return true;
    },
    async clear() {
      temporary = null;
      await removeStoredTokens(true);
    },
  };
}
