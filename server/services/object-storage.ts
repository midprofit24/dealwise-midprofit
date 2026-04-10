import { db } from '../db';
import { contracts } from '@shared/schema';
import { eq } from 'drizzle-orm';

export class ObjectStorageService {
  constructor() {
    console.log('Using Neon database for PDF storage');
  }

  async uploadPDF(buffer: Buffer, contractId: number, contractNumber?: string): Promise<string> {
    const safeNumber = contractNumber ? contractNumber.replace(/[\/\\:*?"<>|]/g, '-') : String(contractId);
    const filename = `${safeNumber}_${Date.now()}.pdf`;
    const base64 = buffer.toString('base64');
    await db.update(contracts)
      .set({ pdfDataB64: base64 })
      .where(eq(contracts.id, contractId));
    return filename;
  }

  getDisplayFilename(contractNumber: string | null | undefined, contractId?: number): string {
    if (contractNumber) {
      const safeNumber = contractNumber.replace(/[\/\\:*?"<>|]/g, '-');
      return `${safeNumber}.pdf`;
    }
    return contractId ? `umowa_${contractId}.pdf` : 'umowa.pdf';
  }

  async downloadPDF(key: string): Promise<Buffer> {
    const [contract] = await db.select({ pdfDataB64: contracts.pdfDataB64 })
      .from(contracts)
      .where(eq(contracts.pdfUrl, key));
    if (!contract || !contract.pdfDataB64) {
      throw new Error(`PDF nie został znaleziony: ${key}`);
    }
    return Buffer.from(contract.pdfDataB64, 'base64');
  }

  async deletePDF(key: string): Promise<void> {
    await db.update(contracts)
      .set({ pdfDataB64: null })
      .where(eq(contracts.pdfUrl, key));
  }

  async listContractPDFs(contractId: number): Promise<string[]> {
    const [contract] = await db.select({ pdfUrl: contracts.pdfUrl, pdfDataB64: contracts.pdfDataB64 })
      .from(contracts)
      .where(eq(contracts.id, contractId));
    if (contract?.pdfUrl && contract?.pdfDataB64) return [contract.pdfUrl];
    return [];
  }

  getDownloadPath(contractId: number): string {
    return `/api/contracts/${contractId}/download`;
  }
}

export const objectStorage = new ObjectStorageService();
