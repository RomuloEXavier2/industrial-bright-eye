import { useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { Navigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from 'sonner';
import { Factory, ArrowLeft } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';

export default function Auth() {
  const { user, loading } = useAuth();
  const [mode, setMode] = useState<'login' | 'signup' | 'forgot'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showResend, setShowResend] = useState(false);
  const { signIn, signUp } = useAuth();

  if (loading) return <div className="flex items-center justify-center min-h-screen bg-background"><div className="text-muted-foreground">Loading...</div></div>;
  if (user) return <Navigate to="/" replace />;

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
        toast.success('Password reset email sent! Check your inbox.');
      }
      return;
    }

    if (mode === 'login') {
      const { error } = await signIn(email, password);
      setSubmitting(false);
      if (error) {
        if (error.message?.includes('Email not confirmed')) {
          setShowResend(true);
        }
        toast.error(error.message);
      }
    } else {
      const { error } = await signUp(email, password, fullName);
      setSubmitting(false);
      if (error) {
        toast.error(error.message);
      } else {
        toast.success('Account created! Check your email to confirm.');
        setShowResend(true);
      }
    }
  };

  const handleResendConfirmation = async () => {
    if (!email) {
      toast.error('Enter your email first');
      return;
    }
    const { error } = await supabase.auth.resend({ type: 'signup', email });
    if (error) {
      toast.error(error.message);
    } else {
      toast.success('Confirmation email resent! Check your inbox.');
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen bg-background p-4">
      <Card className="w-full max-w-md border-border bg-card">
        <CardHeader className="text-center space-y-4">
          <div className="mx-auto w-16 h-16 rounded-xl bg-primary/10 flex items-center justify-center">
            <Factory className="w-8 h-8 text-primary" />
          </div>
          <CardTitle className="text-2xl font-bold text-card-foreground">
            Industrial Monitor
          </CardTitle>
          <p className="text-muted-foreground text-sm">
            {mode === 'login' ? 'Sign in to your account' : mode === 'signup' ? 'Create a new account' : 'Reset your password'}
          </p>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <div className="space-y-2">
                <Label htmlFor="name" className="text-secondary-foreground">Full Name</Label>
                <Input id="name" value={fullName} onChange={e => setFullName(e.target.value)} placeholder="John Doe" className="bg-secondary border-border text-foreground" />
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="email" className="text-secondary-foreground">Email</Label>
              <Input id="email" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@company.com" required className="bg-secondary border-border text-foreground" />
            </div>
            {mode !== 'forgot' && (
              <div className="space-y-2">
                <Label htmlFor="password" className="text-secondary-foreground">Password</Label>
                <Input id="password" type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="••••••••" required minLength={6} className="bg-secondary border-border text-foreground" />
              </div>
            )}
            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting ? 'Processing...' : mode === 'login' ? 'Sign In' : mode === 'signup' ? 'Create Account' : 'Send Reset Link'}
            </Button>
          </form>

          {mode === 'login' && (
            <button onClick={() => setMode('forgot')} className="block w-full text-center mt-3 text-xs text-muted-foreground hover:text-primary transition-colors">
              Forgot your password?
            </button>
          )}

          {showResend && mode !== 'forgot' && (
            <Button variant="outline" size="sm" onClick={handleResendConfirmation} className="w-full mt-3 text-xs">
              Resend Confirmation Email
            </Button>
          )}

          <div className="mt-4 text-center">
            {mode === 'forgot' ? (
              <button onClick={() => setMode('login')} className="text-sm text-primary hover:underline inline-flex items-center gap-1">
                <ArrowLeft className="h-3 w-3" /> Back to Sign In
              </button>
            ) : (
              <button onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setShowResend(false); }} className="text-sm text-primary hover:underline">
                {mode === 'login' ? "Don't have an account? Sign up" : 'Already have an account? Sign in'}
              </button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
