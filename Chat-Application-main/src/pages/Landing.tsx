import { Link } from 'react-router-dom';
import { Button } from '../components/ui/button';
import { QrCode, Shield, Timer, FolderDown, MessageSquare, ArrowRight } from 'lucide-react';

export default function Landing() {
  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      {/* Navigation */}
      <nav className="container mx-auto px-6 py-4 flex justify-between items-center border-b border-border/40">
        <div className="flex items-center gap-2 font-bold text-xl tracking-tight">
          <QrCode className="h-6 w-6 text-primary" />
          <span>QRConnect</span>
        </div>
        <div className="flex items-center gap-4">
          <Link to="/dashboard">
            <Button variant="ghost" className="hidden sm:inline-flex">Dashboard</Button>
          </Link>
          <Link to="/dashboard">
            <Button>Get Started</Button>
          </Link>
        </div>
      </nav>

      {/* Hero Section */}
      <main className="flex-1">
        <section className="container mx-auto px-6 py-24 md:py-32 flex flex-col items-center text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-sm font-medium mb-8">
            <Shield className="h-4 w-4" />
            <span>Privacy-first communication</span>
          </div>
          <h1 className="text-5xl md:text-7xl font-extrabold tracking-tight max-w-4xl mb-6">
            Communicate without sharing your number.
          </h1>
          <p className="text-xl text-muted-foreground max-w-2xl mb-10 leading-relaxed">
            Scan. Connect. Communicate. And when it's temporary, let it disappear. Create your QR communication endpoint in seconds.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 w-full sm:w-auto">
            <Link to="/dashboard" className="w-full sm:w-auto">
              <Button size="lg" className="w-full text-base h-12 px-8">
                Create your QR <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </Link>
            <Button size="lg" variant="outline" className="w-full sm:w-auto text-base h-12 px-8">
              See how it works
            </Button>
          </div>
          
          {/* Abstract Visual */}
          <div className="mt-20 w-full max-w-3xl aspect-[2/1] relative bg-gradient-to-tr from-muted/50 to-muted rounded-2xl border border-border shadow-2xl overflow-hidden flex items-center justify-center">
             <div className="absolute inset-0 bg-grid-black/[0.02] dark:bg-grid-white/[0.02]" />
             <div className="flex flex-col items-center gap-6 relative z-10">
               <div className="p-4 bg-background rounded-xl shadow-lg border border-border">
                 <QrCode className="h-16 w-16 text-foreground" />
               </div>
               <div className="flex gap-4">
                 <div className="h-2 w-12 rounded-full bg-primary/20" />
                 <div className="h-2 w-12 rounded-full bg-primary/40" />
                 <div className="h-2 w-12 rounded-full bg-primary/60" />
               </div>
               <div className="px-6 py-3 bg-primary text-primary-foreground rounded-full font-medium shadow-md">
                 Start Chat
               </div>
             </div>
          </div>
        </section>

        {/* Features Section */}
        <section className="bg-muted/50 py-24 border-y border-border/40">
          <div className="container mx-auto px-6">
            <div className="text-center mb-16">
              <h2 className="text-3xl font-bold mb-4">Three ways to connect</h2>
              <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
                Whether you need a long-term connection or a quick file transfer, we've got you covered.
              </p>
            </div>

            <div className="grid md:grid-cols-3 gap-8 max-w-5xl mx-auto">
              {/* Permanent */}
              <div className="bg-background p-8 rounded-2xl border border-border shadow-sm hover:shadow-md transition-shadow">
                <div className="h-12 w-12 rounded-lg bg-green-500/10 flex items-center justify-center text-green-600 mb-6">
                  <MessageSquare className="h-6 w-6" />
                </div>
                <h3 className="text-xl font-semibold mb-3">Permanent Chat</h3>
                <p className="text-muted-foreground leading-relaxed">
                  Connect once. Stay connected. Perfect for business contacts and professional networking where you control who gets in.
                </p>
              </div>

              {/* Temporary */}
              <div className="bg-background p-8 rounded-2xl border border-border shadow-sm hover:shadow-md transition-shadow">
                <div className="h-12 w-12 rounded-lg bg-amber-500/10 flex items-center justify-center text-amber-600 mb-6">
                  <Timer className="h-6 w-6" />
                </div>
                <h3 className="text-xl font-semibold mb-3">Temporary Chat</h3>
                <p className="text-muted-foreground leading-relaxed">
                  Share temporarily. Automatically disappear. Set a retention period and let the system clean up everything when time is up.
                </p>
              </div>

              {/* File Drop */}
              <div className="bg-background p-8 rounded-2xl border border-border shadow-sm hover:shadow-md transition-shadow">
                <div className="h-12 w-12 rounded-lg bg-blue-500/10 flex items-center justify-center text-blue-600 mb-6">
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
