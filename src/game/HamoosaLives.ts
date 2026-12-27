import { AttemptsClient } from './AttemptsClient';

const MAX_STARTING_LIVES = 4;
const STORAGE_KEY = 'hamoosa_game_data';

export interface HamoosaLivesCache {
  lives: number;
  totalRecharge: number;
}

export interface LoseLifeResult {
  success: boolean;
  lives: number;
  gameOver: boolean;
  message?: string;
}

export interface RechargeResult {
  success: boolean;
  lives: number;
  added?: number;
  totalRecharge: number;
  message: string;
  staticMode?: boolean;
}

function loadCache(): HamoosaLivesCache {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { lives: MAX_STARTING_LIVES, totalRecharge: 0 };
    const parsed = JSON.parse(raw) as Partial<HamoosaLivesCache>;
    return {
      lives: typeof parsed.lives === 'number' && Number.isFinite(parsed.lives) ? Math.max(0, Math.floor(parsed.lives)) : MAX_STARTING_LIVES,
      totalRecharge:
        typeof parsed.totalRecharge === 'number' && Number.isFinite(parsed.totalRecharge)
          ? Math.max(0, Math.floor(parsed.totalRecharge))
          : 0,
    };
  } catch {
    return { lives: MAX_STARTING_LIVES, totalRecharge: 0 };
  }
}

function saveCache(data: HamoosaLivesCache): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * HamoosaLives — Works both with the optional Express `/api/attempts` backend
 * and as a 100% free static browser website using `localStorage` (`hamoosa_game_data`).
 * Never stores any secret recharge codes on the client.
 */
export const HamoosaLives = (() => {
  let data: HamoosaLivesCache = loadCache();
  let staticMode = false;

  function getLives(): number {
    return data.lives;
  }

  function getTotalRecharge(): number {
    return data.totalRecharge;
  }

  function isStaticMode(): boolean {
    return staticMode;
  }

  async function sync(): Promise<{
    lives: number;
    maxBaseAttempts: number;
    totalRecharge: number;
    staticMode: boolean;
  }> {
    const res = await AttemptsClient.fetch();
    if (res) {
      staticMode = false;
      data = {
        lives: res.attempts,
        totalRecharge: res.totalRecharges,
      };
      saveCache(data);
      return {
        lives: res.attempts,
        maxBaseAttempts: res.maxBaseAttempts,
        totalRecharge: res.totalRecharges,
        staticMode: false,
      };
    }
    staticMode = true;
    return {
      lives: data.lives,
      maxBaseAttempts: MAX_STARTING_LIVES,
      totalRecharge: data.totalRecharge,
      staticMode: true,
    };
  }

  async function loseLife(): Promise<LoseLifeResult> {
    if (data.lives <= 0) {
      return {
        success: false,
        lives: 0,
        gameOver: true,
        message: 'انتهت المحاولات',
      };
    }

    if (!staticMode) {
      const res = await AttemptsClient.consume();
      if (res) {
        data = {
          lives: res.attempts,
          totalRecharge: res.totalRecharges,
        };
        saveCache(data);
        return {
          success: true,
          lives: data.lives,
          gameOver: data.lives === 0,
          message: data.lives === 0 ? 'انتهت المحاولات' : undefined,
        };
      }
      staticMode = true;
    }

    // Free static-website hosting fallback (works in LocalStorage with zero backend server)
    data.lives = Math.max(0, data.lives - 1);
    saveCache(data);
    return {
      success: true,
      lives: data.lives,
      gameOver: data.lives === 0,
      message: data.lives === 0 ? 'انتهت المحاولات' : undefined,
    };
  }

  function restoreLocalFree(): RechargeResult {
    const added = MAX_STARTING_LIVES;
    data = {
      lives: data.lives + added,
      totalRecharge: data.totalRecharge + 1,
    };
    saveCache(data);
    return {
      success: true,
      lives: data.lives,
      added,
      totalRecharge: data.totalRecharge,
      staticMode: true,
      message: 'تمت إضافة أربع محاولات (حفظ محلي مجاني)',
    };
  }

  async function recharge(code: string): Promise<RechargeResult> {
    const res = await AttemptsClient.recharge(code);
    if (res.ok && typeof res.attempts === 'number') {
      staticMode = false;
      const added = res.added ?? 4;
      data = {
        lives: res.attempts,
        totalRecharge: res.totalRecharges ?? data.totalRecharge + 1,
      };
      saveCache(data);
      return {
        success: true,
        lives: data.lives,
        added,
        totalRecharge: data.totalRecharge,
        staticMode: false,
        message: 'تمت إضافة أربع محاولات',
      };
    }

    if (res.error === 'invalid_code') {
      return {
        success: false,
        lives: typeof res.attempts === 'number' ? res.attempts : data.lives,
        totalRecharge: data.totalRecharge,
        staticMode: false,
        message: 'الكود غير صحيح',
      };
    }

    if (res.error === 'cooldown' || res.error === 'too_many_attempts') {
      return {
        success: false,
        lives: data.lives,
        totalRecharge: data.totalRecharge,
        staticMode: false,
        message: 'يرجى الانتظار قليلاً قبل إعادة المحاولة',
      };
    }

    // No backend server (pure static website hosting)
    staticMode = true;
    return {
      success: false,
      lives: data.lives,
      totalRecharge: data.totalRecharge,
      staticMode: true,
      message: 'الموقع يعمل بدون خادم خلفي؛ يمكنك استخدام الاستعادة المحلية المجانية (+4).',
    };
  }

  return {
    MAX_STARTING_LIVES,
    getLives,
    getTotalRecharge,
    isStaticMode,
    sync,
    loseLife,
    recharge,
    restoreLocalFree,
  };
})();
