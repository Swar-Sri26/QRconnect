import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { RootState } from '../store/store';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { MessageSquare, Timer, Users, HardDrive, QrCode, FolderDown, Loader2 } from 'lucide-react';
import { Button } from '../components/ui/button';
import { Link } from 'react-router-dom';
import { analyticsApi } from '../lib/api';

export default function DashboardOverview() {
  const user = useSelector((state: RootState) => state.auth.user);
  const [analytics, setAnalytics] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchAnalytics() {
      try {
        const data = await analyticsApi.overview();
        setAnalytics(data);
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

  const stats = [
    { name: 'Active Conversations', value: analytics.activeConversations || 0, icon: MessageSquare, color: 'text-blue-500', bg: 'bg-blue-500/10' },
    { name: 'Total Scans', value: analytics.totalScans || 0, icon: QrCode, color: 'text-amber-500', bg: 'bg-amber-500/10' },
    { name: 'Total Connections', value: analytics.uniqueVisitors || 0, icon: Users, color: 'text-green-500', bg: 'bg-green-500/10' },
    { name: 'Storage Used', value: ((user?.storageUsedBytes || 0) / (1024 * 1024)).toFixed(1) + " MB", icon: HardDrive, color: 'text-purple-500', bg: 'bg-purple-500/10' },
  ];

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Good evening, {user?.name?.split(' ')[0]}</h1>
          <p className="text-muted-foreground mt-1">Here's what's happening with your endpoints.</p>
        </div>
        <Link to="/dashboard/endpoints">
          <Button>+ Create Endpoint</Button>
        </Link>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <Card key={stat.name} className="border-border/50 shadow-sm overflow-hidden group hover:border-border transition-colors">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {stat.name}
              </CardTitle>
              <div className={`h-8 w-8 rounded-md flex items-center justify-center ${stat.bg} ${stat.color} group-hover:scale-110 transition-transform`}>
                <stat.icon className="h-4 w-4" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stat.value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-7">
        <Card className="col-span-4 border-border/50 shadow-sm">
          <CardHeader>
            <CardTitle>Recent Activity</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-center gap-4">
                <div className="h-2 w-2 rounded-full bg-primary" />
                <div className="flex-1 space-y-1">
                  <p className="text-sm font-medium leading-none">New connection request</p>
                  <p className="text-sm text-muted-foreground">Priya wants to connect via Personal QR</p>
                </div>
                <div className="text-xs text-muted-foreground">10m ago</div>
              </div>
              <div className="flex items-center gap-4">
                <div className="h-2 w-2 rounded-full bg-amber-500" />
                <div className="flex-1 space-y-1">
                  <p className="text-sm font-medium leading-none">Endpoint expiring soon</p>
                  <p className="text-sm text-muted-foreground">Project Discussion expires in 12 hours</p>
                </div>
                <div className="text-xs text-muted-foreground">2h ago</div>
              </div>
              <div className="flex items-center gap-4">
                <div className="h-2 w-2 rounded-full bg-blue-500" />
                <div className="flex-1 space-y-1">
                  <p className="text-sm font-medium leading-none">File received</p>
                  <p className="text-sm text-muted-foreground">Assignment.pdf uploaded to Assignment Drop</p>
                </div>
                <div className="text-xs text-muted-foreground">5h ago</div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="col-span-3 border-border/50 shadow-sm">
          <CardHeader>
            <CardTitle>Quick Actions</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <Button variant="outline" className="w-full justify-start text-muted-foreground hover:text-foreground">
              <QrCode className="mr-2 h-4 w-4" /> View My QR
            </Button>
            <Button variant="outline" className="w-full justify-start text-muted-foreground hover:text-foreground">
              <MessageSquare className="mr-2 h-4 w-4" /> Open Unread Messages
            </Button>
            <Button variant="outline" className="w-full justify-start text-muted-foreground hover:text-foreground">
              <FolderDown className="mr-2 h-4 w-4" /> View Recent Files
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
