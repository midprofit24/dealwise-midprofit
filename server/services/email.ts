import nodemailer from 'nodemailer';
import { db } from '../db';
import { companySettings } from '@shared/schema';
import type { User, Contract, Client } from '@shared/schema';

interface SmtpConfig {
  host: string;
  port: number;
  user: string;
  password: string;
  bccEmail?: string;
  sendCopyToUser?: boolean;
}

interface CompanyBccSettings {
  sendCopyToSender: boolean;
  companyBccEmail: string | null;
}

export class EmailService {
  async getSmtpConfig(user: User): Promise<SmtpConfig | null> {
    if (user.userSmtpConfig) {
      return user.userSmtpConfig;
    }

    const [settings] = await db.select().from(companySettings).limit(1);
    if (settings?.defaultSmtpConfig) {
      return settings.defaultSmtpConfig;
    }

    return null;
  }

  async getCompanyBccSettings(): Promise<CompanyBccSettings> {
    const [settings] = await db.select().from(companySettings).limit(1);
    return {
      sendCopyToSender: settings?.sendCopyToSender || false,
      companyBccEmail: settings?.companyBccEmail || null,
    };
  }

  async buildBccList(user: User): Promise<string[]> {
    const bccList: string[] = [];

    // Check user-level BCC settings (log only boolean flags, not sensitive data)
    const userBccEnabled = !!(user.userSmtpConfig?.sendCopyToUser && user.userSmtpConfig?.bccEmail);
    console.log('[BCC Debug] User BCC enabled:', userBccEnabled);
    if (userBccEnabled) {
      bccList.push(user.userSmtpConfig!.bccEmail!);
    }

    // Check company-level BCC settings
    const companyBcc = await this.getCompanyBccSettings();
    const companyBccEnabled = !!(companyBcc.sendCopyToSender && companyBcc.companyBccEmail);
    console.log('[BCC Debug] Company BCC enabled:', companyBccEnabled);
    if (companyBccEnabled) {
      // Avoid duplicates
      if (!bccList.includes(companyBcc.companyBccEmail!)) {
        bccList.push(companyBcc.companyBccEmail!);
      }
    }

    console.log('[BCC Debug] Total BCC recipients:', bccList.length);
    return bccList;
  }

  async sendEmail(
    user: User,
    to: string,
    subject: string,
    html: string,
    attachments?: Array<{ filename: string; content: Buffer; contentType: string }>
  ) {
    const smtpConfig = await this.getSmtpConfig(user);
    
    if (!smtpConfig) {
      throw new Error('SMTP configuration not found. Please configure email settings.');
    }

    const transporter = nodemailer.createTransport({
      host: smtpConfig.host,
      port: smtpConfig.port,
      secure: smtpConfig.port === 465,
      auth: {
        user: smtpConfig.user,
        pass: smtpConfig.password,
      },
    });

    // Build BCC list from user and company settings
    const bccList = await this.buildBccList(user);

    const mailOptions: any = {
      from: smtpConfig.user,
      to,
      subject,
      html,
      attachments,
    };

    // Add BCC if there are any addresses
    if (bccList.length > 0) {
      mailOptions.bcc = bccList.join(', ');
    }

    const result = await transporter.sendMail(mailOptions);
    return result;
  }

  async testSmtpConnection(smtpConfig: SmtpConfig): Promise<boolean> {
    try {
      const transporter = nodemailer.createTransport({
        host: smtpConfig.host,
        port: smtpConfig.port,
        secure: smtpConfig.port === 465,
        auth: {
          user: smtpConfig.user,
          pass: smtpConfig.password,
        },
      });

      await transporter.verify();
      return true;
    } catch (error) {
      console.error('SMTP connection test failed:', error);
      return false;
    }
  }

  // Email templates for remote signature
  async sendRemoteSignatureEmail(
    contract: Contract,
    client: Client,
    user: User,
    signatureLink: string,
    verificationType: 'NONE' | 'DATA_VERIFICATION' | 'CUSTOM_PASSWORD'
  ) {
    const displayContractNumber = contract.contractNumber || `#${contract.id}`;
    const subject = `Umowa nr: ${displayContractNumber} do podpisu - ${client.fullName}`;
    
    let verificationInfo = '';
    if (verificationType === 'DATA_VERIFICATION') {
      verificationInfo = `
        <div style="background-color: #fff3cd; padding: 15px; border-radius: 8px; margin: 20px 0;">
          <strong>Hasło dostępu:</strong><br/>
          Twój adres email + cyfry 2, 4, 7, 8 z numeru NIP
        </div>
      `;
    } else if (verificationType === 'CUSTOM_PASSWORD') {
      verificationInfo = `
        <div style="background-color: #fff3cd; padding: 15px; border-radius: 8px; margin: 20px 0;">
          <strong>Hasło dostępu:</strong> Otrzymasz je osobno od naszego konsultanta.
        </div>
      `;
    }
    
    const html = `
      <html>
        <head>
          <style>
            body {
              font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
              line-height: 1.6;
              color: #333;
              max-width: 600px;
              margin: 0 auto;
              padding: 20px;
            }
            .header {
              background-color: #f4f4f4;
              padding: 20px;
              border-radius: 8px;
              margin-bottom: 20px;
            }
            .content {
              margin-bottom: 20px;
            }
            .button {
              display: inline-block;
              background-color: #2563eb;
              color: white !important;
              padding: 12px 24px;
              text-decoration: none;
              border-radius: 8px;
              font-weight: 600;
              margin: 20px 0;
            }
            .footer {
              margin-top: 30px;
              padding-top: 20px;
              border-top: 1px solid #ddd;
              font-size: 12px;
              color: #666;
            }
          </style>
        </head>
        <body>
          <div class="header">
            <h2>Umowa nr: ${displayContractNumber}</h2>
          </div>
          
          <div class="content">
            <p>Dzień dobry,</p>
            <p>Przesyłamy umowę do podpisu elektronicznego.</p>
            <p>Kliknij poniższy przycisk, aby zapoznać się z treścią umowy i złożyć podpis:</p>
            
            <a href="${signatureLink}" class="button">Podpisz umowę</a>
            
            ${verificationInfo}
            
            <p style="font-size: 12px; color: #666;">
              Jeśli przycisk nie działa, skopiuj i wklej ten link w przeglądarce:<br/>
              <a href="${signatureLink}">${signatureLink}</a>
            </p>
          </div>
          
          <div class="footer">
            <p>Wiadomość wygenerowana automatycznie.</p>
            <p>Wysłane przez: ${user.firstName} ${user.lastName}</p>
          </div>
        </body>
      </html>
    `;

    return await this.sendEmail(user, client.email, subject, html);
  }

  async sendContractEmail(
    contract: Contract,
    client: Client,
    user: User,
    pdfBuffer: Buffer
  ) {
    const displayContractNumber = contract.contractNumber || `#${contract.id}`;
    const subject = `Umowa nr: ${displayContractNumber} - ${client.fullName}`;
    
    const html = `
      <html>
        <head>
          <style>
            body {
              font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
              line-height: 1.6;
              color: #333;
              max-width: 600px;
              margin: 0 auto;
              padding: 20px;
            }
            .header {
              background-color: #f4f4f4;
              padding: 20px;
              border-radius: 8px;
              margin-bottom: 20px;
            }
            .content {
              margin-bottom: 20px;
            }
            .footer {
              margin-top: 30px;
              padding-top: 20px;
              border-top: 1px solid #ddd;
              font-size: 12px;
              color: #666;
            }
            .info-row {
              margin: 10px 0;
            }
            .label {
              font-weight: 600;
              color: #555;
            }
          </style>
        </head>
        <body>
          <div class="header">
            <h2>Umowa nr: ${displayContractNumber}</h2>
          </div>
          
          <div class="content">
            <p>Dzień dobry,</p>
            <p>W załączniku przesyłamy podpisaną umowę.</p>
            
            <div class="info-row">
              <span class="label">Klient:</span> ${client.fullName}
            </div>
            <div class="info-row">
              <span class="label">NIP:</span> ${client.nip}
            </div>
            <div class="info-row">
              <span class="label">Status:</span> ${contract.status}
            </div>
            <div class="info-row">
              <span class="label">Data utworzenia:</span> ${new Date(contract.createdAt).toLocaleDateString('pl-PL')}
            </div>
          </div>
          
          <p>Prosimy o zapoznanie się z dokumentem i kontakt w razie pytań.</p>
          
          <div class="footer">
            <p>Wiadomość wygenerowana automatycznie.</p>
            <p>Wysłane przez: ${user.firstName} ${user.lastName}</p>
          </div>
        </body>
      </html>
    `;

    // Zamień / na _ w numerze umowy dla prawidłowej nazwy pliku
    const safeContractNumber = (contract.contractNumber || `${contract.id}`).replace(/\//g, '_');
    
    return await this.sendEmail(
      user,
      client.email,
      subject,
      html,
      [
        {
          filename: `Umowa_${safeContractNumber}.pdf`,
          content: pdfBuffer,
          contentType: 'application/pdf',
        },
      ]
    );
  }
}

export const emailService = new EmailService();
