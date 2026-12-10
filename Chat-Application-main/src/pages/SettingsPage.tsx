import { useState, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { AppDispatch, RootState } from '../store/store';
import { updateProfileThunk, logout } from '../store/authSlice';
import { setTheme } from '../store/uiSlice';
import { authApi } from '../lib/api';
import { useToast } from '../hooks/use-toast';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Button } from '../components/ui/button';
import { Switch } from '../components/ui/switch';
import { Avatar, AvatarFallback, AvatarImage } from '../components/ui/avatar';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../components/ui/dialog';
import { Loader2, Sun, Moon, Monitor, Shield, Bell, Palette, User as UserIcon } from 'lucide-react';

export default function SettingsPage() {
  const dispatch = useDispatch<AppDispatch>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const user = useSelector((state: RootState) => state.auth.user);
  const theme = useSelector((state: RootState) => state.ui.theme);

  const [name, setName] = useState(user?.name || '');
  const [username, setUsername] = useState(user?.username || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [loggingOutAll, setLoggingOutAll] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  const prefs = user?.notificationPreferences || {
    connectionRequests: true,
    newMessages: true,
    fileUploads: true,
    expirationWarnings: true,
  };

  useEffect(() => {
    if (user) {
      setName(user.name);
      setUsername(user.username);
    }
  }, [user]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    const res = await dispatch(updateProfileThunk({ name: name.trim(), username: username.trim().toLowerCase() }));
    setSavingProfile(false);
    if (updateProfileThunk.fulfilled.match(res)) {
      toast({ title: 'Profile updated' });
    } else {
      toast({ title: 'Update failed', description: res.payload as string, variant: 'destructive' });
    }
  };

  const handleNotificationToggle = async (
    key: 'connectionRequests' | 'newMessages' | 'fileUploads' | 'expirationWarnings',
    checked: boolean
  ) => {
    const res = await dispatch(
      updateProfileThunk({ notificationPreferences: { ...prefs, [key]: checked } })
    );
    if (!updateProfileThunk.fulfilled.match(res)) {
      toast({ title: 'Failed to save preference', description: res.payload as string, variant: 'destructive' });
    }
  };

  const handleLogoutOtherDevices = async () => {
    setLoggingOutAll(true);
    try {
      const res = await authApi.logoutAll();
      localStorage.setItem('token', res.token);
      toast({ title: 'Sessions revoked', description: res.message });
    } catch (err: any) {
      toast({ title: 'Action failed', description: err.message, variant: 'destructive' });
    } finally {
      setLoggingOutAll(false);
    }
  };

  const handleDeleteAccount = async () => {
    setDeletingAccount(true);
    try {
      await authApi.deleteAccount();
      setDeleteDialogOpen(false);
      dispatch(logout());
      toast({ title: 'Account deleted' });
      navigate('/');
    } catch (err: any) {
      toast({ title: 'Delete failed', description: err.message, variant: 'destructive' });
      setDeletingAccount(false);
    }
  };

  const handleThemeChange = (nextTheme: 'light' | 'dark' | 'system') => {
    dispatch(setTheme(nextTheme));
    localStorage.setItem('theme', nextTheme);
  };

  const themeOptions = [
    { id: 'light' as const, label: 'Light', icon: Sun, desc: 'Crisp bright surface' },
    { id: 'dark' as const, label: 'Dark', icon: Moon, desc: 'Easy on the eyes' },
    { id: 'system' as const, label: 'System', icon: Monitor, desc: 'Matches your OS' },
  ];

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 max-w-4xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
        <p className="text-muted-foreground mt-1">Manage your account settings and preferences.</p>
      </div>

      <Tabs defaultValue="profile" className="space-y-6">
        <TabsList className="bg-card border border-border/60 shadow-sm p-1">
          <TabsTrigger value="profile" className="gap-1.5"><UserIcon className="h-3.5 w-3.5" /> Profile</TabsTrigger>
          <TabsTrigger value="account" className="gap-1.5"><Shield className="h-3.5 w-3.5" /> Account</TabsTrigger>
          <TabsTrigger value="notifications" className="gap-1.5"><Bell className="h-3.5 w-3.5" /> Notifications</TabsTrigger>
          <TabsTrigger value="appearance" className="gap-1.5"><Palette className="h-3.5 w-3.5" /> Appearance</TabsTrigger>
        </TabsList>

        <TabsContent value="profile" className="space-y-6">
          <Card className="border-border/60 shadow-sm overflow-hidden">
            <div className="h-20 bg-gradient-to-r from-primary/15 via-primary/5 to-transparent border-b border-border/40" />
            <CardHeader className="-mt-12 pb-4">
              <div className="flex items-end gap-4">
                <Avatar className="h-20 w-20 border-4 border-card shadow-md">
                  <AvatarImage src={user?.avatarUrl} />
                  <AvatarFallback className="text-2xl font-bold bg-primary/10 text-primary">
                    {user?.name?.charAt(0)}
                  </AvatarFallback>
                </Avatar>
                <div className="pb-1">
                  <CardTitle className="text-xl">{user?.name}</CardTitle>
                  <CardDescription>@{user?.username}</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveProfile} className="space-y-6">
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="name">Display Name</Label>
                    <Input id="name" value={name} onChange={(e) => setName(e.target.value)} minLength={2} required />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="username">Username</Label>
                    <Input
                      id="username"
                      value={username}
                      onChange={(e) => setUsername(e.target.value.toLowerCase())}
                      minLength={3}
                      pattern="[a-z0-9_]+"
                      required
                    />
                  </div>
                  <div className="space-y-2 md:col-span-2">
                    <Label htmlFor="phone">Phone number</Label>
                    <Input id="phone" value={user?.phone || ''} disabled className="bg-muted/50" />
                    <p className="text-xs text-muted-foreground">Your phone number is never shown to people you communicate with.</p>
                  </div>
                </div>
                <Button type="submit" className="shadow-sm" disabled={savingProfile}>
                  {savingProfile && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Save changes
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="account" className="space-y-6">
          <Card className="border-border/60 shadow-sm">
            <CardHeader>
              <CardTitle>Security</CardTitle>
              <CardDescription>Manage active sessions for your account.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between p-3 rounded-xl bg-muted/30">
                <div className="space-y-0.5">
                  <Label>Session management</Label>
                  <p className="text-sm text-muted-foreground">Log out from all other devices.</p>
                </div>
                <Button variant="outline" size="sm" disabled={loggingOutAll} onClick={handleLogoutOtherDevices}>
                  {loggingOutAll && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Log out other devices
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card className="border-destructive/40 bg-destructive/[0.02] shadow-sm">
            <CardHeader>
              <CardTitle className="text-destructive">Danger Zone</CardTitle>
              <CardDescription>Irreversible and destructive actions.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <p className="font-medium">Delete account</p>
                  <p className="text-sm text-muted-foreground">Permanently delete your account and all data.</p>
                </div>
                <Button variant="destructive" disabled={deletingAccount} onClick={() => setDeleteDialogOpen(true)}>
                  Delete Account
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="notifications" className="space-y-6">
          <Card className="border-border/60 shadow-sm">
            <CardHeader>
              <CardTitle>Notification Preferences</CardTitle>
              <CardDescription>Choose what you want to be notified about.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {[
                { key: 'connectionRequests' as const, label: 'New connection requests', desc: 'Alert when visitors ask to join an approval-required QR' },
                { key: 'newMessages' as const, label: 'New messages', desc: 'Alert when visitors send chat messages' },
                { key: 'fileUploads' as const, label: 'File uploads', desc: 'Alert when new files arrive in File Drop endpoints' },
                { key: 'expirationWarnings' as const, label: 'Endpoint expiration warnings', desc: 'Notify before temporary endpoints expire' },
              ].map((item) => (
                <div key={item.key} className="flex items-center justify-between p-3 rounded-xl hover:bg-muted/40 transition-colors">
                  <div>
                    <Label>{item.label}</Label>
                    <p className="text-xs text-muted-foreground mt-0.5">{item.desc}</p>
                  </div>
                  <Switch
                    checked={prefs[item.key]}
                    onCheckedChange={(v) => handleNotificationToggle(item.key, v)}
                  />
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="appearance" className="space-y-6">
          <Card className="border-border/60 shadow-sm">
            <CardHeader>
              <CardTitle>Theme</CardTitle>
              <CardDescription>Choose how QRConnect looks on your device.</CardDescription>
            </CardHeader>
            <CardContent className="grid sm:grid-cols-3 gap-4">
              {themeOptions.map((opt) => {
                const TIcon = opt.icon;
                const active = theme === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleThemeChange(opt.id)}
                    className={`flex flex-col items-start gap-2 p-4 rounded-xl border text-left transition-all ${
                      active
                        ? 'border-primary bg-primary/5 ring-2 ring-primary/20 shadow-sm'
                        : 'border-border hover:border-primary/40 hover:bg-muted/30'
                    }`}
                  >
                    <div className={`p-2 rounded-lg ${active ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>
                      <TIcon className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="font-semibold text-sm">{opt.label}</p>
                      <p className="text-xs text-muted-foreground">{opt.desc}</p>
                    </div>
                  </button>
                );
              })}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete your account?</DialogTitle>
            <DialogDescription>
              This will permanently delete your account, QR endpoints, conversations, and all uploaded files. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteDialogOpen(false)} disabled={deletingAccount}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDeleteAccount} disabled={deletingAccount}>
              {deletingAccount && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Permanently Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
