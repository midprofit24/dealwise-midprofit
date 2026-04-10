import { useState, useEffect } from 'react';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { UserPlus, Users as UsersIcon, MoreVertical, Edit, Trash2, Mail, ShieldX } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { queryClient, apiRequest } from '@/lib/queryClient';

const createUserSchema = z.object({
  email: z.string().email('Nieprawidłowy adres email'),
  password: z.string().min(6, 'Hasło musi mieć minimum 6 znaków'),
  firstName: z.string().min(1, 'Imię jest wymagane'),
  lastName: z.string().min(1, 'Nazwisko jest wymagane'),
  roleId: z.number({ required_error: 'Rola jest wymagana' }),
  userSmtpConfig: z.object({
    host: z.string().optional(),
    port: z.coerce.number().optional(),
    user: z.string().optional(),
    password: z.string().optional(),
    bccEmail: z.string().optional(),
    sendCopyToUser: z.boolean().optional(),
  }).optional(),
}).superRefine((data, ctx) => {
  const smtp = data.userSmtpConfig;
  if (!smtp) return;
  
  const { host, port, user, password } = smtp;
  const hasAny = host || port || user || password;
  const hasAll = host && port && user && password;
  
  if (hasAny && !hasAll) {
    if (!host) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Host SMTP jest wymagany',
        path: ['userSmtpConfig', 'host'],
      });
    }
    if (!port) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Port jest wymagany',
        path: ['userSmtpConfig', 'port'],
      });
    }
    if (!user) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Użytkownik jest wymagany',
        path: ['userSmtpConfig', 'user'],
      });
    }
    if (!password) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Hasło SMTP jest wymagane',
        path: ['userSmtpConfig', 'password'],
      });
    }
  }
  
  if (smtp.sendCopyToUser && !smtp.bccEmail) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Podaj adres email na który wysyłać kopię',
      path: ['userSmtpConfig', 'bccEmail'],
    });
  }
});

type CreateUserForm = z.infer<typeof createUserSchema>;

const editUserSchema = z.object({
  email: z.string().email('Nieprawidłowy adres email'),
  password: z.string().min(6, 'Hasło musi mieć minimum 6 znaków').optional().or(z.literal('')),
  firstName: z.string().min(1, 'Imię jest wymagane'),
  lastName: z.string().min(1, 'Nazwisko jest wymagane'),
  roleId: z.number({ required_error: 'Rola jest wymagana' }),
  isActive: z.boolean(),
  userSmtpConfig: z.object({
    host: z.string().optional(),
    port: z.coerce.number().optional(),
    user: z.string().optional(),
    password: z.string().optional(),
    bccEmail: z.string().optional(),
    sendCopyToUser: z.boolean().optional(),
  }).optional(),
}).superRefine((data, ctx) => {
  const smtp = data.userSmtpConfig;
  if (!smtp) return;
  
  const { host, port, user, password } = smtp;
  const hasAny = host || port || user || password;
  const hasAll = host && port && user && password;
  
  if (hasAny && !hasAll) {
    if (!host) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Host SMTP jest wymagany',
        path: ['userSmtpConfig', 'host'],
      });
    }
    if (!port) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Port jest wymagany',
        path: ['userSmtpConfig', 'port'],
      });
    }
    if (!user) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Użytkownik jest wymagany',
        path: ['userSmtpConfig', 'user'],
      });
    }
    if (!password) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Hasło SMTP jest wymagane',
        path: ['userSmtpConfig', 'password'],
      });
    }
  }
  
  if (smtp.sendCopyToUser && !smtp.bccEmail) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Podaj adres email na który wysyłać kopię',
      path: ['userSmtpConfig', 'bccEmail'],
    });
  }
});

type EditUserForm = z.infer<typeof editUserSchema>;

interface UserData {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
  roleId: number;
  isActive: boolean;
  role?: { id: number; name: string };
  userSmtpConfig?: {
    host?: string;
    port?: number;
    user?: string;
    password?: string;
    bccEmail?: string;
    sendCopyToUser?: boolean;
  } | null;
}

function UsersPageContent() {
  const { user } = useAuth();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [userToEdit, setUserToEdit] = useState<UserData | null>(null);
  const [userToDelete, setUserToDelete] = useState<UserData | null>(null);
  const [showSmtpConfig, setShowSmtpConfig] = useState(false);
  const [showEditSmtpConfig, setShowEditSmtpConfig] = useState(false);
  const { toast } = useToast();

  const { data: users = [], isLoading: usersLoading } = useQuery<UserData[]>({
    queryKey: ['/api/users'],
  });

  const { data: allRoles = [], isLoading: rolesLoading } = useQuery<any[]>({
    queryKey: ['/api/roles'],
  });

  const roles = allRoles.filter(role => {
    if (user?.role?.name === 'Manager') {
      return role.name !== 'Admin';
    }
    return true;
  });

  const form = useForm<CreateUserForm>({
    resolver: zodResolver(createUserSchema),
    defaultValues: {
      email: '',
      password: '',
      firstName: '',
      lastName: '',
      userSmtpConfig: undefined,
    },
    shouldUnregister: true,
  });

  const editForm = useForm<EditUserForm>({
    resolver: zodResolver(editUserSchema),
    defaultValues: {
      email: '',
      password: '',
      firstName: '',
      lastName: '',
      isActive: true,
      userSmtpConfig: undefined,
    },
    shouldUnregister: true,
  });

  useEffect(() => {
    if (userToEdit && isEditDialogOpen) {
      const hasSmtp = userToEdit.userSmtpConfig && userToEdit.userSmtpConfig.host;
      setShowEditSmtpConfig(!!hasSmtp);
      
      editForm.reset({
        email: userToEdit.email,
        password: '',
        firstName: userToEdit.firstName,
        lastName: userToEdit.lastName,
        roleId: userToEdit.roleId || userToEdit.role?.id,
        isActive: userToEdit.isActive ?? true,
        userSmtpConfig: hasSmtp ? {
          host: userToEdit.userSmtpConfig?.host || '',
          port: userToEdit.userSmtpConfig?.port || 587,
          user: userToEdit.userSmtpConfig?.user || '',
          password: userToEdit.userSmtpConfig?.password || '',
          bccEmail: userToEdit.userSmtpConfig?.bccEmail || '',
          sendCopyToUser: userToEdit.userSmtpConfig?.sendCopyToUser || false,
        } : undefined,
      });
    }
  }, [userToEdit, isEditDialogOpen, editForm]);

  const createUserMutation = useMutation({
    mutationFn: async (data: CreateUserForm) => {
      const payload: any = {
        email: data.email,
        password: data.password,
        firstName: data.firstName,
        lastName: data.lastName,
        roleId: data.roleId,
      };
      
      if (showSmtpConfig && data.userSmtpConfig) {
        const smtp = data.userSmtpConfig;
        if (smtp.host && smtp.port && smtp.user && smtp.password) {
          payload.userSmtpConfig = smtp;
        }
      }
      
      return await apiRequest('POST', '/api/users', payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/users'] });
      toast({ title: 'Użytkownik utworzony pomyślnie' });
      setIsDialogOpen(false);
      setShowSmtpConfig(false);
      form.reset();
    },
    onError: (error: Error) => {
      toast({ variant: 'destructive', title: 'Błąd', description: error.message });
    },
  });

  const updateUserMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: EditUserForm }) => {
      const payload: any = {
        email: data.email,
        firstName: data.firstName,
        lastName: data.lastName,
        roleId: data.roleId,
        isActive: data.isActive,
      };
      
      if (data.password && data.password.length >= 6) {
        payload.password = data.password;
      }
      
      if (showEditSmtpConfig && data.userSmtpConfig) {
        const smtp = data.userSmtpConfig;
        if (smtp.host && smtp.port && smtp.user && smtp.password) {
          payload.userSmtpConfig = smtp;
        }
      } else if (showEditSmtpConfig === false && userToEdit?.userSmtpConfig?.host) {
        payload.userSmtpConfig = null;
      }
      
      return await apiRequest('PUT', `/api/users/${id}`, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/users'] });
      toast({ title: 'Użytkownik zaktualizowany pomyślnie' });
      setIsEditDialogOpen(false);
      setUserToEdit(null);
      setShowEditSmtpConfig(false);
      editForm.reset();
    },
    onError: (error: Error) => {
      toast({ variant: 'destructive', title: 'Błąd', description: error.message });
    },
  });

  const deleteUserMutation = useMutation({
    mutationFn: async (id: number) => {
      return await apiRequest('DELETE', `/api/users/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/users'] });
      toast({ title: 'Użytkownik usunięty' });
      setUserToDelete(null);
    },
    onError: (error: Error) => {
      toast({ variant: 'destructive', title: 'Błąd', description: error.message });
    },
  });

  const handleSubmit = (data: CreateUserForm) => {
    createUserMutation.mutate(data);
  };

  const handleEditSubmit = (data: EditUserForm) => {
    if (userToEdit) {
      updateUserMutation.mutate({ id: userToEdit.id, data });
    }
  };

  const handleEdit = (targetUser: UserData) => {
    setUserToEdit(targetUser);
    setIsEditDialogOpen(true);
  };

  const handleDelete = () => {
    if (userToDelete) {
      deleteUserMutation.mutate(userToDelete.id);
    }
  };

  if (usersLoading || rolesLoading) {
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
          <UsersIcon className="h-8 w-8" />
          <h1 className="text-2xl md:text-3xl font-semibold">Użytkownicy</h1>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button data-testid="button-add-user">
              <UserPlus className="h-4 w-4 mr-2" />
              Dodaj użytkownika
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[500px] max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Nowy użytkownik</DialogTitle>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email</FormLabel>
                      <FormControl>
                        <Input
                          type="email"
                          placeholder="user@example.com"
                          data-testid="input-email"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Hasło</FormLabel>
                      <FormControl>
                        <Input
                          type="password"
                          placeholder="••••••••"
                          data-testid="input-password"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="grid grid-cols-2 gap-3">
                  <FormField
                    control={form.control}
                    name="firstName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Imię</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="Jan"
                            data-testid="input-firstname"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="lastName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Nazwisko</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="Kowalski"
                            data-testid="input-lastname"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <FormField
                  control={form.control}
                  name="roleId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Rola</FormLabel>
                      <Select
                        onValueChange={(value) => field.onChange(parseInt(value))}
                        value={field.value?.toString()}
                      >
                        <FormControl>
                          <SelectTrigger data-testid="select-role">
                            <SelectValue placeholder="Wybierz rolę" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {roles.map((role) => (
                            <SelectItem key={role.id} value={role.id.toString()} data-testid={`option-role-${role.name.toLowerCase()}`}>
                              {role.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="pt-2 border-t">
                  <div className="flex items-center gap-2 mb-3">
                    <input
                      type="checkbox"
                      id="smtp-toggle"
                      checked={showSmtpConfig}
                      onChange={(e) => setShowSmtpConfig(e.target.checked)}
                      className="h-4 w-4 rounded border-input"
                      data-testid="checkbox-smtp-toggle"
                    />
                    <Label htmlFor="smtp-toggle" className="cursor-pointer flex items-center gap-2">
                      <Mail className="h-4 w-4" />
                      Konfiguracja SMTP
                    </Label>
                  </div>
                  {showSmtpConfig && (
                    <div className="space-y-3 pl-2 border-l-2 border-muted">
                      <p className="text-sm text-muted-foreground">
                        Skonfiguruj serwer email dla tego użytkownika
                      </p>
                      <FormField
                        control={form.control}
                        name="userSmtpConfig.host"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Host SMTP</FormLabel>
                            <FormControl>
                              <Input
                                placeholder="smtp.gmail.com"
                                data-testid="input-smtp-host"
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="userSmtpConfig.port"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Port</FormLabel>
                            <FormControl>
                              <Input
                                type="number"
                                placeholder="587"
                                data-testid="input-smtp-port"
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="userSmtpConfig.user"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Użytkownik</FormLabel>
                            <FormControl>
                              <Input
                                placeholder="user@example.com"
                                data-testid="input-smtp-user"
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="userSmtpConfig.password"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Hasło SMTP</FormLabel>
                            <FormControl>
                              <Input
                                type="password"
                                placeholder="••••••••"
                                data-testid="input-smtp-password"
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <div className="border-t pt-4 mt-4">
                        <FormField
                          control={form.control}
                          name="userSmtpConfig.sendCopyToUser"
                          render={({ field }) => (
                            <FormItem className="flex items-center gap-3">
                              <FormControl>
                                <input
                                  type="checkbox"
                                  id="sendCopyToUser"
                                  checked={field.value || false}
                                  onChange={field.onChange}
                                  className="h-4 w-4 rounded border-input"
                                  data-testid="checkbox-send-copy-to-user"
                                />
                              </FormControl>
                              <div className="space-y-0.5">
                                <FormLabel htmlFor="sendCopyToUser" className="cursor-pointer">
                                  Wysyłaj do mnie kopię wiadomości
                                </FormLabel>
                                <p className="text-xs text-muted-foreground">
                                  Otrzymasz kopię każdego wysłanego emaila
                                </p>
                              </div>
                            </FormItem>
                          )}
                        />
                        
                        {form.watch('userSmtpConfig.sendCopyToUser') && (
                          <FormField
                            control={form.control}
                            name="userSmtpConfig.bccEmail"
                            render={({ field }) => (
                              <FormItem className="mt-3">
                                <FormLabel>Adres email dla kopii</FormLabel>
                                <FormControl>
                                  <Input
                                    type="email"
                                    placeholder="twoj@email.com"
                                    data-testid="input-bcc-email"
                                    {...field}
                                  />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex justify-end gap-2 pt-4">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setIsDialogOpen(false)}
                    data-testid="button-cancel"
                  >
                    Anuluj
                  </Button>
                  <Button
                    type="submit"
                    disabled={createUserMutation.isPending}
                    data-testid="button-submit-user"
                  >
                    {createUserMutation.isPending ? 'Tworzę...' : 'Utwórz'}
                  </Button>
                </div>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid gap-4">
        {users.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <UsersIcon className="h-12 w-12 text-muted-foreground opacity-50 mb-4" />
              <p className="text-muted-foreground">Brak użytkowników</p>
            </CardContent>
          </Card>
        ) : (
          users.map((targetUser) => (
            <Card key={targetUser.id} data-testid={`card-user-${targetUser.id}`}>
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <CardTitle className="text-lg truncate" data-testid={`text-fullname-${targetUser.id}`}>
                        {targetUser.firstName} {targetUser.lastName}
                      </CardTitle>
                      {targetUser.isActive === false && (
                        <Badge variant="secondary" className="shrink-0">
                          <ShieldX className="h-3 w-3 mr-1" />
                          Nieaktywny
                        </Badge>
                      )}
                      {targetUser.userSmtpConfig?.host && (
                        <Badge variant="outline" className="shrink-0">
                          <Mail className="h-3 w-3 mr-1" />
                          SMTP
                        </Badge>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground mt-1 truncate" data-testid={`text-email-${targetUser.id}`}>
                      {targetUser.email}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge variant="outline" data-testid={`badge-role-${targetUser.id}`}>
                      {targetUser.role?.name || 'Brak roli'}
                    </Badge>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" data-testid={`button-user-menu-${targetUser.id}`}>
                          <MoreVertical className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => handleEdit(targetUser)} data-testid={`button-edit-user-${targetUser.id}`}>
                          <Edit className="h-4 w-4 mr-2" />
                          Edytuj
                        </DropdownMenuItem>
                        {targetUser.id !== user?.id && (
                          <>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem 
                              onClick={() => setUserToDelete(targetUser)} 
                              className="text-destructive focus:text-destructive"
                              data-testid={`button-delete-user-${targetUser.id}`}
                            >
                              <Trash2 className="h-4 w-4 mr-2" />
                              Usuń
                            </DropdownMenuItem>
                          </>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
              </CardHeader>
            </Card>
          ))
        )}
      </div>

      <Dialog open={isEditDialogOpen} onOpenChange={(open) => {
        setIsEditDialogOpen(open);
        if (!open) {
          setUserToEdit(null);
          setShowEditSmtpConfig(false);
        }
      }}>
        <DialogContent className="sm:max-w-[500px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edytuj użytkownika</DialogTitle>
          </DialogHeader>
          <Form {...editForm}>
            <form onSubmit={editForm.handleSubmit(handleEditSubmit)} className="space-y-4">
              <FormField
                control={editForm.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email</FormLabel>
                    <FormControl>
                      <Input
                        type="email"
                        placeholder="user@example.com"
                        data-testid="input-edit-email"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={editForm.control}
                name="password"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Nowe hasło (opcjonalnie)</FormLabel>
                    <FormControl>
                      <Input
                        type="password"
                        placeholder="Zostaw puste aby nie zmieniać"
                        data-testid="input-edit-password"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="grid grid-cols-2 gap-3">
                <FormField
                  control={editForm.control}
                  name="firstName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Imię</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="Jan"
                          data-testid="input-edit-firstname"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={editForm.control}
                  name="lastName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Nazwisko</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="Kowalski"
                          data-testid="input-edit-lastname"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <FormField
                control={editForm.control}
                name="roleId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Rola</FormLabel>
                    <Select
                      onValueChange={(value) => field.onChange(parseInt(value))}
                      value={field.value?.toString() || ''}
                    >
                      <FormControl>
                        <SelectTrigger data-testid="select-edit-role">
                          <SelectValue placeholder="Wybierz rolę" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {roles.map((role) => (
                          <SelectItem key={role.id} value={role.id.toString()} data-testid={`option-edit-role-${role.name.toLowerCase()}`}>
                            {role.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={editForm.control}
                name="isActive"
                render={({ field }) => (
                  <FormItem className="flex items-center justify-between rounded-lg border p-3">
                    <div className="space-y-0.5">
                      <FormLabel className="text-base">Konto aktywne</FormLabel>
                      <p className="text-sm text-muted-foreground">
                        Użytkownik może się logować
                      </p>
                    </div>
                    <FormControl>
                      <input
                        type="checkbox"
                        checked={field.value}
                        onChange={field.onChange}
                        className="h-4 w-4 rounded border-input"
                        data-testid="checkbox-edit-active"
                      />
                    </FormControl>
                  </FormItem>
                )}
              />

              <div className="pt-2 border-t">
                <div className="flex items-center gap-2 mb-3">
                  <input
                    type="checkbox"
                    id="edit-smtp-toggle"
                    checked={showEditSmtpConfig}
                    onChange={(e) => setShowEditSmtpConfig(e.target.checked)}
                    className="h-4 w-4 rounded border-input"
                    data-testid="checkbox-edit-smtp-toggle"
                  />
                  <Label htmlFor="edit-smtp-toggle" className="cursor-pointer flex items-center gap-2">
                    <Mail className="h-4 w-4" />
                    Konfiguracja SMTP
                  </Label>
                </div>
                {showEditSmtpConfig && (
                  <div className="space-y-3 pl-2 border-l-2 border-muted">
                    <p className="text-sm text-muted-foreground">
                      Skonfiguruj serwer email dla tego użytkownika
                    </p>
                    <FormField
                      control={editForm.control}
                      name="userSmtpConfig.host"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Host SMTP</FormLabel>
                          <FormControl>
                            <Input
                              placeholder="smtp.gmail.com"
                              data-testid="input-edit-smtp-host"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={editForm.control}
                      name="userSmtpConfig.port"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Port</FormLabel>
                          <FormControl>
                            <Input
                              type="number"
                              placeholder="587"
                              data-testid="input-edit-smtp-port"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={editForm.control}
                      name="userSmtpConfig.user"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Użytkownik</FormLabel>
                          <FormControl>
                            <Input
                              placeholder="user@example.com"
                              data-testid="input-edit-smtp-user"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={editForm.control}
                      name="userSmtpConfig.password"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Hasło SMTP</FormLabel>
                          <FormControl>
                            <Input
                              type="password"
                              placeholder="••••••••"
                              data-testid="input-edit-smtp-password"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <div className="border-t pt-4 mt-4">
                      <FormField
                        control={editForm.control}
                        name="userSmtpConfig.sendCopyToUser"
                        render={({ field }) => (
                          <FormItem className="flex items-center gap-3">
                            <FormControl>
                              <input
                                type="checkbox"
                                id="editSendCopyToUser"
                                checked={field.value || false}
                                onChange={field.onChange}
                                className="h-4 w-4 rounded border-input"
                                data-testid="checkbox-edit-send-copy-to-user"
                              />
                            </FormControl>
                            <div className="space-y-0.5">
                              <FormLabel htmlFor="editSendCopyToUser" className="cursor-pointer">
                                Wysyłaj do mnie kopię wiadomości
                              </FormLabel>
                              <p className="text-xs text-muted-foreground">
                                Otrzymasz kopię każdego wysłanego emaila
                              </p>
                            </div>
                          </FormItem>
                        )}
                      />
                      
                      {editForm.watch('userSmtpConfig.sendCopyToUser') && (
                        <FormField
                          control={editForm.control}
                          name="userSmtpConfig.bccEmail"
                          render={({ field }) => (
                            <FormItem className="mt-3">
                              <FormLabel>Adres email dla kopii</FormLabel>
                              <FormControl>
                                <Input
                                  type="email"
                                  placeholder="twoj@email.com"
                                  data-testid="input-edit-bcc-email"
                                  {...field}
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsEditDialogOpen(false)}
                  data-testid="button-edit-cancel"
                >
                  Anuluj
                </Button>
                <Button
                  type="submit"
                  disabled={updateUserMutation.isPending}
                  data-testid="button-edit-submit"
                >
                  {updateUserMutation.isPending ? 'Zapisuję...' : 'Zapisz zmiany'}
                </Button>
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!userToDelete} onOpenChange={(open) => !open && setUserToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Usuń użytkownika</AlertDialogTitle>
            <AlertDialogDescription>
              Czy na pewno chcesz usunąć użytkownika "{userToDelete?.firstName} {userToDelete?.lastName}"? 
              Ta operacja jest nieodwracalna.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-delete-cancel">Anuluj</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              data-testid="button-delete-confirm"
            >
              {deleteUserMutation.isPending ? 'Usuwam...' : 'Usuń'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export default function UsersPage() {
  const { user } = useAuth();

  if (!user || !['Admin', 'Manager'].includes(user.role?.name || '')) {
    return <Redirect to="/" />;
  }

  return <UsersPageContent />;
}
