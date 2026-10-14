import { useState, useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { RootState, AppDispatch } from '../store/store';
import { fetchEndpoints } from '../store/endpointsSlice';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { Input } from '../components/ui/input';
import { Search, Plus, QrCode, Timer, MessageSquare, FolderDown, MoreVertical, Loader2 } from 'lucide-react';
import { Endpoint } from '../types';
import { formatDistanceToNow } from 'date-fns';
import { CreateEndpointModal } from '../components/qr/CreateEndpointModal';

export default function EndpointsPage() {
  const dispatch = useDispatch<AppDispatch>();
  const { items: endpoints, isLoading } = useSelector((state: RootState) => state.endpoints);
  
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'permanent' | 'temporary' | 'file_drop'>('all');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  useEffect(() => {
    dispatch(fetchEndpoints());
  }, [dispatch]);

  const filteredEndpoints = endpoints.filter(ep => {
    const matchesSearch = ep.name.toLowerCase().includes(search.toLowerCase());
    const matchesFilter = filter === 'all' || ep.type === filter;
    return matchesSearch && matchesFilter;
  });

  const getIcon = (type: Endpoint['type']) => {
    switch (type) {
      case 'permanent': return <MessageSquare className="h-5 w-5 text-green-600" />;
      case 'temporary': return <Timer className="h-5 w-5 text-amber-600" />;
      case 'file_drop': return <FolderDown className="h-5 w-5 text-blue-600" />;
    }
  };

  const getBadgeColor = (type: Endpoint['type']) => {
    switch (type) {
      case 'permanent': return 'bg-green-500/10 text-green-600 hover:bg-green-500/20';
      case 'temporary': return 'bg-amber-500/10 text-amber-600 hover:bg-amber-500/20';
      case 'file_drop': return 'bg-blue-500/10 text-blue-600 hover:bg-blue-500/20';
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Communication Endpoints</h1>
          <p className="text-muted-foreground mt-1">Create a QR for every way people can reach you.</p>
        </div>
        <Button onClick={() => setIsCreateModalOpen(true)}>
          <Plus className="mr-2 h-4 w-4" /> Create Endpoint
        </Button>
      </div>

      <div className="flex flex-col sm:flex-row gap-4 justify-between items-center bg-card p-4 rounded-xl border border-border shadow-sm">
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input 
            placeholder="Search endpoints..." 
            className="pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex items-center gap-2 overflow-x-auto w-full sm:w-auto pb-2 sm:pb-0">
          <Button 
            variant={filter === 'all' ? 'default' : 'outline'} 
            size="sm" 
            onClick={() => setFilter('all')}
          >
            All
          </Button>
          <Button 
            variant={filter === 'permanent' ? 'default' : 'outline'} 
            size="sm" 
            onClick={() => setFilter('permanent')}
          >
            Permanent
          </Button>
          <Button 
            variant={filter === 'temporary' ? 'default' : 'outline'} 
            size="sm" 
            onClick={() => setFilter('temporary')}
          >
            Temporary
          </Button>
          <Button 
            variant={filter === 'file_drop' ? 'default' : 'outline'} 
            size="sm" 
            onClick={() => setFilter('file_drop')}
          >
            File Drop
          </Button>
        </div>
      </div>

      {isLoading && endpoints.length === 0 ? (
        <div className="flex justify-center items-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filteredEndpoints.map((endpoint) => (
            <Card key={endpoint.id} className={`flex flex-col overflow-hidden border-border/50 hover:border-primary/30 transition-colors shadow-sm group ${endpoint.status === 'expired' ? 'opacity-60 grayscale' : ''}`}>
              <CardHeader className="pb-4">
                <div className="flex justify-between items-start mb-2">
                  <div className={`p-2 rounded-lg ${getBadgeColor(endpoint.type).split(' ')[0]}`}>
                    {getIcon(endpoint.type)}
                  </div>
                  <div className="flex items-center gap-2">
                    {endpoint.status === 'expired' && <Badge variant="destructive">Expired</Badge>}
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity">
                      <MoreVertical className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                <CardTitle className="text-xl line-clamp-1">{endpoint.name}</CardTitle>
                <CardDescription>
                  <Badge variant="secondary" className={`mt-1 font-normal ${getBadgeColor(endpoint.type)}`}>
                    {endpoint.type === 'permanent' ? 'Permanent Chat' : 
                     endpoint.type === 'temporary' ? 'Temporary Chat' : 'File Drop'}
                  </Badge>
                </CardDescription>
              </CardHeader>
              <CardContent className="flex-1">
                <div className="space-y-2 text-sm">
                  {endpoint.type === 'temporary' || endpoint.type === 'file_drop' ? (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Expires</span>
                      <span className="font-medium text-amber-600">
                        {endpoint.expiresAt ? formatDistanceToNow(new Date(endpoint.expiresAt), { addSuffix: true }) : `${endpoint.retentionDays} days`}
                      </span>
                    </div>
                  ) : (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Connections</span>
                      <span className="font-medium">{endpoint.participants?.length || 0}</span>
                    </div>
                  )}
                  
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Scans</span>
                    <span className="font-medium">{endpoint.scans}</span>
                  </div>
                  
                  {endpoint.type !== 'file_drop' && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Active Chats</span>
                      <span className="font-medium">{endpoint.activeChats}</span>
                    </div>
                  )}

                  {endpoint.type === 'file_drop' && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Files</span>
                      <span className="font-medium">{endpoint.filesCount}</span>
                    </div>
                  )}
                </div>
              </CardContent>
              <div className="p-4 bg-muted/30 border-t border-border flex gap-2">
                <Button variant="outline" className="flex-1 bg-background" onClick={() => {
                  if (endpoint.token) {
                    const url = `${window.location.origin}/t/${endpoint.token}`;
                    navigator.clipboard.writeText(url);
                  }
                }}>
                  <QrCode className="mr-2 h-4 w-4" /> Copy Link
                </Button>
                <Button variant="default" className="flex-1">
                  Manage
                </Button>
              </div>
            </Card>
          ))}

          {!isLoading && filteredEndpoints.length === 0 && (
            <div className="col-span-full py-12 text-center border border-dashed border-border rounded-xl">
              <QrCode className="mx-auto h-12 w-12 text-muted-foreground/50 mb-4" />
              <h3 className="text-lg font-medium">No endpoints found</h3>
              <p className="text-muted-foreground">Try adjusting your filters or create a new endpoint.</p>
            </div>
          )}
        </div>
      )}

      <CreateEndpointModal open={isCreateModalOpen} onOpenChange={setIsCreateModalOpen} />
    </div>
  );
}
