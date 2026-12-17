import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://xbspfygljovbiwbabac.supabase.co';
const supabaseAnonKey = 'sb_publishable_Nn3l5t56ASoPHPZp0e3jNg_DcCYYBXN';

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
});
