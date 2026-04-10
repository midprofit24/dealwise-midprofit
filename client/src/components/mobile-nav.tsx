import { Home, FileText, Users, Settings, UserCircle } from 'lucide-react';
import { useLocation } from 'wouter';
import { cn } from '@/lib/utils';

export function MobileNav() {
  const [location, setLocation] = useLocation();

  const items = [
    { title: 'Dashboard', url: '/', icon: Home },
    { title: 'Umowy', url: '/contracts', icon: FileText },
    { title: 'Klienci', url: '/clients', icon: Users },
    { title: 'Profil', url: '/profile', icon: UserCircle },
  ];

  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 bg-card border-t border-border h-16 flex items-center justify-around px-2 md:hidden">
      {items.map((item) => {
        const isActive = location === item.url;
        return (
          <button
            key={item.title}
            onClick={() => setLocation(item.url)}
            className={cn(
              'flex flex-col items-center justify-center gap-1 flex-1 h-full rounded-lg transition-colors hover-elevate active-elevate-2',
              isActive && 'text-primary'
            )}
            data-testid={`nav-${item.title.toLowerCase()}`}
          >
            <item.icon className={cn('h-5 w-5', isActive && 'fill-current')} />
            <span className="text-xs font-medium">{item.title}</span>
          </button>
        );
      })}
    </div>
  );
}
