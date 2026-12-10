import { useState, useRef, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Card, CardContent, CardFooter } from '../components/ui/card';
import { QrCode, UploadCloud, Timer, Send, FileIcon, X, CheckCircle2, Loader2, Clock } from 'lucide-react';
import { ScrollArea } from '../components/ui/scroll-area';
import { visitorApi, getSessionId } from '../lib/api';
import { connectVisitorSocket, disconnectSocket, getSocket } from '../lib/socket';
import { Endpoint, Conversation, Message } from '../types';
import { useToast } from '../hooks/use-toast';

function mapVisitorMessage(m: any): Message {
  return {
    id: m.id || m._id,
    conversationId: m.conversation,
    senderId: m.senderSessionId || m.senderType,
    text: m.text,
    file: m.file
      ? {
          id: m.id || m._id,
          name: m.file.originalName || m.file.name,
          size: m.file.size,
          type: m.file.mimeType,
          url: m.file.url,
        }
      : undefined,
    createdAt: m.createdAt,
    status: m.status || 'sent',
  };
}

export default function VisitorView() {
  const { token } = useParams();
  const { toast } = useToast();

  const [endpoint, setEndpoint] = useState<Endpoint | null>(null);
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [step, setStep] = useState<'loading' | 'connect' | 'pending' | 'chat' | 'drop' | 'success' | 'error'>('loading');
  const [errorMsg, setErrorMsg] = useState('');

  const [visitorName, setVisitorName] = useState('');
  const [password, setPassword] = useState('');

  const [inputText, setInputText] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);

  const [files, setFiles] = useState<File[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!token) return;
    visitorApi.getEndpoint(token).then(async (data) => {
      setEndpoint(data.endpoint);
      if (data.endpoint.type === 'file_drop') {
        setStep('drop');
        return;
      }

      // Resume prior conversation on refresh if one exists for this endpoint token
      const savedConvId = localStorage.getItem(`qr_conv_${token}`);
      if (savedConvId) {
        try {
          const convData = await visitorApi.getConversation(savedConvId);
          setConversation(convData.conversation);
          setMessages((convData.messages || []).map(mapVisitorMessage));
          if (convData.conversation.status === 'pending') {
            setStep('pending');
            return;
          }
          if (convData.conversation.status === 'active') {
            setStep('chat');
            return;
          }
          localStorage.removeItem(`qr_conv_${token}`);
        } catch {
          localStorage.removeItem(`qr_conv_${token}`);
        }
      }
      setStep('connect');
    }).catch((err) => {
      setErrorMsg(err.message || 'Invalid or expired endpoint');
      setStep('error');
    });
  }, [token]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, step]);

  useEffect(() => {
    if (!conversation) return;
    const convId = conversation.id || (conversation as any)._id;
    connectVisitorSocket(convId);
    const socket = getSocket();

    const joinRoom = () => socket.emit('join_conversation', convId);
    socket.on('connect', joinRoom);
    if (socket.connected) joinRoom();

    const handleNewMessage = (payload: any) => {
      const msg = payload.message || payload;
      const mapped = mapVisitorMessage(msg);
      setMessages((prev) => (prev.some((m) => m.id === mapped.id) ? prev : [...prev, mapped]));
    };

    const handleConversationUpdated = (payload: { conversation: any }) => {
      const updated = payload.conversation;
      if (!updated) return;
      setConversation(updated);
      if (updated.status === 'active') {
        setStep('chat');
      } else if (updated.status === 'blocked') {
        setErrorMsg(
          updated.approvalStatus === 'declined'
            ? 'Your connection request was declined by the owner.'
            : 'You have been blocked from this conversation.'
        );
        setStep('error');
      } else if (updated.status === 'expired') {
        setErrorMsg('This conversation has expired.');
        setStep('error');
      }
    };

    socket.on('new_message', handleNewMessage);
    socket.on('conversation_updated', handleConversationUpdated);
    return () => {
      socket.off('connect', joinRoom);
      socket.off('new_message', handleNewMessage);
      socket.off('conversation_updated', handleConversationUpdated);
      disconnectSocket();
    };
  }, [conversation]);

  const handleStartChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !visitorName.trim()) return;
    try {
      setErrorMsg('');
      setStep('loading');
      const data = await visitorApi.connect({ token, visitorName, password });
      const convId = data.conversation.id || data.conversation._id;
      localStorage.setItem(`qr_conv_${token}`, convId);
      setConversation(data.conversation);

      if (data.requiresApproval || data.conversation.status === 'pending') {
        setStep('pending');
        return;
      }

      const convData = await visitorApi.getConversation(convId);
      setMessages((convData.messages || []).map(mapVisitorMessage));
      setStep('chat');
    } catch (err: any) {
      setErrorMsg(err.message);
      if (err.status === 403 && err.message.toLowerCase().includes('password')) {
        setStep('connect');
      } else {
        setStep('error');
      }
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || !conversation) return;
    const text = inputText;
    try {
      setInputText('');
      const data = await visitorApi.sendMessage(conversation.id || (conversation as any)._id, text);
      const mapped = mapVisitorMessage(data.message);
      setMessages((prev) => (prev.some((x) => x.id === mapped.id) ? prev : [...prev, mapped]));
    } catch (err: any) {
      setInputText(text);
      toast({
        title: 'Failed to send message',
        description: err.message || 'Unable to send message.',
        variant: 'destructive',
      });
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setFiles(Array.from(e.target.files));
    }
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files) {
      setFiles(Array.from(e.dataTransfer.files));
    }
  };

  const handleUpload = async () => {
    if (files.length === 0 || !token) return;
    setIsUploading(true);
    setErrorMsg('');
    try {
      if (endpoint?.type === 'file_drop') {
        await visitorApi.uploadFileDrop(token, files, visitorName.trim() || 'Anonymous File Drop', password || undefined);
        setStep('success');
      } else if (conversation) {
        const data = await visitorApi.sendFile(conversation.id || (conversation as any)._id, files[0]);
        const mapped = mapVisitorMessage(data.message);
        setMessages((prev) => (prev.some((x) => x.id === mapped.id) ? prev : [...prev, mapped]));
        setFiles([]);
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Upload failed');
      toast({
        title: 'Upload failed',
        description: err.message || 'Could not upload file(s).',
        variant: 'destructive',
      });
    } finally {
      setIsUploading(false);
    }
  };

  if (step === 'loading') {
    return <div className="min-h-screen flex items-center justify-center"><Loader2 className="h-8 w-8 animate-spin" /></div>;
  }

  if (step === 'error') {
    return (
      <div className="min-h-screen relative flex items-center justify-center bg-muted/30 p-4 overflow-hidden">
        <div className="pointer-events-none absolute inset-0 bg-grid-pattern opacity-35" />
        <Card className="w-full max-w-md border-border/60 shadow-xl text-center py-10 px-6 relative z-10">
          <div className="mx-auto w-16 h-16 bg-destructive/10 ring-1 ring-destructive/20 rounded-2xl flex items-center justify-center mb-6">
            <X className="h-8 w-8 text-destructive" />
          </div>
          <h2 className="text-xl font-bold tracking-tight mb-2">Connection Error</h2>
          <p className="text-muted-foreground">{errorMsg}</p>
        </Card>
      </div>
    );
  }

  // --- PENDING APPROVAL SCREEN ---
  if (step === 'pending' && endpoint) {
    return (
      <div className="min-h-screen relative flex items-center justify-center bg-muted/30 p-4 overflow-hidden">
        <div className="pointer-events-none absolute inset-0 bg-grid-pattern opacity-35" />
        <Card className="w-full max-w-md border-border/60 shadow-xl text-center py-10 px-6 relative z-10">
          <div className="mx-auto w-16 h-16 bg-amber-500/10 ring-1 ring-amber-500/20 rounded-2xl flex items-center justify-center mb-6 animate-pulse">
            <Clock className="h-8 w-8 text-amber-600" />
          </div>
          <h2 className="text-xl font-bold tracking-tight mb-2">Waiting for approval</h2>
          <p className="text-muted-foreground text-sm leading-relaxed">
            <strong>{endpoint.owner?.name || 'The owner'}</strong> needs to approve your request to join <strong>{endpoint.name}</strong>. Keep this page open — chat will begin automatically once approved.
          </p>
        </Card>
      </div>
    );
  }

  // --- CONNECT SCREEN ---
  if (step === 'connect' && endpoint) {
    return (
      <div className="min-h-screen relative flex items-center justify-center bg-muted/30 p-4 overflow-hidden">
        <div className="pointer-events-none absolute inset-0 bg-grid-pattern opacity-35" />
        <Card className="w-full max-w-md border-border/60 shadow-xl overflow-hidden relative z-10">
          <div className="bg-gradient-to-b from-primary/10 to-primary/5 p-8 flex flex-col items-center justify-center border-b border-border/50 text-center">
            <div className="p-3.5 rounded-2xl bg-background shadow-md border border-border ring-4 ring-primary/10 mb-4">
              <QrCode className="h-10 w-10 text-primary" />
            </div>
            <h2 className="text-2xl font-bold tracking-tight">{endpoint.name}</h2>
            {endpoint.type === 'temporary' && (
              <div className="flex items-center text-sm font-medium text-amber-600 mt-2 bg-amber-500/10 ring-1 ring-amber-500/20 px-3 py-1 rounded-full">
                <Timer className="h-4 w-4 mr-1.5" /> Temporary chat
              </div>
            )}
          </div>
          <CardContent className="p-6 text-center space-y-4">
            <p className="text-lg">You are connecting with <strong>{endpoint.owner?.name || 'Owner'}</strong></p>
            <p className="text-muted-foreground mb-4">No phone number or account required.</p>
            
            <form onSubmit={handleStartChat} className="space-y-4">
              <Input 
                placeholder="Enter your name" 
                value={visitorName} 
                onChange={e => setVisitorName(e.target.value)} 
                required 
              />
              {endpoint.requiresPassword && (
                <Input 
                  type="password"
                  placeholder="Enter endpoint password" 
                  value={password} 
                  onChange={e => setPassword(e.target.value)} 
                  required 
                />
              )}
              {errorMsg && <p className="text-sm text-destructive">{errorMsg}</p>}
              <Button type="submit" className="w-full text-lg h-12" disabled={!visitorName.trim()}>
                Start Chat
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    );
  }

  // --- CHAT SCREEN ---
  if (step === 'chat' && endpoint && conversation) {
    const sessionId = getSessionId() || '';
    const convId = conversation.id || (conversation as any)._id;
    return (
      <div className="h-screen max-w-2xl mx-auto flex flex-col bg-background sm:border-x sm:border-border sm:shadow-sm">
        <div className="h-16 px-4 border-b border-border flex items-center justify-between bg-card/50 sticky top-0 z-10">
          <div>
            <h3 className="font-semibold text-lg">{endpoint.name}</h3>
            {endpoint.type === 'temporary' && (
              <div className="flex items-center text-xs font-medium text-amber-600">
                <Timer className="h-3 w-3 mr-1" /> Expiring endpoint
              </div>
            )}
          </div>
        </div>

        <ScrollArea className="flex-1 p-4">
          <div className="space-y-4">
            <div className="text-center text-xs text-muted-foreground mb-6">
              Connected securely.
            </div>
            {messages.map(msg => {
              const isMe = msg.senderId === sessionId;
              const downloadHref = `${visitorApi.messageFileUrl(convId, msg.id)}?sessionId=${encodeURIComponent(sessionId)}`;
              return (
                <div key={msg.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                  <div className={`px-4 py-2.5 rounded-2xl max-w-[85%] ${isMe ? 'bg-primary text-primary-foreground rounded-tr-sm' : 'bg-muted rounded-tl-sm'}`}>
                    {msg.text && <p className="text-[15px] leading-relaxed">{msg.text}</p>}
                    {msg.file && (
                      <a href={downloadHref} target="_blank" rel="noreferrer" className="flex items-center gap-2 underline text-sm mt-1">
                        <FileIcon className="h-4 w-4" /> {msg.file.name}
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
            <div ref={messagesEndRef} />
          </div>
        </ScrollArea>

        {files.length > 0 && (
          <div className="p-3 bg-muted border-t border-border flex items-center justify-between">
            <span className="text-sm">{files[0].name}</span>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={() => setFiles([])}>Cancel</Button>
              <Button size="sm" onClick={handleUpload} disabled={isUploading}>{isUploading ? 'Sending...' : 'Send File'}</Button>
            </div>
          </div>
        )}

        <div className="p-3 bg-card/80 backdrop-blur-md border-t border-border sticky bottom-0">
          <form onSubmit={handleSendMessage} className="flex items-end gap-2">
            <Button type="button" variant="secondary" size="icon" className="shrink-0 h-11 w-11 rounded-full" onClick={() => fileInputRef.current?.click()}>
              <UploadCloud className="h-5 w-5" />
            </Button>
            <input type="file" className="hidden" ref={fileInputRef} onChange={handleFileSelect} />
            <Input 
              placeholder="Type a message..." 
              className="min-h-11 h-11 rounded-full bg-background border-border/50 px-4"
              value={inputText}
              onChange={e => setInputText(e.target.value)}
            />
            <Button type="submit" size="icon" className="shrink-0 h-11 w-11 rounded-full" disabled={!inputText.trim()}>
              <Send className="h-5 w-5 ml-1" />
            </Button>
          </form>
        </div>
      </div>
    );
  }

  // --- FILE DROP SCREEN ---
  if (step === 'drop' && endpoint) {
    return (
      <div className="min-h-screen relative flex items-center justify-center bg-muted/30 p-4 overflow-hidden">
        <div className="pointer-events-none absolute inset-0 bg-grid-pattern opacity-35" />
        <Card className="w-full max-w-lg border-border/60 shadow-xl overflow-hidden relative z-10">
          <div className="bg-gradient-to-b from-blue-500/10 to-primary/5 p-6 border-b border-border/50">
            <h2 className="text-2xl font-bold tracking-tight">{endpoint.name}</h2>
            <p className="text-muted-foreground mt-2 text-sm">Upload your files directly. No account needed.</p>
          </div>
          
          <CardContent className="p-6 space-y-4">
            <Input
              placeholder="Your name (optional)"
              value={visitorName}
              onChange={(e) => setVisitorName(e.target.value)}
            />
            {endpoint.requiresPassword && (
              <Input
                type="password"
                placeholder="Enter endpoint password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            )}
            <div 
              className={`border-2 border-dashed rounded-xl p-8 text-center transition-colors cursor-pointer ${files.length > 0 ? 'border-primary/50 bg-primary/5' : 'border-border hover:border-primary/50 hover:bg-muted/50'}`}
              onDragOver={(e) => e.preventDefault()}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
            >
              <input type="file" multiple className="hidden" ref={fileInputRef} onChange={handleFileSelect} />
              <UploadCloud className="h-10 w-10 text-muted-foreground mx-auto mb-4" />
              <h3 className="font-medium text-lg mb-1">Drag files here</h3>
              <p className="text-muted-foreground text-sm">or click to choose from device</p>
            </div>

            {errorMsg && <p className="text-sm text-destructive">{errorMsg}</p>}

            {files.length > 0 && (
              <div className="mt-4 space-y-3">
                {files.map((file, i) => (
                  <div key={i} className="flex items-center justify-between p-3 rounded-lg border border-border bg-card">
                    <div className="flex items-center gap-3 overflow-hidden">
                      <FileIcon className="h-8 w-8 text-blue-500 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{file.name}</p>
                        <p className="text-xs text-muted-foreground">{(file.size / 1024 / 1024).toFixed(2)} MB</p>
                      </div>
                    </div>
                    <Button variant="ghost" size="icon" onClick={(e) => { e.stopPropagation(); setFiles(files.filter((_, idx) => idx !== i)); }}>
                      <X className="h-4 w-4 text-muted-foreground" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
          <CardFooter className="p-6 pt-0">
            <Button
              className="w-full h-12 text-lg"
              disabled={files.length === 0 || isUploading || (Boolean(endpoint.requiresPassword) && !password)}
              onClick={handleUpload}
            >
              {isUploading ? <Loader2 className="animate-spin" /> : `Submit ${files.length > 0 ? files.length : ''} Files`}
            </Button>
          </CardFooter>
        </Card>
      </div>
    );
  }

  // --- FILE DROP SUCCESS ---
  if (step === 'success') {
    return (
      <div className="min-h-screen relative flex items-center justify-center bg-muted/30 p-4 overflow-hidden">
        <div className="pointer-events-none absolute inset-0 bg-grid-pattern opacity-35" />
        <Card className="w-full max-w-md border-border/60 shadow-xl text-center py-10 px-6 relative z-10">
          <div className="mx-auto w-16 h-16 bg-green-500/10 ring-1 ring-green-500/20 rounded-2xl flex items-center justify-center mb-6">
            <CheckCircle2 className="h-8 w-8 text-green-600" />
          </div>
          <h2 className="text-2xl font-bold tracking-tight mb-2">Files submitted successfully</h2>
          <Button variant="outline" className="w-full mt-4" onClick={() => { setFiles([]); setStep('drop'); }}>
            Submit more files
          </Button>
        </Card>
      </div>
    );
  }

  return null;
}
