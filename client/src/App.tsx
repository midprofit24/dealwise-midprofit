import { Switch, Route, Redirect, useLocation } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";

import { useAuth } from "@/lib/auth";
import NotFound from "@/pages/not-found";
import LoginPage from "@/pages/login";
import Dashboard from "@/pages/dashboard";
import ClientsPage from "@/pages/clients";
import TemplatesPage from "@/pages/templates";
import TemplateEditor from "@/pages/template-editor";
import TemplatePrintPreview from "@/pages/template-print-preview";
import ContractsPage from "@/pages/contracts";
import ContractGenerator from "@/pages/contract-generator";
import ContractDetail from "@/pages/contract-detail";
import ContractSignature from "@/pages/contract-signature";
import SettingsPage from "@/pages/settings";
import UsersPage from "@/pages/users";
import RolesPage from "@/pages/roles";
import ProfilePage from "@/pages/profile";
import TeamPage from "@/pages/team";
import CRMPage from "@/pages/crm";
import PlannerPage from "@/pages/planner";
import PublicRemoteSign from "@/pages/public-remote-sign";

function ProtectedRoute({ component: Component }: { component: () => JSX.Element }) {
  const { user } = useAuth();
  
  if (!user) {
    return <Redirect to="/login" />;
  }
  
  return <Component />;
}

function Router() {
  const { user } = useAuth();

  return (
    <Switch>
      <Route path="/public/sign/:token" component={PublicRemoteSign} />
      <Route path="/login" component={LoginPage} />
      <Route path="/">
        {user ? <ProtectedRoute component={Dashboard} /> : <Redirect to="/login" />}
      </Route>
      <Route path="/clients">
        <ProtectedRoute component={ClientsPage} />
      </Route>
      <Route path="/templates">
        <ProtectedRoute component={TemplatesPage} />
      </Route>
      <Route path="/templates/:id/edit">
        <ProtectedRoute component={TemplateEditor} />
      </Route>
      <Route path="/templates/:id/print-preview">
        <ProtectedRoute component={TemplatePrintPreview} />
      </Route>
      <Route path="/contracts">
        <ProtectedRoute component={ContractsPage} />
      </Route>
      <Route path="/contracts/new">
        <ProtectedRoute component={ContractGenerator} />
      </Route>
      <Route path="/contracts/:id">
        <ProtectedRoute component={ContractDetail} />
      </Route>
      <Route path="/contracts/:id/sign">
        <ProtectedRoute component={ContractSignature} />
      </Route>
      <Route path="/settings">
        <ProtectedRoute component={SettingsPage} />
      </Route>
      <Route path="/users">
        <ProtectedRoute component={UsersPage} />
      </Route>
      <Route path="/roles">
        <ProtectedRoute component={RolesPage} />
      </Route>
      <Route path="/profile">
        <ProtectedRoute component={ProfilePage} />
      </Route>
      <Route path="/team">
        <ProtectedRoute component={TeamPage} />
      </Route>
      <Route path="/crm">
        <ProtectedRoute component={CRMPage} />
      </Route>
      <Route path="/planner">
        <ProtectedRoute component={PlannerPage} />
      </Route>
      <Route component={NotFound} />
    </Switch>
  );
}

export default function App() {
  const { user } = useAuth();
  const [location] = useLocation();
  
  const style = {
    "--sidebar-width": "16rem",
    "--sidebar-width-icon": "3rem",
  } as React.CSSProperties;

  // Ścieżki publiczne - renderuj bez layoutu systemu (bez sidebar/menu)
  const isPublicRoute = location.startsWith('/public/');

  // Dla ścieżek publicznych lub niezalogowanych - renderuj bez layoutu
  if (!user || isPublicRoute) {
    return (
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <Toaster />
          <Router />
        </TooltipProvider>
      </QueryClientProvider>
    );
  }

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <SidebarProvider style={style} defaultOpen={typeof window !== 'undefined' && window.innerWidth >= 1024}>
          <div className="flex h-screen w-full">
            <AppSidebar />
            <div className="flex flex-col flex-1">
              <header className="flex items-center justify-between p-2 border-b">
                <SidebarTrigger data-testid="button-sidebar-toggle" />
              </header>
              <main className="flex-1 overflow-y-auto">
                <Router />
              </main>
            </div>
          </div>
        </SidebarProvider>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}
