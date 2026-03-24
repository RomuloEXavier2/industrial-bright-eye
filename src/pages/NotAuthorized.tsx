import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ShieldX, LogOut } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';

export default function NotAuthorized() {
  const handleGoHome = () => {
    window.location.href = '/';
  };

  const handleLogoutAndRetry = async () => {
    await supabase.auth.signOut();
    localStorage.clear();
    sessionStorage.clear();
    window.location.href = '/auth';
  };

  return (
    <div className="flex items-center justify-center min-h-screen bg-background p-4">
      <Card className="w-full max-w-md glass-strong rounded-2xl text-center">
        <CardContent className="p-8 space-y-6">
          <div className="mx-auto w-20 h-20 rounded-2xl bg-destructive/10 flex items-center justify-center">
            <ShieldX className="w-10 h-10 text-destructive" />
          </div>
          <div className="space-y-2">
            <h1 className="text-3xl font-bold font-mono text-card-foreground">403</h1>
            <p className="text-lg text-muted-foreground">Acesso Negado</p>
            <p className="text-sm text-muted-foreground">
              Você não tem permissão para acessar esta página. Entre em contato com o administrador para solicitar acesso.
            </p>
          </div>
          <div className="space-y-3">
            <Button onClick={handleGoHome} className="w-full">
              Voltar ao Painel
            </Button>
            <Button variant="outline" onClick={handleLogoutAndRetry} className="w-full text-destructive border-destructive/30 hover:bg-destructive/10">
              <LogOut className="h-4 w-4 mr-2" /> Deslogar e Tentar com Outra Conta
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
