import { ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { 
  LayoutDashboard, 
  Users, 
  Clock, 
  PhoneCall, 
  Menu, 
  Activity 
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";

interface LayoutProps {
  children: ReactNode;
}

const navigation = [
  { name: "Inicio", href: "/", icon: LayoutDashboard },
  { name: "Contactos", href: "/contacts", icon: Users },
  { name: "Recordatorios", href: "/reminders", icon: Clock },
  { name: "Historial de Llamadas", href: "/calls", icon: PhoneCall },
];

function NavLinks({ isMobile = false }: { isMobile?: boolean }) {
  const [location] = useLocation();

  return (
    <div className="space-y-1.5 flex-1">
      {navigation.map((item) => {
        const isActive = location === item.href;
        return (
          <Link key={item.name} href={item.href}>
            <div className={`
              flex items-center gap-3 px-4 py-3 text-sm font-medium rounded-xl transition-all duration-300 cursor-pointer
              ${isActive 
                ? "bg-gradient-to-r from-primary to-primary/90 text-primary-foreground shadow-lg shadow-primary/25 translate-x-1" 
                : "text-muted-foreground hover:bg-secondary/80 hover:text-foreground hover:translate-x-1"}
            `}>
              <item.icon className="h-5 w-5" />
              {item.name}
            </div>
          </Link>
        );
      })}
    </div>
  );
}

export default function Layout({ children }: LayoutProps) {
  return (
    <div className="min-h-screen flex w-full bg-background relative isolate">
      {/* Subtle background glow */}
      <div className="fixed inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-primary/10 via-background to-background" />

      {/* Desktop Sidebar */}
      <aside className="hidden md:flex w-72 flex-col border-r border-border/50 bg-card/60 backdrop-blur-2xl">
        <div className="h-20 flex items-center px-8 border-b border-border/50">
          <div className="flex items-center gap-3 text-primary">
            <Activity className="h-8 w-8" />
            <span className="font-display font-bold text-xl tracking-tight text-foreground">
              Remind<span className="text-primary">Sync</span>
            </span>
          </div>
        </div>
        <nav className="flex-1 px-4 py-6">
          <NavLinks />
        </nav>
        <div className="p-4 border-t border-border/50">
          <div className="flex items-center gap-3 px-4 py-3 bg-secondary/50 rounded-xl">
            <img 
              src={`${import.meta.env.BASE_URL}images/avatar.png`} 
              alt="Avatar" 
              className="h-10 w-10 rounded-full border border-primary/20 object-cover"
            />
            <div>
              <p className="text-sm font-semibold text-foreground">Administrador</p>
              <p className="text-xs text-muted-foreground">Panel de Control</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile Header */}
        <header className="md:hidden h-16 flex items-center justify-between border-b border-border/50 bg-card/60 backdrop-blur-2xl px-4 sticky top-0 z-40">
          <div className="flex items-center gap-2 text-primary">
            <Activity className="h-6 w-6" />
            <span className="font-display font-bold text-lg text-foreground">
              Remind<span className="text-primary">Sync</span>
            </span>
          </div>
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="text-foreground">
                <Menu className="h-6 w-6" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-72 bg-card p-0 border-r-0">
              <div className="h-20 flex items-center px-8 border-b border-border/50">
                <div className="flex items-center gap-3 text-primary">
                  <Activity className="h-8 w-8" />
                  <span className="font-display font-bold text-xl text-foreground">
                    Remind<span className="text-primary">Sync</span>
                  </span>
                </div>
              </div>
              <nav className="px-4 py-6">
                <NavLinks isMobile />
              </nav>
            </SheetContent>
          </Sheet>
        </header>

        {/* Page Content */}
        <main className="flex-1 overflow-y-auto p-4 md:p-8 lg:p-10 animate-in fade-in slide-in-from-bottom-4 duration-500">
          <div className="mx-auto max-w-6xl">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
