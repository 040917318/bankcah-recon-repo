import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://rhlvprfkqgiulknlwkmt.supabase.co';
const supabaseKey = 'sb_publishable_vFOZ9gN5MunKgtdXAkJkCw_1ZKWX51g';

export const supabase = createClient(supabaseUrl, supabaseKey);
