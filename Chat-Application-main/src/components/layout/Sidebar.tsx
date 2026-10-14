import { NavLink } from 'react-router-dom';
import { LayoutDashboard, QrCode, MessageSquare, FolderDown, BarChart2, Bell, Settings, LogOut, Shield } from 'lucide-react';
import { cn } from '../../lib/utils';
import { useDispatch } from 'react-redux';
import { logout } from '../../store/authSlice';
import { useNavigate } from 'react-router-dom';
import { Button } from '../ui/button';

const navItems = [
  { name: 'Overview', path: '/dashboard', icon: LayoutDashboard },
  { name: 'Endpoints', path: '/dashboard/endpoints', icon: QrCode },
  { name: 'Conversations', path: '/dashboard/conversations', icon: MessageSquare },
  { name: 'Files', path: '/dashboard/files', icon: FolderDown },
  { name: 'Analytics', path: '/dashboard/analytics', icon: BarChart2 },
  { name: 'Requests', path: '/dashboard/requests', icon: Bell },
];

const bottomNavItems = [
  { name: 'Privacy', path: '/dashboard/privacy', icon: Shield },
  { name: 'Settings', path: '/dashboard/settings', icon: Settings },
];

export function Sidebar({ className }: { className?: string }) {
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const handleLogout = () => {
    dispatch(logout());
    navigate('/');
  };

  return (
    <aside className={cn("flex flex-col h-full border-r border-border bg-card/50", className)}>
      <div className="p-6">
        <div className="flex items-center gap-2 font-bold text-xl tracking-tight">
          <QrCode className="h-6 w-6 text-primary" />
          <span>QRConnect</span>
        </div>
      </div>

      <div className="flex-1 px-4 space-y-1 overflow-y-auto">
        <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 px-2 mt-4">Main Menu</div>
        {navItems.map((item) => (
          <NavLink
            key={item.name}
            to={item.path}
            end={item.path === '/dashboard'}
            className={({ isActive }) => cn(
              "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
              isActive 
                ? "bg-primary/10 text-primary" 
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            )}
          >
            <item.icon className="h-4 w-4" />
            {item.name}
          </NavLink>
        ))}

        <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 px-2 mt-8">System</div>
        {bottomNavItems.map((item) => (
          <NavLink
            key={item.name}
            to={item.path}
            className={({ isActive }) => cn(
              "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
              isActive 
                ? "bg-primary/10 text-primary" 
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            )}
          >
            <item.icon className="h-4 w-4" />
            {item.name}
          </NavLink>
        ))}
      </div>

      <div className="p-4 border-t border-border mt-auto">
        <Button variant="ghost" className="w-full justify-start text-muted-foreground hover:text-foreground" onClick={handleLogout}>
          <LogOut className="h-4 w-4 mr-3" />
          Log out
        </Button>
      </div>
    </aside>
  );
}
