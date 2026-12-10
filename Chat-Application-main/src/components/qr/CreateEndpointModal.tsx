import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '../ui/dialog';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Switch } from '../ui/switch';
import { MessageSquare, Timer, FolderDown, ArrowRight, ArrowLeft, Check, Copy, Download, Loader2 } from 'lucide-react';
import { createEndpoint } from '../../store/endpointsSlice';
import { AppDispatch, RootState } from '../../store/store';
import { EndpointType, Endpoint } from '../../types';
import { useToast } from '../../hooks/use-toast';

interface CreateEndpointModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CreateEndpointModal({ open, onOpenChange }: CreateEndpointModalProps) {
  const dispatch = useDispatch<AppDispatch>();
  const { toast } = useToast();
  const isLoading = useSelector((state: RootState) => state.endpoints.isLoading);
  
  const [step, setStep] = useState(1);
  const [type, setType] = useState<EndpointType | null>(null);
  const [name, setName] = useState('');
  const [retention, setRetention] = useState(5);
  
  // Access controls
  const [isPublic, setIsPublic] = useState(true);
  const [requiresPassword, setRequiresPassword] = useState(false);
  const [password, setPassword] = useState('');
  const [requiresApproval, setRequiresApproval] = useState(false);

  const [createdEndpoint, setCreatedEndpoint] = useState<Endpoint | null>(null);

  const handleNext = () => {
    if (step === 2 && type === 'permanent') {
      setStep(4);
    } else if (step < 4) {
      setStep(step + 1);
    }
  };

  const handleBack = () => {
    if (step === 4 && type === 'permanent') {
      setStep(2);
    } else if (step > 1) {
      setStep(step - 1);
    }
  };

  const handleGenerate = async () => {
    if (requiresPassword && !password.trim()) {
      toast({
        title: 'Password required',
        description: 'Please enter a password or turn off password protection.',
        variant: 'destructive',
      });
      return;
    }

    const result = await dispatch(
      createEndpoint({
        name,
        type: type!,
        retentionDays: type !== 'permanent' ? retention : undefined,
        accessControl: {
          isPublic,
          requiresPassword,
          password: requiresPassword ? password : undefined,
          requiresApproval: type === 'permanent' ? true : requiresApproval,
        },
      })
    );

    if (createEndpoint.fulfilled.match(result)) {
      setCreatedEndpoint(result.payload);
      setStep(5);
    } else {
      toast({
        title: 'Failed to create endpoint',
        description: result.payload as string,
        variant: 'destructive',
      });
    }
  };

  const resetState = () => {
    setStep(1);
    setType(null);
    setName('');
    setRetention(5);
    setIsPublic(true);
    setRequiresPassword(false);
    setPassword('');
    setRequiresApproval(false);
    setCreatedEndpoint(null);
  };

  const handleClose = (open: boolean) => {
    if (!open) {
      setTimeout(resetState, 300);
    }
    onOpenChange(open);
  };

  const copyLink = () => {
    if (createdEndpoint?.token) {
      const url = `${window.location.origin}/t/${createdEndpoint.token}`;
      navigator.clipboard.writeText(url);
      toast({ title: 'Copied!', description: 'Link copied to clipboard.' });
    }
  };

  const downloadQR = () => {
    if (createdEndpoint?.qrDataUrl) {
      const a = document.createElement('a');
      a.href = createdEndpoint.qrDataUrl;
      a.download = `QR_${createdEndpoint.name.replace(/\s+/g, '_')}.png`;
      a.click();
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md md:max-w-lg lg:max-w-xl">
        <DialogHeader>
          {step < 5 && (
            <div className="flex items-center gap-1.5 mb-2">
              {[1, 2, 3, 4].map((s) => (
                <div
                  key={s}
                  className={`h-1.5 flex-1 rounded-full transition-colors ${
                    s <= step ? 'bg-primary' : 'bg-muted'
                  }`}
                />
              ))}
            </div>
          )}
          <DialogTitle>
            {step === 1 && "What do you want to create?"}
            {step === 2 && "Name your endpoint"}
            {step === 3 && type !== 'permanent' && "Set retention policy"}
            {step === 4 && "Access controls"}
            {step === 5 && "Your endpoint is ready"}
          </DialogTitle>
          <DialogDescription>
            {step === 1 && "Choose the type of communication endpoint that fits your needs."}
            {step === 5 && "Share this QR code or link to start receiving connections."}
          </DialogDescription>
        </DialogHeader>

        <div className="py-6">
          {/* Step 1: Type */}
          {step === 1 && (
            <div className="grid gap-3.5">
              <div 
                onClick={() => setType('permanent')}
                className={`flex items-start p-4 border rounded-xl cursor-pointer transition-all duration-150 ${type === 'permanent' ? 'border-primary bg-primary/5 ring-2 ring-primary/20 shadow-sm' : 'hover:border-primary/50 hover:bg-muted/30'}`}
              >
                <div className="bg-green-500/10 text-green-600 ring-1 ring-green-500/20 p-2.5 rounded-xl mr-4">
                  <MessageSquare className="h-6 w-6" />
                </div>
                <div>
                  <h4 className="font-semibold text-base">Permanent Chat</h4>
                  <p className="text-sm text-muted-foreground mt-1">Long-term connection requiring your approval to start.</p>
                </div>
              </div>
              <div 
                onClick={() => setType('temporary')}
                className={`flex items-start p-4 border rounded-xl cursor-pointer transition-all duration-150 ${type === 'temporary' ? 'border-primary bg-primary/5 ring-2 ring-primary/20 shadow-sm' : 'hover:border-primary/50 hover:bg-muted/30'}`}
              >
                <div className="bg-amber-500/10 text-amber-600 ring-1 ring-amber-500/20 p-2.5 rounded-xl mr-4">
                  <Timer className="h-6 w-6" />
                </div>
                <div>
                  <h4 className="font-semibold text-base">Temporary Chat</h4>
                  <p className="text-sm text-muted-foreground mt-1">Messages automatically disappear after the retention period.</p>
                </div>
              </div>
              <div 
                onClick={() => setType('file_drop')}
                className={`flex items-start p-4 border rounded-xl cursor-pointer transition-all duration-150 ${type === 'file_drop' ? 'border-primary bg-primary/5 ring-2 ring-primary/20 shadow-sm' : 'hover:border-primary/50 hover:bg-muted/30'}`}
              >
                <div className="bg-blue-500/10 text-blue-600 ring-1 ring-blue-500/20 p-2.5 rounded-xl mr-4">
                  <FolderDown className="h-6 w-6" />
                </div>
                <div>
                  <h4 className="font-semibold text-base">File Drop</h4>
                  <p className="text-sm text-muted-foreground mt-1">Receive files from anyone without starting a conversation.</p>
                </div>
              </div>
            </div>
          )}

          {/* Step 2: Name */}
          {step === 2 && (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name">Endpoint name</Label>
                <Input 
                  id="name" 
                  placeholder="e.g. Project Discussion, Resume Drop" 
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoFocus
                />
              </div>
            </div>
          )}

          {/* Step 3: Retention */}
          {step === 3 && type !== 'permanent' && (
            <div className="space-y-6">
              <div className="space-y-4">
                <Label>Retention period (days)</Label>
                <div className="grid grid-cols-3 gap-3">
                  {[1, 2, 5, 7, 14, 30].map(days => (
                    <Button 
                      key={days}
                      type="button" 
                      variant={retention === days ? 'default' : 'outline'}
                      onClick={() => setRetention(days)}
                      className="w-full"
                    >
                      {days} {days === 1 ? 'day' : 'days'}
                    </Button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Step 4: Access Controls */}
          {step === 4 && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Anyone with QR</Label>
                  <p className="text-sm text-muted-foreground">Allow anyone who scans to connect</p>
                </div>
                <Switch checked={isPublic} onCheckedChange={setIsPublic} />
              </div>
              
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label>Password required</Label>
                    <p className="text-sm text-muted-foreground">Require a password to access</p>
                  </div>
                  <Switch checked={requiresPassword} onCheckedChange={setRequiresPassword} />
                </div>
                {requiresPassword && (
                  <Input 
                    type="password" 
                    placeholder="Enter password..." 
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                )}
              </div>
              
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Approval required</Label>
                  <p className="text-sm text-muted-foreground">You must approve each connection</p>
                </div>
                <Switch 
                  checked={type === 'permanent' ? true : requiresApproval} 
                  onCheckedChange={setRequiresApproval}
                  disabled={type === 'permanent'} 
                />
              </div>
            </div>
          )}

          {/* Step 5: Success */}
          {step === 5 && createdEndpoint && (
            <div className="flex flex-col items-center justify-center space-y-6 py-4">
              <div className="p-4 bg-white rounded-2xl border border-border ring-4 ring-primary/10 shadow-xl relative inline-block">
                {createdEndpoint.qrDataUrl ? (
                  <img src={createdEndpoint.qrDataUrl} alt="QR Code" className="w-48 h-48" />
                ) : (
                  <div className="w-48 h-48 bg-gray-100 flex items-center justify-center text-sm text-gray-400">QR Loading...</div>
                )}
              </div>
              
              <div className="text-center space-y-2">
                <h3 className="text-xl font-bold">{createdEndpoint.name}</h3>
                {type !== 'permanent' && createdEndpoint.retentionDays && (
                  <p className="text-sm text-amber-600 font-medium">Expires after {createdEndpoint.retentionDays} days</p>
                )}
              </div>

              <div className="flex gap-3 w-full max-w-sm">
                <Button className="flex-1" variant="outline" onClick={downloadQR}>
                  <Download className="w-4 h-4 mr-2" /> Download
                </Button>
                <Button className="flex-1" variant="outline" onClick={copyLink}>
                  <Copy className="w-4 h-4 mr-2" /> Copy Link
                </Button>
              </div>
            </div>
          )}
        </div>

        {step < 5 && (
          <DialogFooter className="flex justify-between sm:justify-between items-center w-full">
            <Button 
              variant="ghost" 
              onClick={handleBack} 
              disabled={step === 1 || isLoading}
              className={step === 1 ? 'invisible' : ''}
            >
              <ArrowLeft className="w-4 h-4 mr-2" /> Back
            </Button>
            
            {step === 4 ? (
              <Button onClick={handleGenerate} disabled={isLoading || (requiresPassword && !password.trim())}>
                {isLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Check className="w-4 h-4 mr-2" />} 
                Generate QR
              </Button>
            ) : (
              <Button onClick={handleNext} disabled={(step === 1 && !type) || (step === 2 && !name.trim())}>
                Next <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            )}
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
