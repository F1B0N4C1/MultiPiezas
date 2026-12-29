import { initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';

export interface FirebaseAppletConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId: string;
  firestoreDatabaseId?: string;
}

const configModules = import.meta.glob<{ default: FirebaseAppletConfig }>(
  '../../firebase-applet-config.json',
  { eager: true }
);

const rawConfig = Object.values(configModules)[0]?.default ?? null;

function isValidFirebaseConfig(cfg: FirebaseAppletConfig | null): cfg is FirebaseAppletConfig {
  return Boolean(cfg && cfg.apiKey && cfg.projectId && cfg.appId && cfg.authDomain);
}

export const firebaseConfig: FirebaseAppletConfig | null = isValidFirebaseConfig(rawConfig)
  ? rawConfig
  : null;

export const isFirebaseConfigured = firebaseConfig !== null;

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;

if (firebaseConfig) {
  app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  db =
    firebaseConfig.firestoreDatabaseId && firebaseConfig.firestoreDatabaseId !== '(default)'
      ? getFirestore(app, firebaseConfig.firestoreDatabaseId)
      : getFirestore(app);
}

export { app, auth, db };
