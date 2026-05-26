import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const supabaseConfigError =
  !supabaseUrl || !supabaseAnonKey ? 'Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY' : null

export const supabase = !supabaseConfigError ? createClient(supabaseUrl as string, supabaseAnonKey as string) : null
