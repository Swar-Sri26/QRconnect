import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { formatDistanceToNow } from 'date-fns';
import { Check, X, Ban, MessageSquare, Bell, Loader2 } from 'lucide-react';
import { RootState, AppDispatch } from '../store/store';
import { fetchConversations, setActiveConversation } from '../store/chatSlice';
import { endpointsApi } from '../lib/api';
import { useToast } from '../hooks/use-toast';
import { Card, CardContent } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { Avatar, AvatarFallback } from '../components/ui/avatar';

export default function RequestsPage() {
  const dispatch = useDispatch<AppDispatch>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { conversations, isLoading } = useSelector((state: RootState) => state.chat);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    dispatch(fetchConversations());
  }, [dispatch]);

  const pending = conversations.filter((c) => c.status === 'pending');

  const handleAction = async (
    action: 'approve' | 'decline' | 'block',
    endpointId: string,
    conversationId: string
  ) => {
    setBusyId(conversationId);
    try {
      if (action === 'approve') {
        await endpointsApi.approveParticipant(endpointId, conversationId);
        toast({ title: 'Connection approved' });
      } else if (action === 'decline') {
        await endpointsApi.declineParticipant(endpointId, conversationId);
        toast({ title: 'Connection declined' });
      } else {
        await endpointsApi.blockParticipant(endpointId, conversationId);
        toast({ title: 'Visitor blocked' });
      }
      dispatch(fetchConversations());
    } catch (err: any) {
      toast({
        title: 'Action failed',
        description: err.message || 'Unable to update request.',
        variant: 'destructive',
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 max-w-4xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Connection Requests</h1>
        <p className="text-muted-foreground mt-1">
          Approve or decline visitors waiting to chat on approval-protected endpoints.
        </p>
      </div>

      {isLoading && conversations.length === 0 ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : pending.length === 0 ? (
        <Card className="border-border/60 shadow-sm">
          <CardContent className="p-12 text-center">
            <div className="mx-auto h-14 w-14 rounded-2xl bg-primary/10 text-primary ring-1 ring-primary/20 flex items-center justify-center mb-4">
              <Bell className="h-7 w-7" />
            </div>
            <h2 className="font-semibold text-lg">No pending requests</h2>
            <p className="text-muted-foreground mt-1 text-sm max-w-sm mx-auto">
              When visitors scan an approval-required QR code, their requests will appear here.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {pending.map((req) => (
            <Card key={req.id} className="border-border/60 shadow-sm hover:border-primary/30 hover:shadow-md transition-all duration-200 border-l-4 border-l-amber-500">
              <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <Avatar className="h-11 w-11 border border-amber-500/20">
                    <AvatarFallback className="bg-amber-500/10 text-amber-600 font-semibold">
                      {req.visitorName.charAt(0)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-base">{req.visitorName}</span>
                      <Badge variant="secondary" className="bg-amber-500/10 text-amber-600">
                        Pending
                      </Badge>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      Endpoint: <span className="font-medium text-foreground">{req.endpointName || 'QR Endpoint'}</span>
                      {' · '}
                      {formatDistanceToNow(new Date(req.createdAt || req.lastActivity), { addSuffix: true })}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    disabled={busyId === req.id}
                    onClick={() => handleAction('approve', req.endpointId, req.id)}
                  >
                    <Check className="h-4 w-4 mr-1" /> Approve
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busyId === req.id}
                    onClick={() => handleAction('decline', req.endpointId, req.id)}
                  >
                    <X className="h-4 w-4 mr-1" /> Decline
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-destructive"
                    disabled={busyId === req.id}
                    onClick={() => handleAction('block', req.endpointId, req.id)}
                  >
                    <Ban className="h-4 w-4" />
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      dispatch(setActiveConversation(req.id));
                      navigate('/dashboard/conversations');
                    }}
                  >
                    <MessageSquare className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
