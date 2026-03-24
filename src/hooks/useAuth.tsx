import { useState, useEffect, createContext, useContext, ReactNode } from 'react';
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
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [roles, setRoles] = useState<AppRole[]>([]);
  const [fullName, setFullName] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchRoles = async (userId: string) => {
    console.log('[Auth] Buscando roles para:', userId);
    const { data, error } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', userId);
    if (error) {
      console.error('[Auth] Erro ao buscar roles:', error);
    }
    if (data) {
      const r = data.map(r => r.role as AppRole);
      console.log('[Auth] Roles encontradas:', r);
      setRoles(r);
    }
  };

  const fetchProfile = async (userId: string) => {
    console.log('[Auth] Buscando perfil para:', userId);
    const { data, error } = await supabase
      .from('profiles')
      .select('full_name')
      .eq('user_id', userId)
      .maybeSingle();
    if (error) {
      console.error('[Auth] Erro ao buscar perfil:', error);
    }
    if (data) {
      console.log('[Auth] Perfil encontrado:', data.full_name);
      setFullName(data.full_name);
    }
  };

  useEffect(() => {
    console.log('[Auth] Iniciando listener de autenticação');
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      console.log('[Auth] Evento:', event, '| Sessão:', !!session);
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        setTimeout(() => {
          fetchRoles(session.user.id);
          fetchProfile(session.user.id);
        }, 0);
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
        fetchRoles(session.user.id);
        fetchProfile(session.user.id);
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
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName } },
    });
    if (error) console.error('[Auth] Erro no cadastro:', error.message);
    else console.log('[Auth] Cadastro bem-sucedido');
    return { error: error as Error | null };
  };

  const signOut = async () => {
    console.log('[Auth] Saindo...');
    await supabase.auth.signOut();
  };

  const deleteAccount = async () => {
    console.log('[Auth] Solicitação de exclusão de conta');
    // Delete user data from public tables, then sign out
    // The actual auth.users deletion requires an edge function with service role
    if (!user) return { error: new Error('Sem usuário logado') };
    const { error: roleErr } = await supabase.from('user_roles').delete().eq('user_id', user.id);
    if (roleErr) console.error('[Auth] Erro ao remover roles:', roleErr);
    const { error: profileErr } = await supabase.from('profiles').delete().eq('user_id', user.id);
    if (profileErr) console.error('[Auth] Erro ao remover perfil:', profileErr);
    await supabase.auth.signOut();
    return { error: null };
  };

  const hasRole = (role: AppRole) => roles.includes(role);

  return (
    <AuthContext.Provider value={{ user, session, roles, fullName, loading, signIn, signUp, signOut, hasRole, deleteAccount }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
