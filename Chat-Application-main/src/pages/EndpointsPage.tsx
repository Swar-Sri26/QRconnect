import { useState, useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { RootState, AppDispatch } from '../store/store';
import { fetchEndpoints, updateEndpointThunk, deleteEndpointThunk } from '../store/endpointsSlice';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Switch } from '../components/ui/switch';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '../components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '../components/ui/dropdown-menu';
import { Search, Plus, QrCode, Timer, MessageSquare, FolderDown, MoreVertical, Loader2, Download, Copy, Trash2, Check, Ban, Lock, ShieldCheck } from 'lucide-react';
import { Endpoint } from '../types';
import { formatDistanceToNow } from 'date-fns';
import { CreateEndpointModal } from '../components/qr/CreateEndpointModal';
import { endpointsApi } from '../lib/api';
import { useToast } from '../hooks/use-toast';

export default function EndpointsPage() {
  const dispatch = useDispatch<AppDispatch>();
  const { toast } = useToast();
  const { items: endpoints, isLoading } = useSelector((state: RootState) => state.endpoints);
  
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'permanent' | 'temporary' | 'file_drop'>('all');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  // Manage endpoint modal state
  const [managingEndpoint, setManagingEndpoint] = useState<Endpoint | null>(null);
  const [editName, setEditName] = useState('');
  const [editEnabled, setEditEnabled] = useState(true);
  const [participants, setParticipants] = useState<any[]>([]);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [savingManage, setSavingManage] = useState(false);

  useEffect(() => {
    dispatch(fetchEndpoints());
  }, [dispatch]);

  const openManageModal = async (ep: Endpoint) => {
    setManagingEndpoint(ep);
    setEditName(ep.name);
    setEditEnabled(ep.status === 'active');
    setParticipants([]);
    setLoadingDetail(true);
    try {
      const data = await endpointsApi.getById(ep.id);
      setManagingEndpoint((prev) => (prev ? { ...prev, ...data.endpoint } : data.endpoint));
      setParticipants(data.conversations || []);
    } catch (err: any) {
      toast({ title: 'Failed to load details', description: err.message, variant: 'destructive' });
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleSaveManage = async () => {
    if (!managingEndpoint || !editName.trim()) return;
    setSavingManage(true);
    const nextStatus = managingEndpoint.status === 'expired' ? undefined : editEnabled ? 'active' : 'disabled';
    const res = await dispatch(
      updateEndpointThunk({
        id: managingEndpoint.id,
        data: { name: editName.trim(), ...(nextStatus ? { status: nextStatus } : {}) },
      })
    );
    setSavingManage(false);
    if (updateEndpointThunk.fulfilled.match(res)) {
      toast({ title: 'Endpoint updated' });
      setManagingEndpoint(null);
      dispatch(fetchEndpoints());
    } else {
      toast({ title: 'Update failed', description: res.payload as string, variant: 'destructive' });
    }
  };

  const handleDeleteEndpoint = async (id: string) => {
    const res = await dispatch(deleteEndpointThunk(id));
    if (deleteEndpointThunk.fulfilled.match(res)) {
      toast({ title: 'Endpoint deleted' });
      if (managingEndpoint?.id === id) setManagingEndpoint(null);
    } else {
      toast({ title: 'Delete failed', description: res.payload as string, variant: 'destructive' });
    }
  };

  const handleParticipantAction = async (conversationId: string, action: 'approve' | 'block') => {
    if (!managingEndpoint) return;
    try {
      if (action === 'approve') {
        await endpointsApi.approveParticipant(managingEndpoint.id, conversationId);
        toast({ title: 'Participant approved' });
      } else {
        await endpointsApi.blockParticipant(managingEndpoint.id, conversationId);
        toast({ title: 'Participant blocked' });
      }
      const data = await endpointsApi.getById(managingEndpoint.id);
      setParticipants(data.conversations || []);
      dispatch(fetchEndpoints());
    } catch (err: any) {
      toast({ title: 'Action failed', description: err.message, variant: 'destructive' });
    }
  };

  const copyLink = (ep: Endpoint) => {
    if (ep.token) {
      const url = `${window.location.origin}/t/${ep.token}`;
      navigator.clipboard.writeText(url);
      toast({ title: 'Copied!', description: 'Endpoint link copied to clipboard.' });
    }
  };

  const downloadQR = (ep: Endpoint) => {
    if (!ep.qrDataUrl) return;
    const a = document.createElement('a');
    a.href = ep.qrDataUrl;
    a.download = `QR_${ep.name.replace(/\s+/g, '_')}.png`;
    a.click();
  };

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

  const getTopBorder = (type: Endpoint['type']) => {
    switch (type) {
      case 'permanent': return 'border-t-2 border-t-green-500/70';
      case 'temporary': return 'border-t-2 border-t-amber-500/70';
      case 'file_drop': return 'border-t-2 border-t-blue-500/70';
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Communication Endpoints</h1>
          <p className="text-muted-foreground mt-1">Create a QR for every way people can reach you.</p>
        </div>
        <Button className="shadow-sm shadow-primary/20" onClick={() => setIsCreateModalOpen(true)}>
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
            <Card key={endpoint.id} className={`flex flex-col overflow-hidden border-border/60 hover:border-primary/30 hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 shadow-sm group ${getTopBorder(endpoint.type)} ${endpoint.status === 'expired' ? 'opacity-60 grayscale' : ''}`}>
              <CardHeader className="pb-4">
                <div className="flex justify-between items-start mb-2">
                  <div className={`p-2.5 rounded-xl ring-1 ring-inset ring-current/15 ${getBadgeColor(endpoint.type).split(' ')[0]}`}>
                    {getIcon(endpoint.type)}
                  </div>
                  <div className="flex items-center gap-1.5">
                    {endpoint.accessControl?.requiresPassword && (
                      <Badge variant="outline" className="text-[11px] gap-1 px-2">
                        <Lock className="h-3 w-3" /> Password
                      </Badge>
                    )}
                    {endpoint.accessControl?.requiresApproval && (
                      <Badge variant="outline" className="text-[11px] gap-1 px-2">
                        <ShieldCheck className="h-3 w-3" /> Approval
                      </Badge>
                    )}
                    {endpoint.status === 'expired' && <Badge variant="destructive">Expired</Badge>}
                    {endpoint.status === 'disabled' && <Badge variant="secondary">Disabled</Badge>}
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground opacity-80 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                          <MoreVertical className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => openManageModal(endpoint)}>
                          Manage endpoint
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => copyLink(endpoint)}>
                          Copy visitor link
                        </DropdownMenuItem>
                        {endpoint.qrDataUrl && (
                          <DropdownMenuItem onClick={() => downloadQR(endpoint)}>
                            Download QR
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuItem className="text-destructive" onClick={() => handleDeleteEndpoint(endpoint.id)}>
                          Delete endpoint
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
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
                <Button variant="outline" className="flex-1 bg-background" onClick={() => copyLink(endpoint)}>
                  <QrCode className="mr-2 h-4 w-4" /> Copy Link
                </Button>
                <Button variant="default" className="flex-1" onClick={() => openManageModal(endpoint)}>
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

      <Dialog open={Boolean(managingEndpoint)} onOpenChange={(open) => !open && setManagingEndpoint(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Manage Endpoint</DialogTitle>
            <DialogDescription>View QR code, update settings, or manage participants.</DialogDescription>
          </DialogHeader>

          {managingEndpoint && (
            <div className="space-y-5 py-2">
              {managingEndpoint.qrDataUrl && (
                <div className="flex flex-col items-center gap-3">
                  <div className="p-3 bg-white rounded-xl border border-border">
                    <img src={managingEndpoint.qrDataUrl} alt="QR Code" className="w-36 h-36" />
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => downloadQR(managingEndpoint)}>
                      <Download className="h-4 w-4 mr-1" /> Download QR
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => copyLink(managingEndpoint)}>
                      <Copy className="h-4 w-4 mr-1" /> Copy Link
                    </Button>
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="manage-name">Endpoint Name</Label>
                <Input id="manage-name" value={editName} onChange={(e) => setEditName(e.target.value)} />
              </div>

              {managingEndpoint.status !== 'expired' && (
                <div className="flex items-center justify-between">
                  <div>
                    <Label>Endpoint Active</Label>
                    <p className="text-xs text-muted-foreground">Disable to pause new scans and connections</p>
                  </div>
                  <Switch checked={editEnabled} onCheckedChange={setEditEnabled} />
                </div>
              )}

              {managingEndpoint.type !== 'file_drop' && (
                <div className="space-y-2">
                  <Label>Participants ({participants.length})</Label>
                  {loadingDetail ? (
                    <div className="flex justify-center py-4"><Loader2 className="h-5 w-5 animate-spin" /></div>
                  ) : participants.length === 0 ? (
                    <p className="text-xs text-muted-foreground">No visitors connected yet.</p>
                  ) : (
                    <div className="max-h-40 overflow-y-auto space-y-2 border border-border rounded-lg p-2">
                      {participants.map((p: any) => (
                        <div key={p.id || p._id} className="flex items-center justify-between text-sm px-2 py-1 rounded bg-muted/40">
                          <div>
                            <span className="font-medium">{p.visitor?.name || 'Visitor'}</span>
                            <span className="ml-2 text-xs text-muted-foreground">({p.status})</span>
                          </div>
                          <div className="flex gap-1">
                            {p.status === 'pending' && (
                              <Button size="icon" variant="ghost" className="h-7 w-7 text-green-600" onClick={() => handleParticipantAction(p.id || p._id, 'approve')}>
                                <Check className="h-4 w-4" />
                              </Button>
                            )}
                            {p.status !== 'blocked' && (
                              <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" onClick={() => handleParticipantAction(p.id || p._id, 'block')}>
                                <Ban className="h-4 w-4" />
                              </Button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          <DialogFooter className="flex justify-between sm:justify-between">
            <Button
              variant="destructive"
              onClick={() => managingEndpoint && handleDeleteEndpoint(managingEndpoint.id)}
            >
              <Trash2 className="h-4 w-4 mr-1" /> Delete
            </Button>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setManagingEndpoint(null)}>Cancel</Button>
              <Button onClick={handleSaveManage} disabled={savingManage || !editName.trim()}>
                {savingManage ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : null}
                Save
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
