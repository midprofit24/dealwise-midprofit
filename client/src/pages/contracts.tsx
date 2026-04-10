import { useState, useMemo, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plus, FileText, User, Calendar, Search, Hash, ArrowUpDown } from 'lucide-react';
import { useLocation, useSearch } from 'wouter';
import type { Contract } from '@shared/schema';

type SortField = 'date' | 'client' | 'number';
type SortDirection = 'asc' | 'desc';

export default function ContractsPage() {
  const [, setLocation] = useLocation();
  const searchString = useSearch();
  const urlParams = new URLSearchParams(searchString);
  const initialStatus = urlParams.get('status') || 'all';
  
  const [statusFilter, setStatusFilter] = useState<string>(initialStatus);
  
  // Update filter when URL changes
  useEffect(() => {
    const params = new URLSearchParams(searchString);
    const status = params.get('status');
    setStatusFilter(status || 'all');
  }, [searchString]);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortField, setSortField] = useState<SortField>('date');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');

  const { data: contracts, isLoading } = useQuery<any[]>({
    queryKey: ['/api/contracts'],
    refetchOnWindowFocus: true,
    refetchInterval: 30000, // Auto-refresh every 30 seconds for pending remote signatures
  });

  const filteredAndSortedContracts = useMemo(() => {
    if (!contracts) return [];
    
    let filtered = contracts.filter((contract) => {
      const matchesStatus = statusFilter === 'all' || contract.status === statusFilter;
      
      if (!searchQuery.trim()) return matchesStatus;
      
      const query = searchQuery.toLowerCase();
      const matchesSearch = 
        contract.clientName?.toLowerCase().includes(query) ||
        contract.contractNumber?.toLowerCase().includes(query) ||
        contract.templateName?.toLowerCase().includes(query) ||
        String(contract.id).includes(query);
      
      return matchesStatus && matchesSearch;
    });
    
    filtered.sort((a, b) => {
      let comparison = 0;
      switch (sortField) {
        case 'date':
          comparison = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
          break;
        case 'client':
          comparison = (a.clientName || '').localeCompare(b.clientName || '');
          break;
        case 'number':
          comparison = (a.contractNumber || '').localeCompare(b.contractNumber || '');
          break;
      }
      return sortDirection === 'asc' ? comparison : -comparison;
    });
    
    return filtered;
  }, [contracts, statusFilter, searchQuery, sortField, sortDirection]);

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('desc');
    }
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

  return (
    <div className="space-y-6 p-4 md:p-6 pb-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-semibold">Umowy</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Zarządzaj umowami i kontraktami
          </p>
        </div>
        <Button onClick={() => setLocation('/contracts/new')} data-testid="button-new-contract">
          <Plus className="h-4 w-4 mr-2" />
          Nowa umowa
        </Button>
      </div>

      <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Szukaj po kliencie, numerze umowy..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
            data-testid="input-search-contracts"
          />
        </div>
        
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-full md:w-[220px]" data-testid="select-status-filter">
            <SelectValue placeholder="Filtruj po statusie" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Wszystkie</SelectItem>
            <SelectItem value="DRAFT">Szkice</SelectItem>
            <SelectItem value="PENDING_MANUAL_SIGNATURE">Gotowe do podpisu papierowego</SelectItem>
            <SelectItem value="PENDING_REMOTE_SIGNATURE">Oczekujące na podpis zdalny</SelectItem>
            <SelectItem value="SIGNED_DIGITAL">Podpisane cyfrowo</SelectItem>
            <SelectItem value="SIGNED_MANUAL">Podpisane papierowo</SelectItem>
            <SelectItem value="SIGNED_REMOTE">Podpisane zdalnie</SelectItem>
          </SelectContent>
        </Select>
        
        <Select value={`${sortField}-${sortDirection}`} onValueChange={(val) => {
          const [field, dir] = val.split('-') as [SortField, SortDirection];
          setSortField(field);
          setSortDirection(dir);
        }}>
          <SelectTrigger className="w-full md:w-[200px]" data-testid="select-sort">
            <ArrowUpDown className="h-4 w-4 mr-2" />
            <SelectValue placeholder="Sortuj" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="date-desc">Data (najnowsze)</SelectItem>
            <SelectItem value="date-asc">Data (najstarsze)</SelectItem>
            <SelectItem value="client-asc">Klient (A-Z)</SelectItem>
            <SelectItem value="client-desc">Klient (Z-A)</SelectItem>
            <SelectItem value="number-asc">Numer (rosnąco)</SelectItem>
            <SelectItem value="number-desc">Numer (malejąco)</SelectItem>
          </SelectContent>
        </Select>
      </div>
      
      {searchQuery && (
        <p className="text-sm text-muted-foreground">
          Znaleziono: {filteredAndSortedContracts.length} umów
        </p>
      )}

      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      ) : filteredAndSortedContracts && filteredAndSortedContracts.length > 0 ? (
        <div className="space-y-4">
          {filteredAndSortedContracts.map((contract: any) => (
            <Card
              key={contract.id}
              className="hover-elevate active-elevate-2 cursor-pointer"
              onClick={() => setLocation(`/contracts/${contract.id}`)}
              data-testid={`contract-card-${contract.id}`}
            >
              <CardContent className="p-4 md:p-6">
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                  <div className="flex-1 space-y-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      {getStatusBadge(contract.status)}
                      {contract.contractNumber ? (
                        <span className="text-sm font-mono text-muted-foreground flex items-center gap-1">
                          <Hash className="h-3 w-3" />
                          {contract.contractNumber}
                        </span>
                      ) : (
                        <span className="text-sm text-muted-foreground">
                          ID: {contract.id}
                        </span>
                      )}
                    </div>
                    <h3 className="font-semibold">{contract.templateName}</h3>
                    <div className="flex flex-col gap-1 text-sm text-muted-foreground">
                      <div className="flex items-center gap-2">
                        <User className="h-4 w-4" />
                        <span>{contract.clientName}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Calendar className="h-4 w-4" />
                        <span>{new Date(contract.createdAt).toLocaleDateString('pl-PL')}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    {contract.status === 'DRAFT' && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          setLocation(`/contracts/${contract.id}/sign`);
                        }}
                        data-testid={`button-sign-${contract.id}`}
                      >
                        Podpisz
                      </Button>
                    )}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        setLocation(`/contracts/${contract.id}`);
                      }}
                      data-testid={`button-view-${contract.id}`}
                    >
                      Zobacz
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <FileText className="h-12 w-12 text-muted-foreground opacity-50 mb-4" />
            <p className="text-muted-foreground mb-4">
              {statusFilter === 'all' ? 'Brak umów' : 'Brak umów z wybranym statusem'}
            </p>
            {statusFilter === 'all' && (
              <Button onClick={() => setLocation('/contracts/new')} data-testid="button-add-first-contract">
                <Plus className="h-4 w-4 mr-2" />
                Utwórz pierwszą umowę
              </Button>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
