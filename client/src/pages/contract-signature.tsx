import { useState, useRef, useEffect } from 'react';
import { useRoute, useLocation } from 'wouter';
import { useQuery, useMutation } from '@tanstack/react-query';
import { queryClient, apiRequest } from '@/lib/queryClient';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { ArrowLeft, Check, Star } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import SignatureCanvas from 'react-signature-canvas';
import { PageBreakOverlay, useContentPagination } from '@/components/pagination-overlay';
import type { UserSignature } from '@shared/schema';

export default function ContractSignature() {
  const [, params] = useRoute('/contracts/:id/sign');
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  
  const contractId = params?.id;
  const buyerCanvasRef = useRef<SignatureCanvas>(null);
  const sellerCanvasRef = useRef<SignatureCanvas>(null);
  const previewContainerRef = useRef<HTMLDivElement>(null);
  
  const [buyerName, setBuyerName] = useState('');
  const [sellerName, setSellerName] = useState('');
  const [selectedSignatureId, setSelectedSignatureId] = useState<string>('manual');
  
  const contentHeight = useContentPagination(previewContainerRef);

  const { data: contract, isLoading: contractLoading } = useQuery<any>({
    queryKey: ['/api/contracts', contractId],
    enabled: !!contractId,
  });

  const { data: currentUser } = useQuery<any>({
    queryKey: ['/api/auth/me'],
  });
  
  const { data: companySettings } = useQuery<any>({
    queryKey: ['/api/company'],
  });

  const { data: savedSignatures } = useQuery<UserSignature[]>({
    queryKey: ['/api/user-signatures'],
  });

  const hasSavedSignatures = savedSignatures && savedSignatures.length > 0;
  const selectedSavedSig = savedSignatures?.find(s => String(s.id) === selectedSignatureId);

  useEffect(() => {
    if (savedSignatures && savedSignatures.length > 0 && selectedSignatureId === 'manual') {
      const defaultSig = savedSignatures.find(s => s.isDefault) || savedSignatures[0];
      setSelectedSignatureId(String(defaultSig.id));
    }
  }, [savedSignatures]);

  useEffect(() => {
    if (contract) {
      setBuyerName(contract.buyerSignerName || '');
      setSellerName(contract.sellerSignerName || '');
    }
  }, [contract?.buyerSignerName, contract?.sellerSignerName, contractId]);

  useEffect(() => {
    if (selectedSignatureId !== 'manual' && currentUser) {
      const fullName = [currentUser.firstName, currentUser.lastName].filter(Boolean).join(' ');
      if (fullName) {
        setSellerName(fullName);
      }
    }
  }, [selectedSignatureId, currentUser?.firstName, currentUser?.lastName]);

  const showTimestamp = companySettings?.showSignatureTimestamp !== false;

  const signMutation = useMutation({
    mutationFn: (data: any) => apiRequest('PUT', `/api/contracts/${contractId}/sign`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/contracts'] });
      queryClient.invalidateQueries({ queryKey: ['/api/contracts', contractId] });
      toast({ title: 'Umowa podpisana cyfrowo' });
      setLocation(`/contracts/${contractId}`);
    },
    onError: (error: any) => {
      toast({ variant: 'destructive', title: 'Błąd', description: error.message });
    },
  });

  const clearBuyerSignature = () => {
    buyerCanvasRef.current?.clear();
  };

  const clearSellerSignature = () => {
    sellerCanvasRef.current?.clear();
  };

  const handleSign = () => {
    const buyerSig = buyerCanvasRef.current?.toDataURL();
    
    if (!buyerSig || buyerSig.length < 100) {
      toast({ variant: 'destructive', title: 'Błąd', description: 'Podpis klienta jest wymagany' });
      return;
    }

    let sellerSig = '';
    let sellerStamp: string | undefined;
    
    if (selectedSignatureId !== 'manual' && selectedSavedSig) {
      sellerSig = selectedSavedSig.signatureDataUrl;
      sellerStamp = selectedSavedSig.stampDataUrl || undefined;
    } else {
      sellerSig = sellerCanvasRef.current?.toDataURL() || '';
      if (!sellerSig || sellerSig.length < 100) {
        toast({ variant: 'destructive', title: 'Błąd', description: 'Podpis sprzedawcy jest wymagany' });
        return;
      }
    }

    signMutation.mutate({
      buyerSignature: buyerSig,
      sellerSignature: sellerSig,
      sellerStampDataUrl: sellerStamp,
      buyerSignerName: buyerName.trim() || contract?.buyerSignerName || null,
      sellerSignerName: sellerName.trim() || contract?.sellerSignerName || null,
    });
  };

  if (!contract) {
    return <div className="p-4 md:p-6">Ładowanie...</div>;
  }

  let previewHtml = contract.templateContent || '';
  if (contract.customVariables) {
    Object.entries(contract.customVariables).forEach(([key, value]) => {
      const regex = new RegExp(`{{${key}(:[^}]+)?}}`, 'g');
      previewHtml = previewHtml.replace(regex, value as string);
    });
  }

  return (
    <div className="space-y-6 p-4 md:p-6 pb-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setLocation(`/contracts/${contractId}`)}
            data-testid="button-back"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-2xl md:text-3xl font-semibold">Podpisywanie umowy</h1>
            <p className="text-sm text-muted-foreground mt-1">
              {contract.templateName}
            </p>
          </div>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Podgląd umowy</CardTitle>
        </CardHeader>
        <CardContent>
          <div ref={previewContainerRef} className="relative">
            <div
              className="contract-content"
              dangerouslySetInnerHTML={{ __html: previewHtml }}
            />
            <PageBreakOverlay contentHeight={contentHeight} />
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Podpis klienta (nabywca)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="buyerName">Imię i nazwisko nabywcy</Label>
              <Input
                id="buyerName"
                value={buyerName}
                onChange={(e) => setBuyerName(e.target.value)}
                placeholder="Jan Kowalski"
                data-testid="input-buyer-name"
              />
            </div>
            <div className="border rounded-lg bg-white" data-testid="canvas-buyer-signature">
              <SignatureCanvas
                ref={buyerCanvasRef}
                canvasProps={{
                  width: 800,
                  height: 192,
                  className: 'w-full h-48',
                }}
              />
            </div>
            <div className="flex items-center justify-between">
              <Button
                variant="outline"
                onClick={clearBuyerSignature}
                data-testid="button-clear-buyer-signature"
              >
                Wyczyść
              </Button>
              {showTimestamp && (
                <p className="text-sm text-muted-foreground">
                  Data podpisu: {new Date().toLocaleString('pl-PL')}
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>
              Podpis sprzedawcy
              {selectedSignatureId !== 'manual' && selectedSavedSig && (
                <span className="text-sm font-normal text-muted-foreground ml-2">
                  ({selectedSavedSig.label})
                </span>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="sellerName">Imię i nazwisko sprzedawcy</Label>
              <Input
                id="sellerName"
                value={sellerName}
                onChange={(e) => setSellerName(e.target.value)}
                placeholder={currentUser?.firstName ? `${currentUser.firstName} ${currentUser.lastName || ''}`.trim() : "Anna Nowak"}
                data-testid="input-seller-name"
              />
            </div>

            {hasSavedSignatures && (
              <div>
                <Label>Wybierz podpis</Label>
                <Select value={selectedSignatureId} onValueChange={setSelectedSignatureId}>
                  <SelectTrigger data-testid="select-seller-signature">
                    <SelectValue placeholder="Wybierz podpis" />
                  </SelectTrigger>
                  <SelectContent>
                    {savedSignatures.map((sig) => (
                      <SelectItem key={sig.id} value={String(sig.id)}>
                        {sig.label} {sig.isDefault ? '(domyślny)' : ''}
                      </SelectItem>
                    ))}
                    <SelectItem value="manual">Narysuj ręcznie</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            {selectedSignatureId !== 'manual' && selectedSavedSig ? (
              <div className="space-y-3">
                {selectedSavedSig.stampDataUrl && (
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">Pieczątka</p>
                    <img
                      src={selectedSavedSig.stampDataUrl}
                      alt="Pieczątka"
                      className="w-full h-24 object-contain border rounded bg-white"
                      data-testid="img-seller-stamp"
                    />
                  </div>
                )}
                <div>
                  <p className="text-xs text-muted-foreground mb-1">Podpis</p>
                  <img
                    src={selectedSavedSig.signatureDataUrl}
                    alt="Podpis sprzedawcy"
                    className="w-full h-48 object-contain border rounded bg-white"
                    data-testid="img-saved-seller-signature"
                  />
                </div>
                {showTimestamp && (
                  <p className="text-sm text-muted-foreground text-right">
                    Data podpisu: {new Date().toLocaleString('pl-PL')}
                  </p>
                )}
              </div>
            ) : (
              <>
                <div className="border rounded-lg bg-white" data-testid="canvas-seller-signature">
                  <SignatureCanvas
                    ref={sellerCanvasRef}
                    canvasProps={{
                      width: 800,
                      height: 192,
                      className: 'w-full h-48',
                    }}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <Button
                    variant="outline"
                    onClick={clearSellerSignature}
                    data-testid="button-clear-seller-signature"
                  >
                    Wyczyść
                  </Button>
                  {showTimestamp && (
                    <p className="text-sm text-muted-foreground">
                      Data podpisu: {new Date().toLocaleString('pl-PL')}
                    </p>
                  )}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="flex justify-end">
        <Button
          onClick={handleSign}
          disabled={signMutation.isPending}
          size="lg"
          data-testid="button-save-signatures"
        >
          <Check className="h-4 w-4 mr-2" />
          {signMutation.isPending ? 'Zapisywanie...' : 'Zapisz podpisy'}
        </Button>
      </div>
    </div>
  );
}
