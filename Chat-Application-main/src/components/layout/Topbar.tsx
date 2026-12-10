import { useState } from 'react';
import { Menu, Search, Bell } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { useDispatch, useSelector } from 'react-redux';
import { RootState } from '../../store/store';
import { toggleSidebar } from '../../store/uiSlice';
import { Avatar, AvatarFallback, AvatarImage } from '../ui/avatar';

export function Topbar() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const user = useSelector((state: RootState) => state.auth.user);
  const pendingCount = useSelector(
    (state: RootState) => state.chat.conversations.filter((c) => c.status === 'pending').length
  );
  const [query, setQuery] = useState('');

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    navigate('/dashboard/endpoints');
  };

  return (
    <header className="h-16 border-b border-border/70 bg-background/80 backdrop-blur-md supports-[backdrop-filter]:bg-background/60 sticky top-0 z-30 flex items-center justify-between px-4 sm:px-6">
      <div className="flex items-center gap-4">
        <Button 
          variant="ghost" 
          size="icon" 
          className="md:hidden"
          onClick={() => dispatch(toggleSidebar())}
        >
          <Menu className="h-5 w-5" />
        </Button>
        <form onSubmit={handleSearchSubmit} className="relative hidden sm:flex w-full max-w-sm">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input 
            type="search" 
            placeholder="Search endpoints, people, files..." 
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-9 bg-muted/60 w-[300px] rounded-full border-border/40 focus-visible:ring-1 focus-visible:ring-primary"
          />
        </form>
      </div>

      <div className="flex items-center gap-3">
        <Button
          variant="ghost"
          size="icon"
          className="relative rounded-full text-muted-foreground hover:text-foreground hover:bg-muted/80"
          onClick={() => navigate('/dashboard/requests')}
          title="Connection Requests"
        >
          <Bell className="h-5 w-5" />
          {pendingCount > 0 && (
            <span className="absolute top-1.5 right-1.5 flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-primary" />
            </span>
          )}
        </Button>
        <div className="h-7 w-px bg-border/80 mx-1" />
        <button
          type="button"
          className="flex items-center gap-3 px-2 py-1 rounded-full hover:bg-muted/70 transition-colors cursor-pointer text-left"
          onClick={() => navigate('/dashboard/settings')}
          title="Account Settings"
        >
          <div className="hidden sm:flex flex-col items-end">
            <span className="text-sm font-medium leading-none">{user?.name}</span>
            <span className="text-xs text-muted-foreground mt-1">@{user?.username}</span>
          </div>
          <Avatar className="h-8 w-8 border border-primary/20 ring-2 ring-primary/10">
            <AvatarImage src={user?.avatarUrl} />
            <AvatarFallback className="bg-primary/10 text-primary text-xs font-semibold">
              {user?.name?.charAt(0) || 'U'}
            </AvatarFallback>
          </Avatar>
        </button>
      </div>
    </header>
  );
}
