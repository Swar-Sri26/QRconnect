import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { RootState } from '../store/store';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/card';
import { MessageSquare, Users, HardDrive, QrCode, FolderDown, Loader2, ArrowRight, Plus, UserPlus, FileUp } from 'lucide-react';
import { Button } from '../components/ui/button';
import { Link, useNavigate } from 'react-router-dom';
import { analyticsApi } from '../lib/api';
import { formatDistanceToNow } from 'date-fns';

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export default function DashboardOverview() {
  const user = useSelector((state: RootState) => state.auth.user);
  const navigate = useNavigate();
  const [analytics, setAnalytics] = useState<any>(null);
  const [events, setEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchAnalytics() {
      try {
        const [overviewData, activityData] = await Promise.all([
          analyticsApi.overview(),
          analyticsApi.recentActivity(),
        ]);
        setAnalytics(overviewData);
        setEvents(activityData.events || []);
      } catch (error) {
        console.error('Failed to fetch analytics', error);
      } finally {
        setLoading(false);
      }
    }
    fetchAnalytics();
  }, []);

  if (loading || !analytics) {
    return <div className="flex justify-center p-12"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  const usedBytes = analytics.storageUsedBytes ?? user?.storageUsedBytes ?? 0;

  const stats = [
    { name: 'Active Conversations', value: analytics.activeConversations || 0, icon: MessageSquare, color: 'text-blue-500', bg: 'bg-blue-500/10 ring-1 ring-blue-500/20' },
    { name: 'Total Scans', value: analytics.totalScans || 0, icon: QrCode, color: 'text-amber-500', bg: 'bg-amber-500/10 ring-1 ring-amber-500/20' },
    { name: 'Total Connections', value: analytics.uniqueVisitors || 0, icon: Users, color: 'text-green-500', bg: 'bg-green-500/10 ring-1 ring-green-500/20' },
    { name: 'Storage Used', value: (usedBytes / (1024 * 1024)).toFixed(1) + ' MB', icon: HardDrive, color: 'text-purple-500', bg: 'bg-purple-500/10 ring-1 ring-purple-500/20' },
  ];

  const getEventBadge = (type: string) => {
    if (type === 'file') return { icon: FileUp, cls: 'bg-blue-500/10 text-blue-600 ring-1 ring-blue-500/20' };
    if (type === 'message') return { icon: MessageSquare, cls: 'bg-amber-500/10 text-amber-600 ring-1 ring-amber-500/20' };
    return { icon: UserPlus, cls: 'bg-primary/10 text-primary ring-1 ring-primary/20' };
  };

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{getGreeting()}, {user?.name?.split(' ')[0]}</h1>
          <p className="text-muted-foreground mt-1">Here&apos;s what&apos;s happening with your endpoints.</p>
        </div>
        <Link to="/dashboard/endpoints">
          <Button className="shadow-sm shadow-primary/20">
            <Plus className="mr-2 h-4 w-4" /> Create Endpoint
          </Button>
        </Link>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <Card key={stat.name} className="border-border/60 shadow-sm overflow-hidden group hover:border-primary/25 hover:shadow-md transition-all duration-200">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {stat.name}
              </CardTitle>
              <div className={`h-9 w-9 rounded-xl flex items-center justify-center ${stat.bg} ${stat.color} group-hover:scale-110 transition-transform duration-200`}>
                <stat.icon className="h-4 w-4" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold tracking-tight">{stat.value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-7">
        <Card className="col-span-4 border-border/60 shadow-sm">
          <CardHeader>
            <CardTitle>Recent Activity</CardTitle>
            <CardDescription>Latest scans, connections, messages, and file uploads</CardDescription>
          </CardHeader>
          <CardContent>
            {events.length === 0 ? (
              <div className="text-center py-8 border border-dashed border-border rounded-xl">
                <QrCode className="h-8 w-8 mx-auto text-muted-foreground/50 mb-2" />
                <p className="text-sm text-muted-foreground">No recent activity yet. Share an endpoint QR to get started.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {events.slice(0, 6).map((ev, idx) => {
                  const badge = getEventBadge(ev.type);
                  const EvIcon = badge.icon;
                  return (
                    <div key={idx} className="flex items-center gap-4 p-2.5 rounded-xl hover:bg-muted/40 transition-colors">
                      <div className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${badge.cls}`}>
                        <EvIcon className="h-4 w-4" />
                      </div>
                      <div className="flex-1 min-w-0 space-y-0.5">
                        <p className="text-sm font-medium leading-none">{ev.title}</p>
                        <p className="text-sm text-muted-foreground truncate">{ev.description}</p>
                      </div>
                      <div className="text-xs text-muted-foreground whitespace-nowrap">
                        {ev.createdAt ? formatDistanceToNow(new Date(ev.createdAt), { addSuffix: true }) : ''}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="col-span-3 border-border/60 shadow-sm">
          <CardHeader>
            <CardTitle>Quick Actions</CardTitle>
            <CardDescription>Jump directly to common workflows</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            <Button variant="outline" className="w-full justify-between h-12 rounded-xl px-3.5 hover:border-primary/40 hover:bg-primary/5 group" onClick={() => navigate('/dashboard/endpoints')}>
              <span className="flex items-center gap-3">
                <span className="p-1.5 rounded-lg bg-primary/10 text-primary"><QrCode className="h-4 w-4" /></span>
                <span className="font-medium">View My QR Endpoints</span>
              </span>
              <ArrowRight className="h-4 w-4 text-muted-foreground group-hover:translate-x-0.5 transition-transform" />
            </Button>
            <Button variant="outline" className="w-full justify-between h-12 rounded-xl px-3.5 hover:border-green-500/40 hover:bg-green-500/5 group" onClick={() => navigate('/dashboard/conversations')}>
              <span className="flex items-center gap-3">
                <span className="p-1.5 rounded-lg bg-green-500/10 text-green-600"><MessageSquare className="h-4 w-4" /></span>
                <span className="font-medium">Open Conversations</span>
              </span>
              <ArrowRight className="h-4 w-4 text-muted-foreground group-hover:translate-x-0.5 transition-transform" />
            </Button>
            <Button variant="outline" className="w-full justify-between h-12 rounded-xl px-3.5 hover:border-blue-500/40 hover:bg-blue-500/5 group" onClick={() => navigate('/dashboard/files')}>
              <span className="flex items-center gap-3">
                <span className="p-1.5 rounded-lg bg-blue-500/10 text-blue-600"><FolderDown className="h-4 w-4" /></span>
                <span className="font-medium">View Received Files</span>
              </span>
              <ArrowRight className="h-4 w-4 text-muted-foreground group-hover:translate-x-0.5 transition-transform" />
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
