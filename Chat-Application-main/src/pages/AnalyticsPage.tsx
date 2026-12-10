import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { formatDistanceToNow } from 'date-fns';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { LineChart, Line, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Scan, Users, MessageSquare, FolderDown, Loader2 } from 'lucide-react';
import { analyticsApi } from '../lib/api';
import { fetchEndpoints } from '../store/endpointsSlice';
import { AppDispatch, RootState } from '../store/store';

export default function AnalyticsPage() {
  const dispatch = useDispatch<AppDispatch>();
  const endpoints = useSelector((state: RootState) => state.endpoints.items);
  const [selectedEndpoint, setSelectedEndpoint] = useState('all');
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    dispatch(fetchEndpoints());
  }, [dispatch]);

  useEffect(() => {
    let active = true;
    analyticsApi
      .dashboard(selectedEndpoint)
      .then((dashboard) => {
        if (active) setData(dashboard);
      })
      .catch((err) => console.error(err))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedEndpoint]);

  if (loading || !data) {
    return <div className="flex justify-center p-12"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  const scanData = data.scanActivity || [];
  const conversationData = data.conversationActivity || [];
  const overview = data.overview || { totalScans: 0, uniqueVisitors: 0, activeConversations: 0, filesReceived: 0 };
  const recentActivity = data.recentActivity || [];

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Analytics</h1>
          <p className="text-muted-foreground mt-1">Understand how your QR endpoints are being used.</p>
        </div>
        <div className="w-full sm:w-64">
          <Select value={selectedEndpoint} onValueChange={setSelectedEndpoint}>
            <SelectTrigger>
              <SelectValue placeholder="Select endpoint" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Endpoints</SelectItem>
              {endpoints.map((ep) => (
                <SelectItem key={ep.id} value={ep.id}>
                  {ep.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card className="border-border/60 shadow-sm hover:shadow-md hover:border-primary/25 transition-all duration-200">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Scans</CardTitle>
            <div className="h-8 w-8 rounded-lg bg-primary/10 text-primary ring-1 ring-primary/20 flex items-center justify-center">
              <Scan className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{overview.totalScans.toLocaleString()}</div>
            <p className="text-xs text-muted-foreground mt-1">All-time QR scans</p>
          </CardContent>
        </Card>
        <Card className="border-border/60 shadow-sm hover:shadow-md hover:border-green-500/25 transition-all duration-200">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Unique Visitors</CardTitle>
            <div className="h-8 w-8 rounded-lg bg-green-500/10 text-green-600 ring-1 ring-green-500/20 flex items-center justify-center">
              <Users className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{overview.uniqueVisitors.toLocaleString()}</div>
            <p className="text-xs text-green-600 mt-1">
              {overview.totalScans > 0
                ? `${Math.min(100, Math.round((overview.uniqueVisitors / overview.totalScans) * 100))}% scan-to-connect rate`
                : 'Distinct visitor connections'}
            </p>
          </CardContent>
        </Card>
        <Card className="border-border/60 shadow-sm hover:shadow-md hover:border-amber-500/25 transition-all duration-200">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Active Conversations</CardTitle>
            <div className="h-8 w-8 rounded-lg bg-amber-500/10 text-amber-600 ring-1 ring-amber-500/20 flex items-center justify-center">
              <MessageSquare className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{overview.activeConversations}</div>
            <p className="text-xs text-muted-foreground mt-1">Currently open chats</p>
          </CardContent>
        </Card>
        <Card className="border-border/60 shadow-sm hover:shadow-md hover:border-blue-500/25 transition-all duration-200">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Files Received</CardTitle>
            <div className="h-8 w-8 rounded-lg bg-blue-500/10 text-blue-600 ring-1 ring-blue-500/20 flex items-center justify-center">
              <FolderDown className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{overview.filesReceived}</div>
            <p className="text-xs text-muted-foreground mt-1">Active stored drop files</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card className="border-border/60 shadow-sm col-span-2 lg:col-span-1">
          <CardHeader>
            <CardTitle>Scan Activity</CardTitle>
            <CardDescription>Daily scans over the last 7 days</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={scanData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }} dy={10} />
                  <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: 'hsl(var(--background))', borderColor: 'hsl(var(--border))', borderRadius: '10px', boxShadow: '0 4px 12px rgba(0,0,0,0.08)' }}
                    itemStyle={{ color: 'hsl(var(--foreground))' }}
                  />
                  <Line type="monotone" dataKey="scans" stroke="hsl(var(--primary))" strokeWidth={3} dot={{ r: 4, strokeWidth: 2, fill: 'hsl(var(--background))' }} activeDot={{ r: 6 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/60 shadow-sm col-span-2 lg:col-span-1">
          <CardHeader>
            <CardTitle>Conversations</CardTitle>
            <CardDescription>Active vs Expired conversations over the last 7 days</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={conversationData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="convActiveFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }} dy={10} />
                  <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: 'hsl(var(--background))', borderColor: 'hsl(var(--border))', borderRadius: '10px', boxShadow: '0 4px 12px rgba(0,0,0,0.08)' }}
                  />
                  <Area type="monotone" dataKey="expired" stackId="1" stroke="hsl(var(--muted-foreground))" fill="hsl(var(--muted-foreground))" fillOpacity={0.18} />
                  <Area type="monotone" dataKey="active" stackId="1" stroke="hsl(var(--primary))" strokeWidth={2} fill="url(#convActiveFill)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="border-border/60 shadow-sm">
        <CardHeader>
          <CardTitle>Recent Activity</CardTitle>
        </CardHeader>
        <CardContent>
          {recentActivity.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4">No recent activity for this selection.</p>
          ) : (
            <div className="space-y-4">
              {recentActivity.map((ev: any, idx: number) => (
                <div key={idx} className="flex justify-between items-center border-b border-border/50 pb-4 last:border-0 last:pb-0">
                  <div className="flex items-center gap-3">
                    <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${ev.type === 'file' ? 'bg-blue-500' : ev.type === 'message' ? 'bg-amber-500' : 'bg-primary'}`} />
                    <div className="space-y-0.5">
                      <p className="text-sm font-medium leading-none">{ev.title}</p>
                      <p className="text-sm text-muted-foreground">{ev.description}</p>
                    </div>
                  </div>
                  <div className="text-xs text-muted-foreground whitespace-nowrap ml-4">
                    {ev.createdAt ? formatDistanceToNow(new Date(ev.createdAt), { addSuffix: true }) : ''}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
