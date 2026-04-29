import { useState, useEffect, createContext, useContext, ReactNode, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { User, Session } from '@supabase/supabase-js';

type AppRole = 'admin' | 'engineer' | 'operator' | 'owner' | 'support';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  roles: AppRole[];
  fullName: string | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signUp: (email: string, password: string, fullName: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
  hasRole: (role: AppRole) => boolean;
  deleteAccount: () => Promise<{ error: Error | null }>;
  forceSync: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

async function ensureProfileExists(userId: string, fallbackName: string | null) {
  console.log('[Auth] Verificando perfil para:', userId);
  const { data, error } = await supabase
    .from('profiles')
    .select('id')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) console.error('[Auth] Erro ao verificar perfil:', error);
  if (!data) {
    console.log('[Auth] Perfil não encontrado, criando...');
    const { error: insertErr } = await supabase
      .from('profiles')
      .insert({ user_id: userId, full_name: fallbackName || 'Usuário' });
    if (insertErr) console.error('[Auth] Erro ao criar perfil:', insertErr);
    else console.log('[Auth] Perfil criado com sucesso');
  }
}

async function ensureRoleExists(userId: string) {
  console.log('[Auth] Verificando role para:', userId);
  const { data, error } = await supabase
    .from('user_roles')
    .select('role')
    .eq('user_id', userId);
  if (error) console.error('[Auth] Erro ao verificar roles:', error);
  if (!data || data.length === 0) {
    console.log('[Auth] Nenhuma role encontrada, atribuindo operator...');
    const { error: insertErr } = await supabase
      .from('user_roles')
      .insert({ user_id: userId, role: 'operator' });
    if (insertErr) console.error('[Auth] Erro ao criar role:', insertErr);
    else console.log('[Auth] Role operator atribuída');
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  // Optimistic UI: read from localStorage first
  const cachedRoles = (() => { try { const r = localStorage.getItem('cached_roles'); return r ? JSON.parse(r) as AppRole[] : []; } catch { return []; } })();
  const cachedName = localStorage.getItem('cached_fullName');

  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [roles, setRoles] = useState<AppRole[]>(cachedRoles);
  const [fullName, setFullName] = useState<string | null>(cachedName);
  const [loading, setLoading] = useState(true);

  const fetchRoles = async (userId: string): Promise<AppRole[]> => {
    console.log('[Auth] Buscando roles para:', userId);
    const { data, error } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', userId);
    if (error) console.error('[Auth] Erro ao buscar roles:', error);
    const r = data ? data.map(r => r.role as AppRole) : [];
    console.log('[Auth] Roles encontradas:', r);
    setRoles(r);
    if (r.length > 0) localStorage.setItem('cached_roles', JSON.stringify(r));
    return r;
  };

  const fetchProfile = async (userId: string) => {
    console.log('[Auth] Buscando perfil para:', userId);
    const { data, error } = await supabase
      .from('profiles')
      .select('full_name')
      .eq('user_id', userId)
      .maybeSingle();
    if (error) console.error('[Auth] Erro ao buscar perfil:', error);
    if (data) {
      console.log('[Auth] Perfil encontrado:', data.full_name);
      setFullName(data.full_name);
      if (data.full_name) localStorage.setItem('cached_fullName', data.full_name);
    }
  };

  const loadUserData = async (userId: string, userName: string | null) => {
    await ensureProfileExists(userId, userName);
    await ensureRoleExists(userId);
    await fetchRoles(userId);
    await fetchProfile(userId);
  };

  useEffect(() => {
    console.log('[Auth] Iniciando listener de autenticação');
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      console.log('[Auth] Evento:', event, '| Sessão:', !!session);
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        const name = session.user.user_metadata?.full_name || session.user.email;
        setTimeout(() => loadUserData(session.user.id, name), 0);
      } else {
        setRoles([]);
        setFullName(null);
      }
      setLoading(false);
    });

    supabase.auth.getSession().then(({ data: { session }, error }) => {
      console.log('[Auth] Sessão inicial:', !!session, error ? `Erro: ${error.message}` : '');
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        const name = session.user.user_metadata?.full_name || session.user.email;
        loadUserData(session.user.id, name);
      }
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  const signIn = async (email: string, password: string) => {
    console.log('[Auth] Tentando login:', email);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) console.error('[Auth] Erro no login:', error.message);
    else console.log('[Auth] Login bem-sucedido');
    return { error: error as Error | null };
  };

  const signUp = async (email: string, password: string, fullName: string) => {
    console.log('[Auth] Tentando cadastro:', email);
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { full_name: fullName } },
      });
      if (error) {
        // Handle "User already registered" by suggesting login
        if (error.message?.includes('already') || error.message?.includes('User already registered')) {
          console.warn('[Auth] Usuário já existe, tentando login automático...');
          const { error: loginErr } = await supabase.auth.signInWithPassword({ email, password });
          if (loginErr) {
            return { error: new Error('Este e-mail já possui cadastro. Tente fazer login ou recuperar a senha.') };
          }
          return { error: null };
        }
        console.error('[Auth] Erro no cadastro:', error.message);
        return { error: error as Error | null };
      }
      console.log('[Auth] Cadastro bem-sucedido');
      return { error: null };
    } catch (err: any) {
      console.error('[Auth] Exceção no cadastro:', err);
      return { error: err as Error };
    }
  };

  const signOut = async () => {
    console.log('[Auth] Hard reset: saindo e limpando storage...');
    await supabase.auth.signOut();
    setUser(null);
    setSession(null);
    setRoles([]);
    setFullName(null);
    localStorage.clear();
    sessionStorage.clear();
    console.log('[Auth] Storage limpo. Redirecionando...');
    window.location.href = '/auth';
  };

  const deleteAccount = async () => {
    console.log('[Auth] Solicitação de exclusão de conta');
    if (!user) return { error: new Error('Sem usuário logado') };
    const { error: roleErr } = await supabase.from('user_roles').delete().eq('user_id', user.id);
    if (roleErr) console.error('[Auth] Erro ao remover roles:', roleErr);
    const { error: profileErr } = await supabase.from('profiles').delete().eq('user_id', user.id);
    if (profileErr) console.error('[Auth] Erro ao remover perfil:', profileErr);
    await supabase.auth.signOut();
    localStorage.clear();
    sessionStorage.clear();
    return { error: null };
  };

  const forceSync = useCallback(async () => {
    if (!user) return;
    console.log('[Auth] Force sync iniciado...');
    await loadUserData(user.id, user.user_metadata?.full_name || user.email || null);
    console.log('[Auth] Force sync completo');
  }, [user]);

  const hasRole = (role: AppRole) => roles.includes(role);

  return (
    <AuthContext.Provider value={{ user, session, roles, fullName, loading, signIn, signUp, signOut, hasRole, deleteAccount, forceSync }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
