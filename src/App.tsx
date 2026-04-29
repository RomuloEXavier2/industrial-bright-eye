import { useState, useEffect, lazy, Suspense } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, Navigate } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/hooks/useAuth";
import AppLayout from "@/components/AppLayout";
import Auth from "./pages/Auth";
import ResetPassword from "./pages/ResetPassword";
import NotAuthorized from "./pages/NotAuthorized";
import Dashboard from "./pages/Dashboard";
import OperatorTerminal from "./pages/OperatorTerminal";
import Management from "./pages/Management";
import OwnerDashboard from "./pages/OwnerDashboard";
import Profile from "./pages/Profile";
import UserManagement from "./pages/UserManagement";
import NotFound from "./pages/NotFound";

const DigitalTwin = lazy(() => import("./pages/DigitalTwin"));

const queryClient = new QueryClient();

function ProtectedRoute({ children, allowedRoles }: { children: React.ReactNode; allowedRoles: string[] }) {
  const { user, loading, roles } = useAuth();
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    if (roles.length === 0 && user && !loading) {
      const timer = setTimeout(() => setTimedOut(true), 3000);
      return () => clearTimeout(timer);
    }
  }, [roles, user, loading]);

  if (loading) return <div className="flex items-center justify-center min-h-screen bg-background"><span className="text-muted-foreground font-mono animate-pulse">Carregando...</span></div>;
  if (!user) return <Navigate to="/auth" replace />;

  if (roles.length === 0 && !timedOut) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-background">
        <span className="text-muted-foreground font-mono animate-pulse">Verificando permissões...</span>
      </div>
    );
  }

  if (allowedRoles.length > 0 && roles.length > 0 && !allowedRoles.some(r => roles.includes(r as any))) {
    return <Navigate to="/not-authorized" replace />;
  }
  return <AppLayout>{children}</AppLayout>;
}

const LoadingFallback = () => (
  <div className="flex items-center justify-center min-h-[50vh]">
    <span className="text-muted-foreground font-mono animate-pulse">Carregando módulo...</span>
  </div>
);

const AppRoutes = () => (
  <Routes>
    <Route path="/auth" element={<Auth />} />
    <Route path="/reset-password" element={<ResetPassword />} />
    <Route path="/not-authorized" element={<NotAuthorized />} />
    <Route path="/" element={<ProtectedRoute allowedRoles={['admin', 'engineer', 'operator', 'owner', 'support']}><Dashboard /></ProtectedRoute>} />
    <Route path="/twin" element={<ProtectedRoute allowedRoles={['admin', 'engineer', 'owner', 'support']}><Suspense fallback={<LoadingFallback />}><DigitalTwin /></Suspense></ProtectedRoute>} />
    <Route path="/operator" element={<ProtectedRoute allowedRoles={['admin', 'operator']}><OperatorTerminal /></ProtectedRoute>} />
    <Route path="/management" element={<ProtectedRoute allowedRoles={['admin', 'engineer', 'support']}><Management /></ProtectedRoute>} />
    <Route path="/owner" element={<ProtectedRoute allowedRoles={['admin', 'owner', 'support']}><OwnerDashboard /></ProtectedRoute>} />
    <Route path="/profile" element={<ProtectedRoute allowedRoles={['admin', 'engineer', 'operator', 'owner', 'support']}><Profile /></ProtectedRoute>} />
    <Route path="/users" element={<ProtectedRoute allowedRoles={['admin', 'support']}><UserManagement /></ProtectedRoute>} />
    <Route path="*" element={<NotFound />} />
  </Routes>
);

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </TooltipProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;
