import puppeteer from 'puppeteer';
import { SHARED_CONTRACT_CSS, PDF_PAGE_CSS } from '../../shared/contract-styles.js';

interface SignatureData {
  buyerSignature?: string;
  sellerSignature?: string;
  sellerStamp?: string;
  buyerSignerName?: string;
  sellerSignerName?: string;
  signatureTimestamp?: string;
  sellerSignatureTimestamp?: string;
  buyerTimestamp?: string;
  sellerTimestamp?: string;
  showTimestamp?: boolean;
}

export class PdfService {
  private formatPolishDate(isoTimestamp: string): string {
    try {
      const date = new Date(isoTimestamp);
      if (isNaN(date.getTime())) return isoTimestamp;

      const fmt = new Intl.DateTimeFormat('pl-PL', {
        timeZone: 'Europe/Warsaw',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      });

      const parts = Object.fromEntries(fmt.formatToParts(date).map(p => [p.type, p.value]));
      return `Data: ${parts.day}. ${parts.month}. ${parts.year}, ${parts.hour}:${parts.minute}`;
    } catch {
      return isoTimestamp;
    }
  }

  private renderSignatureCell(label: string, signature?: string, name?: string, timestamp?: string, stamp?: string): string {
    const stampContent = stamp
      ? `<div style="text-align: center; margin-bottom: 4px;"><img src="${stamp}" style="max-width: 100%; height: auto; max-height: 60px; object-fit: contain;" alt="Pieczątka" /></div>`
      : '';
    const signatureContent = signature 
      ? `<img src="${signature}" style="width: 100%; height: auto; max-height: 90px; object-fit: contain;" alt="${label}" />`
      : `<div style="width: 100px; border-top: 2px solid #333;"></div>`;
    
    const infoParts: string[] = [];
    if (timestamp) {
      const formattedDate = this.formatPolishDate(timestamp);
      infoParts.push(`<div style="font-size: 11px; color: #555;">${formattedDate}</div>`);
    }
    if (name) {
      infoParts.push(`<div style="font-size: 12px; color: #333; font-weight: 500; margin-top: 4px;">${name}</div>`);
    }
    const infoHtml = infoParts.join('');
    
    return `
      <td style="width: 50%; border: 1px solid #e0e0e0; border-radius: 4px; vertical-align: top; padding: 0;">
        <div style="background: #f5f5f5; padding: 6px 12px; font-weight: 600; font-size: 12px; color: #333; border-bottom: 1px solid #e0e0e0;">${label}</div>
        <div style="display: flex; align-items: center; padding: 10px 12px; min-height: 100px;">
          <div style="flex: 0 0 50%; display: flex; flex-direction: column; align-items: center; justify-content: center;">
            ${stampContent}
            ${signatureContent}
          </div>
          <div style="flex: 0 0 50%; padding-left: 10px;">
            ${infoHtml || '<div style="color: #999; font-size: 10px;">Brak danych</div>'}
          </div>
        </div>
      </td>
    `;
  }

  private renderSignatureRow(buyerSig?: string, sellerSig?: string, buyerName?: string, sellerName?: string, buyerTimestamp?: string, sellerTimestamp?: string, sellerStamp?: string): string {
    const buyerCell = this.renderSignatureCell('Podpis kupującego', buyerSig, buyerName, buyerTimestamp);
    const sellerCell = this.renderSignatureCell('Podpis sprzedającego', sellerSig, sellerName, sellerTimestamp, sellerStamp);
    
    return `
      <table style="width: 96%; margin: 16px auto 0 auto; border-collapse: separate; border-spacing: 16px 0; page-break-inside: avoid;">
        <tr>
          ${buyerCell}
          ${sellerCell}
        </tr>
      </table>
    `;
  }

  private renderSingleSignature(label: string, signature?: string, name?: string, timestamp?: string, embedded: boolean = false, stamp?: string): string {
    const stampContent = stamp
      ? `<div style="text-align: center; margin-bottom: 4px;"><img src="${stamp}" style="max-width: 100%; height: auto; max-height: 60px; object-fit: contain;" alt="Pieczątka" /></div>`
      : '';
    const signatureContent = signature 
      ? `<img src="${signature}" style="width: 100%; height: auto; max-height: 260px; object-fit: contain;" alt="${label}" />`
      : `<div style="width: 100px; border-top: 2px solid #333;"></div>`;
    
    const infoParts: string[] = [];
    if (timestamp) {
      const formattedDate = this.formatPolishDate(timestamp);
      infoParts.push(`<div style="font-size: 11px; color: #555;">${formattedDate}</div>`);
    }
    if (name) {
      infoParts.push(`<div style="font-size: 12px; color: #333; font-weight: 500; margin-top: 4px;">${name}</div>`);
    }
    const infoHtml = infoParts.join('');
    
    // embedded=true: placeholder jest wewnątrz komórki tabeli szablonu (SIGNATURE_BUYER/SELLER)
    // embedded=false: placeholder jest samodzielny (SIGNATURE_AREA z dwoma wystąpieniami)
    if (embedded) {
      return `
        <div data-signature-block="true" style="width: 100%;">
          <div style="background: #f5f5f5; padding: 4px 10px; font-weight: 600; font-size: 12px; color: #333; border-left: 1px solid #e0e0e0; border-right: 1px solid #e0e0e0;">${label}</div>
          <div style="display: flex; align-items: center; padding: 8px 10px; border: 1px solid #e0e0e0; border-top: 1px solid #e0e0e0;">
            <div style="flex: 0 0 50%; display: flex; flex-direction: column; align-items: center; justify-content: center;">
              ${stampContent}
              ${signatureContent}
            </div>
            <div style="flex: 0 0 50%; padding-left: 10px;">
              ${infoHtml || '<div style="color: #999; font-size: 10px;">Brak danych</div>'}
            </div>
          </div>
        </div>
      `;
    }
    
    return `
      <div data-signature-block="true" style="border: 1px solid #e0e0e0; border-radius: 4px; overflow: hidden; width: 47%; margin: 16px auto 0 auto;">
        <div style="background: #f5f5f5; padding: 4px 10px; font-weight: 600; font-size: 12px; color: #333; border-bottom: 1px solid #e0e0e0;">${label}</div>
        <div style="display: flex; align-items: center; padding: 8px 10px;">
          <div style="flex: 0 0 50%; display: flex; flex-direction: column; align-items: center; justify-content: center;">
            ${stampContent}
            ${signatureContent}
          </div>
          <div style="flex: 0 0 50%; padding-left: 10px;">
            ${infoHtml || '<div style="color: #999; font-size: 10px;">Brak danych</div>'}
          </div>
        </div>
      </div>
    `;
  }

  async generatePDF(html: string, signatures?: SignatureData): Promise<Buffer> {
    let browser;
    
    try {
      browser = await puppeteer.launch({
        headless: true,
        executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || '/nix/store/zi4f80l169xlmivz8vja8wlphq74qqk0-chromium-125.0.6422.141/bin/chromium-browser',
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--disable-accelerated-2d-canvas',
          '--no-first-run',
          '--no-zygote',
          '--disable-gpu'
        ]
      });

      const page = await browser.newPage();
      
      let processedHtml = html;
      
      if (signatures) {
        // Normalize timestamps - explicit buyer/seller separation
        // buyerTimestamp is the new explicit name, signatureTimestamp is legacy (always buyer)
        // sellerTimestamp is the new explicit name, sellerSignatureTimestamp is legacy (always seller)
        const showTs = signatures.showTimestamp !== false;
        const buyerTs = showTs 
          ? (signatures.buyerTimestamp || signatures.signatureTimestamp) 
          : undefined;
        const sellerTs = showTs 
          ? (signatures.sellerTimestamp || signatures.sellerSignatureTimestamp) 
          : undefined;
        
        const hasSignatureBuyer = /{{SIGNATURE_BUYER}}/i.test(html);
        const hasSignatureSeller = /{{SIGNATURE_SELLER}}/i.test(html);
        const hasSignatureArea = /{{SIGNATURE_AREA}}/i.test(html);
        const hasAnySignatureVariable = hasSignatureBuyer || hasSignatureSeller || hasSignatureArea;
        
        if (hasSignatureBuyer) {
          const singleSig = this.renderSingleSignature(
            'Podpis kupującego',
            signatures.buyerSignature,
            signatures.buyerSignerName,
            buyerTs,
            true // embedded - placeholder jest wewnątrz komórki tabeli szablonu
          );
          processedHtml = processedHtml.replace(/{{SIGNATURE_BUYER}}/g, singleSig);
        }
        
        if (hasSignatureSeller) {
          const singleSig = this.renderSingleSignature(
            'Podpis sprzedającego',
            signatures.sellerSignature,
            signatures.sellerSignerName,
            sellerTs,
            true,
            signatures.sellerStamp
          );
          processedHtml = processedHtml.replace(/{{SIGNATURE_SELLER}}/g, singleSig);
        }
        
        if (hasSignatureArea) {
          const placeholderCount = (processedHtml.match(/{{SIGNATURE_AREA}}/gi) || []).length;
          
          if (placeholderCount === 2) {
            const firstPos = processedHtml.indexOf('{{SIGNATURE_AREA}}');
            const contextAfter = processedHtml.substring(firstPos, firstPos + 100).toLowerCase();
            
            const isSeller = /(sprzedaw|sprzedaj|sprzedając|seller)/i.test(contextAfter);
            const isBuyer = /(nabyw|kupuj|klient|buyer)/i.test(contextAfter);
            
            const sellerSig = this.renderSingleSignature(
              'Podpis sprzedającego',
              signatures.sellerSignature,
              signatures.sellerSignerName,
              sellerTs,
              false,
              signatures.sellerStamp
            );
            
            const buyerSig = this.renderSingleSignature(
              'Podpis kupującego',
              signatures.buyerSignature,
              signatures.buyerSignerName,
              buyerTs
            );
            
            if (isSeller && !isBuyer) {
              processedHtml = processedHtml.replace(/{{SIGNATURE_AREA}}/i, sellerSig);
              processedHtml = processedHtml.replace(/{{SIGNATURE_AREA}}/i, buyerSig);
            } else if (isBuyer && !isSeller) {
              processedHtml = processedHtml.replace(/{{SIGNATURE_AREA}}/i, buyerSig);
              processedHtml = processedHtml.replace(/{{SIGNATURE_AREA}}/i, sellerSig);
            } else {
              const fullTable = this.renderSignatureRow(
                signatures.buyerSignature,
                signatures.sellerSignature,
                signatures.buyerSignerName,
                signatures.sellerSignerName,
                buyerTs,
                sellerTs,
                signatures.sellerStamp
              );
              processedHtml = processedHtml.replace(/{{SIGNATURE_AREA}}/i, fullTable);
              processedHtml = processedHtml.replace(/{{SIGNATURE_AREA}}/gi, '');
            }
          } else {
            const fullTable = this.renderSignatureRow(
              signatures.buyerSignature,
              signatures.sellerSignature,
              signatures.buyerSignerName,
              signatures.sellerSignerName,
              buyerTs,
              sellerTs,
              signatures.sellerStamp
            );
            
            processedHtml = processedHtml.replace(/{{SIGNATURE_AREA}}/i, fullTable);
            processedHtml = processedHtml.replace(/{{SIGNATURE_AREA}}/gi, '');
          }
        } else if (!hasAnySignatureVariable) {
          const fullTable = this.renderSignatureRow(
            signatures.buyerSignature,
            signatures.sellerSignature,
            signatures.buyerSignerName,
            signatures.sellerSignerName,
            buyerTs,
            sellerTs,
            signatures.sellerStamp
          );
          
          processedHtml += fullTable;
        }
      }
      
      const fullHtml = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="UTF-8">
          <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
          <style>
            ${PDF_PAGE_CSS}
            ${SHARED_CONTRACT_CSS}
          </style>
        </head>
        <body>
          <div class="contract-content">
            ${processedHtml}
          </div>
        </body>
        </html>
      `;
      
      await page.setViewport({
        width: 1024,
        height: 1400,
        deviceScaleFactor: 1
      });
      
      await page.setContent(fullHtml, {
        waitUntil: 'networkidle0'
      });
      
      const pdfBuffer = await page.pdf({
        format: 'A4',
        printBackground: true,
        preferCSSPageSize: true
      });
      
      return Buffer.from(pdfBuffer);
      
    } finally {
      if (browser) {
        await browser.close();
      }
    }
  }
}

export const pdfService = new PdfService();
