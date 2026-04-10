import type { Express, Response } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { authMiddleware, generateToken, type AuthRequest, canViewAll, canCreate, canEditAll, canDeleteAll, isAdmin, hasPermission } from "./middleware/auth";
import bcrypt from "bcrypt";
import { loginSchema, registerSchema, PERMISSION_MODULES } from "@shared/schema";
import multer from "multer";
import { objectStorage } from "./services/object-storage";
import { pdfService } from "./services/pdf";
import { emailService } from "./services/email";
import { z } from "zod";
import { registerObjectStorageRoutes } from "./replit_integrations/object_storage";

// Helper to get the base URL of the server for absolute URLs
export function getServerBaseUrl(): string {
  // Custom domain – highest priority
  if (process.env.APP_BASE_URL) {
    return process.env.APP_BASE_URL;
  }
  // In development on Replit
  if (process.env.REPLIT_DEV_DOMAIN) {
    return `https://${process.env.REPLIT_DEV_DOMAIN}`;
  }
  // In production deployment 
  if (process.env.REPLIT_DEPLOYMENT) {
    return `https://${process.env.REPLIT_DEPLOYMENT}`;
  }
  // Legacy Replit deployment format
  if (process.env.REPL_SLUG && process.env.REPL_OWNER) {
    return `https://${process.env.REPL_SLUG}.${process.env.REPL_OWNER}.repl.co`;
  }
  // Fallback for local development
  return 'http://localhost:5000';
}

// Helper to convert relative object path to absolute URL
export function getAbsoluteObjectUrl(objectPath: string | null | undefined): string {
  if (!objectPath) return '';
  if (objectPath.startsWith('http://') || objectPath.startsWith('https://')) {
    return objectPath;
  }
  return `${getServerBaseUrl()}${objectPath}`;
}

async function migrateLegacySignatures() {
  try {
    const allUsers = await storage.getAllUsers();
    for (const user of allUsers) {
      if (user.signatureDataUrl) {
        const existing = await storage.getUserSignatures(user.id);
        if (existing.length === 0) {
          await storage.createUserSignature({
            userId: user.id,
            label: 'Podpis główny (migrowany)',
            signatureDataUrl: user.signatureDataUrl,
            stampDataUrl: null,
            isDefault: true,
          });
          console.log(`Migrated legacy signature for user ${user.id} (${user.email})`);
        }
        await storage.updateUser(user.id, { signatureDataUrl: null });
      }
    }
  } catch (err) {
    console.error('Legacy signature migration error:', err);
  }
}

export async function registerRoutes(app: Express): Promise<Server> {
  migrateLegacySignatures();
  
  // Register object storage routes for file uploads
  registerObjectStorageRoutes(app);
  
  // Multer setup for file uploads
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: 10 * 1024 * 1024, // 10MB limit
    },
    fileFilter: (req, file, cb) => {
      if (file.mimetype === 'application/pdf') {
        cb(null, true);
      } else {
        cb(new Error('Tylko pliki PDF są dozwolone'));
      }
    },
  });

  // Auth endpoints (public)
  app.post("/api/auth/login", async (req, res) => {
    try {
      const { email, password } = loginSchema.parse(req.body);
      
      const user = await storage.getUserByEmail(email);
      if (!user) {
        return res.status(401).json({ message: "Nieprawidłowy email lub hasło" });
      }

      const isValid = await bcrypt.compare(password, user.passwordHash);
      if (!isValid) {
        return res.status(401).json({ message: "Nieprawidłowy email lub hasło" });
      }

      if (!user.isActive) {
        return res.status(401).json({ message: "Konto nieaktywne" });
      }

      const role = await storage.getRole(user.roleId);
      const token = generateToken(user.id);

      const { passwordHash, ...userWithoutPassword } = user;
      
      res.json({
        user: {
          ...userWithoutPassword,
          role,
        },
        token,
      });
    } catch (error: any) {
      res.status(400).json({ message: error.message || "Błąd logowania" });
    }
  });

  app.post("/api/auth/register", async (req, res) => {
    try {
      const { email, password, firstName, lastName, roleId } = registerSchema.parse(req.body);
      
      const existing = await storage.getUserByEmail(email);
      if (existing) {
        return res.status(400).json({ message: "Użytkownik z tym emailem już istnieje" });
      }

      const passwordHash = await bcrypt.hash(password, 10);
      
      const user = await storage.createUser({
        email,
        passwordHash,
        firstName,
        lastName,
        roleId,
        isActive: true,
      });

      const role = await storage.getRole(user.roleId);
      const token = generateToken(user.id);

      const { passwordHash: _, ...userWithoutPassword } = user;
      
      res.json({
        user: {
          ...userWithoutPassword,
          role,
        },
        token,
      });
    } catch (error: any) {
      res.status(400).json({ message: error.message || "Błąd rejestracji" });
    }
  });

  // Protected endpoints
  app.get("/api/auth/me", authMiddleware, async (req: AuthRequest, res) => {
    res.json(req.user);
  });

  // Clients
  app.get("/api/clients", authMiddleware, async (req, res) => {
    const clients = await storage.getAllClients();
    res.json(clients);
  });

  app.post("/api/clients", authMiddleware, async (req, res) => {
    try {
      const client = await storage.createClient(req.body);
      res.json(client);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.get("/api/clients/:id", authMiddleware, async (req, res) => {
    const client = await storage.getClient(parseInt(req.params.id));
    if (!client) {
      return res.status(404).json({ message: "Klient nie znaleziony" });
    }
    res.json(client);
  });

  app.put("/api/clients/:id", authMiddleware, async (req, res) => {
    try {
      const client = await storage.updateClient(parseInt(req.params.id), req.body);
      if (!client) {
        return res.status(404).json({ message: "Klient nie znaleziony" });
      }
      res.json(client);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.get("/api/clients/:id/contracts/count", authMiddleware, async (req, res) => {
    const contracts = await storage.getContractsByClientId(parseInt(req.params.id));
    res.json({ count: contracts.length });
  });

  // Template Categories
  app.get("/api/template-categories", authMiddleware, async (req, res) => {
    const categories = await storage.getAllTemplateCategories();
    res.json(categories);
  });

  app.post("/api/template-categories", authMiddleware, async (req, res) => {
    try {
      const category = await storage.createTemplateCategory(req.body);
      res.json(category);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.put("/api/template-categories/:id", authMiddleware, async (req, res) => {
    try {
      const category = await storage.updateTemplateCategory(parseInt(req.params.id), req.body);
      if (!category) {
        return res.status(404).json({ message: "Kategoria nie znaleziona" });
      }
      res.json(category);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.delete("/api/template-categories/:id", authMiddleware, async (req, res) => {
    try {
      await storage.deleteTemplateCategory(parseInt(req.params.id));
      res.json({ success: true });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // Templates
  app.get("/api/templates", authMiddleware, async (req, res) => {
    const templates = await storage.getAllTemplates();
    const categories = await storage.getAllTemplateCategories();
    const enriched = templates.map(t => ({
      ...t,
      category: categories.find(c => c.id === t.categoryId) || null,
    }));
    res.json(enriched);
  });

  app.post("/api/templates", authMiddleware, async (req, res) => {
    try {
      const template = await storage.createTemplate({
        name: req.body.name,
        displayName: req.body.displayName || null,
        prefix: req.body.prefix || null,
        categoryId: req.body.categoryId || null,
        contentHtml: req.body.contentHtml || '',
      });
      res.json(template);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.get("/api/templates/:id", authMiddleware, async (req, res) => {
    const template = await storage.getTemplate(parseInt(req.params.id));
    if (!template) {
      return res.status(404).json({ message: "Szablon nie znaleziony" });
    }
    res.json(template);
  });

  app.put("/api/templates/:id", authMiddleware, async (req, res) => {
    try {
      const template = await storage.updateTemplate(parseInt(req.params.id), req.body);
      if (!template) {
        return res.status(404).json({ message: "Szablon nie znaleziony" });
      }
      res.json(template);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.delete("/api/templates/:id", authMiddleware, async (req: AuthRequest, res) => {
    try {
      const user = req.user;
      if (!isAdmin(user)) {
        return res.status(403).json({ message: "Brak uprawnień do usuwania szablonów" });
      }
      
      const templateId = parseInt(req.params.id);
      
      // Check if template has any contracts
      const allContracts = await storage.getAllContracts();
      const contractsUsingTemplate = allContracts.filter(c => c.templateId === templateId);
      
      if (contractsUsingTemplate.length > 0) {
        return res.status(400).json({ 
          message: `Nie można usunąć szablonu - jest używany przez ${contractsUsingTemplate.length} umów(y). Najpierw usuń powiązane umowy.` 
        });
      }
      
      const deleted = await storage.deleteTemplate(templateId);
      if (!deleted) {
        return res.status(404).json({ message: "Szablon nie znaleziony" });
      }
      res.json({ success: true });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // Contracts
  app.get("/api/contracts", authMiddleware, async (req: AuthRequest, res) => {
    const user = req.user;
    let contracts;

    if (canViewAll(user, 'contracts')) {
      contracts = await storage.getAllContracts();
    } else {
      contracts = await storage.getContractsByUserId(user.id);
    }

    // Batch fetch all related data to avoid N+1 queries
    const clientIds = Array.from(new Set(contracts.map(c => c.clientId)));
    const templateIds = Array.from(new Set(contracts.map(c => c.templateId)));
    const userIds = Array.from(new Set(contracts.map(c => c.userId)));
    
    const [allClients, allTemplates, allUsers] = await Promise.all([
      storage.getClientsByIds(clientIds),
      storage.getTemplatesByIds(templateIds),
      storage.getUsersByIds(userIds),
    ]);
    
    const clientsMap = new Map(allClients.map(c => [c.id, c]));
    const templatesMap = new Map(allTemplates.map(t => [t.id, t]));
    const usersMap = new Map(allUsers.map(u => [u.id, u]));
    
    const enriched = contracts.map((contract) => {
      const client = clientsMap.get(contract.clientId);
      const template = templatesMap.get(contract.templateId);
      const contractUser = usersMap.get(contract.userId);
      
      return {
        ...contract,
        clientName: client?.fullName || 'Unknown',
        templateName: template?.name || 'Unknown',
        userName: contractUser ? `${contractUser.firstName} ${contractUser.lastName}` : 'Unknown',
      };
    });

    res.json(enriched);
  });

  app.get("/api/contracts/recent", authMiddleware, async (req: AuthRequest, res) => {
    const user = req.user;
    let contracts;

    if (canViewAll(user, 'contracts')) {
      contracts = await storage.getAllContracts();
    } else {
      contracts = await storage.getContractsByUserId(user.id);
    }

    // Sort by createdAt descending (newest first)
    const sortedContracts = [...contracts].sort((a, b) => {
      const dateA = new Date(a.createdAt).getTime();
      const dateB = new Date(b.createdAt).getTime();
      return dateB - dateA;
    });

    const recentContracts = sortedContracts.slice(0, 5);
    
    // Batch fetch related data
    const clientIds = Array.from(new Set(recentContracts.map(c => c.clientId)));
    const templateIds = Array.from(new Set(recentContracts.map(c => c.templateId)));
    
    const [allClients, allTemplates] = await Promise.all([
      storage.getClientsByIds(clientIds),
      storage.getTemplatesByIds(templateIds),
    ]);
    
    const clientsMap = new Map(allClients.map(c => [c.id, c]));
    const templatesMap = new Map(allTemplates.map(t => [t.id, t]));
    
    const enriched = recentContracts.map((contract) => {
      const client = clientsMap.get(contract.clientId);
      const template = templatesMap.get(contract.templateId);
      
      return {
        ...contract,
        clientName: client?.fullName || 'Unknown',
        templateName: template?.name || 'Unknown',
      };
    });

    res.json(enriched);
  });

  app.get("/api/contracts/:id", authMiddleware, async (req: AuthRequest, res) => {
    const contract = await storage.getContract(parseInt(req.params.id));
    if (!contract) {
      return res.status(404).json({ message: "Umowa nie znaleziona" });
    }

    const user = req.user;
    if (!canViewAll(user, 'contracts') && contract.userId !== user.id) {
      return res.status(403).json({ message: "Brak uprawnień" });
    }

    const client = await storage.getClient(contract.clientId);
    const template = await storage.getTemplate(contract.templateId);
    const contractUser = await storage.getUser(contract.userId);

    res.json({
      ...contract,
      clientName: client?.fullName || 'Unknown',
      templateName: template?.name || 'Unknown',
      userName: contractUser ? `${contractUser.firstName} ${contractUser.lastName}` : 'Unknown',
      templateContent: template?.contentHtml || '',
    });
  });

  app.post("/api/contracts", authMiddleware, async (req: AuthRequest, res) => {
    try {
      const template = await storage.getTemplate(req.body.templateId);
      let contractNumber = null;
      
      if (template?.prefix) {
        const year = new Date().getFullYear();
        const number = await storage.incrementContractSeriesNumber(template.prefix, year);
        contractNumber = `${template.prefix}/${year}/${String(number).padStart(3, '0')}`;
      }
      
      const contract = await storage.createContract({
        ...req.body,
        userId: req.userId!,
        contractNumber,
      });
      res.json(contract);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.put("/api/contracts/:id/sign", authMiddleware, async (req: AuthRequest, res) => {
    try {
      const contract = await storage.getContract(parseInt(req.params.id));
      if (!contract) {
        return res.status(404).json({ message: "Umowa nie znaleziona" });
      }

      const user = req.user;
      if (!canViewAll(user, 'contracts') && contract.userId !== user.id) {
        return res.status(403).json({ message: "Brak uprawnień" });
      }

      if (!req.body.buyerSignature || !req.body.sellerSignature) {
        return res.status(400).json({ message: "Podpisy klienta i sprzedawcy są wymagane" });
      }

      const now = new Date().toISOString();
      
      const updated = await storage.updateContract(parseInt(req.params.id), {
        status: 'SIGNED_DIGITAL',
        signatureDataUrl: req.body.buyerSignature,
        sellerSignatureDataUrl: req.body.sellerSignature,
        sellerStampDataUrl: req.body.sellerStampDataUrl || null,
        buyerSignerName: req.body.buyerSignerName || null,
        sellerSignerName: req.body.sellerSignerName || null,
        signatureTimestamp: now,
        sellerSignatureTimestamp: now,
        pdfUrl: null,
      });

      res.json(updated);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.post("/api/contracts/:id/prepare-manual", authMiddleware, async (req: AuthRequest, res) => {
    try {
      const contract = await storage.getContract(parseInt(req.params.id));
      if (!contract) {
        return res.status(404).json({ message: "Umowa nie znaleziona" });
      }

      const user = req.user;
      if (!canViewAll(user, 'contracts') && contract.userId !== user.id) {
        return res.status(403).json({ message: "Brak uprawnień" });
      }

      if (contract.status !== 'DRAFT') {
        return res.status(400).json({ message: "Tylko umowy w statusie DRAFT mogą być przygotowane do podpisu papierowego" });
      }

      const updated = await storage.updateContract(parseInt(req.params.id), {
        status: 'PENDING_MANUAL_SIGNATURE',
        signatureDataUrl: null,
        sellerSignatureDataUrl: null,
      });

      res.json(updated);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // PDF Generation and Management
  app.post("/api/contracts/:id/generate-pdf", authMiddleware, async (req: AuthRequest, res) => {
    try {
      const contractId = parseInt(req.params.id);
      const contract = await storage.getContract(contractId);
      
      if (!contract) {
        return res.status(404).json({ message: "Umowa nie znaleziona" });
      }

      const user = req.user;
      if (!canViewAll(user, 'contracts') && contract.userId !== user.id) {
        return res.status(403).json({ message: "Brak uprawnień" });
      }

      const client = await storage.getClient(contract.clientId);
      const template = await storage.getTemplate(contract.templateId);
      const companySettings = await storage.getCompanySettings();

      if (!client || !template) {
        return res.status(404).json({ message: "Nie znaleziono danych klienta lub szablonu" });
      }

      let html = template.contentHtml;

      const clientDataParts = [
        client.fullName,
        client.street,
        `${client.zipCode} ${client.city}`,
        `NIP: ${client.nip}`
      ];
      if (client.regon) clientDataParts.push(`REGON: ${client.regon}`);
      if (client.krs) clientDataParts.push(`KRS: ${client.krs}`);
      const clientData = clientDataParts.join('\n');

      const companyDataParts = [
        companySettings?.companyName ?? '',
        companySettings?.companyStreet ?? '',
        `${companySettings?.companyZip ?? ''} ${companySettings?.companyCity ?? ''}`,
        `NIP: ${companySettings?.companyNip ?? ''}`
      ];
      if (companySettings?.companyRegon) companyDataParts.push(`REGON: ${companySettings.companyRegon}`);
      if (companySettings?.companyKrs) companyDataParts.push(`KRS: ${companySettings.companyKrs}`);
      const companyData = companyDataParts.join('\n');

      // Generate logo HTML if logo URL is set
      let logoHtml = '';
      if (companySettings?.companyLogoUrl) {
        const logoUrl = getAbsoluteObjectUrl(companySettings.companyLogoUrl);
        logoHtml = `<div style="text-align: center; margin-bottom: 20px;">
          <img src="${logoUrl}" alt="Logo firmy" style="max-height: 80px; max-width: 200px; height: auto;" />
          ${companySettings.showDateUnderLogo ? `<div style="font-size: 12px; color: #666; margin-top: 5px;">${new Date().toLocaleDateString('pl-PL')}</div>` : ''}
        </div>`;
      }

      const systemVariables: Record<string, string> = {
        dane_klienta: clientData,
        dane_mojej_firmy: companyData,
        KLIENT_NAZWA: client.fullName ?? '',
        KLIENT_NIP: client.nip ?? '',
        KLIENT_REGON: client.regon ?? '',
        KLIENT_KRS: client.krs ?? '',
        KLIENT_ULICA: client.street ?? '',
        KLIENT_KOD: client.zipCode ?? '',
        KLIENT_MIASTO: client.city ?? '',
        KLIENT_POCZTA: client.postOffice ?? '',
        KLIENT_EMAIL: client.email ?? '',
        KLIENT_TELEFON: client.phone ?? '',
        FIRMA_NAZWA: companySettings?.companyName ?? '',
        FIRMA_NIP: companySettings?.companyNip ?? '',
        FIRMA_REGON: companySettings?.companyRegon ?? '',
        FIRMA_KRS: companySettings?.companyKrs ?? '',
        FIRMA_KOD: companySettings?.companyZip ?? '',
        FIRMA_MIASTO: companySettings?.companyCity ?? '',
        FIRMA_ULICA: companySettings?.companyStreet ?? '',
        FIRMA_KONTO: companySettings?.companyBankAccount ?? '',
        logo_firmy: logoHtml,
        stopka_firmy: companySettings?.documentFooterHtml ?? '',
      };

      const allVariables = {
        ...systemVariables,
        ...(contract.customVariables || {}),
      };

      const systemVariableNames = Object.keys(systemVariables);
      const signatureVariables = ['SIGNATURE_BUYER', 'SIGNATURE_SELLER', 'SIGNATURE_AREA'];
      
      for (const [key, value] of Object.entries(allVariables)) {
        if (signatureVariables.includes(key)) {
          continue;
        }
        const regex = new RegExp(`{{${key}(:[^}]+)?}}`, 'g');
        const isSystemVariable = systemVariableNames.includes(key);
        const sanitizedValue = (value ?? (isSystemVariable ? '' : `[${key}]`)).replace(/\n/g, '<br>');
        html = html.replace(regex, sanitizedValue);
      }

      const signatures = contract.status === 'PENDING_MANUAL_SIGNATURE' 
        ? {} 
        : {
            buyerSignature: contract.signatureDataUrl || undefined,
            sellerSignature: contract.sellerSignatureDataUrl || undefined,
            sellerStamp: contract.sellerStampDataUrl || undefined,
            buyerSignerName: contract.buyerSignerName || undefined,
            sellerSignerName: contract.sellerSignerName || undefined,
            signatureTimestamp: contract.signatureTimestamp || undefined,
            sellerSignatureTimestamp: contract.sellerSignatureTimestamp || undefined,
          };

      const pdfBuffer = await pdfService.generatePDF(html, signatures);

      const pdfKey = await objectStorage.uploadPDF(pdfBuffer, contractId, contract.contractNumber);

      await storage.updateContract(contractId, {
        pdfUrl: pdfKey,
      });

      res.json({ 
        pdfUrl: pdfKey,
        downloadPath: objectStorage.getDownloadPath(contractId)
      });
    } catch (error: any) {
      console.error('Error generating PDF:', error);
      res.status(500).json({ message: error.message || "Błąd podczas generowania PDF" });
    }
  });

  const downloadPDFHandler = async (req: AuthRequest, res: Response) => {
    try {
      const contractId = parseInt(req.params.id);
      const contract = await storage.getContract(contractId);

      if (!contract) {
        return res.status(404).json({ message: "Umowa nie znaleziona" });
      }

      const user = req.user;
      if (!canViewAll(user, 'contracts') && contract.userId !== user.id) {
        return res.status(403).json({ message: "Brak uprawnień" });
      }

      if (!contract.pdfUrl) {
        return res.status(404).json({ message: "PDF nie został wygenerowany" });
      }

      const pdfBuffer = await objectStorage.downloadPDF(contract.pdfUrl);
      const displayFilename = objectStorage.getDisplayFilename(contract.contractNumber, contractId);

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${displayFilename}"`);
      res.send(pdfBuffer);
    } catch (error: any) {
      console.error('Error downloading PDF:', error);
      res.status(500).json({ message: error.message || "Błąd podczas pobierania PDF" });
    }
  };

  app.get("/api/contracts/:id/download", authMiddleware, downloadPDFHandler);
  app.get("/api/contracts/:id/pdf", authMiddleware, downloadPDFHandler);

  app.put("/api/contracts/:id/upload-scan", authMiddleware, upload.single('scan'), async (req: AuthRequest, res) => {
    try {
      const contractId = parseInt(req.params.id);
      const contract = await storage.getContract(contractId);

      if (!contract) {
        return res.status(404).json({ message: "Umowa nie znaleziona" });
      }

      const user = req.user;
      if (!canViewAll(user, 'contracts') && contract.userId !== user.id) {
        return res.status(403).json({ message: "Brak uprawnień" });
      }

      if (!req.file) {
        return res.status(400).json({ message: "Brak pliku PDF" });
      }

      if (req.file.mimetype !== 'application/pdf') {
        return res.status(400).json({ message: "Tylko pliki PDF są dozwolone" });
      }

      if (contract.pdfUrl) {
        try {
          await objectStorage.deletePDF(contract.pdfUrl);
        } catch (error) {
          console.warn('Failed to delete old PDF:', error);
        }
      }

      const pdfKey = await objectStorage.uploadPDF(req.file.buffer, contractId, contract.contractNumber);

      const updated = await storage.updateContract(contractId, {
        pdfUrl: pdfKey,
        status: 'SIGNED_MANUAL',
      });

      res.json(updated);
    } catch (error: any) {
      console.error('Error uploading scan:', error);
      res.status(500).json({ message: error.message || "Błąd podczas przesyłania skanu" });
    }
  });

  app.post("/api/contracts/:id/send-email", authMiddleware, async (req: AuthRequest, res) => {
    try {
      const contractId = parseInt(req.params.id);
      const contract = await storage.getContract(contractId);

      if (!contract) {
        return res.status(404).json({ message: "Umowa nie znaleziona" });
      }

      const user = req.user;
      if (!canViewAll(user, 'contracts') && contract.userId !== user.id) {
        return res.status(403).json({ message: "Brak uprawnień" });
      }

      if (!contract.pdfUrl) {
        return res.status(404).json({ message: "PDF nie został wygenerowany. Wygeneruj PDF przed wysłaniem." });
      }

      const client = await storage.getClient(contract.clientId);
      if (!client) {
        return res.status(404).json({ message: "Klient nie znaleziony" });
      }

      const pdfBuffer = await objectStorage.downloadPDF(contract.pdfUrl);

      await emailService.sendContractEmail(contract, client, user, pdfBuffer);

      res.json({ message: 'Email wysłany' });
    } catch (error: any) {
      console.error('Error sending email:', error);
      res.status(500).json({ message: error.message || "Błąd podczas wysyłania emaila" });
    }
  });

  // Remote signature - Generate link
  app.post("/api/contracts/:id/generate-remote-link", authMiddleware, async (req: AuthRequest, res) => {
    try {
      const contractId = parseInt(req.params.id);
      const contract = await storage.getContract(contractId);

      if (!contract) {
        return res.status(404).json({ message: "Umowa nie znaleziona" });
      }

      const user = req.user;
      if (!canViewAll(user, 'contracts') && contract.userId !== user.id) {
        return res.status(403).json({ message: "Brak uprawnień" });
      }

      if (contract.status !== 'DRAFT') {
        return res.status(400).json({ message: "Tylko umowy w statusie szkic mogą być wysłane do podpisu zdalnego" });
      }

      // Check for saved signature (prefer new system, fallback to legacy)
      const userSignatures = await storage.getUserSignatures(user.id);
      const defaultSig = userSignatures.find(s => s.isDefault) || userSignatures[0];
      
      const hasSignature = defaultSig || user.signatureDataUrl;
      if (!hasSignature) {
        return res.status(400).json({ 
          message: "Aby wysłać umowę do podpisu zdalnego, musisz mieć zapisany podpis w profilu.",
          code: "NO_SIGNATURE"
        });
      }

      if (!user.autoSignEnabled) {
        return res.status(400).json({ 
          message: "Aby wysłać umowę do podpisu zdalnego, włącz automatyczne podpisywanie dokumentów w profilu.",
          code: "AUTO_SIGN_DISABLED"
        });
      }

      const generateRemoteLinkSchema = z.object({
        verificationType: z.enum(['NONE', 'DATA_VERIFICATION', 'CUSTOM_PASSWORD']),
        customPassword: z.string().optional(),
      });

      const { verificationType, customPassword } = generateRemoteLinkSchema.parse(req.body);

      if (verificationType === 'CUSTOM_PASSWORD' && !customPassword) {
        return res.status(400).json({ message: "Hasło jest wymagane dla opcji własnego hasła" });
      }

      // Generate unique token
      const crypto = await import('crypto');
      const token = crypto.randomBytes(32).toString('hex');
      
      // Token expires in 7 days
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + 7);

      const sellerSignedAt = new Date().toISOString();
      
      // Use saved signature (prefer new system, fallback to legacy)
      const sellerSigUrl = defaultSig?.signatureDataUrl || user.signatureDataUrl;
      const sellerStampUrl = defaultSig?.stampDataUrl || null;
      
      await storage.updateContract(contractId, {
        remoteSignatureToken: token,
        remoteVerificationType: verificationType,
        remotePassword: verificationType === 'CUSTOM_PASSWORD' ? customPassword : null,
        remoteTokenExpiresAt: expiresAt.toISOString(),
        sellerSignatureDataUrl: sellerSigUrl,
        sellerStampDataUrl: sellerStampUrl,
        sellerSignerName: `${user.firstName} ${user.lastName}`,
        sellerSignatureTimestamp: sellerSignedAt,
      });

      const client = await storage.getClient(contract.clientId);
      if (!client) {
        return res.status(404).json({ message: "Klient nie znaleziony" });
      }

      const signatureLink = `${getServerBaseUrl()}/public/sign/${token}`;
      
      // Build email preview
      const displayContractNumber = contract.contractNumber || `#${contract.id}`;
      let verificationInfo = '';
      if (verificationType === 'DATA_VERIFICATION') {
        verificationInfo = 'Hasło dostępu: Twój adres email + cyfry 2, 4, 7, 8 z numeru NIP';
      } else if (verificationType === 'CUSTOM_PASSWORD') {
        verificationInfo = 'Hasło dostępu otrzymasz osobno od naszego konsultanta.';
      }

      const emailPreview = {
        to: client.email,
        subject: `Umowa nr: ${displayContractNumber} do podpisu - ${client.fullName}`,
        body: `Dzień dobry,\n\nPrzesyłamy umowę do podpisu elektronicznego.\nKliknij poniższy link aby podpisać umowę:\n\n${signatureLink}\n\n${verificationInfo}`,
        link: signatureLink,
      };

      res.json({ 
        token, 
        link: signatureLink, 
        emailPreview,
        expiresAt: expiresAt.toISOString(),
      });
    } catch (error: any) {
      console.error('Error generating remote link:', error);
      res.status(500).json({ message: error.message || "Błąd podczas generowania linku" });
    }
  });

  // Remote signature - Send link via email
  app.post("/api/contracts/:id/send-remote-link", authMiddleware, async (req: AuthRequest, res) => {
    try {
      const contractId = parseInt(req.params.id);
      const contract = await storage.getContract(contractId);

      if (!contract) {
        return res.status(404).json({ message: "Umowa nie znaleziona" });
      }

      const user = req.user;
      if (!canViewAll(user, 'contracts') && contract.userId !== user.id) {
        return res.status(403).json({ message: "Brak uprawnień" });
      }

      if (!contract.remoteSignatureToken) {
        return res.status(400).json({ message: "Najpierw wygeneruj link do podpisu" });
      }

      const client = await storage.getClient(contract.clientId);
      if (!client) {
        return res.status(404).json({ message: "Klient nie znaleziony" });
      }

      const signatureLink = `${getServerBaseUrl()}/public/sign/${contract.remoteSignatureToken}`;
      
      await emailService.sendRemoteSignatureEmail(
        contract,
        client,
        user,
        signatureLink,
        contract.remoteVerificationType as 'NONE' | 'DATA_VERIFICATION' | 'CUSTOM_PASSWORD'
      );

      // Update status to PENDING_REMOTE_SIGNATURE
      await storage.updateContract(contractId, {
        status: 'PENDING_REMOTE_SIGNATURE',
        remoteSignerEmail: client.email,
      });

      res.json({ message: 'Link wysłany na email klienta' });
    } catch (error: any) {
      console.error('Error sending remote link:', error);
      res.status(500).json({ message: error.message || "Błąd podczas wysyłania linku" });
    }
  });

  // Public endpoints for remote signature (no auth required)
  
  // Get contract info for remote signature page
  app.get("/api/public/sign/:token", async (req, res) => {
    try {
      const { token } = req.params;
      const contract = await storage.getContractByRemoteToken(token);

      if (!contract) {
        return res.status(404).json({ message: "Link jest nieprawidłowy lub wygasł" });
      }

      // Check if token expired
      if (contract.remoteTokenExpiresAt) {
        const expiresAt = new Date(contract.remoteTokenExpiresAt);
        if (new Date() > expiresAt) {
          return res.status(410).json({ message: "Link wygasł. Skontaktuj się z nadawcą w celu uzyskania nowego linku." });
        }
      }

      // Check if already signed
      if (contract.status === 'SIGNED_REMOTE') {
        // If already downloaded, link is dead
        if (contract.remoteDownloadedAt) {
          return res.status(410).json({ message: "Umowa została już podpisana i pobrana. Link jest nieaktywny." });
        }
        // If signed but not downloaded, allow download
        return res.json({
          status: 'signed',
          canDownload: true,
          contractNumber: contract.contractNumber || `#${contract.id}`,
        });
      }

      // Return contract info (without sensitive data)
      const client = await storage.getClient(contract.clientId);
      const template = await storage.getTemplate(contract.templateId);

      res.json({
        status: 'pending',
        verificationType: contract.remoteVerificationType,
        contractNumber: contract.contractNumber || `#${contract.id}`,
        templateName: template?.displayName || template?.name || 'Umowa',
        clientEmail: client?.email ? client.email.replace(/(.{2})(.*)(@.*)/, '$1***$3') : '',
        clientNip: client?.nip ? `****${client.nip.slice(-4)}` : '',
      });
    } catch (error: any) {
      console.error('Error getting remote sign info:', error);
      res.status(500).json({ message: "Wystąpił błąd" });
    }
  });

  // Verify password for remote signature
  app.post("/api/public/sign/:token/verify", async (req, res) => {
    try {
      const { token } = req.params;
      const contract = await storage.getContractByRemoteToken(token);

      if (!contract) {
        return res.status(404).json({ message: "Link jest nieprawidłowy" });
      }

      // Check expiry
      if (contract.remoteTokenExpiresAt && new Date() > new Date(contract.remoteTokenExpiresAt)) {
        return res.status(410).json({ message: "Link wygasł" });
      }

      const verifySchema = z.object({
        email: z.string().email().optional(),
        nipDigits: z.string().optional(),
        password: z.string().optional(),
      });

      const { email, nipDigits, password } = verifySchema.parse(req.body);

      const client = await storage.getClient(contract.clientId);
      if (!client) {
        return res.status(500).json({ message: "Błąd weryfikacji" });
      }

      let verified = false;

      if (contract.remoteVerificationType === 'NONE') {
        verified = true;
      } else if (contract.remoteVerificationType === 'DATA_VERIFICATION') {
        // Verify email + NIP digits (2,4,7,8)
        const correctNipDigits = `${client.nip[1]}${client.nip[3]}${client.nip[6]}${client.nip[7]}`;
        if (email?.toLowerCase() === client.email.toLowerCase() && nipDigits === correctNipDigits) {
          verified = true;
        }
      } else if (contract.remoteVerificationType === 'CUSTOM_PASSWORD') {
        if (password === contract.remotePassword) {
          verified = true;
        }
      }

      if (!verified) {
        return res.status(401).json({ message: "Nieprawidłowe dane weryfikacyjne" });
      }

      // Get full contract content for display
      const template = await storage.getTemplate(contract.templateId);
      
      let previewHtml = template?.contentHtml || '';
      if (contract.customVariables) {
        Object.entries(contract.customVariables).forEach(([key, value]) => {
          const regex = new RegExp(`{{${key}(:[^}]+)?}}`, 'g');
          previewHtml = previewHtml.replace(regex, value as string);
        });
      }

      res.json({
        verified: true,
        contractContent: previewHtml,
        contractNumber: contract.contractNumber || `#${contract.id}`,
        templateName: template?.displayName || template?.name || 'Umowa',
      });
    } catch (error: any) {
      console.error('Error verifying remote sign:', error);
      res.status(500).json({ message: "Błąd weryfikacji" });
    }
  });

  // Submit remote signature
  app.post("/api/public/sign/:token/submit", async (req, res) => {
    try {
      const { token } = req.params;
      const contract = await storage.getContractByRemoteToken(token);

      if (!contract) {
        return res.status(404).json({ message: "Link jest nieprawidłowy" });
      }

      if (contract.status === 'SIGNED_REMOTE') {
        return res.status(400).json({ message: "Umowa została już podpisana" });
      }

      const submitSchema = z.object({
        signatureDataUrl: z.string().min(100, 'Podpis jest wymagany'),
        signerName: z.string().min(2, 'Imię i nazwisko jest wymagane'),
      });

      const { signatureDataUrl, signerName } = submitSchema.parse(req.body);

      const signedAt = new Date().toISOString();

      // Update contract with signature
      await storage.updateContract(contract.id, {
        signatureDataUrl: signatureDataUrl,
        buyerSignerName: signerName,
        signatureTimestamp: signedAt,
        remoteSignedAt: signedAt,
        remoteSignerName: signerName,
        status: 'SIGNED_REMOTE',
      });

      // Generate PDF
      const client = await storage.getClient(contract.clientId);
      const template = await storage.getTemplate(contract.templateId);
      const user = await storage.getUser(contract.userId);
      const settings = await storage.getCompanySettings();

      if (template && client && user) {
        let htmlContent = template.contentHtml;
        if (contract.customVariables) {
          Object.entries(contract.customVariables).forEach(([key, value]) => {
            const regex = new RegExp(`{{${key}(:[^}]+)?}}`, 'g');
            htmlContent = htmlContent.replace(regex, value as string);
          });
        }

        const pdfBuffer = await pdfService.generatePDF(htmlContent, {
          buyerSignature: signatureDataUrl,
          sellerSignature: contract.sellerSignatureDataUrl || undefined,
          sellerStamp: contract.sellerStampDataUrl || undefined,
          buyerSignerName: signerName,
          sellerSignerName: contract.sellerSignerName || `${user.firstName} ${user.lastName}`,
          buyerTimestamp: signedAt,
          sellerTimestamp: contract.sellerSignatureTimestamp || undefined,
          showTimestamp: settings?.showSignatureTimestamp ?? true,
        });

        const pdfPath = await objectStorage.uploadPDF(pdfBuffer, contract.id, contract.contractNumber);

        await storage.updateContract(contract.id, {
          pdfUrl: pdfPath,
        });
      }

      res.json({ 
        message: 'Umowa została podpisana',
        signedAt,
      });
    } catch (error: any) {
      console.error('Error submitting remote signature:', error);
      res.status(500).json({ message: error.message || "Błąd podczas podpisywania" });
    }
  });

  // Download signed PDF (one time only)
  app.get("/api/public/sign/:token/download", async (req, res) => {
    try {
      const { token } = req.params;
      const contract = await storage.getContractByRemoteToken(token);

      if (!contract) {
        return res.status(404).json({ message: "Link jest nieprawidłowy" });
      }

      if (contract.status !== 'SIGNED_REMOTE') {
        return res.status(400).json({ message: "Umowa nie została jeszcze podpisana" });
      }

      if (contract.remoteDownloadedAt) {
        return res.status(410).json({ message: "Umowa została już pobrana. Link jest nieaktywny." });
      }

      if (!contract.pdfUrl) {
        return res.status(404).json({ message: "PDF nie został wygenerowany" });
      }

      // Mark as downloaded
      await storage.updateContract(contract.id, {
        remoteDownloadedAt: new Date().toISOString(),
      });

      // Download and send PDF
      const pdfBuffer = await objectStorage.downloadPDF(contract.pdfUrl);
      const safeContractNumber = (contract.contractNumber || `${contract.id}`).replace(/\//g, '_');

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="Umowa_${safeContractNumber}.pdf"`);
      res.send(pdfBuffer);
    } catch (error: any) {
      console.error('Error downloading remote PDF:', error);
      res.status(500).json({ message: "Błąd podczas pobierania PDF" });
    }
  });

  // Stats
  app.get("/api/stats", authMiddleware, async (req: AuthRequest, res) => {
    const user = req.user;
    let contracts;

    if (canViewAll(user, 'contracts')) {
      contracts = await storage.getAllContracts();
    } else {
      contracts = await storage.getContractsByUserId(user.id);
    }

    const clients = await storage.getAllClients();

    const stats = {
      totalContracts: contracts.length,
      totalClients: clients.length,
      draftContracts: contracts.filter(c => c.status === 'DRAFT' || c.status === 'PENDING_MANUAL_SIGNATURE').length,
      signedDigitalContracts: contracts.filter(c => c.status === 'SIGNED_DIGITAL').length,
      signedManualContracts: contracts.filter(c => c.status === 'SIGNED_MANUAL').length,
      signedRemoteContracts: contracts.filter(c => c.status === 'SIGNED_REMOTE').length,
      pendingRemoteContracts: contracts.filter(c => c.status === 'PENDING_REMOTE_SIGNATURE').length,
    };

    res.json(stats);
  });

  // Users
  app.get("/api/users/me", authMiddleware, async (req: AuthRequest, res) => {
    res.json(req.user);
  });

  app.put("/api/users/me/smtp", authMiddleware, async (req: AuthRequest, res) => {
    try {
      const updated = await storage.updateUser(req.userId!, {
        userSmtpConfig: req.body,
      });
      res.json(updated);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.put("/api/profile", authMiddleware, async (req: AuthRequest, res) => {
    try {
      const updateProfileSchema = z.object({
        email: z.string().email('Nieprawidłowy adres email').optional(),
        password: z.string().min(6, 'Hasło musi mieć minimum 6 znaków').optional(),
        firstName: z.string().min(1, 'Imię jest wymagane').optional(),
        lastName: z.string().min(1, 'Nazwisko jest wymagane').optional(),
        userSmtpConfig: z.object({
          host: z.string(),
          port: z.number(),
          user: z.string(),
          password: z.string(),
          bccEmail: z.string().optional(),
          sendCopyToUser: z.boolean().optional(),
        }).optional().nullable(),
        useCustomSmtp: z.boolean().optional(),
        signatureDataUrl: z.string().optional().nullable(),
        autoSignEnabled: z.boolean().optional(),
      });

      const validated = updateProfileSchema.parse(req.body);
      const updates: any = {};

      if (validated.email) {
        const existing = await storage.getUserByEmail(validated.email);
        if (existing && existing.id !== req.userId) {
          return res.status(400).json({ message: "Email jest już używany przez innego użytkownika" });
        }
        updates.email = validated.email;
      }

      if (validated.password) {
        updates.passwordHash = await bcrypt.hash(validated.password, 10);
      }

      if (validated.firstName !== undefined) {
        updates.firstName = validated.firstName;
      }

      if (validated.lastName !== undefined) {
        updates.lastName = validated.lastName;
      }

      if ('userSmtpConfig' in validated) {
        updates.userSmtpConfig = validated.userSmtpConfig;
      }

      if ('signatureDataUrl' in validated) {
        updates.signatureDataUrl = validated.signatureDataUrl;
      }

      if (validated.autoSignEnabled !== undefined) {
        updates.autoSignEnabled = validated.autoSignEnabled;
      }

      const updated = await storage.updateUser(req.userId!, updates);
      
      if (!updated) {
        return res.status(404).json({ message: "Użytkownik nie znaleziony" });
      }

      const role = await storage.getRole(updated.roleId);
      const { passwordHash, ...userWithoutPassword } = updated;
      
      res.json({
        ...userWithoutPassword,
        role,
      });
    } catch (error: any) {
      console.error('Error updating profile:', error);
      res.status(400).json({ message: error.message || "Błąd podczas aktualizacji profilu" });
    }
  });

  // User Signatures CRUD
  app.get("/api/user-signatures", authMiddleware, async (req: AuthRequest, res) => {
    try {
      const signatures = await storage.getUserSignatures(req.userId!);
      res.json(signatures);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/user-signatures", authMiddleware, async (req: AuthRequest, res) => {
    try {
      const schema = z.object({
        label: z.string().min(1, 'Nazwa podpisu jest wymagana'),
        signatureDataUrl: z.string().min(100, 'Podpis jest wymagany'),
        stampDataUrl: z.string().nullable().optional(),
        isDefault: z.boolean().optional(),
      });
      const data = schema.parse(req.body);

      if (data.isDefault) {
        const existing = await storage.getUserSignatures(req.userId!);
        if (existing.length > 0) {
          await storage.setDefaultUserSignature(req.userId!, -1);
        }
      }

      const isFirst = (await storage.getUserSignatures(req.userId!)).length === 0;

      const signature = await storage.createUserSignature({
        userId: req.userId!,
        label: data.label,
        signatureDataUrl: data.signatureDataUrl,
        stampDataUrl: data.stampDataUrl || null,
        isDefault: data.isDefault || isFirst,
      });
      res.json(signature);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.put("/api/user-signatures/:id", authMiddleware, async (req: AuthRequest, res) => {
    try {
      const sigId = parseInt(req.params.id);
      const existing = await storage.getUserSignature(sigId);
      if (!existing || existing.userId !== req.userId!) {
        return res.status(404).json({ message: "Podpis nie znaleziony" });
      }

      const schema = z.object({
        label: z.string().min(1).optional(),
        signatureDataUrl: z.string().min(100).optional(),
        stampDataUrl: z.string().nullable().optional(),
        isDefault: z.boolean().optional(),
      });
      const data = schema.parse(req.body);

      if (data.isDefault) {
        await storage.setDefaultUserSignature(req.userId!, sigId);
      }

      const updated = await storage.updateUserSignature(sigId, {
        ...(data.label && { label: data.label }),
        ...(data.signatureDataUrl && { signatureDataUrl: data.signatureDataUrl }),
        ...('stampDataUrl' in data && { stampDataUrl: data.stampDataUrl }),
        ...(data.isDefault !== undefined && { isDefault: data.isDefault }),
      });
      res.json(updated);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.delete("/api/user-signatures/:id", authMiddleware, async (req: AuthRequest, res) => {
    try {
      const sigId = parseInt(req.params.id);
      const existing = await storage.getUserSignature(sigId);
      if (!existing || existing.userId !== req.userId!) {
        return res.status(404).json({ message: "Podpis nie znaleziony" });
      }

      await storage.deleteUserSignature(sigId);

      if (existing.isDefault) {
        const remaining = await storage.getUserSignatures(req.userId!);
        if (remaining.length > 0) {
          await storage.setDefaultUserSignature(req.userId!, remaining[0].id);
        }
      }

      res.json({ success: true });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.put("/api/user-signatures/:id/default", authMiddleware, async (req: AuthRequest, res) => {
    try {
      const sigId = parseInt(req.params.id);
      const existing = await storage.getUserSignature(sigId);
      if (!existing || existing.userId !== req.userId!) {
        return res.status(404).json({ message: "Podpis nie znaleziony" });
      }
      await storage.setDefaultUserSignature(req.userId!, sigId);
      res.json({ success: true });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // User Management
  app.get("/api/users", authMiddleware, async (req: AuthRequest, res) => {
    try {
      const user = req.user;
      if (!canViewAll(user, 'users')) {
        return res.status(403).json({ message: "Brak uprawnień" });
      }

      const users = await storage.getAllUsers();
      const usersWithRoles = await Promise.all(
        users.map(async (u) => {
          const role = await storage.getRole(u.roleId);
          const { passwordHash, ...userWithoutPassword } = u;
          return {
            ...userWithoutPassword,
            role,
          };
        })
      );

      const filteredUsers = isAdmin(user)
        ? usersWithRoles
        : usersWithRoles.filter(u => u.role?.name !== 'Admin');

      res.json(filteredUsers);
    } catch (error: any) {
      console.error('Error fetching users:', error);
      res.status(500).json({ message: error.message || "Błąd podczas pobierania użytkowników" });
    }
  });

  app.get("/api/roles", authMiddleware, async (req: AuthRequest, res) => {
    try {
      const user = req.user;
      if (!canViewAll(user, 'users')) {
        return res.status(403).json({ message: "Brak uprawnień" });
      }

      const roles = await storage.getAllRoles();
      
      // Manager nie może widzieć roli Admin
      const filteredRoles = user.role.name === 'Manager'
        ? roles.filter(r => r.name !== 'Admin')
        : roles;
      
      res.json(filteredRoles);
    } catch (error: any) {
      console.error('Error fetching roles:', error);
      res.status(500).json({ message: error.message || "Błąd podczas pobierania ról" });
    }
  });

  app.post("/api/users", authMiddleware, async (req: AuthRequest, res) => {
    try {
      const user = req.user;
      if (!canViewAll(user, 'users')) {
        return res.status(403).json({ message: "Brak uprawnień" });
      }

      // Zod validation schema
      const createUserSchema = z.object({
        email: z.string().email('Nieprawidłowy adres email'),
        password: z.string().min(6, 'Hasło musi mieć minimum 6 znaków'),
        firstName: z.string().min(1, 'Imię jest wymagane'),
        lastName: z.string().min(1, 'Nazwisko jest wymagane'),
        roleId: z.number({ required_error: 'Rola jest wymagana' }),
        userSmtpConfig: z.object({
          host: z.string(),
          port: z.number(),
          user: z.string(),
          password: z.string(),
          bccEmail: z.string().optional(),
          sendCopyToUser: z.boolean().optional(),
        }).optional(),
      });

      const validated = createUserSchema.parse(req.body);
      const { email, password, firstName, lastName, roleId, userSmtpConfig } = validated;

      // Sprawdź czy email już istnieje
      const existing = await storage.getUserByEmail(email);
      if (existing) {
        return res.status(400).json({ message: "Użytkownik z tym emailem już istnieje" });
      }

      // Sprawdź czy Manager próbuje utworzyć Admina
      const selectedRole = await storage.getRole(roleId);
      if (!selectedRole) {
        return res.status(400).json({ message: "Nieprawidłowa rola" });
      }

      if (user!.role.name === 'Manager' && selectedRole.name === 'Admin') {
        return res.status(403).json({ message: "Manager nie może tworzyć kont Administrator" });
      }

      // Hash hasła
      const passwordHash = await bcrypt.hash(password, 10);

      // Utwórz użytkownika
      const newUser = await storage.createUser({
        email,
        passwordHash,
        firstName,
        lastName,
        roleId,
        userSmtpConfig: userSmtpConfig || null,
        isActive: true,
      });

      const { passwordHash: _, ...userWithoutPassword } = newUser;
      res.json({
        ...userWithoutPassword,
        role: selectedRole,
      });
    } catch (error: any) {
      console.error('Error creating user:', error);
      res.status(500).json({ message: error.message || "Błąd podczas tworzenia użytkownika" });
    }
  });

  // Update user
  app.put("/api/users/:id", authMiddleware, async (req: AuthRequest, res) => {
    try {
      const user = req.user;
      const targetUserId = parseInt(req.params.id);

      // Check permission to edit all users
      if (!canEditAll(user, 'users')) {
        return res.status(403).json({ message: "Brak uprawnień do edycji użytkowników" });
      }

      const targetUser = await storage.getUser(targetUserId);
      if (!targetUser) {
        return res.status(404).json({ message: "Użytkownik nie znaleziony" });
      }

      // Manager cannot edit Admins
      const targetRole = await storage.getRole(targetUser.roleId);
      if (user!.role.name === 'Manager' && targetRole?.name === 'Admin') {
        return res.status(403).json({ message: "Manager nie może edytować administratorów" });
      }

      const updateUserSchema = z.object({
        email: z.string().email('Nieprawidłowy adres email').optional(),
        password: z.string().min(6, 'Hasło musi mieć minimum 6 znaków').optional(),
        firstName: z.string().min(1, 'Imię jest wymagane').optional(),
        lastName: z.string().min(1, 'Nazwisko jest wymagane').optional(),
        roleId: z.number().optional(),
        isActive: z.boolean().optional(),
        userSmtpConfig: z.object({
          host: z.string(),
          port: z.number(),
          user: z.string(),
          password: z.string(),
          bccEmail: z.string().optional(),
          sendCopyToUser: z.boolean().optional(),
        }).nullable().optional(),
      });

      const validated = updateUserSchema.parse(req.body);
      const updates: any = {};

      if (validated.email !== undefined) {
        // Check if new email already exists
        if (validated.email !== targetUser.email) {
          const existing = await storage.getUserByEmail(validated.email);
          if (existing) {
            return res.status(400).json({ message: "Użytkownik z tym emailem już istnieje" });
          }
        }
        updates.email = validated.email;
      }

      if (validated.password) {
        updates.passwordHash = await bcrypt.hash(validated.password, 10);
      }

      if (validated.firstName !== undefined) {
        updates.firstName = validated.firstName;
      }

      if (validated.lastName !== undefined) {
        updates.lastName = validated.lastName;
      }

      if (validated.roleId !== undefined) {
        // Manager cannot assign Admin role
        const newRole = await storage.getRole(validated.roleId);
        if (!newRole) {
          return res.status(400).json({ message: "Nieprawidłowa rola" });
        }
        if (user!.role.name === 'Manager' && newRole.name === 'Admin') {
          return res.status(403).json({ message: "Manager nie może przypisywać roli Administrator" });
        }
        updates.roleId = validated.roleId;
      }

      if (validated.isActive !== undefined) {
        updates.isActive = validated.isActive;
      }

      if ('userSmtpConfig' in validated) {
        updates.userSmtpConfig = validated.userSmtpConfig;
      }

      const updated = await storage.updateUser(targetUserId, updates);
      if (!updated) {
        return res.status(404).json({ message: "Użytkownik nie znaleziony" });
      }

      const role = await storage.getRole(updated.roleId);
      const { passwordHash: _, ...userWithoutPassword } = updated;
      res.json({
        ...userWithoutPassword,
        role,
      });
    } catch (error: any) {
      console.error('Error updating user:', error);
      res.status(500).json({ message: error.message || "Błąd podczas aktualizacji użytkownika" });
    }
  });

  // Delete user
  app.delete("/api/users/:id", authMiddleware, async (req: AuthRequest, res) => {
    try {
      const user = req.user;
      const targetUserId = parseInt(req.params.id);

      // Check permission to delete all users
      if (!canDeleteAll(user, 'users')) {
        return res.status(403).json({ message: "Brak uprawnień do usuwania użytkowników" });
      }

      // Cannot delete yourself
      if (targetUserId === req.userId) {
        return res.status(400).json({ message: "Nie można usunąć własnego konta" });
      }

      const targetUser = await storage.getUser(targetUserId);
      if (!targetUser) {
        return res.status(404).json({ message: "Użytkownik nie znaleziony" });
      }

      // Manager cannot delete Admins
      const targetRole = await storage.getRole(targetUser.roleId);
      if (user!.role.name === 'Manager' && targetRole?.name === 'Admin') {
        return res.status(403).json({ message: "Manager nie może usuwać administratorów" });
      }

      const deleted = await storage.deleteUser(targetUserId);
      if (!deleted) {
        return res.status(404).json({ message: "Użytkownik nie znaleziony" });
      }

      res.json({ success: true, message: "Użytkownik usunięty" });
    } catch (error: any) {
      console.error('Error deleting user:', error);
      res.status(500).json({ message: error.message || "Błąd podczas usuwania użytkownika" });
    }
  });

  // Role Management (Admin only)
  app.post("/api/roles", authMiddleware, async (req: AuthRequest, res) => {
    try {
      const user = req.user;
      if (!isAdmin(user)) {
        return res.status(403).json({ message: "Tylko Administrator może tworzyć role" });
      }

      const createRoleSchema = z.object({
        name: z.string().min(1, 'Nazwa jest wymagana'),
        displayName: z.string().min(1, 'Wyświetlana nazwa jest wymagana'),
      });

      const validated = createRoleSchema.parse(req.body);

      const newRole = await storage.createRole({
        name: validated.name,
        displayName: validated.displayName,
        isActive: true,
        isSystem: false,
      });

      res.json(newRole);
    } catch (error: any) {
      console.error('Error creating role:', error);
      res.status(500).json({ message: error.message || "Błąd podczas tworzenia roli" });
    }
  });

  app.put("/api/roles/:id", authMiddleware, async (req: AuthRequest, res) => {
    try {
      const user = req.user;
      if (!isAdmin(user)) {
        return res.status(403).json({ message: "Tylko Administrator może edytować role" });
      }

      const roleId = parseInt(req.params.id);
      const existingRole = await storage.getRole(roleId);
      
      if (!existingRole) {
        return res.status(404).json({ message: "Rola nie znaleziona" });
      }

      if (existingRole.isSystem) {
        return res.status(403).json({ message: "Nie można edytować roli systemowej" });
      }

      const updateRoleSchema = z.object({
        name: z.string().min(1).optional(),
        displayName: z.string().min(1).optional(),
        isActive: z.boolean().optional(),
      });

      const validated = updateRoleSchema.parse(req.body);
      const updatedRole = await storage.updateRole(roleId, validated);

      res.json(updatedRole);
    } catch (error: any) {
      console.error('Error updating role:', error);
      res.status(500).json({ message: error.message || "Błąd podczas aktualizacji roli" });
    }
  });

  app.delete("/api/roles/:id", authMiddleware, async (req: AuthRequest, res) => {
    try {
      const user = req.user;
      if (!isAdmin(user)) {
        return res.status(403).json({ message: "Tylko Administrator może usuwać role" });
      }

      const roleId = parseInt(req.params.id);
      const existingRole = await storage.getRole(roleId);

      if (!existingRole) {
        return res.status(404).json({ message: "Rola nie znaleziona" });
      }

      if (existingRole.isSystem) {
        return res.status(403).json({ message: "Nie można usunąć roli systemowej" });
      }

      // Check if any users are using this role
      const users = await storage.getAllUsers();
      const usersWithRole = users.filter(u => u.roleId === roleId);
      if (usersWithRole.length > 0) {
        return res.status(400).json({ 
          message: `Nie można usunąć roli - jest przypisana do ${usersWithRole.length} użytkownika(ów)` 
        });
      }

      await storage.deleteRole(roleId);
      res.json({ success: true });
    } catch (error: any) {
      console.error('Error deleting role:', error);
      res.status(500).json({ message: error.message || "Błąd podczas usuwania roli" });
    }
  });

  // Role Permissions
  app.get("/api/roles/:roleId/permissions", authMiddleware, async (req: AuthRequest, res) => {
    try {
      const user = req.user;
      if (!isAdmin(user)) {
        return res.status(403).json({ message: "Brak uprawnień" });
      }

      const roleId = parseInt(req.params.roleId);
      const permissions = await storage.getPermissionsForRole(roleId);
      res.json(permissions);
    } catch (error: any) {
      console.error('Error fetching permissions:', error);
      res.status(500).json({ message: error.message || "Błąd podczas pobierania uprawnień" });
    }
  });

  app.post("/api/roles/:roleId/permissions", authMiddleware, async (req: AuthRequest, res) => {
    try {
      const user = req.user;
      if (!isAdmin(user)) {
        return res.status(403).json({ message: "Tylko Administrator może zarządzać uprawnieniami" });
      }

      const roleId = parseInt(req.params.roleId);
      const permissions = req.body.permissions;

      if (!Array.isArray(permissions)) {
        return res.status(400).json({ message: "Nieprawidłowy format uprawnień" });
      }

      // Transform permissions to include roleId
      const permissionsWithRoleId = permissions.map((p: any) => ({
        roleId,
        module: p.module,
        viewOwn: p.viewOwn || false,
        viewAll: p.viewAll || false,
        canCreate: p.canCreate || false,
        editOwn: p.editOwn || false,
        editAll: p.editAll || false,
        deleteOwn: p.deleteOwn || false,
        deleteAll: p.deleteAll || false,
      }));

      await storage.setPermissionsForRole(roleId, permissionsWithRoleId);
      
      const updatedPermissions = await storage.getPermissionsForRole(roleId);
      res.json(updatedPermissions);
    } catch (error: any) {
      console.error('Error setting permissions:', error);
      res.status(500).json({ message: error.message || "Błąd podczas ustawiania uprawnień" });
    }
  });

  // Company Settings
  app.get("/api/company", authMiddleware, async (req: AuthRequest, res) => {
    const user = req.user;
    if (!isAdmin(user)) {
      return res.status(403).json({ message: "Brak uprawnień" });
    }

    const settings = await storage.getCompanySettings();
    res.json(settings);
  });

  app.put("/api/company", authMiddleware, async (req: AuthRequest, res) => {
    const user = req.user;
    if (!isAdmin(user)) {
      return res.status(403).json({ message: "Brak uprawnień" });
    }

    try {
      const settings = await storage.getCompanySettings();
      if (!settings) {
        return res.status(404).json({ message: "Ustawienia firmy nie znalezione" });
      }

      // Convert relative logo URL to absolute using request host
      const updateData = { ...req.body };
      if (updateData.companyLogoUrl && updateData.companyLogoUrl.startsWith('/')) {
        const protocol = req.get('x-forwarded-proto') || req.protocol || 'https';
        const host = req.get('x-forwarded-host') || req.get('host') || '';
        const baseUrl = host ? `${protocol}://${host}` : getServerBaseUrl();
        updateData.companyLogoUrl = `${baseUrl}${updateData.companyLogoUrl}`;
      }

      const updated = await storage.updateCompanySettings(settings.id, updateData);
      res.json(updated);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  const httpServer = createServer(app);

  return httpServer;
}
