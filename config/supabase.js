/**
 * Supabase Public Client Configuration
 * ------------------------------------
 * SECURITY NOTE:
 * - Only use your project's PUBLIC `anon` key here.
 * - NEVER put a `service_role` key in frontend code.
 * - Enable Row Level Security (RLS) on the `leaderboard` table (see README.md).
 */
(function (global) {
  const SUPABASE_URL = 'https://YOUR_PROJECT_ID.supabase.co';
  const SUPABASE_ANON_KEY = 'YOUR_PUBLIC_ANON_KEY';

  const isConfigured =
    SUPABASE_URL.startsWith('https://') &&
    !SUPABASE_URL.includes('YOUR_PROJECT_ID') &&
    SUPABASE_ANON_KEY.length > 20 &&
    !SUPABASE_ANON_KEY.includes('YOUR_PUBLIC_ANON_KEY');

  let client = null;
  if (isConfigured && global.supabase && typeof global.supabase.createClient === 'function') {
    client = global.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  }

  global.CanteenSupabase = {
    isConfigured,
    client,
    tableName: 'leaderboard',
  };
})(window);
