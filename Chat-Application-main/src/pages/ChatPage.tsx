import { useState, useEffect, useRef } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { RootState, AppDispatch } from '../store/store';
import { setActiveConversation, fetchConversations, fetchMessages, sendMessage, sendFile } from '../store/chatSlice';
import { Avatar, AvatarFallback } from '../components/ui/avatar';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { ScrollArea } from '../components/ui/scroll-area';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '../components/ui/dropdown-menu';
import { MessageSquare, Paperclip, Send, MoreVertical, Timer, FileIcon, Search, CheckCircle2, ArrowLeft, Download, Ban, Check } from 'lucide-react';
import { format, formatDistanceToNow } from 'date-fns';
import { useOwnerSocket } from '../hooks/useSocket';
import { conversationsApi, endpointsApi } from '../lib/api';
import { useToast } from '../hooks/use-toast';

export default function ChatPage() {
  const dispatch = useDispatch<AppDispatch>();
  const { toast } = useToast();
  const { conversations, messages, activeConversationId } = useSelector((state: RootState) => state.chat);
  const user = useSelector((state: RootState) => state.auth.user);
  const [inputText, setInputText] = useState('');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'temporary' | 'permanent'>('all');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const { joinConversation, leaveConversation, markRead } = useOwnerSocket();

  useEffect(() => {
    dispatch(fetchConversations());
  }, [dispatch]);

  useEffect(() => {
    if (activeConversationId) {
      dispatch(fetchMessages(activeConversationId));
      joinConversation(activeConversationId);
      markRead(activeConversationId);
      return () => {
        leaveConversation(activeConversationId);
      };
    }
  }, [activeConversationId, dispatch, joinConversation, leaveConversation, markRead]);

  const activeConversation = conversations.find(c => c.id === activeConversationId);
  const activeMessages = activeConversationId ? messages[activeConversationId] || [] : [];

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeMessages.length, activeConversationId]);

  const filteredConversations = conversations.filter(c => {
    const matchesSearch = c.visitorName?.toLowerCase().includes(search.toLowerCase());
    if (!matchesSearch) return false;
    
    if (filter === 'temporary') return !!c.expiresAt;
    if (filter === 'permanent') return !c.expiresAt;
    return true;
  });

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || !activeConversationId || !user) return;

    const text = inputText;
    setInputText('');
    const res = await dispatch(sendMessage({
      conversationId: activeConversationId,
      text,
    }));
    if (sendMessage.rejected.match(res)) {
      setInputText(text);
      toast({
        title: 'Failed to send message',
        description: (res.payload as string) || 'Conversation is not active.',
        variant: 'destructive',
      });
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !activeConversationId) return;
    const res = await dispatch(sendFile({ conversationId: activeConversationId, file }));
    if (sendFile.rejected.match(res)) {
      toast({
        title: 'File upload failed',
        description: (res.payload as string) || 'Unable to upload file.',
        variant: 'destructive',
      });
    }
  };

  const handleDownloadAttachment = async (messageId: string, fileName: string) => {
    if (!activeConversationId) return;
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(conversationsApi.messageFileUrl(activeConversationId, messageId), {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error('Download failed');
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName || 'attachment';
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      toast({
        title: 'Download failed',
        description: err.message || 'Could not download attachment.',
        variant: 'destructive',
      });
    }
  };

  const handleBlockVisitor = async () => {
    if (!activeConversation) return;
    try {
      await endpointsApi.blockParticipant(activeConversation.endpointId, activeConversation.id);
      toast({ title: 'Visitor blocked' });
      dispatch(fetchConversations());
    } catch (err: any) {
      toast({ title: 'Failed to block', description: err.message, variant: 'destructive' });
    }
  };

  const handleApproveVisitor = async () => {
    if (!activeConversation) return;
    try {
      await endpointsApi.approveParticipant(activeConversation.endpointId, activeConversation.id);
      toast({ title: 'Connection approved' });
      dispatch(fetchConversations());
    } catch (err: any) {
      toast({ title: 'Failed to approve', description: err.message, variant: 'destructive' });
    }
  };

  return (
    <div className="flex h-[calc(100vh-8rem)] border border-border rounded-xl overflow-hidden bg-card shadow-sm animate-in fade-in zoom-in-95 duration-300">
      {/* Sidebar / Conversation List */}
      <div className={`w-full md:w-80 border-r border-border flex flex-col ${activeConversationId ? 'hidden md:flex' : 'flex'}`}>
        <div className="p-4 border-b border-border">
          <h2 className="font-semibold text-lg mb-4">Conversations</h2>
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input 
              placeholder="Search..." 
              className="pl-9 bg-muted/50" 
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
          <div className="flex gap-2 mt-3 overflow-x-auto pb-1 scrollbar-hide">
            <Button 
              variant={filter === 'all' ? 'default' : 'outline'} 
              size="sm" 
              onClick={() => setFilter('all')}
              className={`h-7 text-xs rounded-full px-3 ${filter === 'all' ? 'bg-primary/90' : 'bg-muted/50'}`}
            >
              All
            </Button>
            <Button 
              variant={filter === 'temporary' ? 'default' : 'outline'} 
              size="sm" 
              onClick={() => setFilter('temporary')}
              className={`h-7 text-xs rounded-full px-3 ${filter === 'temporary' ? 'bg-primary/90' : 'bg-muted/50'}`}
            >
              Temporary
            </Button>
            <Button 
              variant={filter === 'permanent' ? 'default' : 'outline'} 
              size="sm" 
              onClick={() => setFilter('permanent')}
              className={`h-7 text-xs rounded-full px-3 ${filter === 'permanent' ? 'bg-primary/90' : 'bg-muted/50'}`}
            >
              Permanent
            </Button>
          </div>
        </div>
        <ScrollArea className="flex-1">
          <div className="p-2 space-y-1">
            {filteredConversations.map(conv => (
              <button
                key={conv.id}
                onClick={() => dispatch(setActiveConversation(conv.id))}
                className={`w-full flex items-start gap-3 p-3 rounded-lg text-left transition-colors ${activeConversationId === conv.id ? 'bg-primary/10' : 'hover:bg-muted/50'}`}
              >
                <Avatar className="h-10 w-10 border border-border">
                  <AvatarFallback className={activeConversationId === conv.id ? 'bg-primary text-primary-foreground' : 'bg-muted'}>
                    {conv.visitorName.charAt(0)}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between items-baseline mb-1">
                    <span className="font-medium text-sm truncate">{conv.visitorName}</span>
                    <span className="text-xs text-muted-foreground whitespace-nowrap ml-2">
                      {formatDistanceToNow(new Date(conv.lastActivity), { addSuffix: true })}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <p className="text-xs text-muted-foreground truncate pr-2">
                      {conv.status === 'pending'
                        ? 'Pending approval'
                        : conv.status === 'blocked'
                        ? 'Blocked'
                        : messages[conv.id]?.[messages[conv.id].length - 1]?.text || 'Started connection'}
                    </p>
                    {conv.unreadCount > 0 && (
                      <span className="h-5 w-5 rounded-full bg-primary flex items-center justify-center text-[10px] text-primary-foreground font-medium">
                        {conv.unreadCount}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            ))}
            {filteredConversations.length === 0 && (
              <div className="text-center py-8 text-muted-foreground text-sm">
                No conversations found.
              </div>
            )}
          </div>
        </ScrollArea>
      </div>

      {/* Main Chat Area */}
      {activeConversation ? (
        <div className="flex-1 flex flex-col min-w-0 bg-background">
          {/* Chat Header */}
          <div className="h-16 px-4 sm:px-6 border-b border-border flex items-center justify-between bg-card/50">
            <div className="flex items-center gap-3">
              <Button variant="ghost" size="icon" className="md:hidden mr-1" onClick={() => dispatch(setActiveConversation(null))}>
                <ArrowLeft className="h-5 w-5" />
              </Button>
              <Avatar className="h-10 w-10 border border-border">
                <AvatarFallback className="bg-primary/10 text-primary">{activeConversation.visitorName.charAt(0)}</AvatarFallback>
              </Avatar>
              <div>
                <h3 className="font-medium">{activeConversation.visitorName}</h3>
                <div className="flex items-center text-xs text-muted-foreground">
                  {activeConversation.status === 'blocked' ? (
                    <span className="text-destructive font-medium">Blocked</span>
                  ) : activeConversation.status === 'pending' ? (
                    <span className="text-amber-600 font-medium">Waiting for approval</span>
                  ) : activeConversation.expiresAt ? (
                    <>
                      <Timer className="h-3 w-3 mr-1 text-amber-500" />
                      Expires {formatDistanceToNow(new Date(activeConversation.expiresAt), { addSuffix: true })}
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-3 w-3 mr-1 text-green-500" />
                      Permanent Connection
                    </>
                  )}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {activeConversation.status === 'pending' && (
                <Button size="sm" onClick={handleApproveVisitor}>
                  <Check className="h-4 w-4 mr-1" /> Approve
                </Button>
              )}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon">
                    <MoreVertical className="h-5 w-5 text-muted-foreground" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {activeConversation.status === 'pending' && (
                    <DropdownMenuItem onClick={handleApproveVisitor}>
                      <Check className="h-4 w-4 mr-2" /> Approve connection
                    </DropdownMenuItem>
                  )}
                  {activeConversation.status !== 'blocked' && (
                    <DropdownMenuItem className="text-destructive" onClick={handleBlockVisitor}>
                      <Ban className="h-4 w-4 mr-2" /> Block visitor
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>

          {/* Messages Area */}
          <ScrollArea className="flex-1 p-4 sm:p-6">
            <div className="space-y-6">
              <div className="text-center text-xs text-muted-foreground mb-8">
                Connection established on{' '}
                {format(new Date(activeConversation.createdAt || activeConversation.lastActivity), 'MMMM d, yyyy')}
              </div>
              {activeMessages.map(msg => {
                const isMe = msg.senderId === user?.id;
                return (
                  <div key={msg.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                    <div className={`flex flex-col ${isMe ? 'items-end' : 'items-start'} max-w-[80%]`}>
                      <div className={`px-4 py-2.5 rounded-2xl shadow-sm ${isMe ? 'bg-primary text-primary-foreground rounded-tr-sm' : 'bg-muted/80 border border-border/40 rounded-tl-sm'}`}>
                        {msg.text && <p className="text-sm break-words">{msg.text}</p>}
                        {msg.file && (
                          <div className="flex items-center gap-3 mt-1 p-2 rounded-lg bg-background/20 backdrop-blur-sm border border-background/10">
                            <FileIcon className="h-8 w-8 opacity-80" />
                            <div className="text-left">
                              <p className="text-sm font-medium line-clamp-1">{msg.file.name}</p>
                              <p className="text-xs opacity-70">
                                {(msg.file.size / 1024 / 1024).toFixed(2)} MB • {msg.file.type?.split('/')[1]?.toUpperCase() || 'FILE'}
                              </p>
                            </div>
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              className="h-8 w-8 ml-2 hover:bg-background/20"
                              onClick={() => handleDownloadAttachment(msg.id, msg.file!.name)}
                            >
                              <Download className="h-4 w-4" />
                            </Button>
                          </div>
                        )}
                      </div>
                      <span className="text-[10px] text-muted-foreground mt-1 mx-1">
                        {format(new Date(msg.createdAt), 'h:mm a')}
                      </span>
                    </div>
                  </div>
                );
              })}
              <div ref={messagesEndRef} />
            </div>
          </ScrollArea>

          {/* Composer */}
          <div className="p-4 bg-card/50 border-t border-border">
            {activeConversation.status !== 'active' ? (
              <p className="text-center text-sm text-muted-foreground py-2">
                {activeConversation.status === 'pending'
                  ? 'Approve this connection to start chatting.'
                  : `This conversation is ${activeConversation.status}.`}
              </p>
            ) : (
              <form onSubmit={handleSendMessage} className="flex items-end gap-2">
                <input type="file" ref={fileInputRef} className="hidden" onChange={handleFileUpload} />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="shrink-0 text-muted-foreground"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Paperclip className="h-5 w-5" />
                </Button>
                <Input 
                  placeholder="Type a message..." 
                  className="min-h-10 bg-background resize-none py-3"
                  value={inputText}
                  onChange={e => setInputText(e.target.value)}
                />
                <Button type="submit" size="icon" className="shrink-0" disabled={!inputText.trim()}>
                  <Send className="h-5 w-5" />
                </Button>
              </form>
            )}
          </div>
        </div>
      ) : (
        <div className="hidden md:flex flex-1 items-center justify-center bg-background/50 flex-col text-center p-8">
          <div className="h-16 w-16 rounded-2xl bg-primary/10 text-primary ring-1 ring-primary/20 flex items-center justify-center mb-4">
            <MessageSquare className="h-8 w-8" />
          </div>
          <h3 className="text-xl font-semibold mb-2">No conversation selected</h3>
          <p className="text-muted-foreground max-w-sm">
            Choose a conversation from the sidebar or share an endpoint to start chatting privately.
          </p>
        </div>
      )}
    </div>
  );
}
