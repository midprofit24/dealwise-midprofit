import { useAuth, usePermissions } from '@/lib/auth';
import { useQuery } from '@tanstack/react-query';
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
  SidebarFooter,
} from '@/components/ui/sidebar';
import { Home, FileText, Users, Settings, Calendar, Briefcase, UserCircle, LogOut, Shield } from 'lucide-react';
import { useLocation } from 'wouter';
import { Button } from '@/components/ui/button';

export function AppSidebar() {
  const [location, setLocation] = useLocation();
  const { user, logout } = useAuth();
  const { canManageSettings, canManageRoles, canManageUsers } = usePermissions();

  const { data: companySettings } = useQuery<any>({
    queryKey: ['/api/company'],
    enabled: !!user,
    staleTime: 0,
  });

  const activeModules = companySettings?.activeModules || { team: false, crm: false, planner: false };
  const teamModuleEnabled = activeModules.team ?? false;
  const crmModuleEnabled = activeModules.crm ?? false;
  const plannerModuleEnabled = activeModules.planner ?? false;

  const anyModuleEnabled = crmModuleEnabled || plannerModuleEnabled;

  const mainItems = [
    { title: 'Dashboard', url: '/', icon: Home },
    { title: 'Umowy', url: '/contracts', icon: FileText },
    { title: 'Klienci', url: '/clients', icon: Users },
    { title: 'Szablony', url: '/templates', icon: Briefcase },
  ];

  const handleLogout = () => {
    logout();
    setLocation('/login');
  };

  return (
    <Sidebar>
      <SidebarHeader className="p-4">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-lg bg-primary flex items-center justify-center">
            <FileText className="h-5 w-5 text-primary-foreground" />
          </div>
          <div className="flex flex-col">
            <span className="font-semibold text-sm">Contract Manager</span>
            <span className="text-xs text-muted-foreground">{user?.firstName} {user?.lastName}</span>
          </div>
        </div>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Menu</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {mainItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton
                    asChild
                    isActive={location === item.url}
                    data-testid={`link-${item.title.toLowerCase()}`}
                  >
                    <a href={item.url} onClick={(e) => { e.preventDefault(); setLocation(item.url); }}>
                      <item.icon className="h-4 w-4" />
                      <span>{item.title}</span>
                    </a>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
              {canManageUsers && (
                <SidebarMenuItem>
                  <SidebarMenuButton
                    asChild
                    isActive={location === '/users'}
                    data-testid="link-zespół"
                  >
                    <a href="/users" onClick={(e) => { e.preventDefault(); setLocation('/users'); }}>
                      <Users className="h-4 w-4" />
                      <span>Zespół</span>
                    </a>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              )}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {anyModuleEnabled && (
          <SidebarGroup>
            <SidebarGroupLabel>Moduły</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {crmModuleEnabled && (
                  <SidebarMenuItem>
                    <SidebarMenuButton
                      asChild
                      isActive={location === '/crm'}
                      data-testid="link-crm"
                    >
                      <a href="/crm" onClick={(e) => { e.preventDefault(); setLocation('/crm'); }}>
                        <Briefcase className="h-4 w-4" />
                        <span>CRM</span>
                      </a>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )}
                {plannerModuleEnabled && (
                  <SidebarMenuItem>
                    <SidebarMenuButton
                      asChild
                      isActive={location === '/planner'}
                      data-testid="link-planner"
                    >
                      <a href="/planner" onClick={(e) => { e.preventDefault(); setLocation('/planner'); }}>
                        <Calendar className="h-4 w-4" />
                        <span>Planner</span>
                      </a>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton
                  asChild
                  isActive={location === '/profile'}
                  data-testid="link-profile"
                >
                  <a href="/profile" onClick={(e) => { e.preventDefault(); setLocation('/profile'); }}>
                    <UserCircle className="h-4 w-4" />
                    <span>Mój Profil</span>
                  </a>
                </SidebarMenuButton>
              </SidebarMenuItem>
              {canManageSettings && (
                <SidebarMenuItem>
                  <SidebarMenuButton
                    asChild
                    isActive={location === '/settings'}
                    data-testid="link-settings"
                  >
                    <a href="/settings" onClick={(e) => { e.preventDefault(); setLocation('/settings'); }}>
                      <Settings className="h-4 w-4" />
                      <span>Ustawienia</span>
                    </a>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              )}
              {canManageRoles && (
                <SidebarMenuItem>
                  <SidebarMenuButton
                    asChild
                    isActive={location === '/roles'}
                    data-testid="link-roles"
                  >
                    <a href="/roles" onClick={(e) => { e.preventDefault(); setLocation('/roles'); }}>
                      <Shield className="h-4 w-4" />
                      <span>Role</span>
                    </a>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              )}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="p-4">
        <Button
          variant="ghost"
          className="w-full justify-start"
          onClick={handleLogout}
          data-testid="button-logout"
        >
          <LogOut className="h-4 w-4 mr-2" />
          Wyloguj się
        </Button>
      </SidebarFooter>
    </Sidebar>
  );
}
