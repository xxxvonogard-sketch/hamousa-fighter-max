import { useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Castle,
  Cloud,
  Coins,
  Compass,
  Crown,
  Gem,
  Heart,
  Home,
  KeyRound,
  Lightbulb,
  Map as MapIcon,
  Megaphone,
  Mountain,
  Pause,
  Pencil,
  Play,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Settings,
  Shield,
  Snowflake,
  Swords,
  Trees,
  Users,
  X,
  Zap,
} from 'lucide-react';
import {
  AdvisorTipToast,
  type AdvisorTipPayload,
} from './components/AdvisorTipToast';
import { AndroidTouchControls } from './components/AndroidTouchControls';
import { BottomDock } from './components/BottomDock';
import { CornerMinimap } from './components/CornerMinimap';
import { FormationDrawModal } from './components/FormationDrawModal';
import { GoogleSignInGate } from './components/GoogleSignInGate';
import { LivePerfHudOverlay } from './components/PerformancePanel';
import { MinimapModal } from './components/MinimapModal';
import { PlatformModal } from './components/PlatformModal';
import { PurchaseRoleModal } from './components/PurchaseRoleModal';
import { RechargeModal } from './components/RechargeModal';
import { SettingsModal } from './components/SettingsModal';
import { StrategyModal } from './components/StrategyModal';
import { WallGarrisonModal } from './components/WallGarrisonModal';
import {
  checkServerVersion,
  cleanupLegacyServiceWorkers,
  forceUpdateNow,
  type UpdateState,
} from './game/AppUpdater';
import { CloudSync } from './game/CloudSync';
import { HamoosaLives } from './game/HamoosaLives';
import {
  BUILDING_DEFS,
  getBuildingUpgradeCost,
  getRecruitCost,
  getUpgradeCost,
  PERIMETER_WALL_REQUIRED_CENTERS,
  RECRUITABLE_KINDS,
  UNIT_DEFS,
} from './game/data';
import { GameEngine, type SelectionBoxRect } from './game/GameEngine';
import { SPY_RANK_DEFS } from './game/strategySystems';
import { APP_BUILD_ID, APP_VERSION, MANDATORY_UPDATE_MS } from './game/version';
import type { GameSnapshot, RecruitableKind } from './game/types';

type PendingPurchase =
  | { type: 'unit'; kind: RecruitableKind }
  | { type: 'bulk20' };

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [snap, setSnap] = useState<GameSnapshot | null>(null);
  const [boxRect, setBoxRect] = useState<SelectionBoxRect>({
    active: false,
    x1: 0,
    y1: 0,
    x2: 0,
    y2: 0,
  });
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [rechargeOpen, setRechargeOpen] = useState(false);
  const [formationOpen, setFormationOpen] = useState(false);
  const [strategyOpen, setStrategyOpen] = useState(false);
  const [pendingPurchase, setPendingPurchase] = useState<PendingPurchase | null>(null);
  const [advisorTip, setAdvisorTip] = useState<AdvisorTipPayload | null>(null);
  const [editingTouch, setEditingTouch] = useState(false);
  const [attempts, setAttempts] = useState<number>(4);
  const [maxBaseAttempts, setMaxBaseAttempts] = useState<number>(4);
  const [totalRecharges, setTotalRecharges] = useState<number>(0);
  const consumedForLossRef = useRef(false);
  const tipIdxRef = useRef(0);

  // Firebase Auth & Firestore Cloud Save state (Mandatory Account Gate on launch!)
  const [authReady, setAuthReady] = useState(false);
  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [cloudSyncing, setCloudSyncing] = useState(false);
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [lastCloudSyncAt, setLastCloudSyncAt] = useState<number | null>(null);
  const lastPushedLocalTsRef = useRef<number>(0);
  const isArRef = useRef<boolean>(true);

  // Website auto-update check state (free browser site, no PWA install or app lock)
  const [updateState, setUpdateState] = useState<UpdateState>({
    currentVersion: APP_VERSION,
    currentBuildId: APP_BUILD_ID,
    latestVersion: APP_VERSION,
    latestBuildId: APP_BUILD_ID,
    updateAvailable: false,
    mandatory: false,
    remainingMs: MANDATORY_UPDATE_MS,
    notesAr: '',
    notesEn: '',
    checking: false,
  });

  useEffect(() => {
    void cleanupLegacyServiceWorkers();

    const runCheck = () => {
      void checkServerVersion().then(setUpdateState);
    };
    runCheck();
    const iv = window.setInterval(runCheck, 60_000);
    window.addEventListener('focus', runCheck);
    return () => {
      window.clearInterval(iv);
      window.removeEventListener('focus', runCheck);
    };
  }, []);

  useEffect(() => {
    void HamoosaLives.sync().then((res) => {
      setAttempts(res.lives);
      setMaxBaseAttempts(res.maxBaseAttempts);
      setTotalRecharges(res.totalRecharge);
    });
  }, []);

  // Subscribe to Firebase Auth state & enforce auth lock until signed in
  useEffect(() => {
    const unsub = CloudSync.subscribeAuth((user) => {
      setCloudUser(user);
      setAuthReady(true);
      engineRef.current?.setAuthLocked(!user);
      if (user) {
        setCloudError(null);
        setCloudSyncing(true);
        void CloudSync.upsertUserProfile(user)
          .then(() => CloudSync.pullAndMerge(user))
          .then((res) => {
            setAttempts(res.lives);
            setTotalRecharges(res.totalRecharge);
            setLastCloudSyncAt(Date.now());
            const ts = Number(window.localStorage.getItem('hamousa_local_save_updated_ms') || '0');
            lastPushedLocalTsRef.current = ts;
            if (res.loadedFromCloud) {
              window.location.reload();
            }
          })
          .catch(() => {
            setCloudError(
              isArRef.current
                ? 'تعذرت مزامنة البيانات السحابية حالياً.'
                : 'Could not sync cloud data right now.'
            );
          })
          .finally(() => setCloudSyncing(false));
      }
    });
    return unsub;
  }, []);

  // Keep engine auth-lock synced whenever engine or authReady/cloudUser changes
  useEffect(() => {
    isArRef.current = (snap?.settings.language ?? 'ar') === 'ar';
    engineRef.current?.setAuthLocked(!cloudUser);
  }, [cloudUser, snap?.settings.language]);

  // Quota-friendly periodic cloud backup (every 20s ONLY when local save changed!)
  useEffect(() => {
    if (!cloudUser) return;
    const iv = window.setInterval(() => {
      const localTs = Number(window.localStorage.getItem('hamousa_local_save_updated_ms') || '0');
      if (localTs <= lastPushedLocalTsRef.current) return;
      setCloudSyncing(true);
      void CloudSync.pushSave(cloudUser)
        .then((savedMs) => {
          lastPushedLocalTsRef.current = savedMs;
          setLastCloudSyncAt(savedMs);
        })
        .catch(() => {
          // keep local save intact; retry next cycle
        })
        .finally(() => setCloudSyncing(false));
    }, 20_000);
    return () => window.clearInterval(iv);
  }, [cloudUser]);

  const mapAuthErrorMessage = (err: unknown): string => {
    const msg = err instanceof Error ? err.message : '';
    const ar = isArRef.current;
    if (msg.includes('popup-closed-by-user')) return '';
    if (msg.includes('auth/email-already-in-use')) {
      return ar
        ? 'هذا الاسم مسجل مسبقاً! اختر «دخول بحسابي» وأدخل رمزك السري.'
        : 'This name is already registered. Switch to Sign In and enter your code.';
    }
    if (msg.includes('auth/invalid-credential') || msg.includes('auth/wrong-password') || msg.includes('auth/user-not-found')) {
      return ar
        ? 'اسم اللاعب أو الرمز السري غير صحيح.'
        : 'Incorrect player name or secret code.';
    }
    if (msg.includes('auth/weak-password')) {
      return ar
        ? 'الرمز السري ضعيف — اكتب 6 أحرف أو أرقام على الأقل.'
        : 'Secret code must be at least 6 characters.';
    }
    if (msg.includes('auth/operation-not-allowed')) {
      return ar
        ? 'التسجيل بالاسم والرمز يتطلب تفعيل Email/Password في إعدادات Firebase، أو استخدم زر الدخول بحساب جوجل بالأسفل.'
        : 'Name & code sign-in requires enabling Email/Password in Firebase Auth, or sign in with Google below.';
    }
    if (msg.includes('auth/unauthorized-domain')) {
      const host = typeof window !== 'undefined' ? window.location.hostname : '';
      return ar
        ? `هذا النطاق (${host}) غير مضاف بعد في إعدادات Firebase (Authentication → Settings → Authorized domains).`
        : `This domain (${host}) is not authorized yet in Firebase (Authentication → Settings → Authorized domains).`;
    }
    if (msg.includes('auth/popup-blocked')) {
      return ar
        ? 'المتصفح منع النافذة المنبثقة لتسجيل الدخول. اسمح بالنوافذ المنبثقة لهذا الموقع ثم حاول مجدداً.'
        : 'Popup blocked by browser. Allow popups for this site and try again.';
    }
    return ar
      ? 'تعذر إتمام تسجيل الحساب. تأكد من الاتصال ثم حاول مجدداً.'
      : 'Could not complete sign-in. Please check connection and retry.';
  };

  const handleRegisterWithNameAndCode = (name: string, code: string) => {
    setAuthLoading(true);
    setCloudError(null);
    void CloudSync.registerWithNameAndCode(name, code)
      .catch((err: unknown) => {
        const mapped = mapAuthErrorMessage(err);
        if (mapped) setCloudError(mapped);
      })
      .finally(() => setAuthLoading(false));
  };

  const handleLoginWithNameAndCode = (name: string, code: string) => {
    setAuthLoading(true);
    setCloudError(null);
    void CloudSync.loginWithNameAndCode(name, code)
      .catch((err: unknown) => {
        const mapped = mapAuthErrorMessage(err);
        if (mapped) setCloudError(mapped);
      })
      .finally(() => setAuthLoading(false));
  };

  const handleGoogleSignIn = () => {
    setAuthLoading(true);
    setCloudError(null);
    void CloudSync.signInWithGoogle()
      .catch((err: unknown) => {
        const mapped = mapAuthErrorMessage(err);
        if (mapped) {
          setCloudError(mapped);
        }
      })
      .finally(() => setAuthLoading(false));
  };

  const handleManualCloudSync = () => {
    if (!cloudUser || cloudSyncing) return;
    setCloudSyncing(true);
    setCloudError(null);
    void CloudSync.pushSave(cloudUser)
      .then((savedMs) => {
        lastPushedLocalTsRef.current = savedMs;
        setLastCloudSyncAt(savedMs);
      })
      .catch(() => {
        setCloudError(
          isArRef.current ? 'تعذر الحفظ في السحابة.' : 'Failed to save to cloud.'
        );
      })
      .finally(() => setCloudSyncing(false));
  };

  const handleSignOut = () => {
    void CloudSync.signOutAccount().then(() => {
      setCloudUser(null);
      setLastCloudSyncAt(null);
      engineRef.current?.setAuthLocked(true);
    });
  };

  useEffect(() => {
    if (!snap) return;
    if (snap.gameOver && !consumedForLossRef.current) {
      consumedForLossRef.current = true;
      void HamoosaLives.loseLife().then((res) => {
        setAttempts(res.lives);
        setTotalRecharges(HamoosaLives.getTotalRecharge());
      });
    } else if (!snap.gameOver) {
      consumedForLossRef.current = false;
    }
  }, [snap?.gameOver]);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    const engine = new GameEngine(el, setSnap, setBoxRect);
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Periodic actionable Advisor Tip Toast from «حموضه الأصلي» (+25% instant execute option!)
  const buildContextualTip = (s: GameSnapshot): AdvisorTipPayload => {
    const ar = s.settings.language === 'ar';
    const prem = (c: number) => Math.ceil(c * 1.25);
    const tips: AdvisorTipPayload[] = [];

    if (!s.winterGearBought) {
      tips.push({
        text: ar
          ? 'الشتاء والمطر يضعفان جيشك! يمكنني تجهيز الملابس الشتوية الآن لحماية 100%.'
          : 'Winter weakens your army! I can equip Winter Gear right now for 100% protection.',
        action: 'winter_gear',
        actionLabelAr: 'نفّذ الآن (+25%): ملابس شتوية',
        actionLabelEn: 'Execute (+25%): Winter Gear',
        costCoins: prem(s.winterGearCost),
      });
    }
    if (s.medicCount === 0) {
      const mBase = getRecruitCost('blue_medic', s.buildings.barracks).coins;
      tips.push({
        text: ar
          ? 'لا يوجد طبيب بجانبك! استدعه ليعيد إحياء الملك حموصة خلال 40ث إلى ما لا نهاية.'
          : 'No medic beside you! Summon the Royal Medic for infinite 40s King revives.',
        action: 'summon_medic',
        actionLabelAr: 'نفّذ الآن (+25%): استدعاء الطبيب',
        actionLabelEn: 'Execute (+25%): Summon Medic',
        costCoins: prem(mBase),
      });
    }
    const wBase = getUpgradeCost('damage', s.upgrades.damage).coins;
    tips.push({
      text: ar
        ? 'رفع قوة الأسلحة الآن يمنح جيشك تفوقاً واضحاً على القلاع الحمراء!'
        : 'Upgrading weapons now gives your army a major edge against red castles!',
      action: 'upgrade_weapons',
      actionLabelAr: 'نفّذ الآن (+25%): تطوير الأسلحة',
      actionLabelEn: 'Execute (+25%): Upgrade Weapons',
      costCoins: prem(wBase),
    });
    tips.push({
      text: ar
        ? 'يمكنك تسريع التجنيد التلقائي كل ثانية لدعم الجبهات بدون انتظار!'
        : 'Upgrade auto-spawn per second to reinforce your frontlines faster!',
      action: 'upgrade_autospawn',
      actionLabelAr: 'نفّذ الآن (+25%): تسريع التجنيد',
      actionLabelEn: 'Execute (+25%): Faster Auto-Spawn',
      costCoins: prem(s.autoSpawnNextCost),
    });
    tips.push({
      text: ar
        ? 'اشترِ دفعة +20 جندي الآن لتعزيز هجومك وحماية الأسوار فوراً.'
        : 'Grab a +20 troop pack right now to strengthen your walls and push!',
      action: 'buy_bulk20',
      actionLabelAr: 'نفّذ الآن (+25%): شراء +20 جندي',
      actionLabelEn: 'Execute (+25%): Buy +20 Pack',
      costCoins: prem(s.bulk20NextCost),
    });

    // Strategic purchasable tips from «حموضه الأصلي» (EVERY tip type can be bought directly at +25%!)
    tips.push({
      text: ar
        ? s.palaceGateBroken
          ? 'تحذير! بوابة القصر انكسرت بعد 5 ضربات نارية من أسلحة العدو! أصلحها فوراً لمنع دخولهم.'
          : `بوابة القصر تصمد أمام 5 ضربات نارية (الحالية: ${s.palaceGateHits}/${s.palaceGateMaxHits}). يمكنني ترميمها وتدعيمها الآن!`
        : s.palaceGateBroken
          ? 'Alert! Palace gate broke after 5 fiery enemy hits! Repair it now to block invaders.'
          : `Palace gate holds 5 fiery hits (${s.palaceGateHits}/${s.palaceGateMaxHits}). Repair & reinforce it now!`,
      action: 'repair_gate',
      actionLabelAr: 'شراء نصيحة: إصلاح البوابة (+25%)',
      actionLabelEn: 'Buy Tip: Repair Gate (+25%)',
      costCoins: prem(90),
    });

    if (s.strategy.spies.length < 6) {
      tips.push({
        text: ar
          ? 'نصيحة تجسس: جنّد جاسوساً محترفاً الآن لكشف البوابة الضعيفة (+30% ضرر حصار) وتقليل كمائن القوافل!'
          : 'Espionage Tip: Hire a Pro Spy now to reveal weak gates (+30% siege DMG) and cut convoy ambushes!',
        action: 'hire_spy',
        actionLabelAr: 'شراء نصيحة: جاسوس محترف',
        actionLabelEn: 'Buy Tip: Pro Spy',
        costCoins: prem(SPY_RANK_DEFS.pro.hireCost),
      });
    }

    tips.push({
      text: ar
        ? 'نصيحة حصار: جهّز +1 منجنيق و+1 مدق حصار الآن لكسر أسوار القلاع الحمراء بسرعة!'
        : 'Siege Tip: Buy +1 Catapult & +1 Ram right now to breach red castle walls fast!',
      action: 'buy_siege_gear',
      actionLabelAr: 'شراء نصيحة: منجنيق ومدق',
      actionLabelEn: 'Buy Tip: Catapult + Ram',
      costCoins: prem(160),
    });

    if (s.buildings.walls < BUILDING_DEFS.walls.maxLevel) {
      const wallBase = getBuildingUpgradeCost('walls', s.buildings.walls).coins;
      tips.push({
        text: ar
          ? 'نصيحة دفاع: الأعداء بأسلحتهم النارية يزحفون من أقصى الخريطة! طوّر الأسوار والحرس وتدعيم البوابة الآن.'
          : 'Defense Tip: Armed enemies march from the far edges! Upgrade walls, guards & gate now.',
        action: 'upgrade_walls',
        actionLabelAr: 'شراء نصيحة: ترقية الأسوار والحرس',
        actionLabelEn: 'Buy Tip: Upgrade Walls',
        costCoins: prem(wallBase),
      });
    }

    tips.push({
      text: ar
        ? 'نصيحة المدن والحصار: احصل فوراً على حزمة موارد (طعام + حديد + مواد بناء + أسلحة + خشب + حجر)!'
        : 'City & Siege Tip: Grab an instant pack of Food, Iron, Materials, Weapons, Wood & Stone!',
      action: 'boost_resources',
      actionLabelAr: 'شراء نصيحة: حزمة الموارد',
      actionLabelEn: 'Buy Tip: Resource Pack',
      costCoins: prem(120),
    });

    const chosen = tips[tipIdxRef.current % tips.length];
    tipIdxRef.current++;
    return chosen;
  };

  useEffect(() => {
    if (!snap?.started) return;
    let hideTimer: number | undefined;
    const showOnce = () => {
      setAdvisorTip(buildContextualTip(snap));
      window.clearTimeout(hideTimer);
      hideTimer = window.setTimeout(() => setAdvisorTip(null), 16_000);
    };
    const startTimer = window.setTimeout(showOnce, 2_500);
    const repeatTimer = window.setInterval(showOnce, 58_000);
    return () => {
      window.clearTimeout(startTimer);
      window.clearTimeout(hideTimer);
      window.clearInterval(repeatTimer);
    };
  }, [snap?.started]);

  const isAr = snap ? snap.settings.language === 'ar' : true;
  const kingPct = snap
    ? Math.max(0, Math.min(100, (snap.kingHp / Math.max(1, snap.kingMaxHp)) * 100))
    : 100;
  const castlePct = snap
    ? Math.max(0, Math.min(100, (snap.castleHp / Math.max(1, snap.castleMaxHp)) * 100))
    : 100;

  return (
    <div
      className="relative h-full w-full overflow-hidden bg-[#9ec4e0]"
      dir={isAr ? 'rtl' : 'ltr'}
    >
      {/* Isolated Full-Viewport 3D WebGL Canvas */}
      <div ref={mountRef} className="fixed inset-0 h-full w-full" />

      {/* Desktop Box-Select Rect */}
      {boxRect.active && (
        <div
          style={{
            left: `${boxRect.x1}px`,
            top: `${boxRect.y1}px`,
            width: `${Math.max(2, boxRect.x2 - boxRect.x1)}px`,
            height: `${Math.max(2, boxRect.y2 - boxRect.y1)}px`,
          }}
          className="pointer-events-none fixed z-10 border border-amber-400 bg-amber-400/15"
        />
      )}

      {snap && (
        <>
          {/* Slim Top HUD Bar (responsive across phone / tablet / desktop) */}
          <header className="pointer-events-none fixed inset-x-0 top-0 z-30 flex items-center justify-between gap-1.5 px-2 py-1.5 sm:gap-2 sm:px-2.5 sm:py-2">
            {/* Title + Level */}
            <div className="pointer-events-auto flex shrink-0 items-center gap-1.5 rounded-xl border border-amber-400/30 bg-[#111720]/94 px-2 py-1.5 shadow-lg sm:gap-2 sm:px-3">
              <Crown className="h-4 w-4 text-amber-400 shrink-0" />
              <span className="hidden text-xs font-extrabold text-amber-300 whitespace-nowrap sm:inline sm:text-sm">
                {isAr ? 'حموصة المقاتل' : 'King Hamousa'}
              </span>
              <span className="text-[11px] font-bold text-slate-300 tabular-nums whitespace-nowrap">
                {isAr ? `م${snap.playerLevel}` : `Lv${snap.playerLevel}`}
              </span>
              <button
                type="button"
                onClick={() => (cloudUser ? setSettingsOpen(true) : handleGoogleSignIn())}
                title={
                  cloudUser
                    ? isAr
                      ? `متصل بالسحابة: ${cloudUser.displayName || cloudUser.email}`
                      : `Synced: ${cloudUser.displayName || cloudUser.email}`
                    : isAr
                      ? 'تسجيل الدخول بحساب جوجل'
                      : 'Sign in with Google'
                }
                className={`flex items-center gap-1 rounded-lg border px-1.5 py-0.5 text-[10px] font-bold cursor-pointer whitespace-nowrap ${
                  cloudUser
                    ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-300'
                    : 'border-sky-400/50 bg-sky-500/15 text-sky-200 hover:bg-sky-500/25'
                }`}
              >
                {cloudUser?.photoURL ? (
                  <img
                    src={cloudUser.photoURL}
                    alt=""
                    className="h-3.5 w-3.5 rounded-full object-cover"
                  />
                ) : (
                  <Cloud className="h-3 w-3 shrink-0" />
                )}
                <span className="hidden md:inline">
                  {cloudUser
                    ? cloudSyncing
                      ? isAr ? 'مزامنة...' : 'Syncing...'
                      : isAr ? 'سحابي ✓' : 'Cloud ✓'
                    : isAr ? 'دخول جوجل' : 'Google'}
                </span>
              </button>
            </div>

            {/* Resources & Bars */}
            <div className="pointer-events-auto no-scrollbar flex min-w-0 items-center gap-2 overflow-x-auto rounded-xl border border-amber-400/25 bg-[#111720]/94 px-2.5 py-1.5 text-[11px] font-semibold shadow-lg sm:gap-2.5 sm:px-3 sm:text-xs">
              <span className="flex items-center gap-1 text-amber-300 tabular-nums whitespace-nowrap">
                <Coins className="h-3.5 w-3.5" />
                {snap.coins}
              </span>
              <span className="flex items-center gap-1 text-amber-500 tabular-nums whitespace-nowrap">
                <Trees className="h-3.5 w-3.5" />
                {snap.wood}
              </span>
              <span className="flex items-center gap-1 text-slate-300 tabular-nums whitespace-nowrap">
                <Mountain className="h-3.5 w-3.5" />
                {snap.stone}
              </span>
              <span className="hidden items-center gap-1 text-cyan-300 tabular-nums whitespace-nowrap sm:flex">
                <Gem className="h-3.5 w-3.5" />
                {snap.gems}
              </span>
              <span className="flex items-center gap-1 text-blue-300 tabular-nums whitespace-nowrap">
                <Users className="h-3.5 w-3.5" />
                {snap.armyCount}
                {snap.reserveArmy > 0 ? `+${snap.reserveArmy}` : ''}
                {snap.autoSpawnPerSec > 0 ? ` (+${snap.autoSpawnPerSec}/ث)` : ''}
              </span>

              {/* King HP */}
              <div className="hidden items-center gap-1 md:flex whitespace-nowrap">
                <Heart className={`h-3.5 w-3.5 ${snap.kingRegenerating ? 'text-emerald-300 animate-pulse' : 'text-emerald-400'}`} />
                <div className="h-2 w-14 overflow-hidden rounded-full bg-slate-800">
                  <div
                    className={`h-full transition-all ${
                      kingPct > 40 ? 'bg-emerald-500' : 'bg-red-500'
                    }`}
                    style={{ width: `${kingPct}%` }}
                  />
                </div>
                {snap.kingRegenerating && (
                  <span className="text-[10px] font-extrabold text-emerald-300 tabular-nums animate-pulse">
                    +HP
                  </span>
                )}
              </div>

              {/* Castle HP */}
              <div className="hidden items-center gap-1 lg:flex whitespace-nowrap">
                <Castle className="h-3.5 w-3.5 text-amber-400" />
                <div className="h-2 w-14 overflow-hidden rounded-full bg-slate-800">
                  <div
                    className={`h-full transition-all ${
                      castlePct > 40 ? 'bg-amber-400' : 'bg-red-500'
                    }`}
                    style={{ width: `${castlePct}%` }}
                  />
                </div>
              </div>

              {/* Attempts Counter (Server-Verified 4-Attempt System) */}
              <button
                type="button"
                onClick={() => setRechargeOpen(true)}
                className={`flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-extrabold tabular-nums whitespace-nowrap cursor-pointer ${
                  attempts > 0
                    ? 'border-amber-400/40 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25'
                    : 'border-red-500/60 bg-red-600/25 text-red-300 hover:bg-red-600/35'
                }`}
              >
                <KeyRound className="h-3 w-3" />
                <span>
                  {attempts}/{maxBaseAttempts}
                </span>
                <span className="hidden sm:inline text-[10px] opacity-90">
                  {isAr ? '+ محاولات' : '+ Add'}
                </span>
              </button>
            </div>

            {/* Map, Pause, Camera, Settings */}
            <div className="pointer-events-auto flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Map"
                onClick={() => setMapOpen(true)}
                className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-700 bg-[#111720]/94 text-slate-200 hover:border-amber-400 hover:text-amber-300 cursor-pointer"
              >
                <MapIcon className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Pause"
                onClick={() => engineRef.current?.togglePause()}
                className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-700 bg-[#111720]/94 text-slate-200 hover:border-amber-400 hover:text-amber-300 cursor-pointer"
              >
                {snap.paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
              </button>
              <button
                type="button"
                aria-label="Rotate Camera"
                onClick={() => engineRef.current?.rotateBy(0.45)}
                className="hidden h-8 w-8 items-center justify-center rounded-xl border border-slate-700 bg-[#111720]/94 text-slate-200 hover:border-amber-400 hover:text-amber-300 sm:flex cursor-pointer"
              >
                <RotateCw className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Reset Camera"
                onClick={() => engineRef.current?.resetCamera()}
                className="hidden h-8 w-8 items-center justify-center rounded-xl border border-slate-700 bg-[#111720]/94 text-slate-200 hover:border-amber-400 hover:text-amber-300 sm:flex cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Settings"
                onClick={() => setSettingsOpen(true)}
                className="flex h-8 w-8 items-center justify-center rounded-xl border border-amber-400/35 bg-[#111720]/94 text-amber-300 hover:bg-[#1b2432] cursor-pointer"
              >
                <Settings className="h-4 w-4" />
              </button>
            </div>
          </header>

          {/* Compact Campaign & Centers Pill (top-left) */}
          {snap.started && (
            <>
              <div className="pointer-events-none fixed left-3 top-14 z-20 hidden rounded-xl border border-amber-400/25 bg-[#111720]/90 px-3 py-1.5 text-[11px] shadow-md sm:block">
                <div className="flex items-center gap-2 font-bold text-amber-300">
                  <span>{isAr ? snap.campaign.titleAr : snap.campaign.titleEn}</span>
                  <span className="font-mono text-slate-300 tabular-nums">
                    {formatTime(snap.campaign.elapsedSec)}/{formatTime(snap.campaign.targetSec)}
                  </span>
                </div>
                <div className="text-[10px] text-slate-300">
                  {isAr
                    ? `المراكز: ${snap.capturedCentersCount}/8 · حجم الخريطة: ±${snap.mapHalfSize}`
                    : `Centers: ${snap.capturedCentersCount}/8 · Map: ±${snap.mapHalfSize}`}
                </div>
                <div className="mt-0.5 flex items-center gap-1.5 text-[10px] font-semibold">
                  <span style={{ color: snap.currentRing.colorHex }}>
                    {isAr
                      ? `حلقة ${snap.currentRing.index}: ${snap.currentRing.labelAr} (${snap.currentRing.powerPercent}%)`
                      : `Ring ${snap.currentRing.index}: ${snap.currentRing.labelEn} (${snap.currentRing.powerPercent}%)`}
                  </span>
                </div>
                <div className="pointer-events-auto mt-0.5 flex items-center justify-between gap-2 text-[10px] font-bold">
                  <span className={snap.palaceGateBroken ? 'text-rose-400' : snap.palaceGateHits <= 2 ? 'text-amber-300' : 'text-emerald-300'}>
                    {isAr
                      ? snap.palaceGateBroken
                        ? 'بوابة القصر: مكسورة!'
                        : `بوابة القصر: ${snap.palaceGateHits}/${snap.palaceGateMaxHits} ضربات`
                      : snap.palaceGateBroken
                        ? 'Palace Gate: BROKEN!'
                        : `Palace Gate: ${snap.palaceGateHits}/${snap.palaceGateMaxHits} hits`}
                  </span>
                  {(snap.palaceGateBroken || snap.palaceGateHits < snap.palaceGateMaxHits) && (
                    <button
                      type="button"
                      onClick={() => engineRef.current?.repairPalaceGate()}
                      className="rounded bg-amber-500 px-1.5 py-0.5 text-[9px] font-extrabold text-[#11151b] hover:bg-amber-400 cursor-pointer"
                    >
                      {isAr ? 'إصلاح' : 'Repair'}
                    </button>
                  )}
                </div>
                <div className="mt-0.5 flex items-center gap-1.5 text-[10px] font-semibold">
                  <span className={snap.season === 'winter' ? 'text-sky-300' : snap.season === 'autumn' ? 'text-amber-300' : snap.season === 'summer' ? 'text-yellow-300' : 'text-emerald-300'}>
                    {snap.season === 'spring'
                      ? isAr ? 'الربيع' : 'Spring'
                      : snap.season === 'summer'
                        ? isAr ? 'الصيف' : 'Summer'
                        : snap.season === 'autumn'
                          ? isAr ? 'الخريف' : 'Autumn'
                          : isAr
                            ? snap.rainIntensity === 'heavy'
                              ? 'شتاء · مطر شديد'
                              : snap.rainIntensity === 'medium'
                                ? 'شتاء · مطر متوسط'
                                : snap.rainIntensity === 'light'
                                  ? 'شتاء · مطر خفيف'
                                  : 'شتاء بارد'
                            : `Winter · ${snap.rainIntensity}`}
                  </span>
                  {snap.winterGearBought ? (
                    <span className="text-sky-200 font-bold">
                      {isAr ? 'محمي بالملابس الشتوية ✓' : 'Winter Protected ✓'}
                    </span>
                  ) : (
                    snap.weatherDamageMult < 1 && (
                      <span className="text-rose-300 tabular-nums">
                        -{Math.round((1 - snap.weatherDamageMult) * 100)}% {isAr ? 'قوة' : 'DMG'}
                      </span>
                    )
                  )}
                </div>
              </div>

              {/* Always-visible Corner Fog-of-War Minimap (Circle / Square toggle!) */}
              <CornerMinimap
                entities={snap.minimapEntities}
                exploredCells={snap.exploredCells}
                exploredMaxDist={snap.exploredMaxDist}
                currentRing={snap.currentRing}
                kingX={snap.kingX}
                kingZ={snap.kingZ}
                shape={snap.settings.minimapShape}
                lang={snap.settings.language}
                onToggleShape={(minimapShape) => engineRef.current?.updateSettings({ minimapShape })}
                onOpenFull={() => setMapOpen(true)}
              />
            </>
          )}

          {/* Non-blocking 40s Infinite King Revive & Free Spectator Camera Banner */}
          {snap.started && !snap.kingAlive && snap.kingReviveTimer > 0 && (
            <div className="pointer-events-none fixed left-1/2 top-24 z-30 -translate-x-1/2 px-3">
              <div className="flex items-center gap-2 rounded-2xl border border-emerald-400/60 bg-[#0d1f18]/94 px-4 py-2 text-xs font-extrabold text-emerald-200 shadow-2xl whitespace-nowrap">
                <Heart className="h-4 w-4 text-emerald-400 shrink-0" />
                <span>
                  {snap.medicRevivingKing
                    ? isAr
                      ? `إحياء أبدي بحقنة الطبيب خلال ${snap.kingReviveTimer}ث · كاميرا المراقبة نشطة`
                      : `Infinite Medic Revive in ${snap.kingReviveTimer}s · Free Camera Active`
                    : isAr
                      ? `استيقاظ الملك بالقاعدة خلال ${snap.kingReviveTimer}ث · كاميرا المراقبة نشطة`
                      : `King Respawn at Base in ${snap.kingReviveTimer}s · Free Camera Active`}
                </span>
              </div>
            </div>
          )}

          {/* One-Tap Quick Action Cluster (scrollable on phones/tablets, never blocking center!) */}
          {snap.started && (
            <div className="pointer-events-auto game-scroll fixed right-2 top-14 z-20 flex max-h-[42vh] flex-col gap-1.5 overflow-y-auto pb-1 sm:right-3 sm:max-h-[60vh] md:max-h-none md:overflow-visible">
              {/* Interconnected Strategic Systems (Spy · Siege · Cities) */}
              <button
                type="button"
                onClick={() => setStrategyOpen(true)}
                className="flex items-center justify-between gap-2 rounded-xl border border-amber-400/80 bg-[#2b200d]/95 px-3 py-1.5 text-[11px] font-extrabold text-amber-200 shadow-lg hover:bg-[#3d2d12] cursor-pointer whitespace-nowrap"
              >
                <span className="flex items-center gap-1.5">
                  <Compass className="h-3.5 w-3.5 text-amber-300" />
                  {isAr ? 'حصار · تجسس · مدن' : 'Spy · Siege · Cities'}
                </span>
              </button>

              {/* Call Army («طلب الجيش») */}
              <button
                type="button"
                disabled={snap.callArmyCooldown > 0}
                onClick={() => engineRef.current?.callArmy()}
                className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-1.5 text-[11px] font-extrabold shadow-lg cursor-pointer whitespace-nowrap ${
                  snap.callArmyCooldown > 0
                    ? 'border-slate-700 bg-[#111720]/90 text-slate-400 cursor-not-allowed'
                    : 'border-blue-400/70 bg-blue-600/95 text-white hover:bg-blue-500'
                }`}
              >
                <span className="flex items-center gap-1.5">
                  <Megaphone className="h-3.5 w-3.5" />
                  {isAr ? 'طلب الجيش' : 'Call Army'}
                </span>
                {snap.callArmyCooldown > 0 && (
                  <span className="font-mono tabular-nums">{snap.callArmyCooldown}s</span>
                )}
              </button>

              {/* Buy +20 Blue Soldiers (+20% rising price!) */}
              <button
                type="button"
                disabled={snap.coins < snap.bulk20NextCost || snap.bulk20Stock <= 0}
                onClick={() => setPendingPurchase({ type: 'bulk20' })}
                className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-1.5 text-[11px] font-extrabold shadow-lg cursor-pointer whitespace-nowrap ${
                  snap.coins >= snap.bulk20NextCost && snap.bulk20Stock > 0
                    ? 'border-sky-400/70 bg-[#0d223d]/95 text-sky-200 hover:bg-[#13325b]'
                    : 'border-slate-700 bg-[#111720]/85 text-slate-500 cursor-not-allowed'
                }`}
              >
                <span className="flex items-center gap-1">
                  <Users className="h-3.5 w-3.5 text-sky-400" />
                  {isAr ? '+20 جندي' : '+20 Army'}
                </span>
                <span className="font-mono text-amber-300 tabular-nums">{snap.bulk20NextCost}💰</span>
              </button>

              {/* Quick Summon / Buy Royal Medic */}
              <button
                type="button"
                onClick={() => engineRef.current?.summonOrBuyMedic()}
                className="flex items-center justify-between gap-2 rounded-xl border border-emerald-400/80 bg-emerald-700/95 px-3 py-1.5 text-[11px] font-extrabold text-white shadow-lg hover:bg-emerald-600 cursor-pointer whitespace-nowrap"
              >
                <span className="flex items-center gap-1.5">
                  <Heart className="h-3.5 w-3.5" />
                  {isAr ? `طلب الطبيب (${snap.medicCount})` : `Medic (${snap.medicCount})`}
                </span>
              </button>

              {/* Custom Protective Formation Drawing */}
              <button
                type="button"
                onClick={() => setFormationOpen(true)}
                className="flex items-center justify-between gap-2 rounded-xl border border-amber-400/65 bg-[#231d0e]/95 px-3 py-1.5 text-[11px] font-extrabold text-amber-200 shadow-lg hover:bg-[#332914] cursor-pointer whitespace-nowrap"
              >
                <span className="flex items-center gap-1.5">
                  <Pencil className="h-3.5 w-3.5 text-amber-300" />
                  {isAr ? 'رسم التشكيل' : 'Draw Shape'}
                </span>
              </button>

              {/* Winter Protective Gear */}
              <button
                type="button"
                disabled={snap.winterGearBought}
                onClick={() => engineRef.current?.buyWinterGear()}
                className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-1.5 text-[11px] font-extrabold shadow-lg whitespace-nowrap ${
                  snap.winterGearBought
                    ? 'border-sky-400/50 bg-[#0d2236]/95 text-sky-200 cursor-default'
                    : 'border-sky-400/75 bg-sky-700/90 text-white hover:bg-sky-600 cursor-pointer'
                }`}
              >
                <span className="flex items-center gap-1">
                  <Snowflake className="h-3.5 w-3.5" />
                  {snap.winterGearBought
                    ? isAr ? 'محمي شتاءً ✓' : 'Winter ✓'
                    : isAr ? 'ملابس شتوية' : 'Winter Gear'}
                </span>
                {!snap.winterGearBought && (
                  <span className="font-mono text-amber-200 tabular-nums">{snap.winterGearCost}💰</span>
                )}
              </button>

              {/* Auto-Spawn Per Second Upgrade */}
              <button
                type="button"
                disabled={snap.coins < snap.autoSpawnNextCost}
                onClick={() => engineRef.current?.upgradeAutoSpawn()}
                className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-1.5 text-[11px] font-extrabold shadow-lg cursor-pointer whitespace-nowrap ${
                  snap.coins >= snap.autoSpawnNextCost
                    ? 'border-amber-400/70 bg-[#231d0e]/95 text-amber-200 hover:bg-[#332914]'
                    : 'border-slate-700 bg-[#111720]/85 text-slate-500 cursor-not-allowed'
                }`}
              >
                <span className="flex items-center gap-1">
                  <Zap className="h-3.5 w-3.5 text-amber-400" />
                  {isAr ? `+${snap.autoSpawnPerSec + 2}/ث` : `+${snap.autoSpawnPerSec + 2}/s`}
                </span>
                <span className="font-mono text-amber-300 tabular-nums">{snap.autoSpawnNextCost}💰</span>
              </button>

              {/* Prominent Weapon Upgrade */}
              <button
                type="button"
                onClick={() => engineRef.current?.upgradeArmy('damage')}
                className="flex items-center justify-between gap-2 rounded-xl border border-rose-400/65 bg-[#2a1218]/95 px-3 py-1.5 text-[11px] font-extrabold text-rose-200 shadow-lg hover:bg-[#3b1922] cursor-pointer whitespace-nowrap"
              >
                <span className="flex items-center gap-1.5">
                  <Swords className="h-3.5 w-3.5 text-rose-300" />
                  {isAr ? 'تطوير الأسلحة' : 'Weapons+'}
                </span>
              </button>

              {/* 4-Zone Camp Perimeter Wall Unlock / Buy Button */}
              {!snap.perimeterWallBought && (
                <button
                  type="button"
                  disabled={!snap.perimeterWallUnlocked || snap.coins < snap.perimeterWallCost}
                  onClick={() => engineRef.current?.buyPerimeterWall()}
                  className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-1.5 text-[11px] font-extrabold shadow-lg cursor-pointer whitespace-nowrap ${
                    snap.perimeterWallUnlocked && snap.coins >= snap.perimeterWallCost
                      ? 'border-emerald-400/80 bg-emerald-700/95 text-white hover:bg-emerald-600'
                      : 'border-slate-700 bg-[#111720]/85 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  <span className="flex items-center gap-1">
                    <Shield className="h-3.5 w-3.5" />
                    {isAr ? 'سور الحماية' : 'Camp Wall'}
                  </span>
                  <span className="font-mono tabular-nums">
                    {snap.perimeterWallUnlocked
                      ? `${snap.perimeterWallCost}💰`
                      : `${snap.capturedCentersCount}/${PERIMETER_WALL_REQUIRED_CENTERS}`}
                  </span>
                </button>
              )}

              {/* Return to Base & Heal (Preserves 100% of progress) */}
              <button
                type="button"
                onClick={() => engineRef.current?.returnKingToBaseAndHeal()}
                className="flex items-center justify-between gap-2 rounded-xl border border-emerald-400/60 bg-[#0d241c]/95 px-3 py-1.5 text-[11px] font-extrabold text-emerald-200 shadow-lg hover:bg-[#13382c] cursor-pointer whitespace-nowrap"
              >
                <span className="flex items-center gap-1.5">
                  <Home className="h-3.5 w-3.5 text-emerald-400" />
                  {isAr ? 'رجوع للقاعدة وتعافي' : 'Base & Heal'}
                </span>
              </button>

              {/* Safe Battle Reset (Nothing deleted or corrupted) */}
              <button
                type="button"
                onClick={() => engineRef.current?.resetBattleKeepEverything()}
                className="flex items-center justify-between gap-2 rounded-xl border border-slate-600/80 bg-[#151c26]/95 px-3 py-1.5 text-[11px] font-bold text-slate-200 shadow-lg hover:border-amber-400/70 hover:text-amber-200 cursor-pointer whitespace-nowrap"
              >
                <span className="flex items-center gap-1.5">
                  <RotateCcw className="h-3.5 w-3.5 text-amber-300" />
                  {isAr ? 'إعادة تموضع آمنة' : 'Safe Reset'}
                </span>
              </button>

              {/* Small button to reopen حموضه الأصلي Tip anytime */}
              <button
                type="button"
                onClick={() => setAdvisorTip(buildContextualTip(snap))}
                className="flex items-center justify-between gap-2 rounded-xl border border-amber-400/40 bg-[#141a24]/90 px-3 py-1 text-[10px] font-bold text-amber-200 hover:border-amber-400 cursor-pointer whitespace-nowrap"
              >
                <span className="flex items-center gap-1.5">
                  <Lightbulb className="h-3.5 w-3.5 text-amber-300" />
                  {isAr ? 'حموضه الأصلي' : 'Hamousa Original'}
                </span>
              </button>
            </div>
          )}

          {/* Website Update Available Banner */}
          {updateState.updateAvailable && (
            <div className="pointer-events-auto fixed left-1/2 top-14 z-30 flex -translate-x-1/2 items-center gap-2 rounded-xl border border-amber-400/70 bg-[#1f1a0d]/95 px-3.5 py-1.5 text-[11px] font-bold text-amber-200 shadow-xl whitespace-nowrap">
              <RefreshCw className="h-3.5 w-3.5 text-amber-300" />
              <span>
                {isAr
                  ? `تحديث جديد للموقع (v${updateState.latestVersion}) جاهز — اضغط لتحديث الصفحة`
                  : `New website update (v${updateState.latestVersion}) ready — refresh page`}
              </span>
              <button
                type="button"
                onClick={() => void forceUpdateNow()}
                className="rounded-lg bg-amber-500 px-2.5 py-0.5 text-[10px] font-extrabold text-[#11151b] cursor-pointer"
              >
                {isAr ? 'تحديث الآن' : 'Refresh'}
              </button>
            </div>
          )}

          {/* Dismissible «حموضه الأصلي» Actionable Tip Toast (ALL tip types purchasable!) */}
          {snap.started && advisorTip && (
            <AdvisorTipToast
              tip={advisorTip}
              coins={snap.coins}
              lang={snap.settings.language}
              onExecute={(action) => {
                const ok = engineRef.current?.executeAdvisorTip(action);
                if (ok) setAdvisorTip(null);
              }}
              onNextTip={() => setAdvisorTip(buildContextualTip(snap))}
              onClose={() => setAdvisorTip(null)}
            />
          )}

          {/* Transient Notification Toast */}
          {snap.noticeText && (
            <div className="pointer-events-none fixed left-1/2 top-14 z-30 -translate-x-1/2 px-3">
              <div
                className={`rounded-xl border px-4 py-1.5 text-xs font-bold shadow-xl whitespace-nowrap ${
                  snap.noticeKind === 'success'
                    ? 'border-emerald-400/50 bg-[#0d1f18]/95 text-emerald-300'
                    : snap.noticeKind === 'warning'
                      ? 'border-red-400/50 bg-[#231114]/95 text-red-300'
                      : 'border-amber-400/50 bg-[#131a24]/95 text-amber-300'
                }`}
              >
                {snap.noticeText}
              </div>
            </div>
          )}

          {/* Clicked Building Quick Panel */}
          {snap.activeBuildingPanel && (
            <div className="fixed left-3 top-28 z-30 w-64 rounded-2xl border border-amber-400/35 bg-[#111720]/96 p-3.5 shadow-2xl">
              {(() => {
                const bid = snap.activeBuildingPanel;
                const def = BUILDING_DEFS[bid];
                const lvl = snap.buildings[bid];
                const isMax = lvl >= def.maxLevel;
                const cost = getBuildingUpgradeCost(bid, lvl);
                const canAfford =
                  !isMax &&
                  snap.coins >= cost.coins &&
                  snap.wood >= cost.wood &&
                  snap.stone >= cost.stone;
                return (
                  <>
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-amber-300">
                        {isAr ? def.nameAr : def.nameEn}{' '}
                        <span className="text-xs text-slate-400">
                          {isAr ? `م${lvl}` : `Lv ${lvl}`}
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => engineRef.current?.closeBuildingPanel()}
                        className="text-slate-400 hover:text-white cursor-pointer"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    <p className="mt-1 text-xs text-slate-300">
                      {isAr ? def.shortDescAr : def.shortDescEn}
                    </p>
                    {bid === 'walls' && (
                      <div className="mt-1 text-[11px] font-bold text-blue-300">
                        {isAr
                          ? `الحرس المسلحون فوق الأسوار: ${snap.wallGuardsCount}`
                          : `Armed wall guards: ${snap.wallGuardsCount}`}
                      </div>
                    )}
                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => engineRef.current?.upgradeBuilding(bid)}
                      className={`mt-2.5 w-full rounded-lg py-2 text-xs font-bold cursor-pointer ${
                        canAfford
                          ? 'bg-amber-500 text-[#11151b] hover:bg-amber-400'
                          : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      {isMax
                        ? isAr
                          ? 'الحد الأقصى'
                          : 'Max Level'
                        : `${isAr ? 'ترقية' : 'Upgrade'} (${cost.coins}💰 ${cost.wood}🪵 ${cost.stone}🪨)`}
                    </button>

                    {bid === 'barracks' && (
                      <div className="mt-2.5 space-y-1 border-t border-slate-800 pt-2">
                        <div className="text-[11px] font-semibold text-slate-300">
                          {isAr ? 'تجنيد سريع:' : 'Quick Recruit:'}
                        </div>
                        {RECRUITABLE_KINDS.map((k) => {
                          const ud = UNIT_DEFS[k];
                          return (
                            <button
                              key={k}
                              type="button"
                              onClick={() => setPendingPurchase({ type: 'unit', kind: k })}
                              className="flex w-full items-center justify-between rounded-md bg-slate-800/80 px-2 py-1 text-[11px] text-white hover:bg-slate-700 cursor-pointer"
                            >
                              <span>{isAr ? ud.nameAr : ud.nameEn}</span>
                              <span className="text-amber-300 tabular-nums">{ud.coinCost}💰</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
          )}

          {/* Android Virtual Controls */}
          {snap.started &&
            snap.platformSelected &&
            snap.selectedPlatform === 'android' && (
              <AndroidTouchControls
                layout={snap.settings.touchLayout}
                editing={editingTouch}
                lang={snap.settings.language}
                onFinishEdit={() => setEditingTouch(false)}
                onChangeLayout={(touchLayout) =>
                  engineRef.current?.updateSettings({ touchLayout })
                }
                onJoystick={(dx, dy) => engineRef.current?.setJoystickInput(dx, dy)}
                onRotate={(d) => engineRef.current?.rotateBy(d)}
                onZoom={(d) => engineRef.current?.zoomBy(d)}
              />
            )}

          {/* Bottom Unified Collapsible Command Dock */}
          {snap.started && (
            <BottomDock
              snap={snap}
              onQuickCommand={(m) => engineRef.current?.issueQuickCommand(m)}
              onSelectAll={() => engineRef.current?.selectAllBlueTroops()}
              onSelectKing={() => engineRef.current?.selectKing()}
              onHealKing={() => engineRef.current?.healKing()}
              onRespawnKing={() => engineRef.current?.respawnKing()}
              onReturnToBase={() => engineRef.current?.returnKingToBaseAndHeal()}
              onCallArmy={() => engineRef.current?.callArmy()}
              onBuyBulk20={() => setPendingPurchase({ type: 'bulk20' })}
              onUpgradeAutoSpawn={() => engineRef.current?.upgradeAutoSpawn()}
              onBuyPerimeterWall={() => engineRef.current?.buyPerimeterWall()}
              onRecruit={(k) => setPendingPurchase({ type: 'unit', kind: k })}
              onSetUnitRole={(k, r) => engineRef.current?.setUnitRole(k, r)}
              onUpgradeBuilding={(id) => engineRef.current?.upgradeBuilding(id)}
              onUpgradeArmy={(k) => engineRef.current?.upgradeArmy(k)}
              onSelectWeapon={(wid) => engineRef.current?.buyOrEquipWeapon(wid)}
              onRepairCastle={() => engineRef.current?.repairCastleAndWalls()}
              onClaimQuest={(qid) => engineRef.current?.claimQuest(qid)}
              onClaimAchievement={(aid) => engineRef.current?.claimAchievement(aid)}
              onSpawnWave={() => engineRef.current?.spawnWaveNow(0)}
              onOpenFormationDraw={() => setFormationOpen(true)}
              onBuyWinterGear={() => engineRef.current?.buyWinterGear()}
              onSummonMedic={() => engineRef.current?.summonOrBuyMedic()}
            />
          )}

          {/* First-Run Platform Selection Modal */}
          {!snap.platformSelected && (
            <PlatformModal onSelect={(p) => engineRef.current?.setPlatform(p, true)} />
          )}

          {/* Title Start Button Overlay (over live animated 3D world) */}
          {snap.platformSelected && !snap.started && (
            <div className="pointer-events-none fixed inset-x-0 bottom-12 z-40 flex flex-col items-center px-4 text-center">
              <div className="pointer-events-auto w-full max-w-md rounded-2xl border border-amber-400/40 bg-[#111720]/90 p-5 shadow-2xl">
                <h1 className="text-2xl font-extrabold text-amber-300">
                  {isAr ? 'حموصة المقاتل' : 'Hamousa The Fighter'}
                </h1>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                  {isAr
                    ? snap.selectedPlatform === 'android'
                      ? 'عصا التحكم يساراً لتحريك الملك · لوحة الكاميرا يميناً · الجيش الأزرق يلتف حول العوائق بذكاء ويتبعك!'
                      : 'WASD / الأسهم لتحريك الملك · اسحب لتحديد الجنود · كليك يمين للتوجيه أو تدوير الكاميرا · Q/E للتدوير.'
                    : snap.selectedPlatform === 'android'
                      ? 'Left joystick moves King · Right pad orbits camera · Blue army smartly navigates around obstacles!'
                      : 'WASD/Arrows move King · Drag to box-select · Right-click to command/orbit · Q/E rotate.'}
                </p>
                <button
                  type="button"
                  onClick={() => engineRef.current?.startGame()}
                  className="mt-4 w-full rounded-xl bg-amber-500 py-2.5 text-sm font-extrabold text-[#11151b] hover:bg-amber-400 cursor-pointer"
                >
                  {isAr ? 'ابدأ اللعب' : 'Start Game'}
                </button>
              </div>
            </div>
          )}

          {/* Pause Overlay */}
          {snap.paused && (
            <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/55 p-4">
              <div className="rounded-2xl border border-amber-400/40 bg-[#111720] px-8 py-6 text-center shadow-2xl">
                <h2 className="text-xl font-extrabold text-amber-300">
                  {isAr ? 'اللعبة متوقفة مؤقتاً' : 'Game Paused'}
                </h2>
                <div className="mt-4 flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => engineRef.current?.togglePause()}
                    className="rounded-xl bg-amber-500 px-6 py-2 text-sm font-bold text-[#11151b] hover:bg-amber-400 cursor-pointer"
                  >
                    {isAr ? 'متابعة اللعب' : 'Resume'}
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.returnKingToBaseAndHeal()}
                    className="rounded-xl border border-emerald-400/50 bg-emerald-700/30 px-6 py-2 text-xs font-bold text-emerald-200 hover:bg-emerald-700/50 cursor-pointer"
                  >
                    {isAr ? 'رجوع للقاعدة وتعافي الملك' : 'Return to Base & Heal'}
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.resetBattleKeepEverything()}
                    className="rounded-xl border border-slate-600 bg-slate-800 px-6 py-2 text-xs font-bold text-slate-200 hover:bg-slate-700 cursor-pointer"
                  >
                    {isAr ? 'إعادة تموضع آمنة (بدون حذف أي تقدم)' : 'Safe Reset (keeps all progress)'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Round Victory Summary Modal */}
          {snap.roundVictoryOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
              <div className="w-full max-w-md rounded-2xl border border-amber-400/50 bg-[#111720] p-6 text-center shadow-2xl">
                <Crown className="mx-auto h-10 w-10 text-amber-400" />
                <h2 className="mt-2 text-2xl font-extrabold text-amber-300">
                  {isAr ? 'انتصار الملك حموصة!' : 'King Hamousa Victorious!'}
                </h2>
                <p className="mt-1 text-xs text-slate-300">
                  {isAr
                    ? 'اكتملت الجولة! يمكنك مواصلة اللعب وتوسيع مملكتك بلا حدود.'
                    : 'Round complete! Continue playing and expanding your kingdom.'}
                </p>
                <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl border border-slate-800 bg-[#18202c] p-3 text-xs tabular-nums">
                  <div>
                    <div className="text-slate-400">{isAr ? 'عملات' : 'Coins'}</div>
                    <div className="font-bold text-amber-300">+{snap.stats.roundEarnedCoins}</div>
                  </div>
                  <div>
                    <div className="text-slate-400">{isAr ? 'خشب' : 'Wood'}</div>
                    <div className="font-bold text-amber-500">+{snap.stats.roundEarnedWood}</div>
                  </div>
                  <div>
                    <div className="text-slate-400">{isAr ? 'حجر' : 'Stone'}</div>
                    <div className="font-bold text-slate-200">+{snap.stats.roundEarnedStone}</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => engineRef.current?.continueAfterVictory()}
                  className="mt-5 w-full rounded-xl bg-amber-500 py-2.5 text-sm font-bold text-[#11151b] hover:bg-amber-400 cursor-pointer"
                >
                  {isAr ? 'مواصلة اللعب' : 'Continue Playing'}
                </button>
              </div>
            </div>
          )}

          {/* Game Over Overlay (Respects 4-Attempts Balance!) */}
          {snap.gameOver && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
              <div className="w-full max-w-sm rounded-2xl border border-red-500/50 bg-[#151820] p-6 text-center shadow-2xl">
                <h2 className="text-2xl font-extrabold text-red-400">
                  {attempts > 0
                    ? isAr
                      ? 'سقطت القلعة'
                      : 'Castle Fallen'
                    : isAr
                      ? 'نفدت المحاولات'
                      : 'No Attempts Left'}
                </h2>
                <div className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1 text-xs font-bold text-amber-300 tabular-nums">
                  <KeyRound className="h-3.5 w-3.5" />
                  <span>
                    {isAr
                      ? `المحاولات المتبقية: ${attempts}`
                      : `Remaining attempts: ${attempts}`}
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-300">
                  {attempts > 0
                    ? isAr
                      ? 'تم خصم محاولة واحدة. أعد المعركة للدفاع عن المملكة مع الاحتفاظ بتقدمك!'
                      : 'One attempt was consumed. Retry battle with your progress intact!'
                    : isAr
                      ? 'انتهت محاولاتك الحالية. اضغط لإضافة +4 محاولات ثم واصل اللعب مع حفظ إنجازاتك الدائمة.'
                      : 'You are out of attempts. Restore +4 attempts to keep playing while keeping your permanent achievements.'}
                </p>
                <div className="mt-5 flex flex-col gap-2">
                  {attempts > 0 ? (
                    <button
                      type="button"
                      onClick={() => engineRef.current?.restartGame(false)}
                      className="w-full rounded-xl bg-amber-500 py-2.5 text-sm font-bold text-[#11151b] hover:bg-amber-400 cursor-pointer"
                    >
                      {isAr ? 'إعادة المعركة' : 'Retry Battle'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setRechargeOpen(true)}
                      className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-amber-500 py-2.5 text-sm font-extrabold text-[#11151b] hover:bg-amber-400 cursor-pointer"
                    >
                      <KeyRound className="h-4 w-4" />
                      {isAr ? 'إضافة محاولات (+4)' : 'Add +4 Attempts'}
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={attempts <= 0}
                    onClick={() => engineRef.current?.restartGame(true, true)}
                    className={`w-full rounded-xl border py-2 text-xs font-semibold cursor-pointer ${
                      attempts > 0
                        ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                        : 'border-slate-800 bg-slate-900 text-slate-600 cursor-not-allowed'
                    }`}
                  >
                    {isAr
                      ? 'بدء جولة جديدة (يحفظ الإنجازات الدائمة)'
                      : 'Start Fresh Run (keeps permanent badges)'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Modals */}
          {mapOpen && (
            <MinimapModal
              entities={snap.minimapEntities}
              exploredCells={snap.exploredCells}
              exploredMaxDist={snap.exploredMaxDist}
              currentRing={snap.currentRing}
              kingX={snap.kingX}
              kingZ={snap.kingZ}
              mapHalfSize={snap.mapHalfSize}
              perimeterWallBought={snap.perimeterWallBought}
              capturedCentersCount={snap.capturedCentersCount}
              lang={snap.settings.language}
              onClose={() => setMapOpen(false)}
            />
          )}

          {rechargeOpen && (
            <RechargeModal
              lang={snap.settings.language}
              currentAttempts={attempts}
              totalRecharges={totalRecharges}
              onClose={() => setRechargeOpen(false)}
              onRecharged={(newBal, _added, newTotal) => {
                setAttempts(newBal);
                setTotalRecharges(newTotal);
              }}
            />
          )}

          {snap.activeWallModal && (
            <WallGarrisonModal
              wallId={snap.activeWallModal}
              snap={snap}
              onSetCount={(wid, c) => engineRef.current?.setWallGarrison(wid, c)}
              onUpgradeBuilding={(id) => engineRef.current?.upgradeBuilding(id)}
              onUpgradeArmy={(k) => engineRef.current?.upgradeArmy(k)}
              onBuyWinterGear={() => engineRef.current?.buyWinterGear()}
              onSummonMedic={() => engineRef.current?.summonOrBuyMedic()}
              onClose={() => engineRef.current?.closeWallModal()}
            />
          )}

          {formationOpen && (
            <FormationDrawModal
              initialPoints={snap.customFormation}
              lang={snap.settings.language}
              onSave={(pts) => {
                engineRef.current?.setCustomFormation(pts);
                setFormationOpen(false);
              }}
              onClose={() => setFormationOpen(false)}
            />
          )}

          {pendingPurchase && (
            <PurchaseRoleModal
              title={
                pendingPurchase.type === 'bulk20'
                  ? isAr
                    ? 'شراء دفعة +20 جندي أزرق'
                    : 'Buy +20 Blue Soldiers Pack'
                  : isAr
                    ? UNIT_DEFS[pendingPurchase.kind].nameAr
                    : UNIT_DEFS[pendingPurchase.kind].nameEn
              }
              subtitle={
                pendingPurchase.type === 'bulk20'
                  ? `${snap.bulk20NextCost}💰`
                  : undefined
              }
              lang={snap.settings.language}
              onChoose={(role) => {
                if (pendingPurchase.type === 'bulk20') {
                  engineRef.current?.buyBulk20Troops(role);
                } else {
                  engineRef.current?.recruitUnit(pendingPurchase.kind, role);
                }
                setPendingPurchase(null);
              }}
              onClose={() => setPendingPurchase(null)}
            />
          )}

          {strategyOpen && (
            <StrategyModal
              snap={snap}
              onClose={() => setStrategyOpen(false)}
              onToggleTips={(show) => engineRef.current?.toggleStrategyTips(show)}
              onHireSpy={(rank) => engineRef.current?.hireSpy(rank)}
              onDispatchSpy={(spyId, rid, target) =>
                engineRef.current?.dispatchSpy(spyId, rid, target)
              }
              onRansomSpy={(spyId) => engineRef.current?.ransomSpy(spyId)}
              onBuySiegeEquip={(equipId) => engineRef.current?.buySiegeEquipment(equipId)}
              onSetupSiegeCamp={(rid, gate) => engineRef.current?.setupSiegeCamp(rid, gate)}
              onSendConvoy={(rid) => engineRef.current?.sendSupplyConvoy(rid)}
              onExecuteAssault={(rid) => engineRef.current?.executeSiegeAssault(rid)}
              onStormCastle={(rid) => engineRef.current?.stormCapturedCastle(rid)}
              onUpgradeCity={(rid) => engineRef.current?.upgradeSettlement(rid)}
              onToggleCityAutoGrow={(rid) => engineRef.current?.toggleSettlementAutoGrow(rid)}
              onSetCityPriority={(rid, priority) =>
                engineRef.current?.setSettlementPriority(rid, priority)
              }
              onSetCityDistrict={(rid, district) =>
                engineRef.current?.setSettlementDistrict(rid, district)
              }
              onAutoSuggestCity={(rid) => engineRef.current?.autoSuggestSettlement(rid)}
              onDemolishBuilding={(rid) => engineRef.current?.demolishSettlementBuilding(rid)}
            />
          )}

          {settingsOpen && (
            <SettingsModal
              settings={snap.settings}
              platform={snap.selectedPlatform}
              updateState={updateState}
              cloudUser={cloudUser}
              cloudSyncing={cloudSyncing}
              lastCloudSyncAt={lastCloudSyncAt}
              cloudError={cloudError}
              onGoogleSignIn={handleGoogleSignIn}
              onManualCloudSync={handleManualCloudSync}
              onSignOut={handleSignOut}
              onCheckUpdate={() => void checkServerVersion().then(setUpdateState)}
              onForceUpdate={() => void forceUpdateNow()}
              onClose={() => setSettingsOpen(false)}
              onUpdateSettings={(partial) => engineRef.current?.updateSettings(partial)}
              onSetPlatform={(p) => engineRef.current?.setPlatform(p, true)}
              onToggleTouchEdit={() => setEditingTouch(true)}
              onResetRunOnly={() => engineRef.current?.restartGame(true, true)}
              onGetAudioStats={() => engineRef.current?.getAudioProfilerStats() ?? null}
              onRunAudioStressTest={(count, scenario) =>
                engineRef.current?.runAudioStressTest(count, scenario) ?? null
              }
              onPreviewMusic={(state) => engineRef.current?.previewMusicState(state)}
              onPreviewCommander={(role) => engineRef.current?.previewCommanderCall(role)}
              activeFormation={snap.activeFormation}
              performanceProfile={snap.performanceProfile}
              showPerfOverlay={snap.showPerfOverlay}
              onSetPerformanceProfile={(p) => engineRef.current?.setPerformanceProfile(p)}
              onSetFormation={(f) => engineRef.current?.setFormationType(f)}
              onTogglePerfOverlay={(show) => engineRef.current?.setShowPerfOverlay(show)}
              onGetPerfMetrics={() => engineRef.current?.getPerformanceMetrics() ?? null}
              onRunStressTest={(sc) =>
                engineRef.current?.runStressTest(sc) ?? Promise.resolve(null)
              }
              onExportPerfReport={() => engineRef.current?.exportPerformanceReport() ?? null}
            />
          )}

          {snap.showPerfOverlay && (
            <LivePerfHudOverlay
              isAr={isAr}
              getMetrics={() => engineRef.current?.getPerformanceMetrics() ?? null}
            />
          )}

          {/* Mandatory First-Launch Account Gate (Name + Secret Code OR Google Sign-In, NO guest bypass!) */}
          {authReady && !cloudUser && (
            <GoogleSignInGate
              isAr={isAr}
              loading={authLoading}
              syncing={cloudSyncing}
              error={cloudError}
              onGoogleSignIn={handleGoogleSignIn}
              onRegisterWithNameAndCode={handleRegisterWithNameAndCode}
              onLoginWithNameAndCode={handleLoginWithNameAndCode}
            />
          )}
        </>
      )}
    </div>
  );
}
