import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { FileText, Clock, PenTool, Monitor, Send, Hourglass } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useLocation } from 'wouter';

export default function Dashboard() {
  const [, setLocation] = useLocation();

  const { data: stats, isLoading: statsLoading } = useQuery<{
    totalContracts: number;
    totalClients: number;
    draftContracts: number;
    signedDigitalContracts: number;
    signedManualContracts: number;
    signedRemoteContracts: number;
    pendingRemoteContracts: number;
  }>({
    queryKey: ['/api/stats'],
  });

  const { data: recentContracts, isLoading: contractsLoading } = useQuery<any[]>({
    queryKey: ['/api/contracts/recent'],
  });

  const statsCards = [
    {
      title: 'Wszystkie umowy',
      value: stats?.totalContracts || 0,
      icon: FileText,
      color: 'text-primary',
      filter: null,
    },
    {
      title: 'Szkice',
      value: stats?.draftContracts || 0,
      icon: Clock,
      color: 'text-chart-4',
      filter: 'DRAFT',
    },
    {
      title: 'Podpisane ręcznie',
      value: stats?.signedManualContracts || 0,
      icon: PenTool,
      color: 'text-chart-2',
      filter: 'SIGNED_MANUAL',
    },
    {
      title: 'Podpisane cyfrowo',
      value: stats?.signedDigitalContracts || 0,
      icon: Monitor,
      color: 'text-chart-3',
      filter: 'SIGNED_DIGITAL',
    },
    {
      title: 'Podpisane zdalnie',
      value: stats?.signedRemoteContracts || 0,
      icon: Send,
      color: 'text-chart-1',
      filter: 'SIGNED_REMOTE',
    },
    {
      title: 'Oczekujące na podpis',
      value: stats?.pendingRemoteContracts || 0,
      icon: Hourglass,
      color: 'text-chart-5',
      filter: 'PENDING_REMOTE_SIGNATURE',
    },
  ];

  return (
    <div className="space-y-6 p-4 md:p-6 pb-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl md:text-3xl font-semibold">Dashboard</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Przegląd najważniejszych informacji
          </p>
        </div>
        <Button
          onClick={() => setLocation('/contracts/new')}
          data-testid="button-new-contract"
          className="hidden md:flex"
        >
          Nowa umowa
        </Button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        {statsCards.map((stat) => (
          <Card 
            key={stat.title}
            className="cursor-pointer hover-elevate active-elevate-2 transition-all"
            onClick={() => {
              if (stat.filter) {
                setLocation(`/contracts?status=${stat.filter}`);
              } else {
                setLocation('/contracts');
              }
            }}
            data-testid={`stat-card-${stat.filter || 'all'}`}
          >
            <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
              <CardTitle className="text-xs md:text-sm font-medium text-muted-foreground">
                {stat.title}
              </CardTitle>
              <stat.icon className={`h-4 w-4 ${stat.color}`} />
            </CardHeader>
            <CardContent>
              {statsLoading ? (
                <Skeleton className="h-8 w-16" />
              ) : (
                <div className="text-2xl md:text-3xl font-bold">{stat.value}</div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Ostatnie umowy</CardTitle>
        </CardHeader>
        <CardContent>
          {contractsLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          ) : recentContracts && recentContracts.length > 0 ? (
            <div className="space-y-3">
              {recentContracts.map((contract: any) => (
                <div
                  key={contract.id}
                  className="flex items-center justify-between p-3 rounded-lg border hover-elevate active-elevate-2 cursor-pointer"
                  onClick={() => setLocation(`/contracts/${contract.id}`)}
                  data-testid={`contract-${contract.id}`}
                >
                  <div className="flex-1">
                    <div className="font-medium">{contract.clientName}</div>
                    <div className="text-sm text-muted-foreground">
                      {contract.templateName}
                    </div>
                  </div>
                  <Badge
                    variant={
                      contract.status === 'DRAFT' || contract.status === 'PENDING_MANUAL_SIGNATURE' || contract.status === 'PENDING_REMOTE_SIGNATURE'
                        ? 'outline'
                        : contract.status === 'SIGNED_MANUAL'
                        ? 'secondary'
                        : 'default'
                    }
                    className={contract.status === 'SIGNED_REMOTE' ? 'bg-green-600' : ''}
                  >
                    {contract.status === 'DRAFT'
                      ? 'Szkic'
                      : contract.status === 'PENDING_MANUAL_SIGNATURE'
                      ? 'Gotowa do podpisu'
                      : contract.status === 'PENDING_REMOTE_SIGNATURE'
                      ? 'Oczekuje na podpis'
                      : contract.status === 'SIGNED_DIGITAL'
                      ? 'Podpisana cyfrowo'
                      : contract.status === 'SIGNED_REMOTE'
                      ? 'Podpisana zdalnie'
                      : contract.status === 'SIGNED_MANUAL'
                      ? 'Podpisana papierowo'
                      : 'Nieznany status'}
                  </Badge>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              <FileText className="h-12 w-12 mx-auto mb-2 opacity-50" />
              <p>Brak umów</p>
              <Button
                variant="outline"
                size="sm"
                className="mt-4"
                onClick={() => setLocation('/contracts/new')}
                data-testid="button-create-first-contract"
              >
                Utwórz pierwszą umowę
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
