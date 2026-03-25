import { useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { Navigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { toast } from 'sonner';
import { Factory, ArrowLeft } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';

export default function Auth() {
  const { user, loading, roles } = useAuth();
  const [mode, setMode] = useState<'login' | 'signup' | 'forgot'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showResend, setShowResend] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const { signIn, signUp } = useAuth();

  if (loading) return (
    <div className="flex items-center justify-center min-h-screen bg-background">
      <div className="text-muted-foreground font-mono">Carregando...</div>
    </div>
  );
  if (user) {
    if (roles.includes('operator') && roles.length === 1) return <Navigate to="/operator" replace />;
    if (roles.some(r => ['admin', 'engineer', 'support', 'owner'].includes(r))) return <Navigate to="/" replace />;
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    if (mode === 'forgot') {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      setSubmitting(false);
      if (error) {
        toast.error(error.message);
      } else {
        toast.success('E-mail de recuperação enviado! Verifique sua caixa de entrada.');
      }
      return;
    }

    if (mode === 'login') {
      const { error } = await signIn(email, password);
      setSubmitting(false);
      if (error) {
        if (error.message?.includes('Email not confirmed')) {
          setShowResend(true);
          toast.error('E-mail não confirmado. Por favor, verifique sua caixa de entrada ou reenvie o e-mail de confirmação.');
        } else if (error.message?.includes('Invalid login credentials')) {
          toast.error('Credenciais inválidas. Verifique seu e-mail e senha.');
        } else {
          toast.error(error.message);
        }
      } else {
        toast.success('Login realizado com sucesso!');
      }
    } else {
      const { error } = await signUp(email, password, fullName);
      setSubmitting(false);
      if (error) {
        toast.error(error.message);
      } else {
        toast.success('Conta criada com sucesso!');
      }
    }
  };

  const handleResendConfirmation = async () => {
    if (!email) {
      toast.error('Digite seu e-mail primeiro');
      return;
    }
    const { error } = await supabase.auth.resend({ type: 'signup', email });
    if (error) {
      toast.error(error.message);
    } else {
      toast.success('E-mail de confirmação reenviado! Verifique sua caixa de entrada.');
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen bg-background p-4">
      <Card className="w-full max-w-md glass-strong rounded-2xl shadow-2xl">
        <CardHeader className="text-center space-y-4">
          <div className="mx-auto w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center status-glow-active">
            <Factory className="w-8 h-8 text-primary" />
          </div>
          <CardTitle className="text-2xl font-bold text-card-foreground">
            Industrial Monitor
          </CardTitle>
          <p className="text-muted-foreground text-sm">
            {mode === 'login' ? 'Acesse sua conta' : mode === 'signup' ? 'Crie uma nova conta' : 'Recupere sua senha'}
          </p>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <div className="space-y-2">
                <Label htmlFor="name" className="text-secondary-foreground">Nome Completo</Label>
                <Input id="name" value={fullName} onChange={e => setFullName(e.target.value)} placeholder="João Silva" className="bg-secondary/50 border-border text-foreground" />
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="email" className="text-secondary-foreground">E-mail</Label>
              <Input id="email" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="voce@empresa.com" required className="bg-secondary/50 border-border text-foreground" />
            </div>
            {mode !== 'forgot' && (
              <div className="space-y-2">
                <Label htmlFor="password" className="text-secondary-foreground">Senha</Label>
                <Input id="password" type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="••••••••" required minLength={6} className="bg-secondary/50 border-border text-foreground" />
              </div>
            )}

            {mode === 'login' && (
              <div className="flex items-center gap-2">
                <Checkbox id="remember" checked={rememberMe} onCheckedChange={(c) => setRememberMe(!!c)} />
                <Label htmlFor="remember" className="text-sm text-muted-foreground cursor-pointer">Lembrar de mim</Label>
              </div>
            )}

            <Button type="submit" className="w-full h-12 text-base" disabled={submitting}>
              {submitting ? 'Processando...' : mode === 'login' ? 'Entrar' : mode === 'signup' ? 'Criar Conta' : 'Enviar Link de Recuperação'}
            </Button>
          </form>

          {mode === 'login' && (
            <button onClick={() => setMode('forgot')} className="block w-full text-center mt-3 text-xs text-muted-foreground hover:text-primary transition-colors">
              Esqueci minha senha
            </button>
          )}

          {showResend && mode !== 'forgot' && (
            <Button variant="outline" size="sm" onClick={handleResendConfirmation} className="w-full mt-3 text-xs">
              Reenviar E-mail de Confirmação
            </Button>
          )}

          <div className="mt-4 text-center">
            {mode === 'forgot' ? (
              <button onClick={() => setMode('login')} className="text-sm text-primary hover:underline inline-flex items-center gap-1">
                <ArrowLeft className="h-3 w-3" /> Voltar para Login
              </button>
            ) : (
              <button onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setShowResend(false); }} className="text-sm text-primary hover:underline">
                {mode === 'login' ? 'Não tem conta? Cadastre-se' : 'Já tem conta? Entrar'}
              </button>
            )}
          </div>
          <button
            onClick={() => { localStorage.clear(); sessionStorage.clear(); window.location.reload(); }}
            className="block w-full text-center mt-4 text-xs text-muted-foreground/60 hover:text-destructive transition-colors"
          >
            Limpar Cache e Sair
          </button>
        </CardContent>
      </Card>
    </div>
  );
}
