// The logged-in user's token and basic details, kept on the phone between app launches.
//
//   import { getUser } from '../../api/session';
//   const user = await getUser();   // { id, email, phone, role, name } or null

import AsyncStorage from '@react-native-async-storage/async-storage';

const TOKEN_KEY = 'bloom.token';
const USER_KEY = 'bloom.user';

export async function saveSession({ access_token, user }) {
  await AsyncStorage.multiSet([
    [TOKEN_KEY, access_token],
    [USER_KEY, JSON.stringify(user)],
  ]);
}

export async function updateSessionUser(changes) {
  const user = await getUser();
  if (user) await AsyncStorage.setItem(USER_KEY, JSON.stringify({ ...user, ...changes }));
}

export async function getToken() {
  return AsyncStorage.getItem(TOKEN_KEY);
}

export async function getUser() {
  const raw = await AsyncStorage.getItem(USER_KEY);
  return raw ? JSON.parse(raw) : null;
}

export async function clearSession() {
  await AsyncStorage.multiRemove([TOKEN_KEY, USER_KEY]);
}

// Which screen each kind of account starts on.
export function homeRouteFor(role) {
  if (role === 'maker') return 'Dashboard';
  if (role === 'admin') return 'AdminWithdrawals';
  return 'UserDashboard';
}
