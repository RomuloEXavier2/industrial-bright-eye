import { Factory, Monitor, Wrench, BarChart3, Crown, LogOut, UserCircle, Users, Cpu } from 'lucide-react';
import { NavLink } from '@/components/NavLink';
import { useAuth } from '@/hooks/useAuth';
import {
  Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent, SidebarGroupLabel,
  SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarFooter, useSidebar,
} from '@/components/ui/sidebar';
import { Button } from '@/components/ui/button';

const navItems = [
  { title: 'Painel TV', url: '/', icon: Monitor, roles: ['admin', 'engineer', 'operator', 'owner', 'support'] },
  { title: 'Digital Twin', url: '/twin', icon: Cpu, roles: ['admin', 'engineer', 'owner', 'support'] },
  { title: 'Terminal Operador', url: '/operator', icon: Wrench, roles: ['admin', 'operator'] },
  { title: 'Gestão', url: '/management', icon: BarChart3, roles: ['admin', 'engineer', 'support'] },
  { title: 'Visão Executiva', url: '/owner', icon: Crown, roles: ['admin', 'owner', 'support'] },
  { title: 'Meu Perfil', url: '/profile', icon: UserCircle, roles: ['admin', 'engineer', 'operator', 'owner', 'support'] },
  { title: 'Gerenciar Usuários', url: '/users', icon: Users, roles: ['admin', 'support'] },
];

export function AppSidebar() {
  const { state } = useSidebar();
  const collapsed = state === 'collapsed';
  const { roles, signOut, user, fullName } = useAuth();

  const visibleItems = navItems.filter(item =>
    item.roles.some(r => roles.includes(r as any))
  );

  return (
    <Sidebar collapsible="icon">
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel className="gap-2">
            <Factory className="h-4 w-4 text-primary" />
            {!collapsed && <span className="font-bold text-primary tracking-tight">MYND Monitor</span>}
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {visibleItems.map(item => (
                <SidebarMenuItem key={item.url}>
                  <SidebarMenuButton asChild>
                    <NavLink to={item.url} end className="hover:bg-sidebar-accent" activeClassName="bg-sidebar-accent text-primary font-medium">
                      <item.icon className="mr-2 h-4 w-4" />
                      {!collapsed && <span>{item.title}</span>}
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="p-2">
        {!collapsed && (
          <div className="px-2 mb-1">
            {fullName && <p className="text-xs text-foreground truncate font-medium">{fullName}</p>}
            <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
          </div>
        )}
        <Button variant="ghost" size="sm" onClick={signOut} className="w-full justify-start text-muted-foreground hover:text-destructive">
          <LogOut className="h-4 w-4 mr-2" />
          {!collapsed && 'Sair'}
        </Button>
      </SidebarFooter>
    </Sidebar>
  );
}
