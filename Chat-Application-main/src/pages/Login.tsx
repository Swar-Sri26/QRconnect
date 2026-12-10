import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '../components/ui/card';
import { Label } from '../components/ui/label';
import { QrCode, ArrowRight, Loader2 } from 'lucide-react';
import { loginThunk, registerThunk, clearError } from '../store/authSlice';
import { AppDispatch, RootState } from '../store/store';
import { useToast } from '../hooks/use-toast';

type Mode = 'login' | 'register';

export default function Login() {
  const [mode, setMode] = useState<Mode>('login');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');

  const dispatch = useDispatch<AppDispatch>();
  const navigate = useNavigate();
  const { toast } = useToast();

  const { isLoading, error } = useSelector((state: RootState) => state.auth);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    dispatch(clearError());

    if (mode === 'login') {
      const result = await dispatch(loginThunk({ phone, password }));
      if (loginThunk.fulfilled.match(result)) {
        toast({ title: 'Welcome back!', description: 'Successfully signed in.' });
        navigate('/dashboard');
      } else {
        toast({
          title: 'Sign in failed',
          description: result.payload as string,
          variant: 'destructive',
        });
      }
    } else {
      const result = await dispatch(registerThunk({ name, username, phone, password }));
      if (registerThunk.fulfilled.match(result)) {
        toast({ title: 'Account created!', description: 'Welcome to QRConnect.' });
        navigate('/dashboard');
      } else {
        toast({
          title: 'Registration failed',
          description: result.payload as string,
          variant: 'destructive',
        });
      }
    }
  };

  const toggleMode = () => {
    setMode(mode === 'login' ? 'register' : 'login');
    dispatch(clearError());
  };

  return (
    <div className="min-h-screen relative flex items-center justify-center bg-muted/30 p-4 overflow-hidden">
      <div className="pointer-events-none absolute inset-0 bg-grid-pattern opacity-40 [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]" />
      <div className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 h-80 w-[34rem] rounded-full bg-primary/15 blur-3xl" />
      <div className="w-full max-w-md relative z-10 animate-in fade-in slide-in-from-bottom-4 duration-500">
        <div className="flex justify-center mb-8">
          <Link to="/" className="flex items-center gap-2.5 font-bold text-2xl tracking-tight">
            <div className="p-2 rounded-xl bg-primary/10 text-primary ring-1 ring-primary/20 shadow-sm">
              <QrCode className="h-7 w-7" />
            </div>
            <span>QRConnect</span>
          </Link>
        </div>

        <Card className="border-border/60 shadow-xl shadow-primary/5 bg-card/95 backdrop-blur">
          <CardHeader className="space-y-1 text-center">
            <CardTitle className="text-2xl font-semibold tracking-tight">
              {mode === 'login' ? 'Welcome back' : 'Create your account'}
            </CardTitle>
            <CardDescription>
              {mode === 'login'
                ? 'Sign in to your QRConnect account'
                : 'Get started with QRConnect for free'}
            </CardDescription>
          </CardHeader>

          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'register' && (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="name">Display Name</Label>
                    <Input
                      id="name"
                      placeholder="Your name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                      minLength={2}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="username">Username</Label>
                    <Input
                      id="username"
                      placeholder="e.g. ujjwal_dev"
                      value={username}
                      onChange={(e) => setUsername(e.target.value.toLowerCase())}
                      required
                      minLength={3}
                      pattern="[a-z0-9_]+"
                      title="Lowercase letters, numbers, and underscores only"
                    />
                  </div>
                </>
              )}

              <div className="space-y-2">
                <Label htmlFor="phone">Phone Number</Label>
                <div className="flex gap-2">
                  <Input className="w-16 text-center bg-muted/50" defaultValue="+91" disabled />
                  <Input
                    id="phone"
                    type="tel"
                    placeholder="Phone number"
                    className="flex-1 font-medium"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    required
                    autoFocus={mode === 'login'}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  placeholder={mode === 'register' ? 'At least 6 characters' : '••••••••'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={6}
                />
              </div>

              {error && (
                <p className="text-sm text-destructive bg-destructive/10 p-3 rounded-lg">{error}</p>
              )}

              <Button
                type="submit"
                className="w-full"
                disabled={isLoading}
              >
                {isLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                {mode === 'login' ? 'Sign In' : 'Create Account'}
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </form>
          </CardContent>

          <CardFooter className="flex flex-col gap-4 border-t border-border/40 pt-6">
            <button
              type="button"
              onClick={toggleMode}
              className="text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              {mode === 'login' ? (
                <>
                  Don&apos;t have an account?{' '}
                  <span className="text-primary font-medium hover:underline">Sign up</span>
                </>
              ) : (
                <>
                  Already have an account?{' '}
                  <span className="text-primary font-medium hover:underline">Sign in</span>
                </>
              )}
            </button>
            <p className="text-xs text-muted-foreground text-center max-w-xs">
              By continuing, you agree to our Terms of Service and Privacy Policy.
            </p>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}
