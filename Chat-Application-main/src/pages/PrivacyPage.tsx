import { useSelector } from 'react-redux';
import { RootState } from '../store/store';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Progress } from '../components/ui/progress';
import { Shield, Trash2, Clock, AlertTriangle, HardDrive } from 'lucide-react';

export default function PrivacyPage() {
  const user = useSelector((state: RootState) => state.auth.user);
  const storageUsedBytes = user?.storageUsedBytes || 0;
  const storageMaxBytes = user?.storageMaxBytes || (5 * 1024 * 1024 * 1024);
  
  const usagePercentage = (storageUsedBytes / storageMaxBytes) * 100;
  const usedGB = (storageUsedBytes / (1024 * 1024 * 1024)).toFixed(1);
  const maxGB = (storageMaxBytes / (1024 * 1024 * 1024)).toFixed(1);

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 max-w-4xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Privacy Center</h1>
        <p className="text-muted-foreground mt-1">Manage your temporary data and storage footprint.</p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card className="border-border/50 shadow-sm relative overflow-hidden">
          <div className="absolute top-0 right-0 p-6 opacity-5">
            <Shield className="w-32 h-32" />
          </div>
          <CardHeader>
            <CardTitle>Your temporary data</CardTitle>
            <CardDescription>Conversations that will automatically expire</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex justify-between items-center py-2 border-b border-border/50">
              <span className="text-muted-foreground">Active temporary chats</span>
              <span className="font-medium text-lg">19</span>
            </div>
            <div className="flex justify-between items-center py-2 border-b border-border/50">
              <span className="text-muted-foreground">Messages</span>
              <span className="font-medium text-lg">1,247</span>
            </div>
            <div className="flex justify-between items-center py-2 border-b border-border/50">
              <span className="text-muted-foreground">Temporary files</span>
              <span className="font-medium text-lg">83</span>
            </div>
            <div className="flex justify-between items-center pt-2">
              <span className="text-muted-foreground">Next scheduled cleanup</span>
              <span className="font-medium text-amber-600 flex items-center">
                <Clock className="w-4 h-4 mr-1" /> Tomorrow, 02:00 AM
              </span>
            </div>
          </CardContent>
          <CardFooter>
            <Button variant="destructive" className="w-full">
              <Trash2 className="w-4 h-4 mr-2" /> Delete all temporary data now
            </Button>
          </CardFooter>
        </Card>

        <Card className="border-border/50 shadow-sm">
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
              <Progress value={usagePercentage} className="h-2" />
            </div>

            <div className="space-y-3 pt-4">
              <div className="flex justify-between items-center">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-primary" />
                  <span className="text-sm">Temporary files</span>
                </div>
                <span className="text-sm font-medium">842 MB</span>
              </div>
              <div className="flex justify-between items-center">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-green-500" />
                  <span className="text-sm">Permanent files</span>
                </div>
                <span className="text-sm font-medium">380 MB</span>
              </div>
              <div className="flex justify-between items-center">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-amber-500" />
                  <span className="text-sm">Expiring soon (24h)</span>
                </div>
                <span className="text-sm font-medium text-amber-600">127 MB</span>
              </div>
            </div>
          </CardContent>
          <CardFooter>
            <Button variant="outline" className="w-full">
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
    </div>
  );
}
