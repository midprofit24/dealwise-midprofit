import { useState, useEffect, useRef } from 'react';
import { useLocation } from 'wouter';
import { useQuery, useMutation } from '@tanstack/react-query';
import { queryClient, apiRequest } from '@/lib/queryClient';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { useToast } from '@/hooks/use-toast';
import { ArrowLeft, Save, Eye, Check, ChevronsUpDown } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { PageBreakOverlay, useContentPagination } from '@/components/pagination-overlay';
import { cn } from '@/lib/utils';
import type { Template, Client, CompanySettings } from '@shared/schema';

interface ParsedVariable {
  name: string;
  type: 'text' | 'date' | 'list';
  options?: string[];
}

export default function ContractGenerator() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [selectedTemplateId, setSelectedTemplateId] = useState<number | null>(null);
  const [selectedClientId, setSelectedClientId] = useState<number | null>(null);
  const [templateOpen, setTemplateOpen] = useState(false);
  const [clientOpen, setClientOpen] = useState(false);
  const [variables, setVariables] = useState<ParsedVariable[]>([]);
  const [variableValues, setVariableValues] = useState<Record<string, string>>({});
  const [preview, setPreview] = useState('');
  const previewContainerRef = useRef<HTMLDivElement>(null);
  
  const contentHeight = useContentPagination(previewContainerRef);

  const { data: templates } = useQuery<Template[]>({
    queryKey: ['/api/templates'],
  });

  const { data: clients } = useQuery<Client[]>({
    queryKey: ['/api/clients'],
  });

  const { data: selectedTemplate } = useQuery<Template>({
    queryKey: ['/api/templates', selectedTemplateId],
    enabled: !!selectedTemplateId,
  });

  const { data: selectedClient } = useQuery<Client>({
    queryKey: ['/api/clients', selectedClientId],
    enabled: !!selectedClientId,
  });

  const { data: companySettings } = useQuery<CompanySettings>({
    queryKey: ['/api/company'],
  });

  useEffect(() => {
    if (selectedTemplate?.contentHtml) {
      const parsed = parseVariables(selectedTemplate.contentHtml);
      setVariables(parsed);
      const initialValues: Record<string, string> = {};
      parsed.forEach(v => { initialValues[v.name] = ''; });
      setVariableValues(initialValues);
    }
  }, [selectedTemplate]);

  useEffect(() => {
    if (selectedClient && companySettings) {
      const clientData = `${selectedClient.fullName}\n${selectedClient.street}\n${selectedClient.zipCode} ${selectedClient.city}\nNIP: ${selectedClient.nip}${selectedClient.regon ? `\nREGON: ${selectedClient.regon}` : ''}${selectedClient.krs ? `\nKRS: ${selectedClient.krs}` : ''}`;
      const companyData = `${companySettings.companyName}\n${companySettings.companyStreet}\n${companySettings.companyZip} ${companySettings.companyCity}\nNIP: ${companySettings.companyNip}${companySettings.companyRegon ? `\nREGON: ${companySettings.companyRegon}` : ''}${companySettings.companyKrs ? `\nKRS: ${companySettings.companyKrs}` : ''}`;
      
      // Generate logo HTML for preview
      let logoHtml = '';
      if (companySettings.companyLogoUrl) {
        logoHtml = `<div style="text-align: center; margin-bottom: 20px;">
          <img src="${companySettings.companyLogoUrl}" alt="Logo firmy" style="max-height: 80px; max-width: 200px; height: auto;" />
          ${companySettings.showDateUnderLogo ? `<div style="font-size: 12px; color: #666; margin-top: 5px;">${new Date().toLocaleDateString('pl-PL')}</div>` : ''}
        </div>`;
      }
      
      // Company address formatted
      const companyAddress = `${companySettings.companyStreet}, ${companySettings.companyZip} ${companySettings.companyCity}`;
      
      // Client address formatted
      const clientAddress = `${selectedClient.street}, ${selectedClient.zipCode} ${selectedClient.city}`;
      
      setVariableValues(prev => ({
        ...prev,
        dane_klienta: clientData,
        dane_mojej_firmy: companyData,
        KLIENT_REGON: selectedClient.regon || '',
        KLIENT_KRS: selectedClient.krs || '',
        MOJA_FIRMA_REGON: companySettings.companyRegon || '',
        MOJA_FIRMA_KRS: companySettings.companyKrs || '',
        logo_firmy: logoHtml,
        stopka_firmy: companySettings.documentFooterHtml || '',
        // New individual company variables
        firma_nazwa: companySettings.companyName || '',
        firma_adres: companyAddress,
        firma_nip: companySettings.companyNip || '',
        firma_regon: companySettings.companyRegon || '',
        firma_telefon: companySettings.companyPhone || '',
        firma_email: companySettings.companyEmail || '',
        firma_reprezentant: companySettings.companyRepresentative || '',
        // New individual client variables
        klient_firma: selectedClient.fullName || '',
        klient_akronim: selectedClient.acronym || '',
        klient_adres: clientAddress,
        klient_nip: selectedClient.nip || '',
        klient_telefon: selectedClient.phone || '',
        klient_email: selectedClient.email || '',
        klient_osoba_kontaktowa: selectedClient.contactPerson || '',
        // Contract variables
        numer_umowy: '',
        data_umowy: new Date().toLocaleDateString('pl-PL'),
        miejsce_zawarcia: companySettings.companyCity || '',
      }));
    }
  }, [selectedClient, companySettings]);

  useEffect(() => {
    if (selectedTemplate?.contentHtml) {
      let html = selectedTemplate.contentHtml;
      const systemVariables = [
        'KLIENT_REGON', 'KLIENT_KRS', 'MOJA_FIRMA_REGON', 'MOJA_FIRMA_KRS', 
        'dane_klienta', 'dane_mojej_firmy', 'logo_firmy', 'stopka_firmy',
        'firma_nazwa', 'firma_adres', 'firma_nip', 'firma_regon', 'firma_telefon', 'firma_email', 'firma_reprezentant',
        'klient_firma', 'klient_akronim', 'klient_adres', 'klient_nip', 'klient_telefon', 'klient_email', 'klient_osoba_kontaktowa',
        'numer_umowy', 'data_umowy', 'miejsce_zawarcia'
      ];
      
      Object.entries(variableValues).forEach(([key, value]) => {
        const regex = new RegExp(`{{${key}(:[^}]+)?}}`, 'g');
        const displayValue = value.replace(/\n/g, '<br>');
        if (systemVariables.includes(key)) {
          html = html.replace(regex, displayValue);
        } else {
          html = html.replace(regex, displayValue || `[${key}]`);
        }
      });
      setPreview(html);
    }
  }, [variableValues, selectedTemplate]);

  const parseVariables = (html: string): ParsedVariable[] => {
    const regex = /{{([^:}]+)(?::([^}]+))?}}/g;
    const matches: ParsedVariable[] = [];
    const seen = new Set<string>();
    
    const systemVariables = new Set([
      'KLIENT_REGON',
      'KLIENT_KRS',
      'MOJA_FIRMA_REGON',
      'MOJA_FIRMA_KRS',
      'dane_klienta',
      'dane_mojej_firmy',
      'SIGNATURE_AREA',
      'SIGNATURE_BUYER',
      'SIGNATURE_SELLER',
      'logo_firmy',
      'stopka_firmy',
      'firma_nazwa',
      'firma_adres',
      'firma_nip',
      'firma_regon',
      'firma_telefon',
      'firma_email',
      'firma_reprezentant',
      'klient_firma',
      'klient_akronim',
      'klient_adres',
      'klient_nip',
      'klient_telefon',
      'klient_email',
      'klient_osoba_kontaktowa',
      'numer_umowy',
      'data_umowy',
      'miejsce_zawarcia',
    ]);

    let match;
    while ((match = regex.exec(html)) !== null) {
      const name = match[1];
      const typeInfo = match[2];

      if (seen.has(name)) continue;
      if (systemVariables.has(name)) continue;
      seen.add(name);

      let type: 'text' | 'date' | 'list' = 'text';
      let options: string[] | undefined;

      if (typeInfo) {
        if (typeInfo === 'data') {
          type = 'date';
        } else if (typeInfo.startsWith('lista:')) {
          type = 'list';
          options = typeInfo.substring(6).split(',').map(o => o.trim());
        }
      }

      matches.push({ name, type, options });
    }

    return matches;
  };

  const createMutation = useMutation({
    mutationFn: (data: any) => apiRequest('POST', '/api/contracts', data),
    onSuccess: (result: any) => {
      queryClient.invalidateQueries({ queryKey: ['/api/contracts'] });
      toast({ title: 'Umowa utworzona' });
      setLocation(`/contracts/${result.id}`);
    },
    onError: (error: any) => {
      toast({ variant: 'destructive', title: 'Błąd', description: error.message });
    },
  });

  const handleSave = () => {
    if (!selectedTemplateId || !selectedClientId) {
      toast({ variant: 'destructive', title: 'Błąd', description: 'Wybierz szablon i klienta' });
      return;
    }

    createMutation.mutate({
      templateId: selectedTemplateId,
      clientId: selectedClientId,
      status: 'DRAFT',
      customVariables: variableValues,
    });
  };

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
            <h1 className="text-2xl md:text-3xl font-semibold">Generator umowy</h1>
            <p className="text-sm text-muted-foreground mt-1">
              Wypełnij zmienne i utwórz umowę
            </p>
          </div>
        </div>
        <Button
          onClick={handleSave}
          disabled={createMutation.isPending || !selectedTemplateId || !selectedClientId}
          data-testid="button-save-contract"
        >
          <Save className="h-4 w-4 mr-2" />
          {createMutation.isPending ? 'Zapisywanie...' : 'Zapisz umowę'}
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <Label>Wybierz szablon</Label>
          <Popover open={templateOpen} onOpenChange={setTemplateOpen}>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                role="combobox"
                aria-expanded={templateOpen}
                className="w-full justify-between font-normal"
                data-testid="select-template"
              >
                {selectedTemplateId
                  ? templates?.find((t) => t.id === selectedTemplateId)?.name
                  : "Wybierz szablon..."}
                <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-full p-0" align="start">
              <Command>
                <CommandInput placeholder="Szukaj szablonu..." />
                <CommandList>
                  <CommandEmpty>Nie znaleziono szablonu.</CommandEmpty>
                  <CommandGroup>
                    {templates?.map((t) => (
                      <CommandItem
                        key={t.id}
                        value={t.name}
                        onSelect={() => {
                          setSelectedTemplateId(t.id);
                          setTemplateOpen(false);
                        }}
                        data-testid={`template-option-${t.id}`}
                      >
                        <Check
                          className={cn(
                            "mr-2 h-4 w-4",
                            selectedTemplateId === t.id ? "opacity-100" : "opacity-0"
                          )}
                        />
                        {t.name}
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
        </div>

        <div>
          <Label>Wybierz klienta</Label>
          <Popover open={clientOpen} onOpenChange={setClientOpen}>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                role="combobox"
                aria-expanded={clientOpen}
                className="w-full justify-between font-normal"
                data-testid="select-client"
              >
                {selectedClientId
                  ? (() => {
                      const client = clients?.find((c) => c.id === selectedClientId);
                      return client ? `${client.acronym} - ${client.fullName}` : "Wybierz klienta...";
                    })()
                  : "Wybierz klienta..."}
                <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-full p-0" align="start">
              <Command>
                <CommandInput placeholder="Szukaj klienta..." />
                <CommandList>
                  <CommandEmpty>Nie znaleziono klienta.</CommandEmpty>
                  <CommandGroup>
                    {clients?.map((c) => (
                      <CommandItem
                        key={c.id}
                        value={`${c.acronym} ${c.fullName}`}
                        onSelect={() => {
                          setSelectedClientId(c.id);
                          setClientOpen(false);
                        }}
                        data-testid={`client-option-${c.id}`}
                      >
                        <Check
                          className={cn(
                            "mr-2 h-4 w-4",
                            selectedClientId === c.id ? "opacity-100" : "opacity-0"
                          )}
                        />
                        {c.acronym} - {c.fullName}
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
        </div>
      </div>

      {variables.length > 0 && (
        <Tabs defaultValue="form" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="form">Formularz</TabsTrigger>
            <TabsTrigger value="preview">Podgląd</TabsTrigger>
          </TabsList>

          <TabsContent value="form">
            <Card>
              <CardHeader>
                <CardTitle>Wypełnij zmienne</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {variables.map((variable) => (
                    <div key={variable.name}>
                      <Label>{variable.name}</Label>
                      {variable.type === 'text' && (
                        <Input
                          value={variableValues[variable.name] || ''}
                          onChange={(e) =>
                            setVariableValues({ ...variableValues, [variable.name]: e.target.value })
                          }
                          placeholder={`Wprowadź ${variable.name}`}
                          data-testid={`input-${variable.name}`}
                        />
                      )}
                      {variable.type === 'date' && (
                        <Input
                          type="date"
                          value={variableValues[variable.name] || ''}
                          onChange={(e) =>
                            setVariableValues({ ...variableValues, [variable.name]: e.target.value })
                          }
                          data-testid={`input-${variable.name}`}
                        />
                      )}
                      {variable.type === 'list' && variable.options && (
                        <Select
                          value={variableValues[variable.name]}
                          onValueChange={(value) =>
                            setVariableValues({ ...variableValues, [variable.name]: value })
                          }
                        >
                          <SelectTrigger data-testid={`select-${variable.name}`}>
                            <SelectValue placeholder={`Wybierz ${variable.name}`} />
                          </SelectTrigger>
                          <SelectContent>
                            {variable.options.map((option) => (
                              <SelectItem key={option} value={option}>
                                {option}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="preview">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Eye className="h-5 w-5" />
                  Podgląd umowy
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div ref={previewContainerRef} className="relative">
                  <div
                    className="contract-content"
                    dangerouslySetInnerHTML={{ __html: preview }}
                  />
                  <PageBreakOverlay contentHeight={contentHeight} />
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
