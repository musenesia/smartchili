import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User as FirebaseUser,
} from "firebase/auth";
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Unsubscribe,
} from "firebase/firestore";
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from "../services/firebase";
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  DEV_DEMO_ACCOUNTS,
  hasPermission,
} from "../services/rbac";
import type { AppUserProfile, PermissionKey, UserRole } from "../types";

export interface ManagedUserRow {
  uid: string;
  displayName: string;
  email: string;
  role: UserRole;
  regionNote?: string;
}

interface AuthContextValue {
  user: AppUserProfile | null;
  authLoading: boolean;
  authError: string | null;
  isDevDemoEnabled: boolean;
  isBootstrappedAdmin: boolean;
  managedUsers: ManagedUserRow[];
  signInWithGoogle: () => Promise<void>;
  signInDemoAccount: (demoId: string) => void;
  signOut: () => Promise<void>;
  can: (permission: PermissionKey) => boolean;
  updateUserRole: (targetUid: string, nextRole: UserRole) => Promise<void>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function sanitizeDisplayName(raw: string | null | undefined, email: string): string {
  const candidate = (raw || email.split("@")[0] || "Petani SmartChili").trim();
  return candidate.slice(0, 80) || "Petani SmartChili";
}

function parseRole(raw: unknown): UserRole {
  if (raw === "admin" || raw === "agronomist" || raw === "farmer" || raw === "viewer") {
    return raw;
  }
  return "farmer";
}

const DEV_DEMO_STORAGE_KEY = "smartchili_dev_demo_id";

function detectDevDemoEnabled(): boolean {
  if (import.meta.env.DEV) return true;
  if (import.meta.env.VITE_ENABLE_DEMO_ACCOUNTS === "true") return true;
  if (typeof window !== "undefined") {
    const host = window.location.hostname;
    return (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host.startsWith("ais-dev-") ||
      host.endsWith(".railway.app")
    );
  }
  return false;
}

function formatGoogleAuthError(err: unknown): string {
  const code =
    typeof err === "object" && err !== null && "code" in err
      ? String((err as { code?: unknown }).code)
      : "";
  if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") {
    return "Google sign-in popup was closed before completing. Please try again or use a dev demo account below.";
  }
  if (code === "auth/popup-blocked") {
    return "Browser blocked the Google sign-in popup. Please allow popups for this site and retry.";
  }
  if (code === "auth/unauthorized-domain") {
    return "This domain is not authorized in Firebase Auth settings. Use the AI Studio dev/shared URL or a dev demo account.";
  }
  if (code === "auth/network-request-failed") {
    return "Network unavailable for Google sign-in. Switch to a dev demo account for offline testing.";
  }
  return err instanceof Error ? err.message : "Unable to sign in with Google.";
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const isDevDemoEnabled = detectDevDemoEnabled();

  const [firebaseProfile, setFirebaseProfile] = useState<AppUserProfile | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [demoProfile, setDemoProfile] = useState<AppUserProfile | null>(() => {
    if (!detectDevDemoEnabled() || typeof window === "undefined") return null;
    try {
      const savedId = window.sessionStorage.getItem(DEV_DEMO_STORAGE_KEY);
      if (!savedId) return null;
      const found = DEV_DEMO_ACCOUNTS.find((d) => d.id === savedId);
      return found ? { ...found.profile } : null;
    } catch {
      return null;
    }
  });
  const [demoUsers, setDemoUsers] = useState<ManagedUserRow[]>(() =>
    DEV_DEMO_ACCOUNTS.map((item) => ({
      uid: item.profile.uid,
      displayName: item.profile.displayName,
      email: item.profile.email,
      role: item.profile.role,
      regionNote: item.profile.regionNote,
    }))
  );
  const [firestoreUsers, setFirestoreUsers] = useState<ManagedUserRow[]>([]);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    let profileUnsub: Unsubscribe | null = null;
    let usersListUnsub: Unsubscribe | null = null;

    const authUnsub = onAuthStateChanged(auth, async (fbUser) => {
      if (profileUnsub) {
        profileUnsub();
        profileUnsub = null;
      }
      if (usersListUnsub) {
        usersListUnsub();
        usersListUnsub = null;
      }

      setFirebaseUser(fbUser);

      if (!fbUser) {
        setFirebaseProfile(null);
        setFirestoreUsers([]);
        setAuthLoading(false);
        return;
      }

      const uid = fbUser.uid;
      const email = fbUser.email || "";
      const isBootstrapAdmin =
        fbUser.emailVerified && email === BOOTSTRAPPED_ADMIN_EMAIL;
      const userDocPath = `users/${uid}`;
      const userDocRef = doc(db, "users", uid);

      try {
        const snap = await getDoc(userDocRef);
        if (!snap.exists()) {
          const initialRole: UserRole = isBootstrapAdmin ? "admin" : "farmer";
          await setDoc(userDocRef, {
            uid,
            displayName: sanitizeDisplayName(fbUser.displayName, email),
            email: email.slice(0, 160),
            role: initialRole,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.WRITE, userDocPath);
        } catch (formattedErr) {
          setAuthError(
            formattedErr instanceof Error
              ? formattedErr.message
              : "Failed to initialize user profile."
          );
          setAuthLoading(false);
          return;
        }
      }

      profileUnsub = onSnapshot(
        userDocRef,
        (docSnap) => {
          if (docSnap.exists()) {
            const data = docSnap.data();
            const role = isBootstrapAdmin ? "admin" : parseRole(data.role);
            setFirebaseProfile({
              uid,
              displayName: String(
                data.displayName || sanitizeDisplayName(fbUser.displayName, email)
              ),
              email: String(data.email || email),
              role,
              authSource: "firebase",
              regionNote:
                typeof data.regionNote === "string" ? data.regionNote : undefined,
            });
            setDemoProfile(null);
            try {
              window.sessionStorage.removeItem(DEV_DEMO_STORAGE_KEY);
            } catch {
              // Ignore storage restrictions
            }
          }
          setAuthLoading(false);
        },
        (err) => {
          handleFirestoreError(err, OperationType.GET, userDocPath);
        }
      );

      if (isBootstrapAdmin) {
        usersListUnsub = onSnapshot(
          collection(db, "users"),
          (colSnap) => {
            const rows: ManagedUserRow[] = colSnap.docs.map((d) => {
              const data = d.data();
              return {
                uid: d.id,
                displayName: String(data.displayName || "User"),
                email: String(data.email || ""),
                role: parseRole(data.role),
                regionNote:
                  typeof data.regionNote === "string" ? data.regionNote : undefined,
              };
            });
            setFirestoreUsers(rows);
          },
          (err) => {
            handleFirestoreError(err, OperationType.LIST, "users");
          }
        );
      }
    });

    return () => {
      authUnsub();
      if (profileUnsub) profileUnsub();
      if (usersListUnsub) usersListUnsub();
    };
  }, []);

  const activeUser = firebaseProfile ?? demoProfile;
  const isBootstrappedAdmin = Boolean(
    firebaseUser?.emailVerified &&
    firebaseUser?.email === BOOTSTRAPPED_ADMIN_EMAIL
  );

  const signInWithGoogle = async () => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
      setDemoProfile(null);
      try {
        window.sessionStorage.removeItem(DEV_DEMO_STORAGE_KEY);
      } catch {
        // Ignore storage restrictions
      }
    } catch (err) {
      setAuthError(formatGoogleAuthError(err));
      setAuthLoading(false);
    }
  };

  const signInDemoAccount = (demoId: string) => {
    if (!isDevDemoEnabled) return;
    const found = DEV_DEMO_ACCOUNTS.find((d) => d.id === demoId);
    if (!found) return;
    const matchedDemoState = demoUsers.find((u) => u.uid === found.profile.uid);
    setAuthError(null);
    setFirebaseProfile(null);
    if (auth.currentUser) {
      void firebaseSignOut(auth);
    }
    try {
      window.sessionStorage.setItem(DEV_DEMO_STORAGE_KEY, found.id);
    } catch {
      // Ignore storage restrictions
    }
    setDemoProfile({
      ...found.profile,
      role: matchedDemoState ? matchedDemoState.role : found.profile.role,
    });
  };

  const signOut = async () => {
    setAuthError(null);
    setDemoProfile(null);
    try {
      window.sessionStorage.removeItem(DEV_DEMO_STORAGE_KEY);
    } catch {
      // Ignore storage restrictions
    }
    if (auth.currentUser) {
      await firebaseSignOut(auth);
    }
  };

  const can = (permission: PermissionKey) => hasPermission(activeUser, permission);

  const updateUserRole = async (targetUid: string, nextRole: UserRole) => {
    if (!activeUser || !hasPermission(activeUser, "rbac:manage_roles")) {
      throw new Error("Insufficient permissions to update user roles.");
    }

    if (activeUser.authSource === "demo" && isDevDemoEnabled) {
      setDemoUsers((prev) =>
        prev.map((u) => (u.uid === targetUid ? { ...u, role: nextRole } : u))
      );
      if (demoProfile && demoProfile.uid === targetUid) {
        setDemoProfile({ ...demoProfile, role: nextRole });
      }
      return;
    }

    const path = `users/${targetUid}`;
    try {
      await updateDoc(doc(db, "users", targetUid), {
        role: nextRole,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const managedUsers: ManagedUserRow[] =
    activeUser?.authSource === "firebase"
      ? firestoreUsers.length > 0
        ? firestoreUsers
        : firebaseProfile
          ? [
            {
              uid: firebaseProfile.uid,
              displayName: firebaseProfile.displayName,
              email: firebaseProfile.email,
              role: firebaseProfile.role,
              regionNote: firebaseProfile.regionNote,
            },
          ]
          : []
      : demoUsers;

  return (
    <AuthContext.Provider
      value={{
        user: activeUser,
        authLoading,
        authError,
        isDevDemoEnabled,
        isBootstrappedAdmin,
        managedUsers,
        signInWithGoogle,
        signInDemoAccount,
        signOut,
        can,
        updateUserRole,
        clearAuthError: () => setAuthError(null),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
