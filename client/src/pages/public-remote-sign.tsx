import { useState, useRef, useEffect } from 'react';
import { useRoute } from 'wouter';
import { useQuery, useMutation } from '@tanstack/react-query';
import SignatureCanvas from 'react-signature-canvas';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { Loader2, FileText, CheckCircle, Download, AlertCircle, Lock } from 'lucide-react';

type ContractStatus = 'loading' | 'verification' | 'viewing' | 'signed' | 'downloaded' | 'error' | 'expired';

interface ContractInfo {
  status: 'pending' | 'signed';
  verificationType?: 'NONE' | 'DATA_VERIFICATION' | 'CUSTOM_PASSWORD';
  contractNumber: string;
  templateName?: string;
  clientEmail?: string;
  clientNip?: string;
  canDownload?: boolean;
}

interface VerifiedContract {
  verified: boolean;
  contractContent: string;
  contractNumber: string;
  templateName: string;
}

export default function PublicRemoteSign() {
  const [, params] = useRoute('/public/sign/:token');
  const token = params?.token || '';
  const { toast } = useToast();

  const [pageStatus, setPageStatus] = useState<ContractStatus>('loading');
  const [verifiedData, setVerifiedData] = useState<VerifiedContract | null>(null);
  const [signerName, setSignerName] = useState('');
  const [signedAt, setSignedAt] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState('');

  // Verification form state
  const [email, setEmail] = useState('');
  const [nipDigits, setNipDigits] = useState('');
  const [password, setPassword] = useState('');

  const signatureCanvasRef = useRef<SignatureCanvas>(null);

  // Fetch contract info
  const { data: contractInfo, isLoading, error } = useQuery<ContractInfo>({
    queryKey: ['/api/public/sign', token],
    enabled: !!token,
    retry: false,
  });

  useEffect(() => {
    if (isLoading) {
      setPageStatus('loading');
    } else if (error) {
      setPageStatus('error');
      setErrorMessage((error as any)?.message || 'Link jest nieprawidłowy lub wygasł');
    } else if (contractInfo) {
      if (contractInfo.status === 'signed') {
        if (contractInfo.canDownload) {
          setPageStatus('signed');
        } else {
          setPageStatus('downloaded');
        }
      } else if (contractInfo.verificationType === 'NONE') {
        // Auto-verify for NONE type
        verifyMutation.mutate({});
      } else {
        setPageStatus('verification');
      }
    }
  }, [contractInfo, isLoading, error]);

  // Verify mutation
  const verifyMutation = useMutation({
    mutationFn: async (data: { email?: string; nipDigits?: string; password?: string }) => {
      const res = await fetch(`/api/public/sign/${token}/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || 'Błąd weryfikacji');
      }
      return res.json();
    },
    onSuccess: (data: VerifiedContract) => {
      setVerifiedData(data);
      setPageStatus('viewing');
    },
    onError: (err: Error) => {
      toast({
        variant: 'destructive',
        title: 'Błąd weryfikacji',
        description: err.message,
      });
    },
  });

  // Submit signature mutation
  const submitMutation = useMutation({
    mutationFn: async (data: { signatureDataUrl: string; signerName: string }) => {
      const res = await fetch(`/api/public/sign/${token}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || 'Błąd podpisywania');
      }
      return res.json();
    },
    onSuccess: (data) => {
      setSignedAt(data.signedAt);
      setPageStatus('signed');
      toast({
        title: 'Sukces',
        description: 'Umowa została podpisana',
      });
    },
    onError: (err: Error) => {
      toast({
        variant: 'destructive',
        title: 'Błąd',
        description: err.message,
      });
    },
  });

  const handleVerify = () => {
    if (contractInfo?.verificationType === 'DATA_VERIFICATION') {
      if (!email || !nipDigits) {
        toast({
          variant: 'destructive',
          title: 'Błąd',
          description: 'Wypełnij wszystkie pola',
        });
        return;
      }
      verifyMutation.mutate({ email, nipDigits });
    } else if (contractInfo?.verificationType === 'CUSTOM_PASSWORD') {
      if (!password) {
        toast({
          variant: 'destructive',
          title: 'Błąd',
          description: 'Podaj hasło',
        });
        return;
      }
      verifyMutation.mutate({ password });
    }
  };

  const handleSubmitSignature = () => {
    if (!signerName.trim()) {
      toast({
        variant: 'destructive',
        title: 'Błąd',
        description: 'Podaj imię i nazwisko',
      });
      return;
    }

    const signatureDataUrl = signatureCanvasRef.current?.toDataURL() || '';
    if (!signatureDataUrl || signatureDataUrl.length < 100) {
      toast({
        variant: 'destructive',
        title: 'Błąd',
        description: 'Złóż podpis w polu podpisu',
      });
      return;
    }

    submitMutation.mutate({
      signatureDataUrl,
      signerName: signerName.trim(),
    });
  };

  const handleDownload = async () => {
    try {
      const res = await fetch(`/api/public/sign/${token}/download`);
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message);
      }
      
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Umowa_${contractInfo?.contractNumber?.replace(/\//g, '_') || 'podpisana'}.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      
      setPageStatus('downloaded');
      toast({
        title: 'Sukces',
        description: 'Umowa została pobrana',
      });
    } catch (err: any) {
      toast({
        variant: 'destructive',
        title: 'Błąd',
        description: err.message || 'Nie udało się pobrać umowy',
      });
    }
  };

  const clearSignature = () => {
    signatureCanvasRef.current?.clear();
  };

  // Loading state
  if (pageStatus === 'loading') {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-primary mb-4" />
            <p className="text-muted-foreground">Ładowanie umowy...</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Error state
  if (pageStatus === 'error' || pageStatus === 'expired') {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardContent className="flex flex-col items-center justify-center py-12">
            <AlertCircle className="h-12 w-12 text-destructive mb-4" />
            <h2 className="text-xl font-semibold mb-2">Link nieaktywny</h2>
            <p className="text-muted-foreground text-center">{errorMessage}</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Downloaded state
  if (pageStatus === 'downloaded') {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardContent className="flex flex-col items-center justify-center py-12">
            <CheckCircle className="h-12 w-12 text-green-500 mb-4" />
            <h2 className="text-xl font-semibold mb-2">Umowa pobrana</h2>
            <p className="text-muted-foreground text-center">
              Umowa została pobrana. Link jest teraz nieaktywny.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Verification state
  if (pageStatus === 'verification') {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <div className="mx-auto w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center mb-4">
              <Lock className="h-6 w-6 text-primary" />
            </div>
            <CardTitle>Weryfikacja tożsamości</CardTitle>
            <CardDescription>
              Umowa nr: {contractInfo?.contractNumber}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {contractInfo?.verificationType === 'DATA_VERIFICATION' && (
              <>
                <div className="space-y-2">
                  <Label htmlFor="email">Twój adres email</Label>
                  <Input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="jan.kowalski@email.pl"
                    data-testid="input-verify-email"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="nipDigits">Cyfry 2, 4, 7, 8 z numeru NIP</Label>
                  <Input
                    id="nipDigits"
                    value={nipDigits}
                    onChange={(e) => setNipDigits(e.target.value)}
                    placeholder="np. 1234"
                    maxLength={4}
                    data-testid="input-verify-nip"
                  />
                  <p className="text-xs text-muted-foreground">
                    Ostatnie 4 cyfry widoczne: {contractInfo.clientNip}
                  </p>
                </div>
              </>
            )}

            {contractInfo?.verificationType === 'CUSTOM_PASSWORD' && (
              <div className="space-y-2">
                <Label htmlFor="password">Hasło dostępu</Label>
                <Input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Wprowadź hasło"
                  data-testid="input-verify-password"
                />
                <p className="text-xs text-muted-foreground">
                  Hasło otrzymałeś od konsultanta
                </p>
              </div>
            )}

            <Button
              onClick={handleVerify}
              disabled={verifyMutation.isPending}
              className="w-full"
              data-testid="button-verify"
            >
              {verifyMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Weryfikacja...
                </>
              ) : (
                'Weryfikuj i zobacz umowę'
              )}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Signed state - show download button
  if (pageStatus === 'signed') {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardContent className="flex flex-col items-center justify-center py-12">
            <CheckCircle className="h-12 w-12 text-green-500 mb-4" />
            <h2 className="text-xl font-semibold mb-2">Umowa podpisana</h2>
            <p className="text-muted-foreground text-center mb-2">
              Umowa nr: {verifiedData?.contractNumber || contractInfo?.contractNumber}
            </p>
            {signedAt && (
              <p className="text-sm text-muted-foreground mb-6">
                Data podpisu: {new Date(signedAt).toLocaleString('pl-PL')}
              </p>
            )}
            <Button onClick={handleDownload} size="lg" data-testid="button-download-pdf">
              <Download className="mr-2 h-4 w-4" />
              Pobierz podpisaną umowę
            </Button>
            <p className="text-xs text-muted-foreground mt-4 text-center">
              Uwaga: Umowę można pobrać tylko jeden raz
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Viewing state - show contract and signature pad
  return (
    <div className="min-h-screen bg-background p-4 pb-32">
      <div className="max-w-4xl mx-auto space-y-6">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-3">
              <FileText className="h-6 w-6 text-primary" />
              <div>
                <CardTitle>{verifiedData?.templateName || 'Umowa'}</CardTitle>
                <CardDescription>
                  Umowa nr: {verifiedData?.contractNumber}
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div
              className="contract-content prose prose-sm max-w-none"
              dangerouslySetInnerHTML={{ __html: verifiedData?.contractContent || '' }}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Podpisz umowę</CardTitle>
            <CardDescription>
              Złóż podpis w polu poniżej aby zaakceptować warunki umowy
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="signerName">Imię i nazwisko</Label>
              <Input
                id="signerName"
                value={signerName}
                onChange={(e) => setSignerName(e.target.value)}
                placeholder="Jan Kowalski"
                data-testid="input-signer-name"
              />
            </div>

            <div className="space-y-2">
              <Label>Podpis</Label>
              <div className="border rounded-lg bg-white" data-testid="canvas-signature">
                <SignatureCanvas
                  ref={signatureCanvasRef}
                  canvasProps={{
                    width: 600,
                    height: 192,
                    className: 'w-full h-48',
                  }}
                />
              </div>
              <div className="flex items-center justify-between">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={clearSignature}
                  data-testid="button-clear-signature"
                >
                  Wyczyść
                </Button>
                <p className="text-sm text-muted-foreground">
                  Data podpisu: {new Date().toLocaleString('pl-PL')}
                </p>
              </div>
            </div>

            <div className="pt-4">
              <Button
                onClick={handleSubmitSignature}
                disabled={submitMutation.isPending}
                size="lg"
                className="w-full"
                data-testid="button-submit-signature"
              >
                {submitMutation.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Wysyłanie...
                  </>
                ) : (
                  'Wyślij podpisaną umowę'
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
