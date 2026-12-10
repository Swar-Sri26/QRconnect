
import { useEffect, useState, useCallback } from 'react';
import { filesApi } from '../lib/api';
import { Card, CardContent } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { FileIcon, FileText, Image as ImageIcon, FileArchive, Download, RefreshCw, Trash2, FolderDown } from 'lucide-react';
import { useToast } from '../hooks/use-toast';

function getFileVisual(mimeType: string = '') {
  if (mimeType.startsWith('image/')) {
    return { icon: ImageIcon, cls: 'bg-purple-500/10 text-purple-600 ring-1 ring-purple-500/20' };
  }
  if (mimeType.includes('pdf')) {
    return { icon: FileText, cls: 'bg-rose-500/10 text-rose-600 ring-1 ring-rose-500/20' };
  }
  if (mimeType.includes('zip') || mimeType.includes('compressed')) {
    return { icon: FileArchive, cls: 'bg-amber-500/10 text-amber-600 ring-1 ring-amber-500/20' };
  }
  return { icon: FileIcon, cls: 'bg-blue-500/10 text-blue-600 ring-1 ring-blue-500/20' };
}

export default function FilesPage() {
  const { toast } = useToast();
  const [files, setFiles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadFiles = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await filesApi.list();
      setFiles(data.files || []);
    } catch (e: any) {
      setError(e.message || 'Failed to load files');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    filesApi
      .list()
      .then((data) => {
        if (active) setFiles(data.files || []);
      })
      .catch((e: any) => {
        if (active) setError(e.message || 'Failed to load files');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const downloadFile = async (file: any) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(filesApi.downloadUrl(file.id || file._id), {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) {
        throw new Error('Download failed. Please try again.');
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = file.originalName || 'download';
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (e: any) {
      toast({
        title: 'Download failed',
        description: e.message || 'Unable to download file',
        variant: 'destructive',
      });
    }
  };

  const deleteFile = async (file: any) => {
    const id = file.id || file._id;
    try {
      await filesApi.delete(id);
      setFiles((prev) => prev.filter((f) => (f.id || f._id) !== id));
      toast({ title: 'File deleted' });
    } catch (e: any) {
      toast({
        title: 'Delete failed',
        description: e.message || 'Unable to delete file',
        variant: 'destructive',
      });
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 max-w-5xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Received Files</h1>
          <p className="text-muted-foreground mt-1">
            Documents submitted through your QR endpoints.
          </p>
        </div>
        <Button variant="outline" className="shadow-sm" onClick={loadFiles}>
          <RefreshCw className="h-4 w-4 mr-2" />
          Refresh
        </Button>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 rounded-xl bg-muted/50 animate-pulse border border-border/40" />
          ))}
        </div>
      ) : error ? (
        <Card className="border-destructive/30"><CardContent className="p-6 space-y-3">
          <p className="text-destructive">{error}</p>
          <Button onClick={loadFiles}>Try again</Button>
        </CardContent></Card>
      ) : files.length === 0 ? (
        <Card className="border-border/60 shadow-sm"><CardContent className="p-12 text-center">
          <div className="mx-auto h-14 w-14 rounded-2xl bg-blue-500/10 text-blue-600 ring-1 ring-blue-500/20 flex items-center justify-center mb-4">
            <FolderDown className="h-7 w-7" />
          </div>
          <h2 className="font-semibold text-lg">No files found</h2>
          <p className="text-muted-foreground mt-1 text-sm max-w-sm mx-auto">
            Uploaded documents from File Drop QR endpoints will appear here.
          </p>
        </CardContent></Card>
      ) : (
        <div className="grid gap-3.5">
          {files.map((file) => {
            const visual = getFileVisual(file.mimeType);
            const FIcon = visual.icon;
            return (
              <Card key={file.id || file._id} className="border-border/60 shadow-sm hover:border-primary/30 hover:shadow-md transition-all duration-200">
                <CardContent className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-4 min-w-0">
                    <div className={`h-11 w-11 rounded-xl flex items-center justify-center shrink-0 ${visual.cls}`}>
                      <FIcon className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-base font-semibold leading-snug break-all">
                        {file.originalName}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 mt-1.5 text-xs text-muted-foreground">
                        <Badge variant="secondary" className="font-normal">
                          {file.endpoint?.name || 'QR endpoint'}
                        </Badge>
                        <span>{(file.size / 1024).toFixed(1)} KB</span>
                        {file.createdAt && (
                          <span>• {new Date(file.createdAt).toLocaleString()}</span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Button className="shadow-sm" onClick={() => downloadFile(file)}>
                      <Download className="h-4 w-4 mr-2" />
                      Download
                    </Button>
                    <Button variant="outline" size="icon" className="text-destructive hover:bg-destructive/10" onClick={() => deleteFile(file)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
