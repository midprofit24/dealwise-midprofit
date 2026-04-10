import { sql } from "drizzle-orm";
import { pgTable, text, varchar, boolean, json, serial, integer, pgEnum, timestamp } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Enums
export const contractStatusEnum = pgEnum("contract_status", [
  "DRAFT",
  "PENDING_MANUAL_SIGNATURE",
  "PENDING_REMOTE_SIGNATURE",
  "SIGNED_DIGITAL",
  "SIGNED_MANUAL",
  "SIGNED_REMOTE"
]);

// Remote signature verification types
export const remoteVerificationTypeEnum = pgEnum("remote_verification_type", [
  "NONE",
  "DATA_VERIFICATION",
  "CUSTOM_PASSWORD"
]);

// Company Settings Table
export const companySettings = pgTable("company_settings", {
  id: serial("id").primaryKey(),
  companyName: text("company_name").notNull(),
  companyNip: text("company_nip").notNull(),
  companyRegon: text("company_regon"),
  companyKrs: text("company_krs"),
  companyZip: text("company_zip").notNull(),
  companyCity: text("company_city").notNull(),
  companyStreet: text("company_street").notNull(),
  companyBankAccount: text("company_bank_account").notNull(),
  companyPhone: text("company_phone"),
  companyEmail: text("company_email"),
  companyRepresentative: text("company_representative"),
  companyLogoUrl: text("company_logo_url"),
  showDateUnderLogo: boolean("show_date_under_logo").notNull().default(false),
  documentFooterHtml: text("document_footer_html"),
  defaultSmtpConfig: json("default_smtp_config").$type<{
    host: string;
    port: number;
    user: string;
    password: string;
  }>(),
  activeModules: json("active_modules").$type<{
    team: boolean;
    crm: boolean;
    planner: boolean;
  }>().notNull().default({ team: true, crm: true, planner: true }),
  sendCopyToSender: boolean("send_copy_to_sender").notNull().default(false),
  companyBccEmail: text("company_bcc_email"),
  showSignatureTimestamp: boolean("show_signature_timestamp").notNull().default(true),
});

// Roles Table
export const roles = pgTable("roles", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  displayName: text("display_name").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  isSystem: boolean("is_system").notNull().default(false),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

// Module Permissions Table - defines which permissions each role has per module
export const modulePermissions = pgTable("module_permissions", {
  id: serial("id").primaryKey(),
  roleId: integer("role_id").notNull().references(() => roles.id, { onDelete: "cascade" }),
  module: text("module").notNull(),
  viewOwn: boolean("view_own").notNull().default(false),
  viewAll: boolean("view_all").notNull().default(false),
  canCreate: boolean("create").notNull().default(false),
  editOwn: boolean("edit_own").notNull().default(false),
  editAll: boolean("edit_all").notNull().default(false),
  deleteOwn: boolean("delete_own").notNull().default(false),
  deleteAll: boolean("delete_all").notNull().default(false),
});

// Users Table
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  roleId: integer("role_id").notNull().references(() => roles.id),
  userSmtpConfig: json("user_smtp_config").$type<{
    host: string;
    port: number;
    user: string;
    password: string;
    bccEmail?: string;
    sendCopyToUser?: boolean;
  }>(),
  useCustomSmtp: boolean("use_custom_smtp").notNull().default(false),
  signatureDataUrl: text("signature_data_url"),
  autoSignEnabled: boolean("auto_sign_enabled").notNull().default(false),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

// User Signatures Table (multiple signatures with stamps per user)
export const userSignatures = pgTable("user_signatures", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  label: text("label").notNull(),
  signatureDataUrl: text("signature_data_url").notNull(),
  stampDataUrl: text("stamp_data_url"),
  isDefault: boolean("is_default").notNull().default(false),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

// Clients Table
export const clients = pgTable("clients", {
  id: serial("id").primaryKey(),
  acronym: text("acronym").notNull(),
  fullName: text("full_name").notNull(),
  nip: text("nip").notNull(),
  regon: text("regon"),
  krs: text("krs"),
  street: text("street").notNull(),
  zipCode: text("zip_code").notNull(),
  city: text("city").notNull(),
  postOffice: text("post_office").notNull(),
  email: text("email").notNull(),
  phone: text("phone").notNull(),
  contactPerson: text("contact_person"),
  notes: text("notes"),
  isActive: boolean("is_active").notNull().default(true),
});

// Template Categories Table
export const templateCategories = pgTable("template_categories", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  color: text("color").default("#6366f1"),
});

// Templates Table
export const templates = pgTable("templates", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  displayName: text("display_name"),
  prefix: text("prefix"),
  categoryId: integer("category_id").references(() => templateCategories.id),
  contentHtml: text("content_html").notNull(),
});

// Contract Series Table (for numbering)
export const contractSeries = pgTable("contract_series", {
  id: serial("id").primaryKey(),
  prefix: text("prefix").notNull(),
  year: integer("year").notNull(),
  lastNumber: integer("last_number").notNull().default(0),
});

// Contracts Table
export const contracts = pgTable("contracts", {
  id: serial("id").primaryKey(),
  contractNumber: text("contract_number"),
  templateId: integer("template_id").notNull().references(() => templates.id),
  clientId: integer("client_id").notNull().references(() => clients.id),
  userId: integer("user_id").notNull().references(() => users.id),
  status: contractStatusEnum("status").notNull().default("DRAFT"),
  customVariables: json("custom_variables").$type<Record<string, string>>(),
  signatureDataUrl: text("signature_data_url"),
  sellerSignatureDataUrl: text("seller_signature_data_url"),
  sellerStampDataUrl: text("seller_stamp_data_url"),
  buyerSignerName: text("buyer_signer_name"),
  sellerSignerName: text("seller_signer_name"),
  signatureTimestamp: text("signature_timestamp"),
  sellerSignatureTimestamp: text("seller_signature_timestamp"),
  pdfUrl: text("pdf_url"),
  pdfDataB64: text("pdf_data_b64"),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  // Remote signature fields
  remoteSignatureToken: text("remote_signature_token"),
  remoteVerificationType: remoteVerificationTypeEnum("remote_verification_type"),
  remotePassword: text("remote_password"),
  remoteSignerName: text("remote_signer_name"),
  remoteSignerEmail: text("remote_signer_email"),
  remoteSignedAt: text("remote_signed_at"),
  remoteDownloadedAt: text("remote_downloaded_at"),
  remoteTokenExpiresAt: text("remote_token_expires_at"),
});

// Relations
export const rolesRelations = relations(roles, ({ many }) => ({
  users: many(users),
  permissions: many(modulePermissions),
}));

export const modulePermissionsRelations = relations(modulePermissions, ({ one }) => ({
  role: one(roles, {
    fields: [modulePermissions.roleId],
    references: [roles.id],
  }),
}));

export const usersRelations = relations(users, ({ one, many }) => ({
  role: one(roles, {
    fields: [users.roleId],
    references: [roles.id],
  }),
  contracts: many(contracts),
  signatures: many(userSignatures),
}));

export const userSignaturesRelations = relations(userSignatures, ({ one }) => ({
  user: one(users, {
    fields: [userSignatures.userId],
    references: [users.id],
  }),
}));

export const clientsRelations = relations(clients, ({ many }) => ({
  contracts: many(contracts),
}));

export const templateCategoriesRelations = relations(templateCategories, ({ many }) => ({
  templates: many(templates),
}));

export const templatesRelations = relations(templates, ({ one, many }) => ({
  category: one(templateCategories, {
    fields: [templates.categoryId],
    references: [templateCategories.id],
  }),
  contracts: many(contracts),
}));

export const contractsRelations = relations(contracts, ({ one }) => ({
  template: one(templates, {
    fields: [contracts.templateId],
    references: [templates.id],
  }),
  client: one(clients, {
    fields: [contracts.clientId],
    references: [clients.id],
  }),
  user: one(users, {
    fields: [contracts.userId],
    references: [users.id],
  }),
}));

// Insert Schemas
export const insertCompanySettingsSchema = createInsertSchema(companySettings).omit({
  id: true,
});

export const insertRoleSchema = createInsertSchema(roles).omit({
  id: true,
  createdAt: true,
});

export const insertModulePermissionSchema = createInsertSchema(modulePermissions).omit({
  id: true,
});

const userSmtpConfigSchema = z.object({
  host: z.string(),
  port: z.number(),
  user: z.string(),
  password: z.string(),
  bccEmail: z.string().optional(),
}).nullable().optional();

export const insertUserSchema = createInsertSchema(users, {
  userSmtpConfig: userSmtpConfigSchema,
}).omit({
  id: true,
  createdAt: true,
});

export const insertUserSignatureSchema = createInsertSchema(userSignatures).omit({
  id: true,
  createdAt: true,
});

export const insertClientSchema = createInsertSchema(clients).omit({
  id: true,
});

export const insertTemplateCategorySchema = createInsertSchema(templateCategories).omit({
  id: true,
});

export const insertTemplateSchema = createInsertSchema(templates).omit({
  id: true,
});

export const insertContractSeriesSchema = createInsertSchema(contractSeries).omit({
  id: true,
});

export const insertContractSchema = createInsertSchema(contracts).omit({
  id: true,
  createdAt: true,
});

// Types
export type CompanySettings = typeof companySettings.$inferSelect;
export type InsertCompanySettings = z.infer<typeof insertCompanySettingsSchema>;

export type Role = typeof roles.$inferSelect;
export type InsertRole = z.infer<typeof insertRoleSchema>;

export type ModulePermission = typeof modulePermissions.$inferSelect;
export type InsertModulePermission = z.infer<typeof insertModulePermissionSchema>;

export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;

export type UserSignature = typeof userSignatures.$inferSelect;
export type InsertUserSignature = z.infer<typeof insertUserSignatureSchema>;

export type Client = typeof clients.$inferSelect;
export type InsertClient = z.infer<typeof insertClientSchema>;

export type TemplateCategory = typeof templateCategories.$inferSelect;
export type InsertTemplateCategory = z.infer<typeof insertTemplateCategorySchema>;

export type Template = typeof templates.$inferSelect;
export type InsertTemplate = z.infer<typeof insertTemplateSchema>;

export type ContractSeries = typeof contractSeries.$inferSelect;
export type InsertContractSeries = z.infer<typeof insertContractSeriesSchema>;

export type Contract = typeof contracts.$inferSelect;
export type InsertContract = z.infer<typeof insertContractSchema>;

// Auth schemas
export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

export const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  firstName: z.string().min(2),
  lastName: z.string().min(2),
  roleId: z.number().int().positive(),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;

// Available modules for permissions
export const PERMISSION_MODULES = [
  "dashboard",
  "contracts",
  "clients", 
  "templates",
  "users",
  "roles",
  "permissions",
  "settings",
] as const;

export type PermissionModule = typeof PERMISSION_MODULES[number];

// Role with permissions (for API responses)
export type RoleWithPermissions = Role & {
  permissions: ModulePermission[];
};

// User with role (for API responses)
export type UserWithRole = User & {
  role: Role;
};
