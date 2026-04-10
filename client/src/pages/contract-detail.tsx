import { useState, useRef } from 'react';
import { useRoute, useLocation } from 'wouter';
import { useQuery, useMutation } from '@tanstack/react-query';
import { queryClient, apiRequest } from '@/lib/queryClient';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/lib/auth';
import { ArrowLeft, Edit, FileText, Download, FileUp, Mail, FileCheck, User, Calendar, PenTool, Clock, Link2, Send, Loader2 } from 'lucide-react';
import { PageBreakOverlay, useContentPagination } from '@/components/pagination-overlay';

export default function ContractDetail() {
  const [, params] = useRoute('/contracts/:id');
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { token } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewContainerRef = useRef<HTMLDivElement>(null);
  
  const contentHeight = useContentPagination(previewContainerRef);
  const contractId = params?.id;

  const [remoteSignDialogOpen, setRemoteSignDialogOpen] = useState(false);
  const [remoteSecurityType, setRemoteSecurityType] = useState<'none' | 'data_verification' | 'custom_password'>('none');
  const [remoteCustomPassword, setRemoteCustomPassword] = useState('');
  const [generatedRemoteLink, setGeneratedRemoteLink] = useState<string | null>(null);
  const [remoteToken, setRemoteToken] = useState<string | null>(null);
  const [remoteSignError, setRemoteSignError] = useState<{ message: string; code?: string } | null>(null);

  const { data: contract, isLoading } = useQuery<any>({
    queryKey: ['/api/contracts', contractId],
    enabled: !!contractId,
    refetchOnWindowFocus: true,
    refetchInterval: (query) => {
      // Auto-refresh every 10s when waiting for remote signature
      const data = query.state.data;
      return data?.status === 'PENDING_REMOTE_SIGNATURE' ? 10000 : false;
    },
  });

  const prepareManualMutation = useMutation({
    mutationFn: () => apiRequest('POST', `/api/contracts/${contractId}/prepare-manual`, {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/contracts', contractId] });
      queryClient.invalidateQueries({ queryKey: ['/api/contracts'] });
      toast({ title: 'Umowa przygotowana do podpisu papierowego' });
    },
    onError: (error: any) => {
      toast({ variant: 'destructive', title: 'Błąd', description: error.message });
    },
  });

  const generatePdfMutation = useMutation({
    mutationFn: () => apiRequest('POST', `/api/contracts/${contractId}/generate-pdf`, {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/contracts', contractId] });
      toast({ title: 'PDF wygenerowany pomyślnie' });
    },
    onError: (error: any) => {
      toast({ variant: 'destructive', title: 'Błąd', description: error.message });
    },
  });

  const sendEmailMutation = useMutation({
    mutationFn: () => apiRequest('POST', `/api/contracts/${contractId}/send-email`, {}),
    onSuccess: () => {
      toast({ title: 'Email wysłany pomyślnie' });
    },
    onError: (error: any) => {
      toast({ variant: 'destructive', title: 'Błąd', description: error.message });
    },
  });

  const generateRemoteLinkMutation = useMutation({
    mutationFn: (data: { verificationType: string; customPassword?: string }) => 
      apiRequest('POST', `/api/contracts/${contractId}/generate-remote-link`, data),
    onSuccess: (data: any) => {
      setGeneratedRemoteLink(data.link);
      setRemoteToken(data.token);
      setRemoteSignError(null);
      toast({ title: 'Link do podpisu wygenerowany' });
    },
    onError: (error: any) => {
      // Sprawdź czy błąd zawiera kod informujący o braku podpisu lub autoSign
      const errorCode = error.code || '';
      if (errorCode === 'NO_SIGNATURE' || errorCode === 'AUTO_SIGN_DISABLED') {
        setRemoteSignError({ message: error.message, code: errorCode });
      } else {
        toast({ variant: 'destructive', title: 'Błąd', description: error.message });
      }
    },
  });

  const sendRemoteLinkMutation = useMutation({
    mutationFn: (remoteTokenParam: string) => 
      apiRequest('POST', `/api/contracts/${contractId}/send-remote-link`, { token: remoteTokenParam }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/contracts', contractId] });
      queryClient.invalidateQueries({ queryKey: ['/api/contracts'] });
      toast({ title: 'Email z linkiem do podpisu wysłany' });
      setRemoteSignDialogOpen(false);
      setGeneratedRemoteLink(null);
      setRemoteToken(null);
      setRemoteSecurityType('none');
      setRemoteCustomPassword('');
    },
    onError: (error: any) => {
      toast({ variant: 'destructive', title: 'Błąd', description: error.message });
    },
  });

  const handleGenerateRemoteLink = () => {
    if (remoteSecurityType === 'custom_password' && !remoteCustomPassword.trim()) {
      toast({ variant: 'destructive', title: 'Błąd', description: 'Podaj hasło dostępu' });
      return;
    }
    const verificationTypeMap: Record<string, string> = {
      'none': 'NONE',
      'data_verification': 'DATA_VERIFICATION',
      'custom_password': 'CUSTOM_PASSWORD',
    };
    generateRemoteLinkMutation.mutate({
      verificationType: verificationTypeMap[remoteSecurityType],
      customPassword: remoteSecurityType === 'custom_password' ? remoteCustomPassword : undefined,
    });
  };

  const handleSendRemoteLink = () => {
    if (remoteToken) {
      sendRemoteLinkMutation.mutate(remoteToken);
    }
  };

  const handleDownloadPDF = async () => {
    try {
      const response = await fetch(`/api/contracts/${contractId}/download`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });
      if (!response.ok) throw new Error('Nie udało się pobrać PDF');
      
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `umowa_${contractId}.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      
      toast({ title: 'PDF pobrano pomyślnie' });
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Błąd', description: error.message });
    }
  };

  const uploadScanMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('scan', file);

      const response = await fetch(`/api/contracts/${contractId}/upload-scan`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
        body: formData,
      });

      if (!response.ok) {
        const error = await response.json().catch(() => ({ message: 'Nie udało się wgrać skanu' }));
        throw new Error(error.message);
      }

      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/contracts', contractId] });
      queryClient.invalidateQueries({ queryKey: ['/api/contracts'] });
      toast({ title: 'Skan wgrany pomyślnie' });
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    },
    onError: (error: Error) => {
      toast({ variant: 'destructive', title: 'Błąd', description: error.message });
    },
  });

  const handleUploadScan = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (file.type !== 'application/pdf') {
      toast({ variant: 'destructive', title: 'Błąd', description: 'Plik musi być w formacie PDF' });
      return;
    }

    uploadScanMutation.mutate(file);
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'DRAFT':
        return <Badge variant="outline">Szkic</Badge>;
      case 'PENDING_MANUAL_SIGNATURE':
        return <Badge variant="outline">Gotowa do podpisu papierowego</Badge>;
      case 'PENDING_REMOTE_SIGNATURE':
        return <Badge variant="outline" className="border-blue-500 text-blue-600">Oczekuje na podpis zdalny</Badge>;
      case 'SIGNED_DIGITAL':
        return <Badge variant="default">Podpisana cyfrowo</Badge>;
      case 'SIGNED_MANUAL':
        return <Badge variant="secondary">Podpisana papierowo</Badge>;
      case 'SIGNED_REMOTE':
        return <Badge variant="default" className="bg-green-600">Podpisana zdalnie</Badge>;
      default:
        return <Badge>{status}</Badge>;
    }
  };

  if (isLoading) {
    return (
      <div className="p-4 md:p-6">
        <div className="animate-pulse space-y-4">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-96" />
        </div>
      </div>
    );
  }

  if (!contract) {
    return (
      <div className="p-4 md:p-6">
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <FileText className="h-12 w-12 text-muted-foreground opacity-50 mb-4" />
            <p className="text-muted-foreground">Nie znaleziono umowy</p>
            <Button
              variant="outline"
              className="mt-4"
              onClick={() => setLocation('/contracts')}
            >
              Wróć do listy
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Render preview with filled variables
  let previewHtml = contract.templateContent || '';
  if (contract.customVariables) {
    Object.entries(contract.customVariables).forEach(([key, value]) => {
      const regex = new RegExp(`{{${key}(:[^}]+)?}}`, 'g');
      const stringValue = String(value ?? `[${key}]`);
      const sanitizedValue = stringValue.replace(/\n/g, '<br>');
      previewHtml = previewHtml.replace(regex, sanitizedValue);
    });
  }

  return (
    <div className="space-y-6 p-4 md:p-6 pb-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setLocation('/contracts')}
            data-testid="button-back"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <div className="flex items-center gap-2 mb-1">
              <h1 className="text-2xl md:text-3xl font-semibold">
                Umowa nr: {contract.contractNumber || `TMP-${contract.id}`}
              </h1>
              {getStatusBadge(contract.status)}
            </div>
            <p className="text-sm text-muted-foreground">
              {contract.templateName}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          {contract.status === 'DRAFT' && (
            <>
              <Button
                onClick={() => setLocation(`/contracts/${contractId}/sign`)}
                data-testid="button-sign"
              >
                <Edit className="h-4 w-4 mr-2" />
                Podpisz elektronicznie
              </Button>
              <Button
                variant="outline"
                onClick={() => setRemoteSignDialogOpen(true)}
                data-testid="button-remote-sign"
              >
                <Link2 className="h-4 w-4 mr-2" />
                Wyślij do podpisu zdalnego
              </Button>
              <Button
                variant="outline"
                onClick={() => prepareManualMutation.mutate()}
                disabled={prepareManualMutation.isPending}
                data-testid="button-prepare-manual"
              >
                <FileText className="h-4 w-4 mr-2" />
                {prepareManualMutation.isPending ? 'Przygotowuję...' : 'Przygotuj do podpisu papierowego'}
              </Button>
            </>
          )}

          {contract.status === 'PENDING_MANUAL_SIGNATURE' && (
            <>
              <Button
                onClick={() => setLocation(`/contracts/${contractId}/sign`)}
                data-testid="button-sign"
              >
                <Edit className="h-4 w-4 mr-2" />
                Podpisz elektronicznie
              </Button>
              {!contract.pdfUrl && (
                <Button
                  variant="outline"
                  onClick={() => generatePdfMutation.mutate()}
                  disabled={generatePdfMutation.isPending}
                  data-testid="button-generate-pdf"
                >
                  <FileCheck className="h-4 w-4 mr-2" />
                  {generatePdfMutation.isPending ? 'Generuję...' : 'Generuj PDF'}
                </Button>
              )}
              {contract.pdfUrl && (
                <>
                  <Button
                    variant="outline"
                    onClick={handleDownloadPDF}
                    data-testid="button-download-pdf"
                  >
                    <Download className="h-4 w-4 mr-2" />
                    Pobierz PDF
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploadScanMutation.isPending}
                    data-testid="button-upload-scan"
                  >
                    <FileUp className="h-4 w-4 mr-2" />
                    {uploadScanMutation.isPending ? 'Wgrywam...' : 'Wgraj podpisany skan'}
                  </Button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/pdf"
                    onChange={handleUploadScan}
                    className="hidden"
                    data-testid="input-file-scan"
                  />
                </>
              )}
            </>
          )}
          
          {contract.status === 'SIGNED_DIGITAL' && (
            <>
              {!contract.pdfUrl && (
                <Button
                  onClick={() => generatePdfMutation.mutate()}
                  disabled={generatePdfMutation.isPending}
                  data-testid="button-generate-pdf"
                >
                  <FileCheck className="h-4 w-4 mr-2" />
                  {generatePdfMutation.isPending ? 'Generuję...' : 'Generuj PDF'}
                </Button>
              )}
              {contract.pdfUrl && (
                <>
                  <Button
                    variant="outline"
                    onClick={handleDownloadPDF}
                    data-testid="button-download-pdf"
                  >
                    <Download className="h-4 w-4 mr-2" />
                    Pobierz PDF
                  </Button>
                  <Button
                    onClick={() => sendEmailMutation.mutate()}
                    disabled={sendEmailMutation.isPending}
                    data-testid="button-send-email"
                  >
                    <Mail className="h-4 w-4 mr-2" />
                    {sendEmailMutation.isPending ? 'Wysyłam...' : 'Wyślij email'}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploadScanMutation.isPending}
                    data-testid="button-upload-scan"
                  >
                    <FileUp className="h-4 w-4 mr-2" />
                    {uploadScanMutation.isPending ? 'Wgrywam...' : 'Wgraj skan'}
                  </Button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/pdf"
                    onChange={handleUploadScan}
                    className="hidden"
                    data-testid="input-file-scan"
                  />
                </>
              )}
            </>
          )}
          
          {contract.status === 'SIGNED_MANUAL' && contract.pdfUrl && (
            <>
              <Button
                variant="outline"
                onClick={handleDownloadPDF}
                data-testid="button-download-pdf"
              >
                <Download className="h-4 w-4 mr-2" />
                Pobierz PDF
              </Button>
              <Button
                onClick={() => sendEmailMutation.mutate()}
                disabled={sendEmailMutation.isPending}
                data-testid="button-send-email"
              >
                <Mail className="h-4 w-4 mr-2" />
                {sendEmailMutation.isPending ? 'Wysyłam...' : 'Wyślij email'}
              </Button>
            </>
          )}

          {contract.status === 'PENDING_REMOTE_SIGNATURE' && (
            <>
              <Badge variant="outline" className="border-blue-500 text-blue-600 py-2 px-4">
                <Clock className="h-4 w-4 mr-2" />
                Oczekuje na podpis zdalny
              </Badge>
              {contract.remoteSignatureToken && (
                <>
                  <Button
                    variant="outline"
                    onClick={() => {
                      const link = `${window.location.origin}/public/sign/${contract.remoteSignatureToken}`;
                      navigator.clipboard.writeText(link);
                      toast({ title: 'Link skopiowany do schowka' });
                    }}
                    data-testid="button-copy-remote-link"
                  >
                    <Link2 className="h-4 w-4 mr-2" />
                    Kopiuj link
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => sendRemoteLinkMutation.mutate(contract.remoteSignatureToken)}
                    disabled={sendRemoteLinkMutation.isPending}
                    data-testid="button-resend-remote-link"
                  >
                    <Send className="h-4 w-4 mr-2" />
                    {sendRemoteLinkMutation.isPending ? 'Wysyłam...' : 'Wyślij ponownie'}
                  </Button>
                </>
              )}
            </>
          )}

          {contract.status === 'SIGNED_REMOTE' && (
            <>
              {!contract.pdfUrl && (
                <Button
                  onClick={() => generatePdfMutation.mutate()}
                  disabled={generatePdfMutation.isPending}
                  data-testid="button-generate-pdf"
                >
                  <FileCheck className="h-4 w-4 mr-2" />
                  {generatePdfMutation.isPending ? 'Generuję...' : 'Generuj PDF'}
                </Button>
              )}
              {contract.pdfUrl && (
                <>
                  <Button
                    variant="outline"
                    onClick={handleDownloadPDF}
                    data-testid="button-download-pdf"
                  >
                    <Download className="h-4 w-4 mr-2" />
                    Pobierz PDF
                  </Button>
                  <Button
                    onClick={() => sendEmailMutation.mutate()}
                    disabled={sendEmailMutation.isPending}
                    data-testid="button-send-email"
                  >
                    <Mail className="h-4 w-4 mr-2" />
                    {sendEmailMutation.isPending ? 'Wysyłam...' : 'Wyślij email'}
                  </Button>
                </>
              )}
            </>
          )}
        </div>
      </div>

      <Card>
        <CardContent className="p-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Left column - Contract info */}
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                  <User className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground uppercase tracking-wide">Klient</p>
                  <p className="font-semibold" data-testid="text-client-name">{contract.clientName}</p>
                </div>
              </div>
              
              <Separator />
              
              <div className="grid grid-cols-2 gap-4">
                <div className="flex items-center gap-3">
                  <div className="h-8 w-8 rounded-full bg-muted flex items-center justify-center">
                    <Calendar className="h-4 w-4 text-muted-foreground" />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Data utworzenia</p>
                    <p className="font-medium text-sm">
                      {new Date(contract.createdAt).toLocaleDateString('pl-PL')}
                    </p>
                  </div>
                </div>
                
                <div className="flex items-center gap-3">
                  <div className="h-8 w-8 rounded-full bg-muted flex items-center justify-center">
                    <User className="h-4 w-4 text-muted-foreground" />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Autor</p>
                    <p className="font-medium text-sm">{contract.userName}</p>
                  </div>
                </div>
              </div>
            </div>
            
            {/* Right column - Signatures */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 mb-2">
                <PenTool className="h-4 w-4 text-muted-foreground" />
                <p className="text-xs text-muted-foreground uppercase tracking-wide">Podpisy</p>
              </div>
              
              {contract.status === 'DRAFT' || contract.status === 'PENDING_MANUAL_SIGNATURE' ? (
                <div className="flex flex-col items-center justify-center py-8 border-2 border-dashed rounded-lg bg-muted/30">
                  <Clock className="h-8 w-8 text-muted-foreground mb-3" />
                  <p className="text-muted-foreground font-medium">Umowa oczekuje na podpisy</p>
                  <Button
                    className="mt-4"
                    onClick={() => setLocation(`/contracts/${contractId}/sign`)}
                    data-testid="button-sign-from-panel"
                  >
                    <Edit className="h-4 w-4 mr-2" />
                    Podpisz umowę
                  </Button>
                </div>
              ) : contract.status === 'PENDING_REMOTE_SIGNATURE' ? (
                <div className="flex flex-col items-center justify-center py-8 border-2 border-dashed border-blue-300 rounded-lg bg-blue-50/30 dark:bg-blue-950/20">
                  <Send className="h-8 w-8 text-blue-500 mb-3" />
                  <p className="text-blue-600 font-medium">Wysłano do podpisu zdalnego</p>
                  <p className="text-sm text-muted-foreground mt-1">Oczekiwanie na podpis klienta</p>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <p className="text-xs text-muted-foreground text-center">Podpis klienta</p>
                    {contract.signatureDataUrl ? (
                      <div className="border rounded-lg p-2 bg-background">
                        <img
                          src={contract.signatureDataUrl}
                          alt="Podpis klienta"
                          className="w-full h-20 object-contain"
                          data-testid="signature-buyer-image"
                        />
                      </div>
                    ) : (
                      <div className="border rounded-lg p-4 bg-muted/30 flex items-center justify-center h-20">
                        <p className="text-xs text-muted-foreground">Brak podpisu</p>
                      </div>
                    )}
                  </div>
                  
                  <div className="space-y-2">
                    <p className="text-xs text-muted-foreground text-center">Podpis sprzedawcy</p>
                    {contract.sellerSignatureDataUrl ? (
                      <div className="border rounded-lg p-2 bg-background">
                        <img
                          src={contract.sellerSignatureDataUrl}
                          alt="Podpis sprzedawcy"
                          className="w-full h-20 object-contain"
                          data-testid="signature-seller-image"
                        />
                      </div>
                    ) : (
                      <div className="border rounded-lg p-4 bg-muted/30 flex items-center justify-center h-20">
                        <p className="text-xs text-muted-foreground">Brak podpisu</p>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Treść umowy</CardTitle>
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

      <Dialog open={remoteSignDialogOpen} onOpenChange={(open) => {
        setRemoteSignDialogOpen(open);
        if (!open) {
          setGeneratedRemoteLink(null);
          setRemoteToken(null);
          setRemoteSecurityType('none');
          setRemoteCustomPassword('');
          setRemoteSignError(null);
        }
      }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Wyślij do podpisu zdalnego</DialogTitle>
            <DialogDescription>
              Wygeneruj link do podpisu i wyślij go klientowi emailem.
            </DialogDescription>
          </DialogHeader>

          {!generatedRemoteLink ? (
            <div className="space-y-4">
              {remoteSignError && (
                <div className="p-4 bg-destructive/10 border border-destructive/20 rounded-lg">
                  <p className="text-sm text-destructive mb-2">{remoteSignError.message}</p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setRemoteSignDialogOpen(false);
                      setLocation('/profile');
                    }}
                    data-testid="button-go-to-profile"
                  >
                    Przejdź do profilu
                  </Button>
                </div>
              )}

              <div className="space-y-3">
                <Label className="text-sm font-medium">Zabezpieczenie dostępu</Label>
                <RadioGroup 
                  value={remoteSecurityType} 
                  onValueChange={(val: 'none' | 'data_verification' | 'custom_password') => setRemoteSecurityType(val)}
                >
                  <div className="flex items-start space-x-2">
                    <RadioGroupItem value="none" id="security-none" />
                    <div className="grid gap-1.5 leading-none">
                      <Label htmlFor="security-none" className="text-sm font-normal cursor-pointer">
                        Brak zabezpieczenia
                      </Label>
                      <p className="text-xs text-muted-foreground">
                        Link dostępny bez dodatkowej weryfikacji
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start space-x-2">
                    <RadioGroupItem value="data_verification" id="security-data" />
                    <div className="grid gap-1.5 leading-none">
                      <Label htmlFor="security-data" className="text-sm font-normal cursor-pointer">
                        Weryfikacja danymi
                      </Label>
                      <p className="text-xs text-muted-foreground">
                        Klient musi podać email oraz cyfry 2, 4, 7, 8 z NIP
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start space-x-2">
                    <RadioGroupItem value="custom_password" id="security-password" />
                    <div className="grid gap-1.5 leading-none">
                      <Label htmlFor="security-password" className="text-sm font-normal cursor-pointer">
                        Własne hasło
                      </Label>
                      <p className="text-xs text-muted-foreground">
                        Klient musi podać ustalone hasło
                      </p>
                    </div>
                  </div>
                </RadioGroup>
              </div>

              {remoteSecurityType === 'custom_password' && (
                <div className="space-y-2">
                  <Label htmlFor="custom-password">Hasło dostępu</Label>
                  <Input
                    id="custom-password"
                    type="text"
                    value={remoteCustomPassword}
                    onChange={(e) => setRemoteCustomPassword(e.target.value)}
                    placeholder="Wprowadź hasło dla klienta"
                    data-testid="input-custom-password"
                  />
                </div>
              )}

              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => setRemoteSignDialogOpen(false)}
                >
                  Anuluj
                </Button>
                <Button
                  onClick={handleGenerateRemoteLink}
                  disabled={generateRemoteLinkMutation.isPending}
                  data-testid="button-generate-remote-link"
                >
                  {generateRemoteLinkMutation.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Generuję...
                    </>
                  ) : (
                    <>
                      <Link2 className="h-4 w-4 mr-2" />
                      Wygeneruj link
                    </>
                  )}
                </Button>
              </DialogFooter>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label className="text-sm font-medium">Wygenerowany link</Label>
                <div className="p-3 bg-muted rounded-md">
                  <code className="text-xs break-all" data-testid="text-generated-link">
                    {generatedRemoteLink}
                  </code>
                </div>
                <p className="text-xs text-muted-foreground">
                  Link będzie aktywny przez 7 dni. Po jednorazowym pobraniu PDF przez klienta, link stanie się nieaktywny.
                </p>
              </div>

              <DialogFooter className="flex gap-2">
                <Button
                  variant="outline"
                  onClick={() => {
                    navigator.clipboard.writeText(generatedRemoteLink);
                    toast({ title: 'Link skopiowany do schowka' });
                  }}
                  data-testid="button-copy-link"
                >
                  Kopiuj link
                </Button>
                <Button
                  onClick={handleSendRemoteLink}
                  disabled={sendRemoteLinkMutation.isPending}
                  data-testid="button-send-remote-link"
                >
                  {sendRemoteLinkMutation.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Wysyłam...
                    </>
                  ) : (
                    <>
                      <Send className="h-4 w-4 mr-2" />
                      Wyślij email do klienta
                    </>
                  )}
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
