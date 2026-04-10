import { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { queryClient, apiRequest } from '@/lib/queryClient';
import { useAuth } from '@/lib/auth';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { insertClientSchema, type InsertClient, type Client } from '@shared/schema';
import { useToast } from '@/hooks/use-toast';
import { Plus, Search, Building2, Mail, Phone, Edit, Archive, Filter, FileText, Eye, ChevronRight, X, MapPin, Calendar, RotateCcw } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useLocation } from 'wouter';

interface ClientDetailsPanelProps {
  client: Client;
  onClose: () => void;
  onEdit: (client: Client) => void;
  onRestore?: (id: number) => void;
}

function ClientDetailsPanel({ client, onClose, onEdit, onRestore }: ClientDetailsPanelProps) {
  const { token } = useAuth();
  const [, setLocation] = useLocation();
  
  const { data: contracts, isLoading: contractsLoading } = useQuery<any[]>({
    queryKey: ['/api/contracts'],
  });
  
  const clientContracts = contracts?.filter(c => c.clientId === client.id) || [];

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'DRAFT':
        return <Badge variant="outline">Szkic</Badge>;
      case 'PENDING_MANUAL_SIGNATURE':
        return <Badge variant="outline">Gotowa do podpisu</Badge>;
      case 'SIGNED_DIGITAL':
        return <Badge variant="default">Podpisana cyfrowo</Badge>;
      case 'SIGNED_MANUAL':
        return <Badge variant="secondary">Podpisana papierowo</Badge>;
      default:
        return <Badge>{status}</Badge>;
    }
  };

  return (
    <div className="fixed inset-y-0 right-0 w-full md:w-[450px] bg-background border-l shadow-lg z-50 overflow-y-auto">
      <div className="sticky top-0 bg-background border-b p-4 flex items-center justify-between">
        <h2 className="text-lg font-semibold">Szczegóły klienta</h2>
        <Button variant="ghost" size="icon" onClick={onClose} data-testid="button-close-panel">
          <X className="h-4 w-4" />
        </Button>
      </div>
      
      <div className="p-4 space-y-6">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 flex-wrap">
              <Badge variant="outline" className="font-mono">{client.acronym}</Badge>
              {!client.isActive && <Badge variant="destructive">Nieaktywny</Badge>}
            </div>
            <div className="flex gap-2">
              {!client.isActive && onRestore && (
                <Button variant="outline" size="sm" onClick={() => onRestore(client.id)} data-testid="button-restore-from-panel">
                  <RotateCcw className="h-4 w-4 mr-2" />
                  Przywróć
                </Button>
              )}
              <Button variant="outline" size="sm" onClick={() => onEdit(client)} data-testid="button-edit-from-panel">
                <Edit className="h-4 w-4 mr-2" />
                Edytuj
              </Button>
            </div>
          </div>
          
          <h3 className="text-xl font-semibold">{client.fullName}</h3>
          
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-muted-foreground">NIP</p>
              <p className="font-mono">{client.nip}</p>
            </div>
            {client.regon && (
              <div>
                <p className="text-muted-foreground">REGON</p>
                <p className="font-mono">{client.regon}</p>
              </div>
            )}
            {client.krs && (
              <div>
                <p className="text-muted-foreground">KRS</p>
                <p className="font-mono">{client.krs}</p>
              </div>
            )}
          </div>
          
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm">
              <MapPin className="h-4 w-4 text-muted-foreground" />
              <span>{client.street}, {client.zipCode} {client.city}</span>
            </div>
            <div className="flex items-center gap-2 text-sm">
              <Mail className="h-4 w-4 text-muted-foreground" />
              <a href={`mailto:${client.email}`} className="text-primary hover:underline">{client.email}</a>
            </div>
            <div className="flex items-center gap-2 text-sm">
              <Phone className="h-4 w-4 text-muted-foreground" />
              <a href={`tel:${client.phone}`} className="text-primary hover:underline">{client.phone}</a>
            </div>
          </div>
          
          {client.notes && (
            <div className="text-sm">
              <p className="text-muted-foreground mb-1">Notatki</p>
              <p>{client.notes}</p>
            </div>
          )}
        </div>
        
        <div className="border-t pt-4">
          <div className="flex items-center justify-between mb-3">
            <h4 className="font-medium flex items-center gap-2">
              <FileText className="h-4 w-4" />
              Historia umów ({clientContracts.length})
            </h4>
          </div>
          
          {contractsLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-16" />
              <Skeleton className="h-16" />
            </div>
          ) : clientContracts.length > 0 ? (
            <div className="space-y-2">
              {clientContracts.map((contract) => (
                <Card 
                  key={contract.id} 
                  className="hover-elevate cursor-pointer"
                  onClick={() => setLocation(`/contracts/${contract.id}`)}
                  data-testid={`contract-history-${contract.id}`}
                >
                  <CardContent className="p-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <p className="font-medium truncate">{contract.templateName}</p>
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                          <Calendar className="h-3 w-3" />
                          {new Date(contract.createdAt).toLocaleDateString('pl-PL')}
                          {contract.contractNumber && (
                            <span className="font-mono">#{contract.contractNumber}</span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {getStatusBadge(contract.status)}
                        <ChevronRight className="h-4 w-4 text-muted-foreground" />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground text-center py-4">
              Brak umów z tym klientem
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export default function ClientsPage() {
  const [searchTerm, setSearchTerm] = useState('');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [showInactive, setShowInactive] = useState(false);
  const { toast } = useToast();

  const { data: clients, isLoading } = useQuery<Client[]>({
    queryKey: ['/api/clients'],
  });

  const form = useForm<InsertClient>({
    resolver: zodResolver(insertClientSchema),
    defaultValues: {
      acronym: '',
      fullName: '',
      nip: '',
      regon: '',
      krs: '',
      street: '',
      zipCode: '',
      city: '',
      postOffice: '',
      email: '',
      phone: '',
      contactPerson: '',
      notes: '',
      isActive: true,
    },
  });

  const createMutation = useMutation({
    mutationFn: (data: InsertClient) => apiRequest('POST', '/api/clients', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/clients'] });
      toast({ title: 'Klient dodany pomyślnie' });
      setIsDialogOpen(false);
      setEditingClient(null);
      form.reset();
    },
    onError: (error: any) => {
      toast({ variant: 'destructive', title: 'Błąd', description: error.message });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: InsertClient }) => 
      apiRequest('PUT', `/api/clients/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/clients'] });
      toast({ title: 'Klient zaktualizowany pomyślnie' });
      setIsDialogOpen(false);
      setEditingClient(null);
      setSelectedClient(null);
      form.reset();
    },
    onError: (error: any) => {
      toast({ variant: 'destructive', title: 'Błąd', description: error.message });
    },
  });

  const archiveMutation = useMutation({
    mutationFn: (id: number) => 
      apiRequest('PUT', `/api/clients/${id}`, { isActive: false }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/clients'] });
      toast({ title: 'Klient zarchiwizowany' });
      setSelectedClient(null);
    },
    onError: (error: any) => {
      toast({ variant: 'destructive', title: 'Błąd', description: error.message });
    },
  });

  const restoreMutation = useMutation({
    mutationFn: (id: number) => 
      apiRequest('PUT', `/api/clients/${id}`, { isActive: true }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/clients'] });
      toast({ title: 'Klient przywrócony do aktywnych' });
      setSelectedClient(null);
    },
    onError: (error: any) => {
      toast({ variant: 'destructive', title: 'Błąd', description: error.message });
    },
  });

  const handleEdit = (client: Client) => {
    setEditingClient(client);
    form.reset({
      acronym: client.acronym,
      fullName: client.fullName,
      nip: client.nip,
      regon: client.regon || '',
      krs: client.krs || '',
      street: client.street,
      zipCode: client.zipCode,
      city: client.city,
      postOffice: client.postOffice,
      email: client.email,
      phone: client.phone,
      contactPerson: client.contactPerson || '',
      notes: client.notes || '',
      isActive: client.isActive,
    });
    setIsDialogOpen(true);
  };

  const handleSubmit = (data: InsertClient) => {
    if (editingClient) {
      updateMutation.mutate({ id: editingClient.id, data });
    } else {
      createMutation.mutate(data);
    }
  };

  const handleDialogClose = (open: boolean) => {
    setIsDialogOpen(open);
    if (!open) {
      setEditingClient(null);
      form.reset();
    }
  };

  const filteredClients = clients
    ?.filter((client) => showInactive || client.isActive)
    ?.filter((client) =>
      client.fullName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      client.acronym.toLowerCase().includes(searchTerm.toLowerCase()) ||
      client.nip.includes(searchTerm)
    );

  return (
    <div className="space-y-6 p-4 md:p-6 pb-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-semibold">Klienci</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Zarządzaj bazą klientów
          </p>
        </div>
        <div className="flex gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" data-testid="button-filter">
                <Filter className="h-4 w-4 mr-2" />
                {showInactive ? 'Wszyscy' : 'Aktywni'}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => setShowInactive(false)} data-testid="filter-active">
                Tylko aktywni
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setShowInactive(true)} data-testid="filter-all">
                Wszyscy klienci
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Dialog open={isDialogOpen} onOpenChange={handleDialogClose}>
            <DialogTrigger asChild>
              <Button data-testid="button-add-client">
                <Plus className="h-4 w-4 mr-2" />
                Dodaj klienta
              </Button>
            </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editingClient ? 'Edytuj klienta' : 'Nowy klient'}</DialogTitle>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="acronym"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Nazwa/Akronim *</FormLabel>
                        <FormControl>
                          <Input {...field} placeholder="ABC" data-testid="input-acronym" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="fullName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Pełna nazwa firmy</FormLabel>
                        <FormControl>
                          <Input {...field} placeholder="ABC Sp. z o.o." data-testid="input-fullname" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="nip"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>NIP</FormLabel>
                        <FormControl>
                          <Input {...field} placeholder="1234567890" data-testid="input-nip" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="phone"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Telefon</FormLabel>
                        <FormControl>
                          <Input {...field} placeholder="+48 123 456 789" data-testid="input-phone" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="email"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Email</FormLabel>
                        <FormControl>
                          <Input {...field} type="email" placeholder="kontakt@abc.pl" data-testid="input-email" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="street"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Adres</FormLabel>
                        <FormControl>
                          <Input {...field} placeholder="ul. Główna 1" data-testid="input-street" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="zipCode"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Kod pocztowy</FormLabel>
                        <FormControl>
                          <Input {...field} placeholder="00-000" data-testid="input-zipcode" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="city"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Poczta</FormLabel>
                        <FormControl>
                          <Input {...field} placeholder="Warszawa" data-testid="input-city" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="postOffice"
                    render={({ field }) => (
                      <FormItem className="hidden">
                        <FormControl>
                          <Input {...field} data-testid="input-postoffice" />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="regon"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>REGON (opcjonalne)</FormLabel>
                        <FormControl>
                          <Input {...field} value={field.value || ''} placeholder="123456789" data-testid="input-regon" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="krs"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>KRS (opcjonalne)</FormLabel>
                        <FormControl>
                          <Input {...field} value={field.value || ''} placeholder="0000123456" data-testid="input-krs" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <FormField
                  control={form.control}
                  name="contactPerson"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Osoba kontaktowa (opcjonalne)</FormLabel>
                      <FormControl>
                        <Input {...field} value={field.value || ''} placeholder="Jan Kowalski - Dyrektor Handlowy" data-testid="input-contact-person" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="notes"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Notatki</FormLabel>
                      <FormControl>
                        <Input {...field} value={field.value || ''} placeholder="Dodatkowe informacje..." data-testid="input-notes" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="flex justify-end gap-2 pt-4">
                  <Button type="button" variant="outline" onClick={() => handleDialogClose(false)} data-testid="button-cancel">
                    Anuluj
                  </Button>
                  <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending} data-testid="button-save-client">
                    {createMutation.isPending || updateMutation.isPending ? 'Zapisywanie...' : 'Zapisz'}
                  </Button>
                </div>
              </form>
            </Form>
          </DialogContent>
          </Dialog>
        </div>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Szukaj klientów..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="pl-9"
          data-testid="input-search"
        />
      </div>

      {isLoading ? (
        <div className="space-y-2">
          {[1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-16" />
          ))}
        </div>
      ) : filteredClients && filteredClients.length > 0 ? (
        <div className="border rounded-lg">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[120px]">Nazwa</TableHead>
                <TableHead>Pełna nazwa</TableHead>
                <TableHead className="hidden md:table-cell">NIP</TableHead>
                <TableHead className="hidden lg:table-cell">Email</TableHead>
                <TableHead className="hidden lg:table-cell">Telefon</TableHead>
                <TableHead className="w-[100px]">Akcje</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredClients.map((client) => (
                <TableRow 
                  key={client.id} 
                  className="cursor-pointer hover:bg-muted/50"
                  onClick={() => setSelectedClient(client)}
                  data-testid={`client-row-${client.id}`}
                >
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="font-mono">{client.acronym}</Badge>
                      {!client.isActive && <Badge variant="destructive" className="text-xs">Nieaktywny</Badge>}
                    </div>
                  </TableCell>
                  <TableCell className="font-medium">{client.fullName}</TableCell>
                  <TableCell className="hidden md:table-cell font-mono text-sm">{client.nip}</TableCell>
                  <TableCell className="hidden lg:table-cell text-sm">{client.email}</TableCell>
                  <TableCell className="hidden lg:table-cell text-sm">{client.phone}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1">
                      <Button 
                        variant="ghost" 
                        size="icon"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedClient(client);
                        }}
                        data-testid={`button-view-${client.id}`}
                      >
                        <Eye className="h-4 w-4" />
                      </Button>
                      <Button 
                        variant="ghost" 
                        size="icon"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleEdit(client);
                        }}
                        data-testid={`button-edit-${client.id}`}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                      {client.isActive ? (
                        <Button 
                          variant="ghost" 
                          size="icon"
                          onClick={(e) => {
                            e.stopPropagation();
                            archiveMutation.mutate(client.id);
                          }}
                          data-testid={`button-archive-${client.id}`}
                        >
                          <Archive className="h-4 w-4" />
                        </Button>
                      ) : (
                        <Button 
                          variant="ghost" 
                          size="icon"
                          onClick={(e) => {
                            e.stopPropagation();
                            restoreMutation.mutate(client.id);
                          }}
                          data-testid={`button-restore-${client.id}`}
                        >
                          <RotateCcw className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Building2 className="h-12 w-12 text-muted-foreground opacity-50 mb-4" />
            <p className="text-muted-foreground mb-4">
              {searchTerm ? 'Nie znaleziono klientów' : 'Brak klientów'}
            </p>
            {!searchTerm && (
              <Button onClick={() => setIsDialogOpen(true)} data-testid="button-add-first-client">
                <Plus className="h-4 w-4 mr-2" />
                Dodaj pierwszego klienta
              </Button>
            )}
          </CardContent>
        </Card>
      )}
      
      {selectedClient && (
        <ClientDetailsPanel
          client={selectedClient}
          onClose={() => setSelectedClient(null)}
          onEdit={handleEdit}
          onRestore={(id) => restoreMutation.mutate(id)}
        />
      )}
    </div>
  );
}
