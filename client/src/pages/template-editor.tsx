import { useState, useRef, useEffect } from 'react';
import { useRoute, useLocation } from 'wouter';
import { useQuery, useMutation } from '@tanstack/react-query';
import { queryClient, apiRequest } from '@/lib/queryClient';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { ArrowLeft, Save, ChevronDown, Printer, Scale, Variable, Type, Calendar, ListOrdered } from 'lucide-react';
import { PageBreakOverlay, useContentPagination } from '@/components/pagination-overlay';
import { SHARED_CONTRACT_CSS } from '@shared/contract-styles';
import { CKEditor } from '@ckeditor/ckeditor5-react';
import {
  ClassicEditor,
  AccessibilityHelp,
  Autoformat,
  AutoLink,
  Autosave,
  Bold,
  Essentials,
  Heading,
  Indent,
  IndentBlock,
  Italic,
  Link,
  Paragraph,
  SelectAll,
  Table,
  TableCaption,
  TableCellProperties,
  TableColumnResize,
  TableProperties,
  TableToolbar,
  Undo,
  Underline,
  Alignment,
  BlockQuote,
  List,
  TodoList,
  FontBackgroundColor,
  FontColor,
  FontSize,
  FontFamily,
  RemoveFormat,
  Image,
  ImageInsert,
  ImageResize,
  ImageStyle,
  ImageToolbar,
  ImageUpload,
  Base64UploadAdapter,
  HorizontalLine
} from 'ckeditor5';
import 'ckeditor5/ckeditor5.css';
import type { Template } from '@shared/schema';

export default function TemplateEditor() {
  const [, params] = useRoute('/templates/:id/edit');
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const editorRef = useRef<any>(null);
  const editorContainerRef = useRef<HTMLDivElement>(null);
  const [content, setContent] = useState('');
  const [name, setName] = useState('');
  
  const [variableDialogOpen, setVariableDialogOpen] = useState(false);
  const [selectedText, setSelectedText] = useState('');
  const [variableListOptions, setVariableListOptions] = useState('');
  
  const contentHeight = useContentPagination(editorContainerRef);
  const templateId = params?.id;

  const getSelectedText = (): string => {
    if (!editorRef.current) return '';
    const selection = editorRef.current.model.document.selection;
    let text = '';
    for (const range of selection.getRanges()) {
      for (const item of range.getItems()) {
        if (item.is && (item.is('$textProxy') || item.is('$text'))) {
          text += (item as any).data;
        }
      }
    }
    return text.trim();
  };

  const openVariableDialog = () => {
    const text = getSelectedText();
    if (!text) {
      toast({ variant: 'destructive', title: 'Zaznacz tekst', description: 'Najpierw zaznacz fragment tekstu w edytorze' });
      return;
    }
    setSelectedText(text);
    setVariableListOptions('');
    setVariableDialogOpen(true);
  };

  const createVariable = (type: 'text' | 'date' | 'list') => {
    const varName = selectedText.replace(/\s+/g, '_');
    let variable = '';
    
    if (type === 'text') {
      variable = `{{${varName}}}`;
    } else if (type === 'date') {
      variable = `{{${varName}:data}}`;
    } else if (type === 'list') {
      const options = variableListOptions.trim() || 'Opcja1,Opcja2,Opcja3';
      variable = `{{${varName}:lista:${options}}}`;
    }
    
    if (editorRef.current) {
      editorRef.current.model.change(() => {
        const selection = editorRef.current.model.document.selection;
        editorRef.current.model.deleteContent(selection);
        const insertPosition = selection.getFirstPosition();
        const viewFragment = editorRef.current.data.processor.toView(variable);
        const modelFragment = editorRef.current.data.toModel(viewFragment);
        editorRef.current.model.insertContent(modelFragment, insertPosition);
      });
    }
    
    setVariableDialogOpen(false);
    toast({ title: 'Zmienna utworzona', description: `Dodano zmienną: ${variable}` });
  };

  const insertVariable = (variable: string) => {
    if (editorRef.current) {
      editorRef.current.model.change(() => {
        const selection = editorRef.current.model.document.selection;
        // Delete selected content first (replace selection with variable)
        editorRef.current.model.deleteContent(selection);
        const insertPosition = selection.getFirstPosition();
        const viewFragment = editorRef.current.data.processor.toView(variable);
        const modelFragment = editorRef.current.data.toModel(viewFragment);
        editorRef.current.model.insertContent(modelFragment, insertPosition);
      });
    }
  };

  const insertClause = (html: string) => {
    if (editorRef.current) {
      editorRef.current.model.change(() => {
        const insertPosition = editorRef.current.model.document.selection.getFirstPosition();
        const viewFragment = editorRef.current.data.processor.toView(html);
        const modelFragment = editorRef.current.data.toModel(viewFragment);
        editorRef.current.model.insertContent(modelFragment, insertPosition);
      });
    }
  };

  const legalClauses = {
    rodo: `<p><strong>Klauzula RODO</strong></p>
<p>Administratorem danych osobowych jest {{firma_nazwa}} z siedzibą pod adresem {{firma_adres}}. Dane osobowe przetwarzane są w celu realizacji niniejszej umowy na podstawie art. 6 ust. 1 lit. b RODO. Osobie, której dane dotyczą, przysługuje prawo dostępu do treści swoich danych oraz ich sprostowania, usunięcia lub ograniczenia przetwarzania.</p>`,
    
    poufnosc: `<p><strong>Klauzula poufności</strong></p>
<p>Strony zobowiązują się do zachowania w tajemnicy wszelkich informacji poufnych uzyskanych w związku z realizacją niniejszej umowy. Obowiązek zachowania poufności obowiązuje przez okres trwania umowy oraz 3 lata po jej zakończeniu.</p>`,
    
    odstapienie: `<p><strong>Prawo odstąpienia od umowy</strong></p>
<p>Nabywca ma prawo odstąpić od niniejszej umowy w terminie 14 dni bez podania jakiejkolwiek przyczyny. Termin do odstąpienia od umowy wygasa po upływie 14 dni od dnia zawarcia umowy. Aby skorzystać z prawa odstąpienia od umowy, należy poinformować Sprzedawcę o swojej decyzji w drodze jednoznacznego oświadczenia.</p>`,
    
    kary: `<p><strong>Kary umowne</strong></p>
<p>W przypadku niewykonania lub nienależytego wykonania zobowiązań wynikających z niniejszej umowy, Strona winna zapłaci drugiej Stronie karę umowną w wysokości ____% wartości przedmiotu umowy. Zapłata kary umownej nie wyłącza możliwości dochodzenia odszkodowania przewyższającego wysokość zastrzeżonej kary.</p>`,
    
    sad: `<p><strong>Właściwość sądu</strong></p>
<p>Wszelkie spory wynikające z niniejszej umowy będą rozstrzygane przez sąd właściwy dla siedziby Sprzedawcy. Prawem właściwym dla niniejszej umowy jest prawo polskie.</p>`,
    
    platnosc: `<p><strong>Warunki płatności</strong></p>
<p>Płatność nastąpi w terminie ____ dni od daty wystawienia faktury VAT, przelewem na rachunek bankowy Sprzedawcy wskazany na fakturze. Za datę zapłaty uznaje się dzień uznania rachunku bankowego Sprzedawcy.</p>`,

    gwarancja: `<p><strong>Gwarancja</strong></p>
<p>Sprzedawca udziela gwarancji na przedmiot umowy na okres ____ miesięcy od daty odbioru. W ramach gwarancji Sprzedawca zobowiązuje się do nieodpłatnej naprawy lub wymiany wadliwego przedmiotu w terminie 14 dni od daty zgłoszenia wady.</p>`,
  };

  const { data: template, isLoading } = useQuery<Template>({
    queryKey: ['/api/templates', templateId],
    enabled: !!templateId,
  });

  useEffect(() => {
    if (template) {
      setName(template.name);
      setContent(template.contentHtml || '');
    }
  }, [template]);

  const updateMutation = useMutation({
    mutationFn: (data: { name: string; contentHtml: string }) =>
      apiRequest('PUT', `/api/templates/${templateId}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/templates', templateId] });
      queryClient.invalidateQueries({ queryKey: ['/api/templates'] });
      toast({ title: 'Szablon zapisany pomyślnie' });
    },
    onError: (error: any) => {
      toast({ variant: 'destructive', title: 'Błąd', description: error.message });
    },
  });

  const handleSave = () => {
    if (!name.trim()) {
      toast({ variant: 'destructive', title: 'Błąd', description: 'Nazwa szablonu jest wymagana' });
      return;
    }
    
    if (editorRef.current) {
      const htmlContent = editorRef.current.getData();
      updateMutation.mutate({ name, contentHtml: htmlContent });
    }
  };

  const editorConfig = {
    licenseKey: 'GPL',
    plugins: [
      AccessibilityHelp,
      Autoformat,
      AutoLink,
      Autosave,
      Bold,
      Essentials,
      Heading,
      Indent,
      IndentBlock,
      Italic,
      Link,
      Paragraph,
      SelectAll,
      Table,
      TableCaption,
      TableCellProperties,
      TableColumnResize,
      TableProperties,
      TableToolbar,
      Undo,
      Underline,
      Alignment,
      BlockQuote,
      List,
      TodoList,
      FontBackgroundColor,
      FontColor,
      FontSize,
      FontFamily,
      RemoveFormat,
      Image,
      ImageInsert,
      ImageResize,
      ImageStyle,
      ImageToolbar,
      ImageUpload,
      Base64UploadAdapter,
      HorizontalLine
    ],
    toolbar: {
      items: [
        'undo',
        'redo',
        '|',
        'heading',
        '|',
        'fontSize',
        'fontFamily',
        'fontColor',
        'fontBackgroundColor',
        '|',
        'bold',
        'italic',
        'underline',
        '|',
        'link',
        'insertImage',
        'insertTable',
        'blockQuote',
        'horizontalLine',
        '|',
        'alignment',
        '|',
        'bulletedList',
        'numberedList',
        'todoList',
        'outdent',
        'indent',
      ],
      shouldNotGroupWhenFull: true
    },
    table: {
      contentToolbar: ['tableColumn', 'tableRow', 'mergeTableCells', 'tableProperties', 'tableCellProperties']
    },
    image: {
      toolbar: [
        'imageStyle:inline',
        'imageStyle:alignLeft',
        'imageStyle:alignCenter', 
        'imageStyle:alignRight',
        '|',
        'imageStyle:block',
        'imageStyle:side',
        '|',
        'imageTextAlternative'
      ]
    },
    initialData: content
  };

  if (isLoading) {
    return (
      <div className="p-4 md:p-6">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-muted rounded w-64"></div>
          <div className="h-96 bg-muted rounded"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-4 md:p-6 pb-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setLocation('/templates')}
            data-testid="button-back"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-2xl md:text-3xl font-semibold">Edycja szablonu</h1>
            <p className="text-sm text-muted-foreground mt-1">
              Użyj wbudowanych narzędzi edytora i menu "Wstaw" dla zmiennych
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={() => {
              if (editorRef.current) {
                const currentHtml = editorRef.current.getData();
                updateMutation.mutate(
                  { name, contentHtml: currentHtml },
                  {
                    onSuccess: () => {
                      window.open(`/templates/${templateId}/print-preview`, '_blank');
                    },
                  }
                );
              }
            }}
            disabled={updateMutation.isPending || !name.trim()}
            data-testid="button-print-preview"
          >
            <Printer className="h-4 w-4 mr-2" />
            Podgląd wydruku
          </Button>
          <Button
            onClick={handleSave}
            disabled={updateMutation.isPending}
            data-testid="button-save"
          >
            <Save className="h-4 w-4 mr-2" />
            {updateMutation.isPending ? 'Zapisywanie...' : 'Zapisz'}
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nazwa szablonu"
            className="text-lg font-semibold"
            data-testid="input-template-name"
          />
        </CardHeader>
        <CardContent className="p-0">
          {/* Pasek narzędzi NAD edytorem - sticky */}
          <div className="sticky top-0 z-50 bg-background border-b p-4 flex gap-2 flex-wrap items-center">
            {/* Przycisk § paragraf */}
            <Button
              variant="outline"
              size="sm"
              onClick={() => insertVariable('§')}
              title="Wstaw symbol paragrafu"
              data-testid="button-insert-paragraph"
            >
              §
            </Button>
            
            {/* Menu zmiennych z bazy */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" data-testid="button-insert-variable">
                  <ChevronDown className="mr-2 h-4 w-4" />
                  Wstaw zmienną
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-56">
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger>Sprzedawca (firma)</DropdownMenuSubTrigger>
                  <DropdownMenuSubContent>
                    <DropdownMenuItem onClick={() => insertVariable('{{firma_nazwa}}')} data-testid="var-firma-nazwa">
                      Nazwa firmy
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => insertVariable('{{firma_adres}}')} data-testid="var-firma-adres">
                      Adres
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => insertVariable('{{firma_nip}}')} data-testid="var-firma-nip">
                      NIP
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => insertVariable('{{firma_reprezentant}}')} data-testid="var-firma-reprezentant">
                      Reprezentant
                    </DropdownMenuItem>
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
                
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger>Nabywca (klient)</DropdownMenuSubTrigger>
                  <DropdownMenuSubContent>
                    <DropdownMenuItem onClick={() => insertVariable('{{klient_firma}}')} data-testid="var-klient-firma">
                      Nazwa firmy
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => insertVariable('{{klient_adres}}')} data-testid="var-klient-adres">
                      Adres
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => insertVariable('{{klient_nip}}')} data-testid="var-klient-nip">
                      NIP
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => insertVariable('{{klient_reprezentant}}')} data-testid="var-klient-reprezentant">
                      Reprezentant
                    </DropdownMenuItem>
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
                
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => insertVariable('{{logo_firmy}}')} data-testid="var-logo">
                  Logo firmy
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => insertVariable('{{stopka_firmy}}')} data-testid="var-stopka">
                  Stopka dokumentu
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            {/* Przycisk Zdefiniuj zmienną */}
            <Button
              variant="outline"
              size="sm"
              onClick={openVariableDialog}
              title="Zaznacz tekst i kliknij aby zdefiniować zmienną"
              data-testid="button-define-variable"
            >
              <Variable className="mr-2 h-4 w-4" />
              Zdefiniuj zmienną
            </Button>
            
            {/* Przycisk Sprzedawca | Nabywca */}
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                if (editorRef.current) {
                  const tableHTML = `
                    <table style="width: 100%; border-collapse: collapse; margin: 20px 0;">
                      <tbody>
                        <tr>
                          <td style="width: 50%; padding: 10px; vertical-align: top; border: 1px solid #ddd;">
                            <strong>Sprzedawca</strong><br>{{dane_mojej_firmy}}
                          </td>
                          <td style="width: 50%; padding: 10px; vertical-align: top; border: 1px solid #ddd;">
                            <strong>Nabywca</strong><br>{{dane_klienta}}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  `;
                  editorRef.current.model.change(() => {
                    const insertPosition = editorRef.current.model.document.selection.getFirstPosition();
                    const viewFragment = editorRef.current.data.processor.toView(tableHTML);
                    const modelFragment = editorRef.current.data.toModel(viewFragment);
                    editorRef.current.model.insertContent(modelFragment, insertPosition);
                  });
                }
              }}
              data-testid="button-insert-seller-buyer-table"
            >
              Sprzedawca | Nabywca
            </Button>
            
            {/* Przycisk Pola podpisów */}
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                if (editorRef.current) {
                  const tableHTML = `
                    <table data-signature-table="true" style="width: 90%; margin: 24px auto; border-collapse: collapse; border: none;">
                      <tbody>
                        <tr>
                          <td style="width: 50%; padding: 0; vertical-align: top;">{{SIGNATURE_BUYER}}</td>
                          <td style="width: 50%; padding: 0; vertical-align: top;">{{SIGNATURE_SELLER}}</td>
                        </tr>
                      </tbody>
                    </table>
                  `;
                  editorRef.current.model.change(() => {
                    const insertPosition = editorRef.current.model.document.selection.getFirstPosition();
                    const viewFragment = editorRef.current.data.processor.toView(tableHTML);
                    const modelFragment = editorRef.current.data.toModel(viewFragment);
                    editorRef.current.model.insertContent(modelFragment, insertPosition);
                  });
                }
              }}
              data-testid="button-insert-signature-table"
            >
              Pola podpisów
            </Button>
            
            {/* Menu klauzul */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" data-testid="button-insert-clause">
                  <Scale className="h-4 w-4 mr-2" />
                  § Klauzule
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-56">
                <DropdownMenuItem onClick={() => insertClause(legalClauses.rodo)} data-testid="clause-rodo">
                  Klauzula RODO
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => insertClause(legalClauses.poufnosc)} data-testid="clause-poufnosc">
                  Klauzula poufności
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => insertClause(legalClauses.odstapienie)} data-testid="clause-odstapienie">
                  Prawo odstąpienia
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => insertClause(legalClauses.kary)} data-testid="clause-kary">
                  Kary umowne
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => insertClause(legalClauses.platnosc)} data-testid="clause-platnosc">
                  Warunki płatności
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => insertClause(legalClauses.gwarancja)} data-testid="clause-gwarancja">
                  Gwarancja
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => insertClause(legalClauses.sad)} data-testid="clause-sad">
                  Właściwość sądu
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
          
          {/* Edytor CKEditor */}
          <div 
            ref={editorContainerRef}
            className="min-h-[600px] relative bg-white" 
            data-testid="editor-container"
          >
            <style>{`
              .ck.ck-editor__main > .ck-editor__editable {
                padding: 1.5cm;
                min-height: 29.7cm;
                background: white;
              }
            `}</style>
            <CKEditor
              editor={ClassicEditor}
              config={editorConfig}
              data={content}
              onReady={(editor) => {
                editorRef.current = editor;
                
                editor.editing.view.change((writer) => {
                  const root = editor.editing.view.document.getRoot();
                  if (root) {
                    writer.addClass('contract-content', root);
                  }
                });
                
                const styleElement = editor.ui.view.element?.ownerDocument.createElement('style');
                if (styleElement) {
                  styleElement.textContent = SHARED_CONTRACT_CSS;
                  editor.ui.view.element?.ownerDocument.head.appendChild(styleElement);
                }
              }}
              onChange={(event, editor) => {
                setContent(editor.getData());
              }}
            />
            {contentHeight > 0 && <PageBreakOverlay contentHeight={contentHeight} showMargins={true} />}
          </div>
        </CardContent>
      </Card>

      {/* Dialog definiowania zmiennej */}
      <Dialog open={variableDialogOpen} onOpenChange={setVariableDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Zdefiniuj zmienną</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <Label>Zaznaczony tekst:</Label>
              <div className="mt-1 p-2 bg-muted rounded text-sm font-mono">
                {selectedText}
              </div>
            </div>
            <div>
              <Label>Nazwa zmiennej:</Label>
              <div className="mt-1 p-2 bg-muted rounded text-sm font-mono">
                {`{{${selectedText.replace(/\s+/g, '_')}}}`}
              </div>
            </div>
            <div>
              <Label className="mb-2 block">Wybierz typ zmiennej:</Label>
              <div className="grid grid-cols-3 gap-2">
                <Button
                  variant="outline"
                  onClick={() => createVariable('text')}
                  className="flex flex-col items-center py-4"
                  data-testid="button-var-type-text"
                >
                  <Type className="h-6 w-6 mb-1" />
                  <span className="text-xs">Tekstowa</span>
                </Button>
                <Button
                  variant="outline"
                  onClick={() => createVariable('date')}
                  className="flex flex-col items-center py-4"
                  data-testid="button-var-type-date"
                >
                  <Calendar className="h-6 w-6 mb-1" />
                  <span className="text-xs">Data</span>
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    if (!variableListOptions.trim()) {
                      setVariableListOptions('Opcja1,Opcja2,Opcja3');
                    }
                  }}
                  className="flex flex-col items-center py-4"
                  data-testid="button-var-type-list-expand"
                >
                  <ListOrdered className="h-6 w-6 mb-1" />
                  <span className="text-xs">Lista</span>
                </Button>
              </div>
            </div>
            {variableListOptions && (
              <div className="space-y-2">
                <Label htmlFor="list-options">Opcje listy (oddzielone przecinkami):</Label>
                <Input
                  id="list-options"
                  value={variableListOptions}
                  onChange={(e) => setVariableListOptions(e.target.value)}
                  placeholder="Opcja1,Opcja2,Opcja3"
                  data-testid="input-list-options"
                />
                <Button
                  onClick={() => createVariable('list')}
                  className="w-full"
                  data-testid="button-create-list-variable"
                >
                  Utwórz zmienną listę
                </Button>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
