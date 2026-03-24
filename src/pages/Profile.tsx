import { useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { User, Shield, Mail, Clock, Trash2, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { useNavigate } from 'react-router-dom';

const roleLabelMap: Record<string, string> = {
  admin: 'Administrador',
  engineer: 'Engenheiro',
  operator: 'Operador',
  owner: 'Proprietário',
  support: 'Suporte',
};

const roleColorMap: Record<string, string> = {
  admin: 'bg-destructive/20 text-destructive border-destructive/30',
  engineer: 'bg-primary/20 text-primary border-primary/30',
  operator: 'bg-status-active/20 text-status-active border-status-active/30',
  owner: 'bg-amber-500/20 text-amber-400 border-amber-500/30',
  support: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
};

export default function Profile() {
  const { user, roles, fullName, signOut, deleteAccount, forceSync } = useAuth();
  const [deleteDialog, setDeleteDialog] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const navigate = useNavigate();

  const handleDelete = async () => {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    setDeleting(true);
    const { error } = await deleteAccount();
    setDeleting(false);
    if (error) {
      toast.error('Erro ao remover conta: ' + error.message);
    } else {
      toast.success('Conta removida com sucesso. Seus dados foram apagados.');
      window.location.href = '/auth';
    }
  };

  const handleForceSync = async () => {
    setSyncing(true);
    await forceSync();
    setSyncing(false);
    toast.success('Dados sincronizados com sucesso!');
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold font-mono text-foreground">Meu Perfil</h1>

      <Card className="glass rounded-2xl">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-card-foreground">
            <User className="h-5 w-5 text-primary" />
            Informações da Conta
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {fullName && (
            <div className="flex items-center gap-3 p-3 rounded-lg bg-secondary/30">
              <User className="h-4 w-4 text-muted-foreground" />
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wider">Nome</p>
                <p className="text-foreground font-mono">{fullName}</p>
              </div>
            </div>
          )}

          <div className="flex items-center gap-3 p-3 rounded-lg bg-secondary/30">
            <Mail className="h-4 w-4 text-muted-foreground" />
            <div>
              <p className="text-xs text-muted-foreground uppercase tracking-wider">E-mail</p>
              <p className="text-foreground font-mono">{user?.email}</p>
            </div>
          </div>

          <div className="flex items-center gap-3 p-3 rounded-lg bg-secondary/30">
            <Clock className="h-4 w-4 text-muted-foreground" />
            <div>
              <p className="text-xs text-muted-foreground uppercase tracking-wider">Membro desde</p>
              <p className="text-foreground font-mono">
                {user?.created_at ? new Date(user.created_at).toLocaleDateString('pt-BR') : '—'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 p-3 rounded-lg bg-secondary/30">
            <Shield className="h-4 w-4 text-muted-foreground" />
            <div>
              <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Papéis Atribuídos</p>
              <div className="flex flex-wrap gap-2">
                {roles.length === 0 ? (
                  <span className="text-muted-foreground text-sm">Nenhum papel atribuído</span>
                ) : (
                  roles.map(role => (
                    <Badge key={role} variant="outline" className={roleColorMap[role] || ''}>
                      {roleLabelMap[role] || role}
                    </Badge>
                  ))
                )}
              </div>
            </div>
          </div>

          <p className="text-xs text-muted-foreground italic">
            Os papéis são gerenciados pelo administrador do sistema e não podem ser alterados aqui.
          </p>
        </CardContent>
      </Card>

      <Card className="glass rounded-2xl">
        <CardContent className="p-6 space-y-3">
          <Button variant="outline" onClick={handleForceSync} disabled={syncing} className="w-full">
            <RefreshCw className={`h-4 w-4 mr-2 ${syncing ? 'animate-spin' : ''}`} />
            {syncing ? 'Sincronizando...' : 'Forçar Sincronização de Dados'}
          </Button>
          <Button variant="destructive" onClick={signOut} className="w-full">
            Sair da Conta
          </Button>
          <Button variant="outline" onClick={() => { setDeleteDialog(true); setConfirmDelete(false); }} className="w-full text-destructive border-destructive/30 hover:bg-destructive/10">
            <Trash2 className="h-4 w-4 mr-2" /> Remover Minha Conta
          </Button>
        </CardContent>
      </Card>

      <Dialog open={deleteDialog} onOpenChange={setDeleteDialog}>
        <DialogContent className="glass-strong rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-destructive font-mono">Remover Conta</DialogTitle>
            <DialogDescription className="text-muted-foreground">
              {!confirmDelete
                ? 'Tem certeza que deseja remover sua conta? Todos os seus dados serão apagados permanentemente.'
                : '⚠️ ATENÇÃO: Esta ação é irreversível! Clique novamente para confirmar a exclusão definitiva da sua conta.'}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setDeleteDialog(false)}>Cancelar</Button>
            <Button variant="destructive" onClick={handleDelete} disabled={deleting}>
              {deleting ? 'Removendo...' : confirmDelete ? 'CONFIRMAR EXCLUSÃO DEFINITIVA' : 'Sim, remover minha conta'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
