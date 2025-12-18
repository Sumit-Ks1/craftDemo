import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "@/lib/auth";
import Auth from "./pages/Auth";
import AuthCallback from "./pages/AuthCallback";
import PendingVerification from "./pages/PendingVerification";
import AdminDashboard from "./pages/admin/Dashboard";
import AdminBookings from "./pages/admin/Bookings";
import AdminTrips from "./pages/admin/Trips";
import AdminVehicles from "./pages/admin/Vehicles";
import AdminPayments from "./pages/admin/Payments";
import AdminVerifications from "./pages/admin/Verifications";
import CustomerDashboard from "./pages/customer/Dashboard";
import CustomerBookings from "./pages/customer/Bookings";
import NewBooking from "./pages/customer/NewBooking";
import CustomerDocuments from "./pages/customer/Documents";
import BusinessDashboard from "./pages/business/Dashboard";
import AgentDashboard from "./pages/agent/Dashboard";
import AgentVehicles from "./pages/agent/Vehicles";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

function FullScreenLoader() {
  return (
    <div className="flex items-center justify-center min-h-screen bg-background">
      <div className="flex flex-col items-center gap-4">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
        <p className="text-muted-foreground text-sm">Loading...</p>
      </div>
    </div>
  );
}

function ProtectedRoute({ children, allowedRoles }: { children: React.ReactNode; allowedRoles?: string[] }) {
  const { user, role, profile, isLoading, isInitialized } = useAuth();
  
  if (!isInitialized || isLoading) {
    return <FullScreenLoader />;
  }

  if (!user) {
    return <Navigate to="/auth" replace />;
  }

  if (!profile || role === null) {
    return <FullScreenLoader />;
  }

  // Check pending verification (except for admins)
  if (profile.status === 'pending_verification' && role !== 'admin') {
    return <Navigate to="/pending-verification" replace />;
  }

  // Check role permissions
  if (allowedRoles && !allowedRoles.includes(role)) {
    const redirectPath = role === 'admin' 
      ? '/admin/dashboard' 
      : role === 'agent' 
        ? '/agent/dashboard' 
        : role === 'business_customer'
          ? '/business/dashboard'
          : '/customer/dashboard';
    return <Navigate to={redirectPath} replace />;
  }

  return <>{children}</>;
}

function AuthRoute({ children }: { children: React.ReactNode }) {
  const { user, role, profile, isLoading, isInitialized } = useAuth();
  
  if (!isInitialized || isLoading) {
    return <FullScreenLoader />;
  }

  if (user && profile && role) {
    if (profile.status === 'pending_verification' && role !== 'admin') {
      return <Navigate to="/pending-verification" replace />;
    }
    
    const redirectPath = role === 'admin' 
      ? '/admin/dashboard' 
      : role === 'agent' 
        ? '/agent/dashboard' 
        : role === 'business_customer'
          ? '/business/dashboard'
          : '/customer/dashboard';
    return <Navigate to={redirectPath} replace />;
  }

  return <>{children}</>;
}

function PendingVerificationRoute({ children }: { children: React.ReactNode }) {
  const { user, role, profile, isLoading, isInitialized } = useAuth();
  
  if (!isInitialized || isLoading) {
    return <FullScreenLoader />;
  }

  if (!user) {
    return <Navigate to="/auth" replace />;
  }

  if (role === 'admin') {
    return <Navigate to="/admin/dashboard" replace />;
  }

  if (profile?.status === 'active') {
    const redirectPath = role === 'agent' 
      ? '/agent/dashboard' 
      : role === 'business_customer'
        ? '/business/dashboard'
        : '/customer/dashboard';
    return <Navigate to={redirectPath} replace />;
  }

  return <>{children}</>;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/auth" replace />} />
      <Route path="/auth" element={<AuthRoute><Auth /></AuthRoute>} />
      <Route path="/auth/callback" element={<AuthCallback />} />
      <Route path="/pending-verification" element={<PendingVerificationRoute><PendingVerification /></PendingVerificationRoute>} />
      
      {/* Admin Routes */}
      <Route path="/admin/dashboard" element={<ProtectedRoute allowedRoles={['admin']}><AdminDashboard /></ProtectedRoute>} />
      <Route path="/admin/bookings" element={<ProtectedRoute allowedRoles={['admin']}><AdminBookings /></ProtectedRoute>} />
      <Route path="/admin/trips" element={<ProtectedRoute allowedRoles={['admin']}><AdminTrips /></ProtectedRoute>} />
      <Route path="/admin/vehicles" element={<ProtectedRoute allowedRoles={['admin']}><AdminVehicles /></ProtectedRoute>} />
      <Route path="/admin/payments" element={<ProtectedRoute allowedRoles={['admin']}><AdminPayments /></ProtectedRoute>} />
      <Route path="/admin/verifications" element={<ProtectedRoute allowedRoles={['admin']}><AdminVerifications /></ProtectedRoute>} />
      
      {/* Customer Routes (Individual) */}
      <Route path="/customer/dashboard" element={<ProtectedRoute allowedRoles={['customer']}><CustomerDashboard /></ProtectedRoute>} />
      <Route path="/customer/bookings" element={<ProtectedRoute allowedRoles={['customer']}><CustomerBookings /></ProtectedRoute>} />
      <Route path="/customer/bookings/new" element={<ProtectedRoute allowedRoles={['customer']}><NewBooking /></ProtectedRoute>} />
      <Route path="/customer/documents" element={<ProtectedRoute allowedRoles={['customer']}><CustomerDocuments /></ProtectedRoute>} />
      
      {/* Business Customer Routes */}
      <Route path="/business/dashboard" element={<ProtectedRoute allowedRoles={['business_customer']}><BusinessDashboard /></ProtectedRoute>} />
      <Route path="/business/bookings" element={<ProtectedRoute allowedRoles={['business_customer']}><CustomerBookings /></ProtectedRoute>} />
      <Route path="/business/bookings/new" element={<ProtectedRoute allowedRoles={['business_customer']}><NewBooking /></ProtectedRoute>} />
      <Route path="/business/documents" element={<ProtectedRoute allowedRoles={['business_customer']}><CustomerDocuments /></ProtectedRoute>} />
      
      {/* Agent Routes */}
      <Route path="/agent/dashboard" element={<ProtectedRoute allowedRoles={['agent']}><AgentDashboard /></ProtectedRoute>} />
      <Route path="/agent/vehicles" element={<ProtectedRoute allowedRoles={['agent']}><AgentVehicles /></ProtectedRoute>} />
      <Route path="/agent/bookings" element={<ProtectedRoute allowedRoles={['agent']}><CustomerBookings /></ProtectedRoute>} />
      <Route path="/agent/bookings/new" element={<ProtectedRoute allowedRoles={['agent']}><NewBooking /></ProtectedRoute>} />
      <Route path="/agent/documents" element={<ProtectedRoute allowedRoles={['agent']}><CustomerDocuments /></ProtectedRoute>} />
      
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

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