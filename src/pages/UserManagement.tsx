import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Users, Search } from 'lucide-react';
import { toast } from 'sonner';

const ROLES = ['admin', 'engineer', 'operator', 'owner', 'support'] as const;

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

interface UserRow {
  user_id: string;
  full_name: string | null;
  role: string;
  role_id: string;
}

export default function UserManagement() {
  const { hasRole } = useAuth();
  const [users, setUsers] = useState<UserRow[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const canManage = hasRole('admin') || hasRole('support');

  const fetchUsers = async () => {
    setLoading(true);
    const { data: rolesData, error: rolesError } = await supabase
      .from('user_roles')
      .select('id, user_id, role');

    if (rolesError) {
      console.error('[UserMgmt] Erro ao buscar roles:', rolesError);
      toast.error('Erro ao carregar usuários');
      setLoading(false);
      return;
    }

    const userIds = [...new Set((rolesData || []).map(r => r.user_id))];
    const { data: profilesData, error: profilesError } = await supabase
      .from('profiles')
      .select('user_id, full_name')
      .in('user_id', userIds);

    if (profilesError) {
      console.error('[UserMgmt] Erro ao buscar perfis:', profilesError);
    }

    const profileMap = new Map((profilesData || []).map(p => [p.user_id, p.full_name]));

    const rows: UserRow[] = (rolesData || []).map(r => ({
      user_id: r.user_id,
      full_name: profileMap.get(r.user_id) || '—',
      role: r.role,
      role_id: r.id,
    }));

    setUsers(rows);
    setLoading(false);
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleRoleChange = async (roleId: string, userId: string, newRole: string) => {
    console.log('[UserMgmt] Alterando role:', { roleId, userId, newRole });
    const { error } = await supabase
      .from('user_roles')
      .update({ role: newRole as any })
      .eq('id', roleId);

    if (error) {
      console.error('[UserMgmt] Erro ao atualizar role:', error);
      toast.error('Erro ao alterar papel: ' + error.message);
    } else {
      toast.success('Papel atualizado com sucesso!');
      fetchUsers();
    }
  };

  const filtered = users.filter(u =>
    (u.full_name || '').toLowerCase().includes(search.toLowerCase()) ||
    u.user_id.toLowerCase().includes(search.toLowerCase())
  );

  if (!canManage) {
    return (
      <div className="flex items-center justify-center h-full">
        <p className="text-muted-foreground">Acesso restrito a administradores e suporte.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold font-mono text-foreground">Gerenciar Usuários</h1>

      <Card className="glass rounded-2xl">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-card-foreground">
            <Users className="h-5 w-5 text-primary" />
            Usuários Registrados
          </CardTitle>
          <div className="relative mt-2">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar por nome..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="pl-10 bg-secondary/50 border-border"
            />
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-muted-foreground text-center py-8">Carregando...</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nome</TableHead>
                    <TableHead>Papel Atual</TableHead>
                    <TableHead>Alterar Papel</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={3} className="text-center text-muted-foreground">
                        Nenhum usuário encontrado
                      </TableCell>
                    </TableRow>
                  ) : (
                    filtered.map(u => (
                      <TableRow key={u.role_id}>
                        <TableCell className="font-mono text-foreground">{u.full_name}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className={roleColorMap[u.role] || ''}>
                            {roleLabelMap[u.role] || u.role}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Select
                            value={u.role}
                            onValueChange={(val) => handleRoleChange(u.role_id, u.user_id, val)}
                          >
                            <SelectTrigger className="w-40 bg-secondary/50 border-border">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {ROLES.map(r => (
                                <SelectItem key={r} value={r}>
                                  {roleLabelMap[r]}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
