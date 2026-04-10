import { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { useAuth } from '@/lib/auth';
import { Redirect } from 'wouter';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Shield, Plus, Pencil, Trash2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { queryClient, apiRequest } from '@/lib/queryClient';
import type { Role, ModulePermission } from '@shared/schema';

const createRoleSchema = z.object({
  name: z.string().min(1, 'Nazwa jest wymagana'),
  displayName: z.string().min(1, 'Wyświetlana nazwa jest wymagana'),
});

type CreateRoleForm = z.infer<typeof createRoleSchema>;

const MODULES = [
  { id: 'contracts', name: 'Umowy' },
  { id: 'clients', name: 'Klienci' },
  { id: 'templates', name: 'Szablony' },
  { id: 'users', name: 'Użytkownicy' },
];

const ACTIONS = [
  { id: 'viewOwn', name: 'Widzi swoje' },
  { id: 'viewAll', name: 'Widzi wszystkie' },
  { id: 'canCreate', name: 'Dodaje' },
  { id: 'editOwn', name: 'Edytuje swoje' },
  { id: 'editAll', name: 'Edytuje wszystkie' },
  { id: 'deleteOwn', name: 'Usuwa swoje' },
  { id: 'deleteAll', name: 'Usuwa wszystkie' },
];

interface RoleWithPermissions extends Role {
  permissions?: ModulePermission[];
}

function RolesPageContent() {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<RoleWithPermissions | null>(null);
  const [selectedRoleId, setSelectedRoleId] = useState<number | null>(null);
  const { toast } = useToast();

  const { data: roles = [], isLoading: rolesLoading } = useQuery<Role[]>({
    queryKey: ['/api/roles'],
  });

  const { data: permissions = [] } = useQuery<ModulePermission[]>({
    queryKey: ['/api/roles', selectedRoleId, 'permissions'],
    enabled: selectedRoleId !== null,
  });

  const form = useForm<CreateRoleForm>({
    resolver: zodResolver(createRoleSchema),
    defaultValues: {
      name: '',
      displayName: '',
    },
  });

  const createRoleMutation = useMutation({
    mutationFn: async (data: CreateRoleForm) => {
      return await apiRequest('POST', '/api/roles', data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/roles'] });
      toast({ title: 'Rola utworzona pomyślnie' });
      setIsDialogOpen(false);
      form.reset();
    },
    onError: (error: Error) => {
      toast({ variant: 'destructive', title: 'Błąd', description: error.message });
    },
  });

  const updateRoleMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<CreateRoleForm> }) => {
      return await apiRequest('PUT', `/api/roles/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/roles'] });
      toast({ title: 'Rola zaktualizowana pomyślnie' });
      setEditingRole(null);
      form.reset();
    },
    onError: (error: Error) => {
      toast({ variant: 'destructive', title: 'Błąd', description: error.message });
    },
  });

  const deleteRoleMutation = useMutation({
    mutationFn: async (id: number) => {
      return await apiRequest('DELETE', `/api/roles/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/roles'] });
      toast({ title: 'Rola usunięta pomyślnie' });
    },
    onError: (error: Error) => {
      toast({ variant: 'destructive', title: 'Błąd', description: error.message });
    },
  });

  const savePermissionsMutation = useMutation({
    mutationFn: async ({ roleId, permissions }: { roleId: number; permissions: any[] }) => {
      return await apiRequest('POST', `/api/roles/${roleId}/permissions`, { permissions });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/roles'] });
      toast({ title: 'Uprawnienia zapisane pomyślnie' });
    },
    onError: (error: Error) => {
      toast({ variant: 'destructive', title: 'Błąd', description: error.message });
    },
  });

  const handleSubmit = (data: CreateRoleForm) => {
    if (editingRole) {
      updateRoleMutation.mutate({ id: editingRole.id, data });
    } else {
      createRoleMutation.mutate(data);
    }
  };

  const handleEdit = (role: Role) => {
    setEditingRole(role);
    form.setValue('name', role.name);
    form.setValue('displayName', role.displayName);
    setIsDialogOpen(true);
  };

  const handleDelete = (role: Role) => {
    if (window.confirm(`Czy na pewno chcesz usunąć rolę "${role.displayName}"?`)) {
      deleteRoleMutation.mutate(role.id);
    }
  };

  const handlePermissionChange = (roleId: number, module: string, action: string, value: boolean) => {
    const currentPerms = permissions.find(p => p.module === module) || {
      module,
      viewOwn: false,
      viewAll: false,
      canCreate: false,
      editOwn: false,
      editAll: false,
      deleteOwn: false,
      deleteAll: false,
    };

    const updatedPerm = { ...currentPerms, [action]: value };
    
    const newPermissions = MODULES.map(m => {
      if (m.id === module) {
        return updatedPerm;
      }
      return permissions.find(p => p.module === m.id) || {
        module: m.id,
        viewOwn: false,
        viewAll: false,
        canCreate: false,
        editOwn: false,
        editAll: false,
        deleteOwn: false,
        deleteAll: false,
      };
    });

    savePermissionsMutation.mutate({ roleId, permissions: newPermissions });
  };

  if (rolesLoading) {
    return (
      <div className="p-4 md:p-6 space-y-6">
        <Skeleton className="h-8 w-64" />
        <div className="grid gap-4">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 space-y-6 pb-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Shield className="h-8 w-8" />
          <h1 className="text-2xl md:text-3xl font-semibold">Role</h1>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={(open) => {
          setIsDialogOpen(open);
          if (!open) {
            setEditingRole(null);
            form.reset();
          }
        }}>
          <DialogTrigger asChild>
            <Button data-testid="button-add-role">
              <Plus className="h-4 w-4 mr-2" />
              Dodaj rolę
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[400px]">
            <DialogHeader>
              <DialogTitle>{editingRole ? 'Edytuj rolę' : 'Nowa rola'}</DialogTitle>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Nazwa (systemowa)</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="np. sales_manager"
                          data-testid="input-role-name"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="displayName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Wyświetlana nazwa</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="np. Kierownik sprzedaży"
                          data-testid="input-role-display-name"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="flex justify-end gap-2 pt-4">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setIsDialogOpen(false);
                      setEditingRole(null);
                      form.reset();
                    }}
                  >
                    Anuluj
                  </Button>
                  <Button
                    type="submit"
                    disabled={createRoleMutation.isPending || updateRoleMutation.isPending}
                    data-testid="button-submit-role"
                  >
                    {createRoleMutation.isPending || updateRoleMutation.isPending ? 'Zapisuję...' : (editingRole ? 'Zapisz' : 'Utwórz')}
                  </Button>
                </div>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid gap-4">
        {roles.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <Shield className="h-12 w-12 text-muted-foreground opacity-50 mb-4" />
              <p className="text-muted-foreground">Brak ról</p>
            </CardContent>
          </Card>
        ) : (
          roles.map((role) => (
            <Card key={role.id} data-testid={`card-role-${role.id}`}>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle className="text-lg flex items-center gap-2" data-testid={`text-role-name-${role.id}`}>
                      {role.displayName}
                      {role.isSystem && (
                        <Badge variant="secondary" className="text-xs">Systemowa</Badge>
                      )}
                    </CardTitle>
                    <p className="text-sm text-muted-foreground mt-1">
                      {role.name}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    {!role.isSystem && (
                      <>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => handleEdit(role)}
                          data-testid={`button-edit-role-${role.id}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => handleDelete(role)}
                          data-testid={`button-delete-role-${role.id}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </>
                    )}
                    <Button
                      variant={selectedRoleId === role.id ? 'default' : 'outline'}
                      onClick={() => setSelectedRoleId(selectedRoleId === role.id ? null : role.id)}
                      data-testid={`button-permissions-${role.id}`}
                    >
                      Uprawnienia
                    </Button>
                  </div>
                </div>
              </CardHeader>
              
              {selectedRoleId === role.id && (
                <CardContent>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b">
                          <th className="text-left py-2 px-2">Moduł</th>
                          {ACTIONS.map(action => (
                            <th key={action.id} className="text-center py-2 px-1 text-xs">
                              {action.name}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {MODULES.map(module => {
                          const perm = permissions.find(p => p.module === module.id);
                          return (
                            <tr key={module.id} className="border-b">
                              <td className="py-2 px-2 font-medium">{module.name}</td>
                              {ACTIONS.map(action => (
                                <td key={action.id} className="text-center py-2 px-1">
                                  <Checkbox
                                    checked={perm?.[action.id as keyof ModulePermission] as boolean || false}
                                    onCheckedChange={(checked) => 
                                      handlePermissionChange(role.id, module.id, action.id, checked as boolean)
                                    }
                                    disabled={role.isSystem && role.name === 'Admin'}
                                    data-testid={`checkbox-${module.id}-${action.id}`}
                                  />
                                </td>
                              ))}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              )}
            </Card>
          ))
        )}
      </div>
    </div>
  );
}

export default function RolesPage() {
  const { user } = useAuth();

  if (!user || user.role?.name !== 'Admin') {
    return <Redirect to="/" />;
  }

  return <RolesPageContent />;
}
