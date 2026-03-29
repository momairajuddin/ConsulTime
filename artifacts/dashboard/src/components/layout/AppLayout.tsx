import { ReactNode, useEffect } from "react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { 
  LayoutDashboard, 
  Users, 
  Briefcase, 
  Clock, 
  ReceiptText, 
  LogOut,
  Loader2
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  SidebarInset
} from "@/components/ui/sidebar";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

const navigation = [
  { name: "Dashboard", href: "/", icon: LayoutDashboard },
  { name: "Time Entries", href: "/time-entries", icon: Clock },
  { name: "Clients", href: "/clients", icon: Users },
  { name: "Services", href: "/services", icon: Briefcase },
  { name: "Invoices", href: "/invoices", icon: ReceiptText },
];

export function AppLayout({ children }: { children: ReactNode }) {
  const [location, setLocation] = useLocation();
  const { user, isLoading, logout } = useAuth();

  useEffect(() => {
    if (!isLoading && !user) {
      setLocation("/login");
    }
  }, [isLoading, user, setLocation]);

  if (isLoading) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) {
    return null;
  }

  const initials = user.email.substring(0, 2).toUpperCase();

  return (
    <SidebarProvider>
      <Sidebar variant="inset" className="border-none shadow-lg">
        <SidebarHeader className="p-4 flex flex-row items-center gap-3 bg-sidebar">
          <div className="flex aspect-square size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-lg shadow-primary/20">
            <Clock className="size-5" />
          </div>
          <div className="flex flex-col gap-0.5 leading-none">
            <span className="font-display font-semibold text-lg">TimeTracker</span>
            <span className="text-xs text-sidebar-foreground/60">Pro Dashboard</span>
          </div>
        </SidebarHeader>
        
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupLabel className="text-xs font-semibold text-sidebar-foreground/50 tracking-wider uppercase mb-2 px-4">Menu</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu className="gap-1.5 px-2">
                {navigation.map((item) => {
                  const isActive = location === item.href || (item.href !== "/" && location.startsWith(item.href));
                  return (
                    <SidebarMenuItem key={item.name}>
                      <SidebarMenuButton 
                        asChild 
                        isActive={isActive}
                        className={`h-11 px-3 rounded-xl transition-all duration-200 ${
                          isActive 
                            ? "bg-primary/10 text-primary hover:bg-primary/15 font-medium" 
                            : "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground text-sidebar-foreground/80"
                        }`}
                      >
                        <Link href={item.href} className="flex items-center gap-3">
                          <item.icon className={`size-5 ${isActive ? "text-primary" : "opacity-70"}`} />
                          <span className="text-sm">{item.name}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>

        <SidebarFooter className="p-4">
          <div className="flex items-center gap-3 rounded-2xl bg-sidebar-accent/50 p-3 mb-3 border border-sidebar-accent">
            <Avatar className="h-9 w-9 border border-sidebar-border">
              <AvatarFallback className="bg-primary/20 text-primary font-medium">{initials}</AvatarFallback>
            </Avatar>
            <div className="flex flex-col overflow-hidden">
              <span className="text-sm font-medium text-sidebar-foreground truncate">
                {user.email.split('@')[0]}
              </span>
              <span className="text-xs text-sidebar-foreground/50 truncate">
                {user.email}
              </span>
            </div>
          </div>
          <button 
            onClick={logout}
            className="flex w-full items-center gap-3 h-11 px-3 rounded-xl text-sidebar-foreground/70 hover:bg-destructive/10 hover:text-destructive transition-colors text-sm font-medium"
          >
            <LogOut className="size-5 opacity-70" />
            Sign Out
          </button>
        </SidebarFooter>
      </Sidebar>
      
      <SidebarInset className="bg-background">
        <header className="flex h-16 shrink-0 items-center gap-2 border-b bg-background/80 backdrop-blur-md sticky top-0 z-30 px-6">
          <SidebarTrigger className="-ml-2 text-muted-foreground hover:text-foreground" />
          <div className="flex-1" />
        </header>
        <main className="flex-1 p-6 md:p-8 lg:p-10 max-w-7xl mx-auto w-full">
          {children}
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}
