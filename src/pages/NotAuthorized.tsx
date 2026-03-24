import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ShieldX } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export default function NotAuthorized() {
  const navigate = useNavigate();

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
          <Button onClick={() => navigate('/')} className="w-full">
            Voltar ao Painel
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
