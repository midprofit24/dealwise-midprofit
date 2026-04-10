import { useState, useEffect } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { queryClient, apiRequest } from '@/lib/queryClient';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { useAuth, usePermissions } from '@/lib/auth';
import { useUpload } from '@/hooks/use-upload';
import { Save, Building2, PenTool, FileText, Upload, Trash2, Package } from 'lucide-react';
import { Redirect } from 'wouter';
import { Skeleton } from '@/components/ui/skeleton';

export default function SettingsPage() {
  const { toast } = useToast();
  const { user } = useAuth();
  const { canManageSettings } = usePermissions();

  // Email options
  const [sendCopyToSender, setSendCopyToSender] = useState(false);
  const [companyBccEmail, setCompanyBccEmail] = useState('');
  
  // Signature options
  const [showSignatureTimestamp, setShowSignatureTimestamp] = useState(true);

  // Company Settings
  const [companyName, setCompanyName] = useState('');
  const [companyNip, setCompanyNip] = useState('');
  const [companyRegon, setCompanyRegon] = useState('');
  const [companyKrs, setCompanyKrs] = useState('');
  const [companyZip, setCompanyZip] = useState('');
  const [companyCity, setCompanyCity] = useState('');
  const [companyStreet, setCompanyStreet] = useState('');
  const [companyBankAccount, setCompanyBankAccount] = useState('');
  const [companyPhone, setCompanyPhone] = useState('');
  const [companyEmail, setCompanyEmail] = useState('');
  const [companyRepresentative, setCompanyRepresentative] = useState('');
  
  // Document Settings
  const [companyLogoUrl, setCompanyLogoUrl] = useState('');
  const [showDateUnderLogo, setShowDateUnderLogo] = useState(false);
  const [documentFooterHtml, setDocumentFooterHtml] = useState('');

  // Module/Package Settings
  const [teamModuleEnabled, setTeamModuleEnabled] = useState(false);
  const [crmModuleEnabled, setCrmModuleEnabled] = useState(false);
  const [plannerModuleEnabled, setPlannerModuleEnabled] = useState(false);

  const { data: companySettings } = useQuery<any>({
    queryKey: ['/api/company'],
    enabled: canManageSettings,
  });

  useEffect(() => {
    if (companySettings) {
      setCompanyName(companySettings.companyName || '');
      setCompanyNip(companySettings.companyNip || '');
      setCompanyRegon(companySettings.companyRegon || '');
      setCompanyKrs(companySettings.companyKrs || '');
      setCompanyZip(companySettings.companyZip || '');
      setCompanyCity(companySettings.companyCity || '');
      setCompanyStreet(companySettings.companyStreet || '');
      setCompanyBankAccount(companySettings.companyBankAccount || '');
      setCompanyPhone(companySettings.companyPhone || '');
      setCompanyEmail(companySettings.companyEmail || '');
      setCompanyRepresentative(companySettings.companyRepresentative || '');
      setSendCopyToSender(companySettings.sendCopyToSender || false);
      setCompanyBccEmail(companySettings.companyBccEmail || '');
      setShowSignatureTimestamp(companySettings.showSignatureTimestamp !== false);
      setCompanyLogoUrl(companySettings.companyLogoUrl || '');
      setShowDateUnderLogo(companySettings.showDateUnderLogo || false);
      setDocumentFooterHtml(companySettings.documentFooterHtml || '');
      const activeModules = companySettings.activeModules || { team: false, crm: false, planner: false };
      setTeamModuleEnabled(activeModules.team ?? false);
      setCrmModuleEnabled(activeModules.crm ?? false);
      setPlannerModuleEnabled(activeModules.planner ?? false);
    }
  }, [companySettings]);
  
  const { uploadFile, isUploading } = useUpload({
    onSuccess: (response) => {
      setCompanyLogoUrl(response.objectPath);
      toast({ title: 'Logo wgrane pomyślnie' });
    },
    onError: (error) => {
      toast({ variant: 'destructive', title: 'Błąd', description: error.message });
    },
  });

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!file.type.startsWith('image/')) {
        toast({ variant: 'destructive', title: 'Błąd', description: 'Wybierz plik obrazu' });
        return;
      }
      await uploadFile(file);
    }
  };

  const updateCompanyMutation = useMutation({
    mutationFn: (data: any) => apiRequest('PUT', '/api/company', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/company'] });
      toast({ title: 'Ustawienia firmy zaktualizowane' });
    },
    onError: (error: any) => {
      toast({ variant: 'destructive', title: 'Błąd', description: error.message });
    },
  });

  const handleSaveCompany = () => {
    updateCompanyMutation.mutate({
      companyName,
      companyNip,
      companyRegon,
      companyKrs,
      companyZip,
      companyCity,
      companyStreet,
      companyBankAccount,
      companyPhone,
      companyEmail,
      companyRepresentative,
      sendCopyToSender,
      companyBccEmail,
      showSignatureTimestamp,
      companyLogoUrl,
      showDateUnderLogo,
      documentFooterHtml,
      activeModules: {
        team: teamModuleEnabled,
        crm: crmModuleEnabled,
        planner: plannerModuleEnabled,
      },
    });
  };
  
  const handleSaveDocuments = () => {
    updateCompanyMutation.mutate({
      companyName,
      companyNip,
      companyRegon,
      companyKrs,
      companyZip,
      companyCity,
      companyStreet,
      companyBankAccount,
      companyPhone,
      companyEmail,
      companyRepresentative,
      sendCopyToSender,
      companyBccEmail,
      showSignatureTimestamp,
      companyLogoUrl,
      showDateUnderLogo,
      documentFooterHtml,
      activeModules: {
        team: teamModuleEnabled,
        crm: crmModuleEnabled,
        planner: plannerModuleEnabled,
      },
    });
  };

  const handleSavePackages = () => {
    updateCompanyMutation.mutate({
      companyName,
      companyNip,
      companyRegon,
      companyKrs,
      companyZip,
      companyCity,
      companyStreet,
      companyBankAccount,
      companyPhone,
      companyEmail,
      companyRepresentative,
      sendCopyToSender,
      companyBccEmail,
      showSignatureTimestamp,
      companyLogoUrl,
      showDateUnderLogo,
      documentFooterHtml,
      activeModules: {
        team: teamModuleEnabled,
        crm: crmModuleEnabled,
        planner: plannerModuleEnabled,
      },
    });
  };

  if (!user) {
    return (
      <div className="p-4 md:p-6 space-y-6">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!canManageSettings) {
    return <Redirect to="/" />;
  }

  return (
    <div className="space-y-6 p-4 md:p-6 pb-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-semibold">Ustawienia</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Zarządzaj konfiguracją systemu
        </p>
      </div>

      <Tabs defaultValue="company" className="w-full">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="company" data-testid="tab-company">
            <Building2 className="h-4 w-4 mr-2" />
            Firma
          </TabsTrigger>
          <TabsTrigger value="documents" data-testid="tab-documents">
            <FileText className="h-4 w-4 mr-2" />
            Dokumenty
          </TabsTrigger>
          <TabsTrigger value="signatures" data-testid="tab-signatures">
            <PenTool className="h-4 w-4 mr-2" />
            Podpisy
          </TabsTrigger>
          <TabsTrigger value="packages" data-testid="tab-packages">
            <Package className="h-4 w-4 mr-2" />
            Pakiety
          </TabsTrigger>
        </TabsList>

        <TabsContent value="company">
          <Card>
            <CardHeader>
              <CardTitle>Dane firmy</CardTitle>
              <p className="text-sm text-muted-foreground">
                Podstawowe informacje o Twojej firmie
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label>Nazwa firmy</Label>
                  <Input
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="ABC Sp. z o.o."
                    data-testid="input-company-name"
                  />
                </div>
                <div>
                  <Label>NIP</Label>
                  <Input
                    value={companyNip}
                    onChange={(e) => setCompanyNip(e.target.value)}
                    placeholder="1234567890"
                    className="font-mono"
                    data-testid="input-company-nip"
                  />
                </div>
                <div>
                  <Label>REGON</Label>
                  <Input
                    value={companyRegon}
                    onChange={(e) => setCompanyRegon(e.target.value)}
                    placeholder="123456789"
                    className="font-mono"
                    data-testid="input-regon"
                  />
                </div>
                <div>
                  <Label>KRS</Label>
                  <Input
                    value={companyKrs}
                    onChange={(e) => setCompanyKrs(e.target.value)}
                    placeholder="0000123456"
                    className="font-mono"
                    data-testid="input-krs"
                  />
                </div>
                <div>
                  <Label>Ulica</Label>
                  <Input
                    value={companyStreet}
                    onChange={(e) => setCompanyStreet(e.target.value)}
                    placeholder="ul. Główna 1"
                    data-testid="input-company-street"
                  />
                </div>
                <div>
                  <Label>Kod pocztowy</Label>
                  <Input
                    value={companyZip}
                    onChange={(e) => setCompanyZip(e.target.value)}
                    placeholder="00-000"
                    data-testid="input-company-zip"
                  />
                </div>
                <div>
                  <Label>Miasto</Label>
                  <Input
                    value={companyCity}
                    onChange={(e) => setCompanyCity(e.target.value)}
                    placeholder="Warszawa"
                    data-testid="input-company-city"
                  />
                </div>
                <div>
                  <Label>Konto bankowe</Label>
                  <Input
                    value={companyBankAccount}
                    onChange={(e) => setCompanyBankAccount(e.target.value)}
                    placeholder="12 3456 7890 1234 5678 9012 3456"
                    className="font-mono"
                    data-testid="input-company-bank"
                  />
                </div>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label>Telefon firmowy</Label>
                  <Input
                    value={companyPhone}
                    onChange={(e) => setCompanyPhone(e.target.value)}
                    placeholder="+48 123 456 789"
                    data-testid="input-company-phone"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Email firmowy</Label>
                  <Input
                    value={companyEmail}
                    onChange={(e) => setCompanyEmail(e.target.value)}
                    placeholder="biuro@firma.pl"
                    type="email"
                    data-testid="input-company-email"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Osoba reprezentująca</Label>
                  <Input
                    value={companyRepresentative}
                    onChange={(e) => setCompanyRepresentative(e.target.value)}
                    placeholder="Jan Kowalski - Prezes Zarządu"
                    data-testid="input-company-representative"
                  />
                </div>
              </div>
              
              <div className="flex justify-end">
                <Button
                  onClick={handleSaveCompany}
                  disabled={updateCompanyMutation.isPending}
                  data-testid="button-save-company"
                >
                  <Save className="h-4 w-4 mr-2" />
                  {updateCompanyMutation.isPending ? 'Zapisywanie...' : 'Zapisz dane firmy'}
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="documents">
          <Card>
            <CardHeader>
              <CardTitle>Ustawienia dokumentów</CardTitle>
              <p className="text-sm text-muted-foreground">
                Skonfiguruj logo i stopkę wyświetlaną w umowach
              </p>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-4">
                <Label>Logo firmy</Label>
                <div className="flex items-start gap-4">
                  {companyLogoUrl ? (
                    <div className="relative">
                      <img 
                        src={companyLogoUrl} 
                        alt="Logo firmy" 
                        className="h-24 w-auto object-contain border rounded-md p-2"
                        data-testid="img-company-logo"
                      />
                      <Button
                        variant="destructive"
                        size="icon"
                        className="absolute -top-2 -right-2 h-6 w-6"
                        onClick={() => setCompanyLogoUrl('')}
                        data-testid="button-remove-logo"
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  ) : (
                    <div className="h-24 w-40 border-2 border-dashed rounded-md flex items-center justify-center text-muted-foreground">
                      Brak logo
                    </div>
                  )}
                  <div className="flex flex-col gap-2">
                    <Button 
                      variant="secondary"
                      onClick={() => document.getElementById('logo-upload')?.click()}
                      disabled={isUploading}
                      data-testid="button-upload-logo"
                    >
                      <Upload className="h-4 w-4 mr-2" />
                      {isUploading ? 'Wgrywanie...' : 'Wgraj logo'}
                    </Button>
                    <input
                      id="logo-upload"
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleLogoUpload}
                      disabled={isUploading}
                      data-testid="input-logo-upload"
                    />
                    <p className="text-xs text-muted-foreground">
                      Dozwolone formaty: PNG, JPG, SVG
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between border-t pt-4">
                <div className="space-y-0.5">
                  <Label htmlFor="showDate">Pokazuj datę pod logo</Label>
                  <p className="text-sm text-muted-foreground">
                    Automatycznie wyświetla aktualną datę pod logo firmy
                  </p>
                </div>
                <Switch
                  id="showDate"
                  checked={showDateUnderLogo}
                  onCheckedChange={setShowDateUnderLogo}
                  data-testid="switch-show-date"
                />
              </div>

              <div className="space-y-2 border-t pt-4">
                <Label>Stopka dokumentów</Label>
                <p className="text-sm text-muted-foreground mb-2">
                  Treść stopki wyświetlanej na dole każdej strony umowy. 
                  Użyj zmiennej <code className="bg-muted px-1 rounded">{'{{stopka_firmy}}'}</code> w szablonie aby wstawić tę stopkę.
                </p>
                <Textarea
                  value={documentFooterHtml}
                  onChange={(e) => setDocumentFooterHtml(e.target.value)}
                  placeholder="np. NIP: 1234567890 | Tel: +48 123 456 789 | email@firma.pl"
                  rows={3}
                  data-testid="textarea-footer"
                />
              </div>

              <div className="flex justify-end">
                <Button
                  onClick={handleSaveDocuments}
                  disabled={updateCompanyMutation.isPending}
                  data-testid="button-save-documents"
                >
                  <Save className="h-4 w-4 mr-2" />
                  {updateCompanyMutation.isPending ? 'Zapisywanie...' : 'Zapisz ustawienia dokumentów'}
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="signatures">
          <Card>
            <CardHeader>
              <CardTitle>Ustawienia podpisów</CardTitle>
              <p className="text-sm text-muted-foreground">
                Skonfiguruj opcje podpisów cyfrowych
              </p>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label htmlFor="showTimestamp">Pokazuj datę i godzinę podpisu</Label>
                  <p className="text-sm text-muted-foreground">
                    Automatycznie dodaje znacznik czasu pod podpisem cyfrowym
                  </p>
                </div>
                <Switch
                  id="showTimestamp"
                  checked={showSignatureTimestamp}
                  onCheckedChange={setShowSignatureTimestamp}
                  data-testid="switch-show-timestamp"
                />
              </div>
              
              <div className="border-t pt-4">
                <p className="text-sm text-muted-foreground mb-4">
                  Podczas składania podpisu cyfrowego użytkownicy będą mogli wpisać 
                  swoje imię i nazwisko. Jest to przydatne gdy parafka jest nieczytelna.
                </p>
              </div>
              
              <div className="border-t pt-4 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="sendCopy">Wyślij kopię emaila na adres firmy</Label>
                    <p className="text-sm text-muted-foreground">
                      Przy wysyłce emaila do klienta, wyślij również kopię na podany adres firmowy
                    </p>
                  </div>
                  <Switch
                    id="sendCopy"
                    checked={sendCopyToSender}
                    onCheckedChange={setSendCopyToSender}
                    data-testid="switch-send-copy"
                  />
                </div>
                
                {sendCopyToSender && (
                  <div className="space-y-2">
                    <Label htmlFor="companyBccEmail">Adres email firmy dla kopii</Label>
                    <Input
                      id="companyBccEmail"
                      type="email"
                      placeholder="firma@example.com"
                      value={companyBccEmail}
                      onChange={(e) => setCompanyBccEmail(e.target.value)}
                      data-testid="input-company-bcc-email"
                    />
                    <p className="text-xs text-muted-foreground">
                      Na ten adres będą wysyłane kopie wszystkich emaili z umowami
                    </p>
                  </div>
                )}
              </div>
              
              <div className="flex justify-end">
                <Button
                  onClick={handleSaveCompany}
                  disabled={updateCompanyMutation.isPending}
                  data-testid="button-save-signatures"
                >
                  <Save className="h-4 w-4 mr-2" />
                  {updateCompanyMutation.isPending ? 'Zapisywanie...' : 'Zapisz ustawienia'}
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="packages">
          <Card>
            <CardHeader>
              <CardTitle>Pakiety i moduły</CardTitle>
              <p className="text-sm text-muted-foreground">
                Aktywuj lub dezaktywuj moduły dostępne w systemie
              </p>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label htmlFor="teamModule">Moduł Zespół</Label>
                  <p className="text-sm text-muted-foreground">
                    Zarządzanie użytkownikami i rolami w systemie
                  </p>
                </div>
                <Switch
                  id="teamModule"
                  checked={teamModuleEnabled}
                  onCheckedChange={setTeamModuleEnabled}
                  data-testid="switch-team-module"
                />
              </div>
              
              <div className="flex items-center justify-between border-t pt-4">
                <div className="space-y-0.5">
                  <Label htmlFor="crmModule">Moduł CRM</Label>
                  <p className="text-sm text-muted-foreground">
                    Zarządzanie klientami i kontaktami
                  </p>
                </div>
                <Switch
                  id="crmModule"
                  checked={crmModuleEnabled}
                  onCheckedChange={setCrmModuleEnabled}
                  data-testid="switch-crm-module"
                />
              </div>
              
              <div className="flex items-center justify-between border-t pt-4">
                <div className="space-y-0.5">
                  <Label htmlFor="plannerModule">Moduł Planer</Label>
                  <p className="text-sm text-muted-foreground">
                    Planowanie i harmonogramowanie zadań
                  </p>
                </div>
                <Switch
                  id="plannerModule"
                  checked={plannerModuleEnabled}
                  onCheckedChange={setPlannerModuleEnabled}
                  data-testid="switch-planner-module"
                />
              </div>
              
              <div className="flex justify-end">
                <Button
                  onClick={handleSavePackages}
                  disabled={updateCompanyMutation.isPending}
                  data-testid="button-save-packages"
                >
                  <Save className="h-4 w-4 mr-2" />
                  {updateCompanyMutation.isPending ? 'Zapisywanie...' : 'Zapisz ustawienia pakietów'}
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
