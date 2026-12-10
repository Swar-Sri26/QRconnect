import { Link } from 'react-router-dom';
import { Button } from '../components/ui/button';
import { QrCode, Shield, Timer, FolderDown, MessageSquare, ArrowRight, Lock } from 'lucide-react';

export default function Landing() {
  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      {/* Navigation */}
      <nav className="sticky top-0 z-30 bg-background/80 backdrop-blur-md border-b border-border/50">
        <div className="container mx-auto px-6 py-4 flex justify-between items-center">
          <div className="flex items-center gap-2.5 font-bold text-xl tracking-tight">
            <div className="p-1.5 rounded-lg bg-primary/10 text-primary ring-1 ring-primary/20">
              <QrCode className="h-5 w-5" />
            </div>
            <span>QRConnect</span>
          </div>
          <div className="flex items-center gap-3">
            <Link to="/dashboard">
              <Button variant="ghost" className="hidden sm:inline-flex">Dashboard</Button>
            </Link>
            <Link to="/dashboard">
              <Button className="shadow-sm shadow-primary/20">Get Started</Button>
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <main className="flex-1">
        <section className="relative overflow-hidden">
          <div className="pointer-events-none absolute inset-0 bg-grid-pattern opacity-40 [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]" />
          <div className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 h-96 w-[42rem] rounded-full bg-primary/15 blur-3xl" />

          <div className="container mx-auto px-6 py-24 md:py-32 flex flex-col items-center text-center relative z-10">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-primary/10 text-primary ring-1 ring-primary/20 text-sm font-medium mb-8 animate-in fade-in slide-in-from-bottom-2 duration-500">
              <Shield className="h-4 w-4" />
              <span>Privacy-first communication</span>
            </div>
            <h1 className="text-5xl md:text-7xl font-extrabold tracking-tight max-w-4xl mb-6 bg-gradient-to-b from-foreground to-foreground/75 bg-clip-text text-transparent">
              Communicate without sharing your number.
            </h1>
            <p className="text-xl text-muted-foreground max-w-2xl mb-10 leading-relaxed">
              Scan. Connect. Communicate. And when it&apos;s temporary, let it disappear. Create your QR communication endpoint in seconds.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 w-full sm:w-auto">
              <Link to="/dashboard" className="w-full sm:w-auto">
                <Button size="lg" className="w-full text-base h-12 px-8 shadow-lg shadow-primary/25">
                  Create your QR <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </Link>
              <Button
                size="lg"
                variant="outline"
                className="w-full sm:w-auto text-base h-12 px-8 bg-background/80 backdrop-blur-sm"
                onClick={() => document.getElementById('how-it-works')?.scrollIntoView({ behavior: 'smooth' })}
              >
                See how it works
              </Button>
            </div>

            {/* Hero Visual */}
            <div className="mt-20 w-full max-w-3xl aspect-[2/1] min-h-[280px] relative bg-gradient-to-tr from-card via-muted/40 to-primary/10 rounded-3xl border border-border/80 shadow-2xl overflow-hidden flex items-center justify-center p-6">
              <div className="absolute inset-0 bg-grid-pattern opacity-60" />

              {/* Floating endpoint badges */}
              <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-background/90 backdrop-blur border border-border shadow-md text-xs font-medium absolute top-6 left-6">
                <span className="h-2 w-2 rounded-full bg-green-500 animate-pulse" />
                Zero Phone Exchange
              </div>
              <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-background/90 backdrop-blur border border-border shadow-md text-xs font-medium absolute bottom-6 right-6 text-amber-600">
                <Timer className="h-3.5 w-3.5" />
                Auto-Expiring Chats
              </div>
              <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-background/90 backdrop-blur border border-border shadow-md text-xs font-medium absolute top-6 right-6 text-blue-600">
                <Lock className="h-3.5 w-3.5" />
                Password &amp; Approval Gates
              </div>

              <div className="flex flex-col items-center gap-5 relative z-10">
                <div className="p-5 bg-background rounded-2xl shadow-xl border border-border ring-4 ring-primary/10 transition-transform duration-500 hover:scale-105">
                  <QrCode className="h-16 w-16 text-foreground" />
                </div>
                <div className="flex gap-3 items-center">
                  <div className="h-2 w-12 rounded-full bg-primary/25" />
                  <div className="h-2 w-12 rounded-full bg-primary/50" />
                  <div className="h-2 w-12 rounded-full bg-primary/80" />
                </div>
                <div className="px-6 py-2.5 bg-primary text-primary-foreground rounded-full font-medium shadow-lg shadow-primary/25 text-sm">
                  Scan &amp; Start Chat
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features Section */}
        <section id="how-it-works" className="bg-muted/40 py-24 border-y border-border/50">
          <div className="container mx-auto px-6">
            <div className="text-center mb-16">
              <h2 className="text-3xl md:text-4xl font-bold tracking-tight mb-4">Three ways to connect</h2>
              <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
                Whether you need a long-term connection or a quick file transfer, we&apos;ve got you covered.
              </p>
            </div>

            <div className="grid md:grid-cols-3 gap-8 max-w-5xl mx-auto">
              {/* Permanent */}
              <div className="bg-card p-8 rounded-2xl border border-border/60 shadow-sm hover:shadow-lg hover:-translate-y-1 hover:border-green-500/40 transition-all duration-300">
                <div className="h-12 w-12 rounded-xl bg-green-500/10 ring-1 ring-green-500/20 flex items-center justify-center text-green-600 mb-6">
                  <MessageSquare className="h-6 w-6" />
                </div>
                <h3 className="text-xl font-semibold mb-3">Permanent Chat</h3>
                <p className="text-muted-foreground leading-relaxed">
                  Connect once. Stay connected. Perfect for business contacts and professional networking where you control who gets in.
                </p>
              </div>

              {/* Temporary */}
              <div className="bg-card p-8 rounded-2xl border border-border/60 shadow-sm hover:shadow-lg hover:-translate-y-1 hover:border-amber-500/40 transition-all duration-300">
                <div className="h-12 w-12 rounded-xl bg-amber-500/10 ring-1 ring-amber-500/20 flex items-center justify-center text-amber-600 mb-6">
                  <Timer className="h-6 w-6" />
                </div>
                <h3 className="text-xl font-semibold mb-3">Temporary Chat</h3>
                <p className="text-muted-foreground leading-relaxed">
                  Share temporarily. Automatically disappear. Set a retention period and let the system clean up everything when time is up.
                </p>
              </div>

              {/* File Drop */}
              <div className="bg-card p-8 rounded-2xl border border-border/60 shadow-sm hover:shadow-lg hover:-translate-y-1 hover:border-blue-500/40 transition-all duration-300">
                <div className="h-12 w-12 rounded-xl bg-blue-500/10 ring-1 ring-blue-500/20 flex items-center justify-center text-blue-600 mb-6">
                  <FolderDown className="h-6 w-6" />
                </div>
                <h3 className="text-xl font-semibold mb-3">File Drop</h3>
                <p className="text-muted-foreground leading-relaxed">
                  Receive files without creating a permanent contact. Great for event submissions, quick document sharing, and homework drops.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="container mx-auto px-6 py-8 text-center text-sm text-muted-foreground border-t border-border/40">
        <p>© {new Date().getFullYear()} QRConnect. Privacy first communication.</p>
      </footer>
    </div>
  );
}
