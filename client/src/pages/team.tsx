import { Card, CardContent } from '@/components/ui/card';
import { Users } from 'lucide-react';

export default function TeamPage() {
  return (
    <div className="space-y-6 p-4 md:p-6 pb-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-semibold">Zespół</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Zarządzanie zespołem i użytkownikami
        </p>
      </div>
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-12">
          <Users className="h-12 w-12 text-muted-foreground opacity-50 mb-4" />
          <p className="text-muted-foreground">Moduł w przygotowaniu</p>
        </CardContent>
      </Card>
    </div>
  );
}
