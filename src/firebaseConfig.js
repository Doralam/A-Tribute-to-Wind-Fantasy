/**
 * src/firebaseConfig.js
 * 直接從 Vite / Vercel 環境變數讀取 Firebase Realtime Database 設定
 */

const hasViteEnv = typeof import.meta !== 'undefined' && typeof import.meta.env !== 'undefined';

export const firebaseConfig = {
  apiKey: (hasViteEnv ? import.meta.env.VITE_FIREBASE_API_KEY : '') || '',
  authDomain: (hasViteEnv ? import.meta.env.VITE_FIREBASE_AUTH_DOMAIN : '') || '',
  databaseURL: (hasViteEnv ? import.meta.env.VITE_FIREBASE_DATABASE_URL : '') || '',
  projectId: (hasViteEnv ? import.meta.env.VITE_FIREBASE_PROJECT_ID : '') || '',
  storageBucket: (hasViteEnv ? import.meta.env.VITE_FIREBASE_STORAGE_BUCKET : '') || '',
  messagingSenderId: (hasViteEnv ? import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID : '') || '',
  appId: (hasViteEnv ? import.meta.env.VITE_FIREBASE_APP_ID : '') || '',
};

/**
 * 判斷是否已填入真實的 Firebase API Key 與 Realtime Database URL
 */
export function isFirebaseConfigured() {
  const { apiKey, databaseURL } = firebaseConfig;
  if (!apiKey || !databaseURL) return false;
  if (apiKey.includes('YOUR_') || databaseURL.includes('YOUR_')) return false;
  return databaseURL.startsWith('https://');
}
