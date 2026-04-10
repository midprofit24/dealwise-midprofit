import { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { queryClient, apiRequest } from '@/lib/queryClient';
import { usePermissions } from '@/lib/auth';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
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
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from '@/components/ui/form';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { insertTemplateSchema, type InsertTemplate, type Template, type TemplateCategory } from '@shared/schema';
import { useToast } from '@/hooks/use-toast';
import { Plus, FileText, Calendar, Edit, Trash2, Hash, FolderOpen, Search, Folder, MoreVertical, Copy } from 'lucide-react';
import { useLocation } from 'wouter';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { z } from 'zod';

const templateFormSchema = z.object({
  name: z.string().min(1, 'Nazwa jest wymagana'),
  displayName: z.string().optional(),
  prefix: z.string().optional(),
  categoryId: z.number().nullable().optional(),
  contentHtml: z.string().optional(),
});

type TemplateFormData = z.infer<typeof templateFormSchema>;

interface TemplateWithCategory extends Template {
  category?: TemplateCategory | null;
}

export default function TemplatesPage() {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isCategoryDialogOpen, setIsCategoryDialogOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<TemplateWithCategory | null>(null);
  const [templateToDelete, setTemplateToDelete] = useState<TemplateWithCategory | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { canManageTemplates } = usePermissions();

  const { data: templates, isLoading } = useQuery<TemplateWithCategory[]>({
    queryKey: ['/api/templates'],
  });

  const { data: categories } = useQuery<TemplateCategory[]>({
    queryKey: ['/api/template-categories'],
  });

  const form = useForm<TemplateFormData>({
    resolver: zodResolver(templateFormSchema),
    defaultValues: {
      name: '',
      displayName: '',
      prefix: '',
      categoryId: null,
      contentHtml: '',
    },
  });

  const categoryForm = useForm({
    defaultValues: {
      name: '',
      description: '',
      color: '#6366f1',
    },
  });

  const createMutation = useMutation({
    mutationFn: (data: TemplateFormData) => apiRequest('POST', '/api/templates', data),
    onSuccess: (result: any) => {
      queryClient.invalidateQueries({ queryKey: ['/api/templates'] });
      toast({ title: 'Szablon utworzony' });
      setIsDialogOpen(false);
      form.reset();
      setLocation(`/templates/${result.id}/edit`);
    },
    onError: (error: any) => {
      toast({ variant: 'destructive', title: 'Błąd', description: error.message });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<TemplateFormData> }) => 
      apiRequest('PUT', `/api/templates/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/templates'] });
      toast({ title: 'Szablon zaktualizowany' });
      setIsDialogOpen(false);
      setEditingTemplate(null);
      form.reset();
    },
    onError: (error: any) => {
      toast({ variant: 'destructive', title: 'Błąd', description: error.message });
    },
  });

  const createCategoryMutation = useMutation({
    mutationFn: (data: any) => apiRequest('POST', '/api/template-categories', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/template-categories'] });
      toast({ title: 'Kategoria utworzona' });
      setIsCategoryDialogOpen(false);
      categoryForm.reset();
    },
    onError: (error: any) => {
      toast({ variant: 'destructive', title: 'Błąd', description: error.message });
    },
  });

  const deleteCategoryMutation = useMutation({
    mutationFn: (id: number) => apiRequest('DELETE', `/api/template-categories/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/template-categories'] });
      queryClient.invalidateQueries({ queryKey: ['/api/templates'] });
      toast({ title: 'Kategoria usunięta' });
    },
    onError: (error: any) => {
      toast({ variant: 'destructive', title: 'Błąd', description: error.message });
    },
  });

  const deleteTemplateMutation = useMutation({
    mutationFn: (id: number) => apiRequest('DELETE', `/api/templates/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/templates'] });
      toast({ title: 'Szablon usunięty' });
      setTemplateToDelete(null);
    },
    onError: (error: any) => {
      toast({ variant: 'destructive', title: 'Błąd', description: error.message });
    },
  });

  const handleEdit = (template: TemplateWithCategory) => {
    setEditingTemplate(template);
    form.reset({
      name: template.name,
      displayName: template.displayName || '',
      prefix: template.prefix || '',
      categoryId: template.categoryId,
      contentHtml: template.contentHtml,
    });
    setIsDialogOpen(true);
  };

  const handleSubmit = (data: TemplateFormData) => {
    if (editingTemplate) {
      updateMutation.mutate({ id: editingTemplate.id, data });
    } else {
      createMutation.mutate(data);
    }
  };

  const handleDialogClose = (open: boolean) => {
    setIsDialogOpen(open);
    if (!open) {
      setEditingTemplate(null);
      form.reset();
    }
  };

  const duplicateTemplate = async (template: TemplateWithCategory) => {
    createMutation.mutate({
      name: `${template.name} (kopia)`,
      displayName: template.displayName ? `${template.displayName} (kopia)` : '',
      prefix: '',
      categoryId: template.categoryId,
      contentHtml: template.contentHtml,
    });
  };

  const filteredTemplates = templates?.filter((template) => {
    const matchesSearch = !searchQuery || 
      template.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      template.displayName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      template.prefix?.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesCategory = categoryFilter === 'all' || 
      (categoryFilter === 'uncategorized' && !template.categoryId) ||
      String(template.categoryId) === categoryFilter;
    
    return matchesSearch && matchesCategory;
  });

  return (
    <div className="space-y-6 p-4 md:p-6 pb-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-semibold">Szablony</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Zarządzaj szablonami umów
          </p>
        </div>
        {canManageTemplates && (
          <div className="flex gap-2">
          <Dialog open={isCategoryDialogOpen} onOpenChange={setIsCategoryDialogOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" data-testid="button-add-category">
                <Folder className="h-4 w-4 mr-2" />
                Nowa kategoria
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Nowa kategoria</DialogTitle>
              </DialogHeader>
              <form onSubmit={categoryForm.handleSubmit((data) => createCategoryMutation.mutate(data))} className="space-y-4">
                <div>
                  <label className="text-sm font-medium">Nazwa kategorii</label>
                  <Input {...categoryForm.register('name')} placeholder="np. Umowy sprzedaży" data-testid="input-category-name" />
                </div>
                <div>
                  <label className="text-sm font-medium">Opis (opcjonalny)</label>
                  <Input {...categoryForm.register('description')} placeholder="Opis kategorii..." data-testid="input-category-description" />
                </div>
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" onClick={() => setIsCategoryDialogOpen(false)}>
                    Anuluj
                  </Button>
                  <Button type="submit" disabled={createCategoryMutation.isPending} data-testid="button-save-category">
                    {createCategoryMutation.isPending ? 'Zapisywanie...' : 'Zapisz'}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>

          <Dialog open={isDialogOpen} onOpenChange={handleDialogClose}>
            <DialogTrigger asChild>
              <Button data-testid="button-add-template">
                <Plus className="h-4 w-4 mr-2" />
                Nowy szablon
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle>{editingTemplate ? 'Edytuj szablon' : 'Nowy szablon'}</DialogTitle>
              </DialogHeader>
              <Form {...form}>
                <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
                  <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Nazwa wewnętrzna *</FormLabel>
                        <FormControl>
                          <Input {...field} placeholder="np. umowa_kupna_sprzedazy" data-testid="input-template-name" />
                        </FormControl>
                        <FormDescription>
                          Nazwa używana w systemie
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  <FormField
                    control={form.control}
                    name="displayName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Nazwa wyświetlana</FormLabel>
                        <FormControl>
                          <Input {...field} value={field.value || ''} placeholder="np. Umowa kupna sprzedaży samochodu" data-testid="input-display-name" />
                        </FormControl>
                        <FormDescription>
                          Czytelna nazwa dla użytkowników
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  <FormField
                    control={form.control}
                    name="prefix"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Prefiks numeracji</FormLabel>
                        <FormControl>
                          <Input {...field} value={field.value || ''} placeholder="np. UKSS" className="font-mono uppercase" data-testid="input-prefix" />
                        </FormControl>
                        <FormDescription>
                          Format numeru: PREFIKS/ROK/NUMER (np. UKSS/2025/001)
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  <FormField
                    control={form.control}
                    name="categoryId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Kategoria</FormLabel>
                        <Select 
                          value={field.value ? String(field.value) : 'none'} 
                          onValueChange={(val) => field.onChange(val === 'none' ? null : parseInt(val))}
                        >
                          <FormControl>
                            <SelectTrigger data-testid="select-category">
                              <SelectValue placeholder="Wybierz kategorię" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="none">Bez kategorii</SelectItem>
                            {categories?.map((cat) => (
                              <SelectItem key={cat.id} value={String(cat.id)}>
                                {cat.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  <div className="flex justify-end gap-2 pt-4">
                    <Button type="button" variant="outline" onClick={() => handleDialogClose(false)}>
                      Anuluj
                    </Button>
                    <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending} data-testid="button-save-template">
                      {createMutation.isPending || updateMutation.isPending ? 'Zapisywanie...' : editingTemplate ? 'Zapisz' : 'Utwórz i edytuj'}
                    </Button>
                  </div>
                </form>
              </Form>
            </DialogContent>
          </Dialog>
          </div>
        )}
      </div>

      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Szukaj szablonów..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
            data-testid="input-search-templates"
          />
        </div>
        
        <Select value={categoryFilter} onValueChange={setCategoryFilter}>
          <SelectTrigger className="w-full md:w-[200px]" data-testid="select-category-filter">
            <FolderOpen className="h-4 w-4 mr-2" />
            <SelectValue placeholder="Kategoria" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Wszystkie</SelectItem>
            <SelectItem value="uncategorized">Bez kategorii</SelectItem>
            {categories?.map((cat) => (
              <SelectItem key={cat.id} value={String(cat.id)}>
                {cat.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {categories && categories.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {categories.map((cat) => (
            <Badge 
              key={cat.id} 
              variant="outline"
              className="flex items-center gap-2"
            >
              <span style={{ backgroundColor: cat.color || '#6366f1' }} className="w-2 h-2 rounded-full" />
              {cat.name}
              <button
                onClick={() => deleteCategoryMutation.mutate(cat.id)}
                className="ml-1 text-muted-foreground hover:text-destructive"
                data-testid={`button-delete-category-${cat.id}`}
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </Badge>
          ))}
        </div>
      )}

      {isLoading ? (
        <div className="space-y-2">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-16" />
          ))}
        </div>
      ) : filteredTemplates && filteredTemplates.length > 0 ? (
        <div className="border rounded-lg">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[50px]"></TableHead>
                <TableHead>Nazwa</TableHead>
                <TableHead className="hidden md:table-cell">Nazwa wyświetlana</TableHead>
                <TableHead className="hidden lg:table-cell">Prefiks</TableHead>
                <TableHead className="hidden lg:table-cell">Kategoria</TableHead>
                <TableHead className="w-[200px]">Akcje</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredTemplates.map((template) => (
                <TableRow key={template.id} data-testid={`template-row-${template.id}`}>
                  <TableCell>
                    <FileText className="h-5 w-5 text-muted-foreground" />
                  </TableCell>
                  <TableCell className="font-medium">{template.name}</TableCell>
                  <TableCell className="hidden md:table-cell text-muted-foreground">
                    {template.displayName || '—'}
                  </TableCell>
                  <TableCell className="hidden lg:table-cell">
                    {template.prefix ? (
                      <Badge variant="outline" className="font-mono">
                        <Hash className="h-3 w-3 mr-1" />
                        {template.prefix}
                      </Badge>
                    ) : '—'}
                  </TableCell>
                  <TableCell className="hidden lg:table-cell">
                    {template.category ? (
                      <Badge variant="secondary">
                        <span style={{ backgroundColor: template.category.color || '#6366f1' }} className="w-2 h-2 rounded-full mr-2" />
                        {template.category.name}
                      </Badge>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1">
                      <Button 
                        variant="default" 
                        size="sm"
                        onClick={() => setLocation(`/contracts/new?templateId=${template.id}`)}
                        data-testid={`button-use-template-${template.id}`}
                      >
                        <Calendar className="h-4 w-4 mr-1" />
                        Użyj
                      </Button>
                      {canManageTemplates && (
                        <>
                          <Button 
                            variant="outline" 
                            size="sm"
                            onClick={() => setLocation(`/templates/${template.id}/edit`)}
                            data-testid={`button-edit-content-${template.id}`}
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="sm" data-testid={`button-more-${template.id}`}>
                                <MoreVertical className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => handleEdit(template)} data-testid={`button-edit-details-${template.id}`}>
                                <Edit className="h-4 w-4 mr-2" />
                                Edytuj szczegóły
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => duplicateTemplate(template)} data-testid={`button-duplicate-${template.id}`}>
                                <Copy className="h-4 w-4 mr-2" />
                                Duplikuj
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem 
                                onClick={() => setTemplateToDelete(template)} 
                                className="text-destructive focus:text-destructive"
                                data-testid={`button-delete-template-${template.id}`}
                              >
                                <Trash2 className="h-4 w-4 mr-2" />
                                Usuń szablon
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </>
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
            <FileText className="h-12 w-12 text-muted-foreground opacity-50 mb-4" />
            <p className="text-muted-foreground mb-4">
              {searchQuery || categoryFilter !== 'all' ? 'Nie znaleziono szablonów' : 'Brak szablonów'}
            </p>
            {!searchQuery && categoryFilter === 'all' && canManageTemplates && (
              <Button onClick={() => setIsDialogOpen(true)} data-testid="button-add-first-template">
                <Plus className="h-4 w-4 mr-2" />
                Utwórz pierwszy szablon
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      <AlertDialog open={!!templateToDelete} onOpenChange={(open) => !open && setTemplateToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Usuń szablon</AlertDialogTitle>
            <AlertDialogDescription>
              Czy na pewno chcesz usunąć szablon "{templateToDelete?.name}"? 
              Ta operacja jest nieodwracalna.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete-template">Anuluj</AlertDialogCancel>
            <AlertDialogAction 
              onClick={() => templateToDelete && deleteTemplateMutation.mutate(templateToDelete.id)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={deleteTemplateMutation.isPending}
              data-testid="button-confirm-delete-template"
            >
              {deleteTemplateMutation.isPending ? 'Usuwanie...' : 'Usuń'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
