import { ReactNode, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/lib/auth';
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from '@/components/ui/sidebar';
import { NavLink } from '@/components/NavLink';
import {
  LayoutDashboard,
  Package,
  Truck,
  Users,
  CreditCard,
  Settings,
  LogOut,
  FileText,
  Car,
  ClipboardList,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';

interface DashboardLayoutProps {
  children: ReactNode;
}

const adminNavItems = [
  { title: 'Dashboard', url: '/admin/dashboard', icon: LayoutDashboard },
  { title: 'Bookings', url: '/admin/bookings', icon: Package },
  { title: 'Trips', url: '/admin/trips', icon: ClipboardList },
  { title: 'Vehicles', url: '/admin/vehicles', icon: Car },
  { title: 'Payments', url: '/admin/payments', icon: CreditCard },
  { title: 'Verifications', url: '/admin/verifications', icon: FileText },
];

const customerNavItems = [
  { title: 'Dashboard', url: '/customer/dashboard', icon: LayoutDashboard },
  { title: 'My Bookings', url: '/customer/bookings', icon: Package },
  { title: 'New Booking', url: '/customer/bookings/new', icon: Truck },
  { title: 'Documents', url: '/customer/documents', icon: FileText },
];

const agentNavItems = [
  { title: 'Dashboard', url: '/agent/dashboard', icon: LayoutDashboard },
  { title: 'My Vehicles', url: '/agent/vehicles', icon: Car },
  { title: 'Bookings', url: '/agent/bookings', icon: Package },
  { title: 'New Booking', url: '/agent/bookings/new', icon: Truck },
  { title: 'Documents', url: '/agent/documents', icon: FileText },
];

const businessNavItems = [
  { title: 'Dashboard', url: '/business/dashboard', icon: LayoutDashboard },
  { title: 'My Bookings', url: '/business/bookings', icon: Package },
  { title: 'New Booking', url: '/business/bookings/new', icon: Truck },
  { title: 'Documents', url: '/business/documents', icon: FileText },
];

export function DashboardLayout({ children }: DashboardLayoutProps) {
  const { user, profile, role, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const navItems = role === 'admin' 
    ? adminNavItems 
    : role === 'agent' 
    ? agentNavItems 
    : role === 'business_customer'
    ? businessNavItems
    : customerNavItems;

  const handleSignOut = async () => {
    await signOut();
    navigate('/auth');
  };

  const initials = profile?.full_name
    ? profile.full_name.split(' ').map(n => n[0]).join('').toUpperCase()
    : user?.email?.charAt(0).toUpperCase() || 'U';

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full bg-background">
        <Sidebar className="border-r border-border">
          <div className="p-4 border-b border-border">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-primary flex items-center justify-center">
                <Truck className="h-6 w-6 text-primary-foreground" />
              </div>
              <div>
                <h1 className="font-semibold text-foreground">VG Global</h1>
                <p className="text-xs text-muted-foreground">Logistics</p>
              </div>
            </div>
          </div>
          
          <SidebarContent>
            <SidebarGroup>
              <SidebarGroupLabel>Navigation</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {navItems.map((item) => (
                    <SidebarMenuItem key={item.title}>
                      <SidebarMenuButton asChild>
                        <NavLink
                          to={item.url}
                          className="flex items-center gap-3 px-3 py-2 rounded-md text-muted-foreground hover:bg-accent hover:text-accent-foreground transition-colors"
                          activeClassName="bg-primary/10 text-primary font-medium"
                        >
                          <item.icon className="h-5 w-5" />
                          <span>{item.title}</span>
                        </NavLink>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </SidebarContent>

          <div className="mt-auto p-4 border-t border-border">
            <div className="flex items-center gap-3 mb-4">
              <Avatar>
                <AvatarFallback className="bg-primary/10 text-primary">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-foreground truncate">
                  {profile?.full_name || user?.email}
                </p>
                <p className="text-xs text-muted-foreground capitalize">{role}</p>
              </div>
            </div>
            <Button
              variant="outline"
              className="w-full justify-start"
              onClick={handleSignOut}
            >
              <LogOut className="mr-2 h-4 w-4" />
              Sign Out
            </Button>
          </div>
        </Sidebar>

        <div className="flex-1 flex flex-col">
          <header className="h-14 border-b border-border flex items-center px-4 bg-card">
            <SidebarTrigger className="mr-4" />
            <div className="flex-1" />
          </header>
          <main className="flex-1 p-6 overflow-auto">
            {children}
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}
