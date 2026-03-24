import { useAuth } from '@/hooks/useAuth';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { User, Shield, Mail, Clock } from 'lucide-react';

const roleLabelMap: Record<string, string> = {
  admin: 'Administrator',
  engineer: 'Engineer',
  operator: 'Operator',
  owner: 'Owner',
  support: 'Support',
};

const roleColorMap: Record<string, string> = {
  admin: 'bg-destructive/20 text-destructive border-destructive/30',
  engineer: 'bg-primary/20 text-primary border-primary/30',
  operator: 'bg-status-active/20 text-status-active border-status-active/30',
  owner: 'bg-amber-500/20 text-amber-400 border-amber-500/30',
  support: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
};

export default function Profile() {
  const { user, roles, signOut } = useAuth();

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold font-mono text-foreground">User Profile</h1>

      <Card className="border-border bg-card">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-card-foreground">
            <User className="h-5 w-5 text-primary" />
            Account Information
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-3 p-3 rounded-lg bg-secondary">
            <Mail className="h-4 w-4 text-muted-foreground" />
            <div>
              <p className="text-xs text-muted-foreground uppercase tracking-wider">Email</p>
              <p className="text-foreground font-mono">{user?.email}</p>
            </div>
          </div>

          <div className="flex items-center gap-3 p-3 rounded-lg bg-secondary">
            <Clock className="h-4 w-4 text-muted-foreground" />
            <div>
              <p className="text-xs text-muted-foreground uppercase tracking-wider">Member Since</p>
              <p className="text-foreground font-mono">
                {user?.created_at ? new Date(user.created_at).toLocaleDateString() : '—'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 p-3 rounded-lg bg-secondary">
            <Shield className="h-4 w-4 text-muted-foreground" />
            <div>
              <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Assigned Roles</p>
              <div className="flex flex-wrap gap-2">
                {roles.length === 0 ? (
                  <span className="text-muted-foreground text-sm">No roles assigned</span>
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
            Roles are managed by your system administrator and cannot be changed here.
          </p>
        </CardContent>
      </Card>

      <Card className="border-border bg-card">
        <CardContent className="p-6">
          <Button variant="destructive" onClick={signOut} className="w-full">
            Sign Out
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
