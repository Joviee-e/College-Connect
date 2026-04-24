import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth } from "firebase/auth";

const isUsableValue = (value: string | undefined) => {
  if (!value) return false
  if (value.trim() === "") return false
  if (value.startsWith("YOUR_")) return false
  return true
}

const apiKeyFromEnv = process.env.NEXT_PUBLIC_FIREBASE_API_KEY
const authDomainFromEnv = process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN
const projectIdFromEnv = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID
const storageBucketFromEnv = process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET
const databaseUrlFromEnv = process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL
const senderIdFromEnv = process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID
const appIdFromEnv = process.env.NEXT_PUBLIC_FIREBASE_APP_ID

// Avoid partial env mixing (project/authDomain from one project + apiKey from another).
const hasCompleteCoreEnv =
  isUsableValue(apiKeyFromEnv) &&
  isUsableValue(authDomainFromEnv) &&
  isUsableValue(projectIdFromEnv)

if (!hasCompleteCoreEnv) {
  throw new Error(
    "Missing required Firebase env vars: NEXT_PUBLIC_FIREBASE_API_KEY, NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN, NEXT_PUBLIC_FIREBASE_PROJECT_ID"
  )
}

const firebaseConfig = {
  apiKey: apiKeyFromEnv!.trim(),
  authDomain: authDomainFromEnv!.trim(),
  projectId: projectIdFromEnv!.trim(),
  storageBucket: isUsableValue(storageBucketFromEnv)
    ? storageBucketFromEnv!.trim()
    : undefined,
  databaseURL: isUsableValue(databaseUrlFromEnv)
    ? databaseUrlFromEnv!.trim()
    : undefined,
  messagingSenderId: isUsableValue(senderIdFromEnv)
    ? senderIdFromEnv!.trim()
    : undefined,
  appId: isUsableValue(appIdFromEnv) ? appIdFromEnv!.trim() : undefined,
};

// Initialize Firebase only once (important for Next.js)
const app = getApps().length === 0
  ? initializeApp(firebaseConfig)
  : getApp();

// Firebase services (auth only)
const auth = getAuth(app);

export { app, auth };
export default app;
