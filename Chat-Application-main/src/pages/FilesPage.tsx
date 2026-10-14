
import { useEffect, useState } from 'react';
import { filesApi } from '../lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { FileIcon, Download, RefreshCw } from 'lucide-react';

export default function FilesPage() {
  const [files, setFiles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadFiles = async () => {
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
  };

  useEffect(() => {
    loadFiles();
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
      alert(e.message || 'Unable to download file');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">Received Files</h1>
          <p className="text-muted-foreground mt-1">
            Documents submitted through your QR endpoints.
          </p>
        </div>
        <Button variant="outline" onClick={loadFiles}>
          <RefreshCw className="h-4 w-4 mr-2" />
          Refresh
        </Button>
      </div>

      {loading ? (
        <p>Loading files...</p>
      ) : error ? (
        <Card><CardContent className="p-6 space-y-3">
          <p>{error}</p>
          <Button onClick={loadFiles}>Try again</Button>
        </CardContent></Card>
      ) : files.length === 0 ? (
        <Card><CardContent className="p-10 text-center">
          <FileIcon className="h-10 w-10 mx-auto mb-3 text-muted-foreground" />
          <h2 className="font-semibold text-lg">No files found</h2>
          <p className="text-muted-foreground mt-1">
            Uploaded documents will appear here.
          </p>
        </CardContent></Card>
      ) : (
        <div className="grid gap-4">
          {files.map((file) => (
            <Card key={file.id || file._id}>
              <CardHeader className="flex flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <FileIcon className="h-8 w-8 shrink-0 text-primary" />
                  <div className="min-w-0">
                    <CardTitle className="text-base break-all">
                      {file.originalName}
                    </CardTitle>
                    <p className="text-sm text-muted-foreground mt-1">
                      Endpoint: {file.endpoint?.name || 'QR endpoint'}
                      {' · '}
                      {(file.size / 1024).toFixed(1)} KB
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {file.createdAt
                        ? new Date(file.createdAt).toLocaleString()
                        : ''}
                    </p>
                  </div>
                </div>
                <Button onClick={() => downloadFile(file)}>
                  <Download className="h-4 w-4 mr-2" />
                  Download
                </Button>
              </CardHeader>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
