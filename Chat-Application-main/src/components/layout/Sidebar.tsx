import { NavLink } from 'react-router-dom';
import { LayoutDashboard, QrCode, MessageSquare, FolderDown, BarChart2, Bell, Settings, LogOut, Shield } from 'lucide-react';
import { cn } from '../../lib/utils';
import { useDispatch, useSelector } from 'react-redux';
import { logout } from '../../store/authSlice';
import { setSidebarOpen } from '../../store/uiSlice';
import { RootState } from '../../store/store';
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
  const pendingCount = useSelector(
    (state: RootState) => state.chat.conversations.filter((c) => c.status === 'pending').length
  );

  const handleLogout = () => {
    dispatch(setSidebarOpen(false));
    dispatch(logout());
    navigate('/');
  };

  const closeMobile = () => dispatch(setSidebarOpen(false));

  return (
    <aside className={cn("flex flex-col h-full border-r border-border bg-card/95 backdrop-blur-sm", className)}>
      <div className="p-6 pb-4">
        <div className="flex items-center gap-2.5 font-bold text-xl tracking-tight">
          <div className="p-2 rounded-xl bg-primary/10 text-primary ring-1 ring-primary/20 shadow-sm">
            <QrCode className="h-5 w-5" />
          </div>
          <span>QRConnect</span>
        </div>
      </div>

      <div className="flex-1 px-3 space-y-1 overflow-y-auto">
        <div className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-2 px-3 mt-4">Main Menu</div>
        {navItems.map((item) => (
          <NavLink
            key={item.name}
            to={item.path}
            end={item.path === '/dashboard'}
            onClick={closeMobile}
            className={({ isActive }) => cn(
              "flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-150",
              isActive 
                ? "bg-primary/10 text-primary shadow-sm ring-1 ring-primary/15" 
                : "text-muted-foreground hover:bg-muted/80 hover:text-foreground"
            )}
          >
            <span className="flex items-center gap-3">
              <item.icon className="h-4 w-4" />
              {item.name}
            </span>
            {item.name === 'Requests' && pendingCount > 0 && (
              <span className="h-5 min-w-5 px-1.5 rounded-full bg-primary text-[10px] text-primary-foreground flex items-center justify-center font-semibold shadow-sm">
                {pendingCount}
              </span>
            )}
          </NavLink>
        ))}

        <div className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-2 px-3 mt-8">System</div>
        {bottomNavItems.map((item) => (
          <NavLink
            key={item.name}
            to={item.path}
            onClick={closeMobile}
            className={({ isActive }) => cn(
              "flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-150",
              isActive 
                ? "bg-primary/10 text-primary shadow-sm ring-1 ring-primary/15" 
                : "text-muted-foreground hover:bg-muted/80 hover:text-foreground"
            )}
          >
            <item.icon className="h-4 w-4" />
            {item.name}
          </NavLink>
        ))}
      </div>

      <div className="p-4 border-t border-border/60 mt-auto">
        <Button variant="ghost" className="w-full justify-start rounded-xl text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors" onClick={handleLogout}>
          <LogOut className="h-4 w-4 mr-3" />
          Log out
        </Button>
      </div>
    </aside>
  );
}
