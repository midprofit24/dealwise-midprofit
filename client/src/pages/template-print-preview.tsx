import { useEffect, useState, useRef } from 'react';
import { useRoute } from 'wouter';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Printer, X } from 'lucide-react';
import { PageBreakOverlay, useContentPagination } from '@/components/pagination-overlay';
import { SHARED_CONTRACT_CSS, PDF_PAGE_CSS } from '@shared/contract-styles';
import type { Template } from '@shared/schema';

export default function TemplatePrintPreview() {
  const [, params] = useRoute('/templates/:id/print-preview');
  const templateId = params?.id;
  const [content, setContent] = useState('');
  const previewContainerRef = useRef<HTMLDivElement>(null);
  
  const contentHeight = useContentPagination(previewContainerRef);

  const { data: template } = useQuery<Template>({
    queryKey: ['/api/templates', templateId],
    enabled: !!templateId,
  });

  useEffect(() => {
    if (template?.contentHtml) {
      setContent(template.contentHtml);
    }
  }, [template]);

  const handlePrint = () => {
    window.print();
  };

  const handleClose = () => {
    window.close();
  };

  return (
    <>
      <style>{`
        ${PDF_PAGE_CSS}
        ${SHARED_CONTRACT_CSS}
        
        @media print {
          .no-print {
            display: none !important;
          }
          body {
            margin: 0;
            padding: 0;
          }
        }

        @media screen {
          body {
            background: #525659;
            padding: 2rem;
          }
          .print-preview-page {
            background: white;
            box-shadow: 0 0 10px rgba(0,0,0,0.3);
            margin: 0 auto 2rem auto;
            width: 210mm;
            min-height: 297mm;
            padding: 1.5cm;
            box-sizing: border-box;
          }
        }
      `}</style>

      <div className="no-print fixed top-0 left-0 right-0 z-50 bg-background border-b p-4">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div>
            <h1 className="text-xl font-semibold">Podgląd wydruku: {template?.name}</h1>
            <p className="text-sm text-muted-foreground mt-1">
              Tak będzie wyglądać umowa w PDF - sprawdź page breaks
            </p>
          </div>
          <div className="flex gap-2">
            <Button onClick={handlePrint} data-testid="button-print">
              <Printer className="h-4 w-4 mr-2" />
              Drukuj
            </Button>
            <Button variant="outline" onClick={handleClose} data-testid="button-close">
              <X className="h-4 w-4 mr-2" />
              Zamknij
            </Button>
          </div>
        </div>
      </div>

      <div className="pt-24">
        <div className="print-preview-page" ref={previewContainerRef}>
          <div className="relative">
            <div
              className="contract-content"
              dangerouslySetInnerHTML={{ __html: content }}
            />
            <PageBreakOverlay contentHeight={contentHeight} />
          </div>
        </div>
      </div>
    </>
  );
}
