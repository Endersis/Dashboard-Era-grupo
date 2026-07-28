import { createClient } from '@supabase/supabase-js'

const supabaseUrl = 'https://seezjgtmhhfdpecfqawo.supabase.co'
const supabaseAnonKey = 'sb_publishable_ipM1lGwBhuiFCDDKV0HnBQ_C50rs85M'

export const supabase = createClient(supabaseUrl, supabaseAnonKey)