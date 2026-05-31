import { useCallback } from 'react';
import useSessionStore from '../store/useSessionStore';
import useComboStore from '../store/useComboStore';
import { useToast } from '../components/gamification/XPToast';
import { getApiBase } from '../lib/apiBase';

const XP_TABLE = {
  paste_content: 10,
  fix_gap: 25,
  fix_misconception: 50,
  complete_mission: 75,
  seven_day_streak_bonus: 100,
  challenge_correct: 20,
  beat_boss: 500,
  export_brain: 5,
  voice_input: 15,
};

export default function useXPEngine() {
  const addXP = useSessionStore(s => s.addXP);
  const { addToast } = useToast();
  const registerFix = useComboStore(s => s.registerFix);

  const awardXP = useCallback((action, customAmount) => {
    const base = customAmount || XP_TABLE[action] || 0;
    const combo = useComboStore.getState();
    const amount = base * combo.multiplier;

    const { leveled, newLevel } = addXP(amount);

    // XP toast
    addToast({
      type: 'xp_gain',
      message: `${amount} XP — ${action.replace(/_/g, ' ')}`,
    });

    // Level up toast
    if (leveled) {
      addToast({
        type: 'level_up',
        message: `${newLevel.title}`,
      });
    }

    // Sync to server (must use API host on Vercel — relative /api would hit the SPA origin)
    const uuid = useSessionStore.getState().uuid;
    const API = getApiBase();
    fetch(`${API}/api/gamify/xp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ uuid, action, amount })
    }).catch(() => {}); // silent fail for offline

    return { amount, leveled };
  }, [addXP, addToast]);

  const awardFix = useCallback((isMisconception) => {
    const { combo, multiplier, changed } = registerFix();

    if (changed && multiplier > 1) {
      addToast({
        type: 'combo',
        message: `${multiplier}`,
      });
    }

    return awardXP(isMisconception ? 'fix_misconception' : 'fix_gap');
  }, [registerFix, awardXP, addToast]);

  return { awardXP, awardFix, XP_TABLE };
}
