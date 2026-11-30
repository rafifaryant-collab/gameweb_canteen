/**
 * Online Leaderboard Module (Supabase with graceful offline fallback).
 */
window.LeaderboardManager = (function () {
  const NICKNAME_REGEX = /^[a-zA-Z0-9 _-]{2,16}$/;

  function validateNickname(raw) {
    const cleaned = String(raw || '').trim();
    if (!NICKNAME_REGEX.test(cleaned)) {
      return {
        valid: false,
        error: 'Nickname must be 2–16 characters (letters, numbers, spaces, _ or -).',
      };
    }
    return { valid: true, value: cleaned };
  }

  function validateScore(raw) {
    const num = Math.floor(Number(raw));
    if (!Number.isFinite(num) || num < 0 || num > 999999) {
      return { valid: false, error: 'Invalid score value.' };
    }
    return { valid: true, value: num };
  }

  async function fetchTopScores() {
    const sb = window.CanteenSupabase;
    if (!sb || !sb.isConfigured || !sb.client) {
      return {
        ok: false,
        offline: true,
        message: 'Online leaderboard not configured yet. See README.md to connect Supabase.',
        rows: [],
      };
    }

    try {
      const { data, error } = await sb.client
        .from(sb.tableName)
        .select('id, nickname, score, created_at')
        .order('score', { ascending: false })
        .limit(10);

      if (error) throw error;
      return {
        ok: true,
        offline: false,
        message: 'Live Top 10 Leaderboard',
        rows: Array.isArray(data) ? data : [],
      };
    } catch (err) {
      return {
        ok: false,
        offline: true,
        message: 'Could not reach leaderboard server. Playing in offline mode.',
        rows: [],
        error: err,
      };
    }
  }

  async function submitScore(nicknameRaw, scoreRaw) {
    const nameCheck = validateNickname(nicknameRaw);
    if (!nameCheck.valid) {
      return { ok: false, message: nameCheck.error };
    }

    const scoreCheck = validateScore(scoreRaw);
    if (!scoreCheck.valid) {
      return { ok: false, message: scoreCheck.error };
    }

    window.StorageManager?.saveNickname(nameCheck.value);

    const sb = window.CanteenSupabase;
    if (!sb || !sb.isConfigured || !sb.client) {
      return {
        ok: false,
        message: 'Saved locally! Configure Supabase in config/supabase.js for online ranking.',
      };
    }

    try {
      const { error } = await sb.client.from(sb.tableName).insert([
        {
          nickname: nameCheck.value,
          score: scoreCheck.value,
        },
      ]);
      if (error) throw error;
      return { ok: true, message: 'Score saved to online leaderboard!' };
    } catch {
      return {
        ok: false,
        message: 'Network error while saving score. Your local high score is safe!',
      };
    }
  }

  return {
    validateNickname,
    validateScore,
    fetchTopScores,
    submitScore,
  };
})();
