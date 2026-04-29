// Cliente Supabase compartilhado.
// Importe assim:  import { supabase } from "@/integrations/supabase/client";
import { createClient } from '@supabase/supabase-js';
import type { Database } from './types';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_PUBLISHABLE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) {
  throw new Error(
    '[Supabase] Variáveis VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY ' +
    'não foram encontradas. Copie .env.example para .env.local e preencha as chaves.'
  );
}

// localStorage não existe em Node — checagem leve para SSR/ambiente de teste.
const storage = typeof window !== 'undefined' ? window.localStorage : undefined;

export const supabase = createClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    storage,
    persistSession: true,
    autoRefreshToken: true,
  },
});