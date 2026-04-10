import { useState, useRef, useCallback } from "react";
import { Redirect } from "wouter";
import { useAuth } from "@/lib/auth";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { User, Save, Trash2, PenTool, Plus, Star, Upload, X } from "lucide-react";
import SignatureCanvas from "react-signature-canvas";
import type { UserSignature } from "@shared/schema";

const updateProfileSchema = z.object({
  email: z.string().email('Nieprawidłowy adres email').optional(),
  firstName: z.string().min(1, 'Imię jest wymagane').optional(),
  lastName: z.string().min(1, 'Nazwisko jest wymagane').optional(),
  password: z.string().min(6, 'Hasło musi mieć minimum 6 znaków').optional().or(z.literal('')),
  autoSignEnabled: z.boolean().optional(),
});

type UpdateProfileForm = z.infer<typeof updateProfileSchema>;

export default function ProfilePage() {
  const { user, setAuth, token } = useAuth();
  const { toast } = useToast();
  const signatureRef = useRef<SignatureCanvas>(null);
  const stampInputRef = useRef<HTMLInputElement>(null);

  const [isSignatureDialogOpen, setIsSignatureDialogOpen] = useState(false);
  const [editingSignature, setEditingSignature] = useState<UserSignature | null>(null);
  const [signatureToDelete, setSignatureToDelete] = useState<UserSignature | null>(null);
  const [signatureLabel, setSignatureLabel] = useState('');
  const [stampPreview, setStampPreview] = useState<string | null>(null);
  const [isDefaultSig, setIsDefaultSig] = useState(false);

  const form = useForm<UpdateProfileForm>({
    resolver: zodResolver(updateProfileSchema),
    defaultValues: {
      email: user?.email || '',
      firstName: user?.firstName || '',
      lastName: user?.lastName || '',
      password: '',
      autoSignEnabled: user?.autoSignEnabled || false,
    },
  });

  const { data: signatures, isLoading: signaturesLoading } = useQuery<UserSignature[]>({
    queryKey: ['/api/user-signatures'],
  });

  const updateProfileMutation = useMutation({
    mutationFn: async (data: UpdateProfileForm) => {
      const payload: any = {};
      if (data.email && data.email !== user?.email) payload.email = data.email;
      if (data.firstName && data.firstName !== user?.firstName) payload.firstName = data.firstName;
      if (data.lastName && data.lastName !== user?.lastName) payload.lastName = data.lastName;
      if (data.password && data.password.trim() !== '') payload.password = data.password;
      if (data.autoSignEnabled !== user?.autoSignEnabled) payload.autoSignEnabled = data.autoSignEnabled;
      return await apiRequest('PUT', '/api/profile', payload);
    },
    onSuccess: (data) => {
      setAuth(data, token || '');
      queryClient.invalidateQueries({ queryKey: ['/api/auth/me'] });
      toast({ title: 'Profil zaktualizowany pomyślnie' });
      form.reset({
        email: data.email,
        firstName: data.firstName,
        lastName: data.lastName,
        password: '',
        autoSignEnabled: data.autoSignEnabled,
      });
    },
    onError: (error: Error) => {
      toast({ variant: 'destructive', title: 'Błąd', description: error.message });
    },
  });

  const createSignatureMutation = useMutation({
    mutationFn: (data: any) => apiRequest('POST', '/api/user-signatures', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/user-signatures'] });
      toast({ title: 'Podpis zapisany' });
      closeSignatureDialog();
    },
    onError: (error: any) => {
      toast({ variant: 'destructive', title: 'Błąd', description: error.message });
    },
  });

  const updateSignatureMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: any }) => apiRequest('PUT', `/api/user-signatures/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/user-signatures'] });
      toast({ title: 'Podpis zaktualizowany' });
      closeSignatureDialog();
    },
    onError: (error: any) => {
      toast({ variant: 'destructive', title: 'Błąd', description: error.message });
    },
  });

  const deleteSignatureMutation = useMutation({
    mutationFn: (id: number) => apiRequest('DELETE', `/api/user-signatures/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/user-signatures'] });
      toast({ title: 'Podpis usunięty' });
      setSignatureToDelete(null);
    },
    onError: (error: any) => {
      toast({ variant: 'destructive', title: 'Błąd', description: error.message });
    },
  });

  const setDefaultMutation = useMutation({
    mutationFn: (id: number) => apiRequest('PUT', `/api/user-signatures/${id}/default`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/user-signatures'] });
      toast({ title: 'Domyślny podpis ustawiony' });
    },
    onError: (error: any) => {
      toast({ variant: 'destructive', title: 'Błąd', description: error.message });
    },
  });

  const openNewSignatureDialog = () => {
    setEditingSignature(null);
    setSignatureLabel('');
    setStampPreview(null);
    setIsDefaultSig(false);
    setIsSignatureDialogOpen(true);
    setTimeout(() => signatureRef.current?.clear(), 100);
  };

  const openEditSignatureDialog = (sig: UserSignature) => {
    setEditingSignature(sig);
    setSignatureLabel(sig.label);
    setStampPreview(sig.stampDataUrl || null);
    setIsDefaultSig(sig.isDefault);
    setIsSignatureDialogOpen(true);
  };

  const closeSignatureDialog = () => {
    setIsSignatureDialogOpen(false);
    setEditingSignature(null);
    setSignatureLabel('');
    setStampPreview(null);
    setIsDefaultSig(false);
  };

  const handleStampUpload = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      toast({ variant: 'destructive', title: 'Błąd', description: 'Plik pieczątki jest za duży (max 2MB)' });
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      setStampPreview(ev.target?.result as string);
    };
    reader.readAsDataURL(file);
  }, [toast]);

  const handleSaveSignature = () => {
    if (!signatureLabel.trim()) {
      toast({ variant: 'destructive', title: 'Błąd', description: 'Podaj nazwę/etykietę podpisu' });
      return;
    }

    if (editingSignature) {
      const data: any = {
        label: signatureLabel.trim(),
        isDefault: isDefaultSig,
      };
      if (signatureRef.current && !signatureRef.current.isEmpty()) {
        data.signatureDataUrl = signatureRef.current.toDataURL();
      }
      if (stampPreview !== editingSignature.stampDataUrl) {
        data.stampDataUrl = stampPreview;
      }
      updateSignatureMutation.mutate({ id: editingSignature.id, data });
    } else {
      const sigData = signatureRef.current?.toDataURL();
      if (!sigData || sigData.length < 100) {
        toast({ variant: 'destructive', title: 'Błąd', description: 'Narysuj podpis' });
        return;
      }
      createSignatureMutation.mutate({
        label: signatureLabel.trim(),
        signatureDataUrl: sigData,
        stampDataUrl: stampPreview,
        isDefault: isDefaultSig,
      });
    }
  };

  const handleSubmit = (data: UpdateProfileForm) => {
    updateProfileMutation.mutate(data);
  };

  if (!user) {
    return <Redirect to="/login" />;
  }

  return (
    <div className="p-4 md:p-6 space-y-6 pb-6">
      <div className="flex items-center gap-3">
        <User className="h-8 w-8" />
        <div>
          <h1 className="text-2xl md:text-3xl font-semibold">Mój Profil</h1>
          <p className="text-muted-foreground text-sm">{user.email}</p>
        </div>
      </div>

      <Tabs defaultValue="personal" className="w-full">
        <TabsList className="w-full flex flex-wrap gap-1 h-auto p-1" data-testid="tabs-profile">
          <TabsTrigger value="personal" className="flex-1 min-w-0" data-testid="tab-personal">
            <User className="h-4 w-4 mr-1 shrink-0" />
            <span className="truncate">Dane</span>
          </TabsTrigger>
          <TabsTrigger value="signatures" className="flex-1 min-w-0" data-testid="tab-signatures">
            <PenTool className="h-4 w-4 mr-1 shrink-0" />
            <span className="truncate">Podpisy</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="personal" className="mt-6">
          <Form {...form}>
            <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>Dane osobowe</CardTitle>
                  <CardDescription>Zarządzaj swoimi danymi kontaktowymi i hasłem</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="firstName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Imię</FormLabel>
                          <FormControl>
                            <Input {...field} data-testid="input-firstname" />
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
                            <Input {...field} data-testid="input-lastname" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={form.control}
                    name="email"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Email</FormLabel>
                        <FormControl>
                          <Input type="email" {...field} data-testid="input-email" />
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
                        <FormLabel>Nowe hasło (opcjonalnie)</FormLabel>
                        <FormControl>
                          <Input type="password" placeholder="Zostaw puste jeśli nie chcesz zmieniać" {...field} data-testid="input-password" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="autoSignEnabled"
                    render={({ field }) => (
                      <FormItem className="flex items-center space-x-2 space-y-0 p-4 border rounded-md bg-muted/50">
                        <FormControl>
                          <Checkbox
                            checked={field.value}
                            onCheckedChange={field.onChange}
                            data-testid="checkbox-autosign"
                          />
                        </FormControl>
                        <div className="space-y-1">
                          <FormLabel className="cursor-pointer font-medium">
                            Automatycznie podpisuj umowy
                          </FormLabel>
                          <p className="text-sm text-muted-foreground">
                            Przy podpisie zdalnym domyślny podpis sprzedawcy zostanie automatycznie dołączony
                          </p>
                        </div>
                      </FormItem>
                    )}
                  />
                </CardContent>
              </Card>

              <div className="flex justify-end gap-2">
                <Button
                  type="submit"
                  disabled={updateProfileMutation.isPending}
                  data-testid="button-save-profile"
                >
                  <Save className="mr-2 h-4 w-4" />
                  {updateProfileMutation.isPending ? 'Zapisywanie...' : 'Zapisz zmiany'}
                </Button>
              </div>
            </form>
          </Form>
        </TabsContent>

        <TabsContent value="signatures" className="mt-6 space-y-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
              <div>
                <CardTitle>Moje podpisy</CardTitle>
                <CardDescription className="mt-1">
                  Zarządzaj swoimi podpisami i pieczątkami firmowymi
                </CardDescription>
              </div>
              <Button onClick={openNewSignatureDialog} data-testid="button-add-signature">
                <Plus className="h-4 w-4 mr-2" />
                Nowy podpis
              </Button>
            </CardHeader>
            <CardContent>
              {signaturesLoading ? (
                <p className="text-muted-foreground text-center py-8">Ładowanie...</p>
              ) : !signatures || signatures.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <PenTool className="h-12 w-12 mx-auto mb-2 opacity-50" />
                  <p>Nie masz jeszcze żadnych podpisów</p>
                  <p className="text-sm mt-1">Dodaj podpis, aby móc podpisywać umowy</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {signatures.map((sig) => (
                    <div
                      key={sig.id}
                      className="flex flex-col md:flex-row items-start md:items-center gap-4 p-4 border rounded-md"
                      data-testid={`signature-card-${sig.id}`}
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-medium">{sig.label}</span>
                          {sig.isDefault && (
                            <Badge variant="secondary" className="text-xs">
                              <Star className="h-3 w-3 mr-1" />
                              Domyślny
                            </Badge>
                          )}
                        </div>
                        <div className="flex gap-4 mt-2">
                          <div className="flex-shrink-0">
                            <p className="text-xs text-muted-foreground mb-1">Podpis</p>
                            <img
                              src={sig.signatureDataUrl}
                              alt="Podpis"
                              className="h-16 w-32 object-contain border rounded bg-white"
                              data-testid={`img-signature-${sig.id}`}
                            />
                          </div>
                          {sig.stampDataUrl && (
                            <div className="flex-shrink-0">
                              <p className="text-xs text-muted-foreground mb-1">Pieczątka</p>
                              <img
                                src={sig.stampDataUrl}
                                alt="Pieczątka"
                                className="h-16 w-32 object-contain border rounded bg-white"
                                data-testid={`img-stamp-${sig.id}`}
                              />
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="flex gap-2 flex-shrink-0">
                        {!sig.isDefault && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setDefaultMutation.mutate(sig.id)}
                            data-testid={`button-set-default-${sig.id}`}
                          >
                            <Star className="h-4 w-4 mr-1" />
                            Domyślny
                          </Button>
                        )}
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openEditSignatureDialog(sig)}
                          data-testid={`button-edit-signature-${sig.id}`}
                        >
                          Edytuj
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setSignatureToDelete(sig)}
                          data-testid={`button-delete-signature-${sig.id}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={isSignatureDialogOpen} onOpenChange={(open) => { if (!open) closeSignatureDialog(); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingSignature ? 'Edytuj podpis' : 'Nowy podpis'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="sig-label">Nazwa / etykieta</Label>
              <Input
                id="sig-label"
                value={signatureLabel}
                onChange={(e) => setSignatureLabel(e.target.value)}
                placeholder="np. Podpis - Firma ABC sp. z o.o."
                data-testid="input-signature-label"
              />
            </div>

            <div>
              <Label>Podpis</Label>
              {editingSignature && (
                <div className="mb-2">
                  <p className="text-xs text-muted-foreground mb-1">Aktualny podpis (narysuj nowy aby zastąpić):</p>
                  <img
                    src={editingSignature.signatureDataUrl}
                    alt="Aktualny podpis"
                    className="w-full h-24 object-contain border rounded bg-white"
                  />
                </div>
              )}
              <div className="border rounded-md bg-white" data-testid="canvas-new-signature">
                <SignatureCanvas
                  ref={signatureRef}
                  canvasProps={{
                    width: 450,
                    height: 150,
                    className: 'w-full h-[150px]',
                  }}
                />
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-2"
                onClick={() => signatureRef.current?.clear()}
                data-testid="button-clear-new-signature"
              >
                Wyczyść
              </Button>
            </div>

            <div>
              <Label>Pieczątka firmowa (opcjonalnie)</Label>
              <div className="mt-1">
                {stampPreview ? (
                  <div className="relative inline-block">
                    <img
                      src={stampPreview}
                      alt="Pieczątka"
                      className="h-24 max-w-full object-contain border rounded bg-white p-1"
                      data-testid="img-stamp-preview"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="absolute -top-2 -right-2 h-6 w-6 rounded-full"
                      onClick={() => setStampPreview(null)}
                      data-testid="button-remove-stamp"
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  </div>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => stampInputRef.current?.click()}
                    data-testid="button-upload-stamp"
                  >
                    <Upload className="h-4 w-4 mr-2" />
                    Wgraj pieczątkę
                  </Button>
                )}
                <input
                  ref={stampInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={handleStampUpload}
                />
                <p className="text-xs text-muted-foreground mt-1">
                  PNG lub JPG, max 2MB. Pieczątka pojawi się nad podpisem w dokumencie.
                </p>
              </div>
            </div>

            <div className="flex items-center space-x-2 p-3 border rounded-md bg-muted/50">
              <Checkbox
                checked={isDefaultSig}
                onCheckedChange={(v) => setIsDefaultSig(!!v)}
                data-testid="checkbox-default-signature"
              />
              <div>
                <Label className="cursor-pointer font-medium">Ustaw jako domyślny podpis</Label>
                <p className="text-xs text-muted-foreground">
                  Domyślny podpis będzie używany automatycznie przy zdalnym podpisywaniu
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={closeSignatureDialog}>
                Anuluj
              </Button>
              <Button
                onClick={handleSaveSignature}
                disabled={createSignatureMutation.isPending || updateSignatureMutation.isPending}
                data-testid="button-save-signature"
              >
                <Save className="h-4 w-4 mr-2" />
                {createSignatureMutation.isPending || updateSignatureMutation.isPending ? 'Zapisywanie...' : 'Zapisz'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!signatureToDelete} onOpenChange={(open) => { if (!open) setSignatureToDelete(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Usunąć podpis?</AlertDialogTitle>
            <AlertDialogDescription>
              Czy na pewno chcesz usunąć podpis "{signatureToDelete?.label}"? Tej operacji nie można cofnąć.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Anuluj</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => signatureToDelete && deleteSignatureMutation.mutate(signatureToDelete.id)}
              data-testid="button-confirm-delete-signature"
            >
              Usuń
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
