import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  runTransaction,
  serverTimestamp,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../firebase';
import { SaveManager } from './SaveManager';
import { SAVE_VERSION } from './data';
import type { SaveData } from './types';

export interface CloudAccountState {
  ready: boolean;
  user: User | null;
  syncing: boolean;
  lastSyncAt: number | null;
  syncError: string | null;
}

const LOCAL_CLOUD_TS_KEY = 'hamousa_local_save_updated_ms';
const LIVES_KEY = 'hamoosa_game_data';

// Per-user in-flight locks prevent concurrent signInWithPopup + onAuthStateChanged
// (or manual sync + periodic sync) from racing setDoc/updateDoc calls.
const profileSyncInFlight = new Map<string, Promise<void>>();
const saveSyncInFlight = new Map<string, Promise<number>>();
const pendingDisplayNames = new Map<string, string>();

function getLocalUpdatedMs(): number {
  try {
    const raw = window.localStorage.getItem(LOCAL_CLOUD_TS_KEY);
    const n = raw ? Number(raw) : 0;
    return Number.isFinite(n) ? n : 0;
  } catch {
    return 0;
  }
}

function setLocalUpdatedMs(ms: number) {
  try {
    window.localStorage.setItem(LOCAL_CLOUD_TS_KEY, String(Math.floor(ms)));
  } catch {
    // ignore
  }
}

function readLocalLives(): { lives: number; totalRecharge: number } {
  try {
    const raw = window.localStorage.getItem(LIVES_KEY);
    if (!raw) return { lives: 4, totalRecharge: 0 };
    const parsed = JSON.parse(raw) as { lives?: number; totalRecharge?: number };
    return {
      lives: Math.max(0, Math.min(999, Math.floor(Number(parsed.lives ?? 4)))),
      totalRecharge: Math.max(0, Math.min(99999, Math.floor(Number(parsed.totalRecharge ?? 0)))),
    };
  } catch {
    return { lives: 4, totalRecharge: 0 };
  }
}

function writeLocalLives(lives: number, totalRecharge: number) {
  try {
    window.localStorage.setItem(
      LIVES_KEY,
      JSON.stringify({
        lives: Math.max(0, Math.min(999, Math.floor(lives))),
        totalRecharge: Math.max(0, Math.min(99999, Math.floor(totalRecharge))),
      })
    );
  } catch {
    // ignore
  }
}

/**
 * Strips oversized arrays and converts nested structures safely for Firestore (<1MB cap).
 */
function sanitizeSaveForCloud(save: SaveData): Record<string, unknown> {
  const cloned = JSON.parse(JSON.stringify(save)) as SaveData;
  if (Array.isArray(cloned.exploredCells) && cloned.exploredCells.length > 1200) {
    cloned.exploredCells = cloned.exploredCells.slice(-1200);
  }
  if (Array.isArray(cloned.customFormation) && cloned.customFormation.length > 64) {
    cloned.customFormation = cloned.customFormation.slice(0, 64);
  }
  return cloned as unknown as Record<string, unknown>;
}

/**
 * Deterministically maps a player name (Arabic or Latin) to a valid synthetic
 * Firebase Auth email via SHA-256 without storing passwords anywhere locally.
 */
async function playerNameToSyntheticEmail(name: string): Promise<string> {
  const normalized = name.trim().toLowerCase().replace(/\s+/g, ' ');
  const enc = new TextEncoder().encode(`hamousa-user:${normalized}`);
  if (window.crypto?.subtle) {
    const digest = await window.crypto.subtle.digest('SHA-256', enc);
    const hex = Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
      .slice(0, 24);
    return `u_${hex}@hamousa-kingdom.app`;
  }
  // Safe fallback hash for non-HTTPS contexts
  let h1 = 0x811c9dc5;
  let h2 = 0x12345678;
  for (let i = 0; i < normalized.length; i++) {
    const c = normalized.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b) >>> 0;
  }
  return `u_${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}@hamousa-kingdom.app`;
}

export class CloudSync {
  static subscribeAuth(cb: (user: User | null) => void): () => void {
    return onAuthStateChanged(auth, cb);
  }

  static async registerWithNameAndCode(playerName: string, secretCode: string): Promise<User> {
    const cleanName = playerName.trim().slice(0, 24);
    if (cleanName.length < 3) {
      throw new Error('auth/invalid-player-name');
    }
    if (secretCode.length < 6) {
      throw new Error('auth/weak-password');
    }
    const syntheticEmail = await playerNameToSyntheticEmail(cleanName);
    const cred = await createUserWithEmailAndPassword(auth, syntheticEmail, secretCode);
    pendingDisplayNames.set(cred.user.uid, cleanName);
    await updateProfile(cred.user, { displayName: cleanName });
    await CloudSync.upsertUserProfile(cred.user, cleanName);
    return cred.user;
  }

  static async loginWithNameAndCode(playerName: string, secretCode: string): Promise<User> {
    const cleanName = playerName.trim().slice(0, 24);
    if (cleanName.length < 3) {
      throw new Error('auth/invalid-player-name');
    }
    if (secretCode.length < 6) {
      throw new Error('auth/weak-password');
    }
    const syntheticEmail = await playerNameToSyntheticEmail(cleanName);
    const cred = await signInWithEmailAndPassword(auth, syntheticEmail, secretCode);
    pendingDisplayNames.set(cred.user.uid, cred.user.displayName || cleanName);
    if (!cred.user.displayName) {
      await updateProfile(cred.user, { displayName: cleanName });
    }
    await CloudSync.upsertUserProfile(cred.user, cred.user.displayName || cleanName);
    return cred.user;
  }

  static async signInWithGoogle(): Promise<User> {
    const cred = await signInWithPopup(auth, googleProvider);
    // Do NOT race onAuthStateChanged — share the single atomic transaction promise.
    await CloudSync.upsertUserProfile(cred.user);
    return cred.user;
  }

  static async signOutAccount(): Promise<void> {
    await signOut(auth);
  }

  static upsertUserProfile(user: User, preferredDisplayName?: string): Promise<void> {
    const uid = user.uid;
    if (preferredDisplayName) {
      pendingDisplayNames.set(uid, preferredDisplayName.slice(0, 80));
    }

    const existing = profileSyncInFlight.get(uid);
    if (existing) {
      return existing;
    }

    const task = (async () => {
      const path = `users/${uid}`;
      const ref = doc(db, 'users', uid);
      const displayName = (
        pendingDisplayNames.get(uid) ||
        preferredDisplayName ||
        user.displayName ||
        'Hamousa Player'
      ).slice(0, 80);
      const email = (user.email || '').slice(0, 160);
      const photoURL = (user.photoURL || '').slice(0, 500);

      try {
        await runTransaction(db, async (tx) => {
          const snap = await tx.get(ref);
          if (snap.exists()) {
            const updatePayload: Record<string, unknown> = {
              displayName,
              email,
              updatedAt: serverTimestamp(),
            };
            if (photoURL) {
              updatePayload.photoURL = photoURL;
            }
            tx.update(ref, updatePayload);
          } else {
            const createPayload: Record<string, unknown> = {
              ownerId: uid,
              displayName,
              email,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            };
            if (photoURL) {
              createPayload.photoURL = photoURL;
            }
            tx.set(ref, createPayload);
          }
        });
        pendingDisplayNames.delete(uid);
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, path);
      }
    })().finally(() => {
      profileSyncInFlight.delete(uid);
    });

    profileSyncInFlight.set(uid, task);
    return task;
  }

  /**
   * Loads cloud save and merges with localStorage.
   * Returns true if local storage was updated from a newer cloud snapshot.
   */
  static async pullAndMerge(user: User): Promise<{
    loadedFromCloud: boolean;
    pushedToCloud: boolean;
    lives: number;
    totalRecharge: number;
  }> {
    const path = `users/${user.uid}/saves/main`;
    const ref = doc(db, 'users', user.uid, 'saves', 'main');
    const localSave = SaveManager.load();
    const localLives = readLocalLives();
    const localTs = getLocalUpdatedMs();

    let cloudSnap;
    try {
      cloudSnap = await getDoc(ref);
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }

    if (cloudSnap.exists()) {
      const cloud = cloudSnap.data();
      const cloudTs = Number(cloud.clientUpdatedAt ?? 0);
      const cloudProgressScore =
        Number(cloud.lifetimeKills ?? 0) * 10 + Number(cloud.lifetimeCaptures ?? 0) * 100;
      const localProgressScore =
        localSave.lifetimeKills * 10 + localSave.lifetimeCaptures * 100;

      // Prefer cloud if cloud is newer OR has strictly more account progress
      if (cloudTs > localTs || (cloudProgressScore > localProgressScore && localTs === 0)) {
        const mergedRaw = cloud.data as Partial<SaveData> | undefined;
        if (mergedRaw && typeof mergedRaw === 'object') {
          window.localStorage.setItem(
            'hamousa_king_fighter_save_v5',
            JSON.stringify(mergedRaw)
          );
          const sanitized = SaveManager.load();
          SaveManager.save(sanitized);
        }
        const cLives = Math.max(0, Math.min(999, Math.floor(Number(cloud.lives ?? localLives.lives))));
        const cRech = Math.max(
          0,
          Math.min(99999, Math.floor(Number(cloud.totalRecharge ?? localLives.totalRecharge)))
        );
        writeLocalLives(cLives, cRech);
        setLocalUpdatedMs(cloudTs || Date.now());
        return {
          loadedFromCloud: true,
          pushedToCloud: false,
          lives: cLives,
          totalRecharge: cRech,
        };
      }
    }

    // Otherwise push local save up to cloud!
    await CloudSync.pushSave(user, localSave, localLives.lives, localLives.totalRecharge);
    return {
      loadedFromCloud: false,
      pushedToCloud: true,
      lives: localLives.lives,
      totalRecharge: localLives.totalRecharge,
    };
  }

  static pushSave(
    user: User,
    save: SaveData = SaveManager.load(),
    lives?: number,
    totalRecharge?: number
  ): Promise<number> {
    const uid = user.uid;
    const existing = saveSyncInFlight.get(uid);
    if (existing) {
      return existing;
    }

    const task = (async () => {
      const path = `users/${uid}/saves/main`;
      const ref = doc(db, 'users', uid, 'saves', 'main');
      const nowMs = Date.now();
      const lv = readLocalLives();
      const finalLives = Math.max(0, Math.min(999, Math.floor(lives ?? lv.lives)));
      const finalRech = Math.max(0, Math.min(99999, Math.floor(totalRecharge ?? lv.totalRecharge)));

      const payloadFields = {
        saveVersion: Math.max(1, Math.min(100, Math.floor(Number(SAVE_VERSION) || 1))),
        clientUpdatedAt: Math.max(0, Math.floor(nowMs)),
        coins: Math.max(0, Math.min(99999999, Number(save.coins) || 0)),
        wood: Math.max(0, Math.min(99999999, Number(save.wood) || 0)),
        stone: Math.max(0, Math.min(99999999, Number(save.stone) || 0)),
        gems: Math.max(0, Math.min(9999999, Number(save.gems) || 0)),
        playerLevel: Math.max(1, Math.min(999, Math.floor(Number(save.playerLevel) || 1))),
        lives: finalLives,
        totalRecharge: finalRech,
        lifetimeKills: Math.max(0, Math.min(99999999, Math.floor(Number(save.lifetimeKills) || 0))),
        lifetimeCaptures: Math.max(0, Math.min(99999, Math.floor(Number(save.lifetimeCaptures) || 0))),
        data: sanitizeSaveForCloud(save),
        updatedAt: serverTimestamp(),
      };

      try {
        await runTransaction(db, async (tx) => {
          const existingSnap = await tx.get(ref);
          if (existingSnap.exists()) {
            tx.update(ref, payloadFields);
          } else {
            tx.set(ref, {
              ownerId: uid,
              ...payloadFields,
              createdAt: serverTimestamp(),
            });
          }
        });
        setLocalUpdatedMs(nowMs);
        return nowMs;
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, path);
      }
    })().finally(() => {
      saveSyncInFlight.delete(uid);
    });

    saveSyncInFlight.set(uid, task);
    return task;
  }
}
