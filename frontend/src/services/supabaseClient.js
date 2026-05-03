import { createClient } from '@supabase/supabase-js'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { Platform } from 'react-native'

const supabaseUrl = 'https://yflcatnaiyuezrvzgvvi.supabase.co'
const supabaseAnonKey = 'sb_publishable_zp8Z0Xv3cEWixQYbt7ta9w_Vtjbx_4V' // ⚠️ reemplaza por la correcta

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: Platform.OS === 'web' ? undefined : AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
})