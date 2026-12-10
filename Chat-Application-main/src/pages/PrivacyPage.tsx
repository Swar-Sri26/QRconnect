import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { formatDistanceToNow } from 'date-fns';
import { AppDispatch, RootState } from '../store/store';
import { fetchMeThunk } from '../store/authSlice';
import { privacyApi } from '../lib/api';
import { useToast } from '../hooks/use-toast';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Progress } from '../components/ui/progress';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../components/ui/dialog';
import { Shield, Trash2, Clock, AlertTriangle, HardDrive, Loader2 } from 'lucide-react';

function formatBytes(bytes: number) {
  if (!bytes) return '0 MB';
  if (bytes >= 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function PrivacyPage() {
  const dispatch = useDispatch<AppDispatch>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const user = useSelector((state: RootState) => state.auth.user);
  const [summary, setSummary] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const loadSummary = () => {
    setLoading(true);
    privacyApi
      .summary()
      .then((data) => setSummary(data))
      .catch((err) => toast({ title: 'Failed to load privacy summary', description: err.message, variant: 'destructive' }))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    let active = true;
    privacyApi
      .summary()
      .then((data) => {
        if (active) setSummary(data);
      })
      .catch((err) => {
        if (active) toast({ title: 'Failed to load privacy summary', description: err.message, variant: 'destructive' });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [toast]);

  const handleDeleteTemporaryData = async () => {
    setDeleting(true);
    try {
      const res = await privacyApi.deleteTemporaryData();
      toast({
        title: 'Temporary data deleted',
        description: `Removed ${res.deletedConversations} conversations, ${res.deletedMessages} messages, and ${res.deletedFiles} files.`,
      });
      setConfirmOpen(false);
      dispatch(fetchMeThunk());
      loadSummary();
    } catch (err: any) {
      toast({ title: 'Cleanup failed', description: err.message, variant: 'destructive' });
    } finally {
      setDeleting(false);
    }
  };

  const storageUsedBytes = summary?.storageUsedBytes ?? user?.storageUsedBytes ?? 0;
  const storageMaxBytes = summary?.storageMaxBytes ?? user?.storageMaxBytes ?? 5 * 1024 * 1024 * 1024;
  const usagePercentage = Math.min(100, (storageUsedBytes / storageMaxBytes) * 100);
  const usedGB = (storageUsedBytes / (1024 * 1024 * 1024)).toFixed(2);
  const maxGB = (storageMaxBytes / (1024 * 1024 * 1024)).toFixed(1);

  if (loading && !summary) {
    return <div className="flex justify-center p-12"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 max-w-4xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Privacy Center</h1>
        <p className="text-muted-foreground mt-1">Manage your temporary data and storage footprint.</p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card className="border-border/60 shadow-sm relative overflow-hidden">
          <div className="absolute top-0 right-0 p-6 opacity-5 pointer-events-none">
            <Shield className="w-32 h-32" />
          </div>
          <CardHeader>
            <CardTitle>Your temporary data</CardTitle>
            <CardDescription>Conversations that will automatically expire</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex justify-between items-center py-2 border-b border-border/50">
              <span className="text-muted-foreground">Active temporary chats</span>
              <span className="font-semibold text-lg">{summary?.activeTemporaryChats ?? 0}</span>
            </div>
            <div className="flex justify-between items-center py-2 border-b border-border/50">
              <span className="text-muted-foreground">Messages</span>
              <span className="font-semibold text-lg">{(summary?.temporaryMessages ?? 0).toLocaleString()}</span>
            </div>
            <div className="flex justify-between items-center py-2 border-b border-border/50">
              <span className="text-muted-foreground">Temporary files</span>
              <span className="font-semibold text-lg">{summary?.temporaryFilesCount ?? 0}</span>
            </div>
            <div className="flex justify-between items-center pt-2">
              <span className="text-muted-foreground">Next scheduled cleanup</span>
              <span className="font-medium text-amber-600 flex items-center">
                <Clock className="w-4 h-4 mr-1.5" />
                {summary?.nextCleanupAt
                  ? `In ${formatDistanceToNow(new Date(summary.nextCleanupAt))}`
                  : 'Hourly'}
              </span>
            </div>
          </CardContent>
          <CardFooter>
            <Button variant="destructive" className="w-full shadow-sm" disabled={deleting} onClick={() => setConfirmOpen(true)}>
              <Trash2 className="w-4 h-4 mr-2" />
              Delete all temporary data now
            </Button>
          </CardFooter>
        </Card>

        <Card className="border-border/60 shadow-sm">
          <CardHeader>
            <CardTitle>Storage</CardTitle>
            <CardDescription>Manage your file drop and chat storage</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-2">
              <div className="flex justify-between items-end">
                <span className="text-2xl font-bold">{usedGB} GB <span className="text-sm font-normal text-muted-foreground">used</span></span>
                <span className="text-sm text-muted-foreground">{maxGB} GB max</span>
              </div>
              <Progress value={usagePercentage} className="h-2.5" />
            </div>

            <div className="space-y-3 pt-4">
              <div className="flex justify-between items-center p-2 rounded-lg bg-muted/30">
                <div className="flex items-center gap-2.5">
                  <div className="w-3 h-3 rounded-full bg-primary" />
                  <span className="text-sm">Temporary files</span>
                </div>
                <span className="text-sm font-medium">{formatBytes(summary?.temporaryFilesBytes || 0)}</span>
              </div>
              <div className="flex justify-between items-center p-2 rounded-lg bg-muted/30">
                <div className="flex items-center gap-2.5">
                  <div className="w-3 h-3 rounded-full bg-green-500" />
                  <span className="text-sm">Permanent files</span>
                </div>
                <span className="text-sm font-medium">{formatBytes(summary?.permanentFilesBytes || 0)}</span>
              </div>
              <div className="flex justify-between items-center p-2 rounded-lg bg-amber-500/5">
                <div className="flex items-center gap-2.5">
                  <div className="w-3 h-3 rounded-full bg-amber-500" />
                  <span className="text-sm">Expiring soon (24h)</span>
                </div>
                <span className="text-sm font-medium text-amber-600">{formatBytes(summary?.expiringSoonBytes || 0)}</span>
              </div>
            </div>
          </CardContent>
          <CardFooter>
            <Button variant="outline" className="w-full" onClick={() => navigate('/dashboard/files')}>
              <HardDrive className="w-4 h-4 mr-2" /> Manage Files
            </Button>
          </CardFooter>
        </Card>
      </div>

      <Card className="border-amber-500/50 bg-amber-500/5 shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center text-amber-700 dark:text-amber-500">
            <AlertTriangle className="w-5 h-5 mr-2" />
            How temporary conversations work
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-amber-700/80 dark:text-amber-500/80 leading-relaxed">
            Temporary conversations and their associated files are automatically and permanently removed from our servers according to the retention policy you set on the endpoint. Once deleted, this data cannot be recovered.
          </p>
        </CardContent>
      </Card>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete all temporary data?</DialogTitle>
            <DialogDescription>
              This will permanently remove all temporary chats, messages, and uploaded files across your temporary and file-drop endpoints. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmOpen(false)} disabled={deleting}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDeleteTemporaryData} disabled={deleting}>
              {deleting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Delete Everything
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
