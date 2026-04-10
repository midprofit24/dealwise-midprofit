import {
  users,
  roles,
  clients,
  templates,
  contracts,
  companySettings,
  templateCategories,
  contractSeries,
  modulePermissions,
  userSignatures,
  type User,
  type InsertUser,
  type Role,
  type InsertRole,
  type Client,
  type InsertClient,
  type Template,
  type InsertTemplate,
  type Contract,
  type InsertContract,
  type CompanySettings,
  type InsertCompanySettings,
  type TemplateCategory,
  type InsertTemplateCategory,
  type ContractSeries,
  type InsertContractSeries,
  type ModulePermission,
  type InsertModulePermission,
  type UserSignature,
  type InsertUserSignature,
  type RoleWithPermissions,
  type UserWithRole,
  PERMISSION_MODULES,
} from "@shared/schema";
import { db } from "./db";
import { eq, and, ne, inArray } from "drizzle-orm";

export interface IStorage {
  // Users
  getUser(id: number): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  getUserWithRole(id: number): Promise<UserWithRole | undefined>;
  getAllUsers(): Promise<User[]>;
  getAllUsersWithRoles(): Promise<UserWithRole[]>;
  getUsersByIds(ids: number[]): Promise<User[]>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: number, user: Partial<InsertUser>): Promise<User | undefined>;
  deleteUser(id: number): Promise<boolean>;
  
  // Roles
  getRole(id: number): Promise<Role | undefined>;
  getRoleWithPermissions(id: number): Promise<RoleWithPermissions | undefined>;
  getAllRoles(): Promise<Role[]>;
  getAllRolesWithPermissions(): Promise<RoleWithPermissions[]>;
  getNonSystemRoles(): Promise<Role[]>;
  createRole(role: InsertRole): Promise<Role>;
  updateRole(id: number, role: Partial<InsertRole>): Promise<Role | undefined>;
  deleteRole(id: number): Promise<boolean>;
  
  // Module Permissions
  getPermissionsForRole(roleId: number): Promise<ModulePermission[]>;
  setPermissionsForRole(roleId: number, permissions: InsertModulePermission[]): Promise<void>;
  hasPermission(roleId: number, module: string, action: string): Promise<boolean>;
  
  // Clients
  getAllClients(): Promise<Client[]>;
  getClient(id: number): Promise<Client | undefined>;
  getClientsByIds(ids: number[]): Promise<Client[]>;
  createClient(client: InsertClient): Promise<Client>;
  updateClient(id: number, client: Partial<InsertClient>): Promise<Client | undefined>;
  
  // Templates
  getAllTemplates(): Promise<Template[]>;
  getTemplate(id: number): Promise<Template | undefined>;
  getTemplatesByIds(ids: number[]): Promise<Template[]>;
  createTemplate(template: InsertTemplate): Promise<Template>;
  updateTemplate(id: number, template: Partial<InsertTemplate>): Promise<Template | undefined>;
  deleteTemplate(id: number): Promise<boolean>;
  
  // Contracts
  getAllContracts(): Promise<Contract[]>;
  getContractsByUserId(userId: number): Promise<Contract[]>;
  getContractsByClientId(clientId: number): Promise<Contract[]>;
  getContract(id: number): Promise<Contract | undefined>;
  getContractByRemoteToken(token: string): Promise<Contract | undefined>;
  createContract(contract: InsertContract): Promise<Contract>;
  updateContract(id: number, contract: Partial<InsertContract>): Promise<Contract | undefined>;
  
  // Company Settings
  getCompanySettings(): Promise<CompanySettings | undefined>;
  createCompanySettings(settings: InsertCompanySettings): Promise<CompanySettings>;
  updateCompanySettings(id: number, settings: Partial<InsertCompanySettings>): Promise<CompanySettings | undefined>;
  
  // Template Categories
  getAllTemplateCategories(): Promise<TemplateCategory[]>;
  getTemplateCategory(id: number): Promise<TemplateCategory | undefined>;
  createTemplateCategory(category: InsertTemplateCategory): Promise<TemplateCategory>;
  updateTemplateCategory(id: number, category: Partial<InsertTemplateCategory>): Promise<TemplateCategory | undefined>;
  deleteTemplateCategory(id: number): Promise<boolean>;
  
  // User Signatures
  getUserSignatures(userId: number): Promise<UserSignature[]>;
  getUserSignature(id: number): Promise<UserSignature | undefined>;
  createUserSignature(signature: InsertUserSignature): Promise<UserSignature>;
  updateUserSignature(id: number, signature: Partial<InsertUserSignature>): Promise<UserSignature | undefined>;
  deleteUserSignature(id: number): Promise<boolean>;
  setDefaultUserSignature(userId: number, signatureId: number): Promise<void>;
  getDefaultUserSignature(userId: number): Promise<UserSignature | undefined>;

  // Contract Series
  getContractSeries(prefix: string, year: number): Promise<ContractSeries | undefined>;
  createContractSeries(series: InsertContractSeries): Promise<ContractSeries>;
  incrementContractSeriesNumber(prefix: string, year: number): Promise<number>;
}

export class DatabaseStorage implements IStorage {
  // Users
  async getUser(id: number): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user || undefined;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user || undefined;
  }

  async getUserWithRole(id: number): Promise<UserWithRole | undefined> {
    const [result] = await db
      .select()
      .from(users)
      .innerJoin(roles, eq(users.roleId, roles.id))
      .where(eq(users.id, id));
    
    if (!result) return undefined;
    
    return {
      ...result.users,
      role: result.roles,
    };
  }

  async getAllUsers(): Promise<User[]> {
    return await db.select().from(users);
  }

  async getAllUsersWithRoles(): Promise<UserWithRole[]> {
    const results = await db
      .select()
      .from(users)
      .innerJoin(roles, eq(users.roleId, roles.id));
    
    return results.map(r => ({
      ...r.users,
      role: r.roles,
    }));
  }

  async getUsersByIds(ids: number[]): Promise<User[]> {
    if (ids.length === 0) return [];
    return await db.select().from(users).where(inArray(users.id, ids));
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(insertUser)
      .returning();
    return user;
  }

  async updateUser(id: number, updateData: Partial<InsertUser>): Promise<User | undefined> {
    const [user] = await db
      .update(users)
      .set(updateData)
      .where(eq(users.id, id))
      .returning();
    return user || undefined;
  }

  async deleteUser(id: number): Promise<boolean> {
    const result = await db.delete(users).where(eq(users.id, id));
    return (result.rowCount ?? 0) > 0;
  }

  // Roles
  async getRole(id: number): Promise<Role | undefined> {
    const [role] = await db.select().from(roles).where(eq(roles.id, id));
    return role || undefined;
  }

  async getRoleWithPermissions(id: number): Promise<RoleWithPermissions | undefined> {
    const role = await this.getRole(id);
    if (!role) return undefined;
    
    const permissions = await this.getPermissionsForRole(id);
    return { ...role, permissions };
  }

  async getAllRoles(): Promise<Role[]> {
    return await db.select().from(roles);
  }

  async getAllRolesWithPermissions(): Promise<RoleWithPermissions[]> {
    const allRoles = await this.getAllRoles();
    const result: RoleWithPermissions[] = [];
    
    for (const role of allRoles) {
      const permissions = await this.getPermissionsForRole(role.id);
      result.push({ ...role, permissions });
    }
    
    return result;
  }

  async getNonSystemRoles(): Promise<Role[]> {
    return await db.select().from(roles).where(eq(roles.isSystem, false));
  }

  async createRole(insertRole: InsertRole): Promise<Role> {
    const [role] = await db
      .insert(roles)
      .values(insertRole)
      .returning();
    return role;
  }

  async updateRole(id: number, updateData: Partial<InsertRole>): Promise<Role | undefined> {
    const [role] = await db
      .update(roles)
      .set(updateData)
      .where(eq(roles.id, id))
      .returning();
    return role || undefined;
  }

  async deleteRole(id: number): Promise<boolean> {
    const result = await db.delete(roles).where(eq(roles.id, id));
    return (result.rowCount ?? 0) > 0;
  }

  // Module Permissions
  async getPermissionsForRole(roleId: number): Promise<ModulePermission[]> {
    return await db
      .select()
      .from(modulePermissions)
      .where(eq(modulePermissions.roleId, roleId));
  }

  async setPermissionsForRole(roleId: number, permissions: InsertModulePermission[]): Promise<void> {
    await db.delete(modulePermissions).where(eq(modulePermissions.roleId, roleId));
    
    if (permissions.length > 0) {
      await db.insert(modulePermissions).values(permissions);
    }
  }

  async hasPermission(roleId: number, module: string, action: string): Promise<boolean> {
    const [permission] = await db
      .select()
      .from(modulePermissions)
      .where(and(
        eq(modulePermissions.roleId, roleId),
        eq(modulePermissions.module, module)
      ));
    
    if (!permission) return false;
    
    switch (action) {
      case 'viewOwn': return permission.viewOwn;
      case 'viewAll': return permission.viewAll;
      case 'create': return permission.canCreate;
      case 'editOwn': return permission.editOwn;
      case 'editAll': return permission.editAll;
      case 'deleteOwn': return permission.deleteOwn;
      case 'deleteAll': return permission.deleteAll;
      default: return false;
    }
  }

  // Clients
  async getAllClients(): Promise<Client[]> {
    return await db.select().from(clients);
  }

  async getClient(id: number): Promise<Client | undefined> {
    const [client] = await db.select().from(clients).where(eq(clients.id, id));
    return client || undefined;
  }

  async getClientsByIds(ids: number[]): Promise<Client[]> {
    if (ids.length === 0) return [];
    return await db.select().from(clients).where(inArray(clients.id, ids));
  }

  async createClient(insertClient: InsertClient): Promise<Client> {
    const [client] = await db
      .insert(clients)
      .values(insertClient)
      .returning();
    return client;
  }

  async updateClient(id: number, updateData: Partial<InsertClient>): Promise<Client | undefined> {
    const [client] = await db
      .update(clients)
      .set(updateData)
      .where(eq(clients.id, id))
      .returning();
    return client || undefined;
  }

  // Templates
  async getAllTemplates(): Promise<Template[]> {
    return await db.select().from(templates);
  }

  async getTemplate(id: number): Promise<Template | undefined> {
    const [template] = await db.select().from(templates).where(eq(templates.id, id));
    return template || undefined;
  }

  async getTemplatesByIds(ids: number[]): Promise<Template[]> {
    if (ids.length === 0) return [];
    return await db.select().from(templates).where(inArray(templates.id, ids));
  }

  async createTemplate(insertTemplate: InsertTemplate): Promise<Template> {
    const [template] = await db
      .insert(templates)
      .values(insertTemplate)
      .returning();
    return template;
  }

  async updateTemplate(id: number, updateData: Partial<InsertTemplate>): Promise<Template | undefined> {
    const [template] = await db
      .update(templates)
      .set(updateData)
      .where(eq(templates.id, id))
      .returning();
    return template || undefined;
  }

  async deleteTemplate(id: number): Promise<boolean> {
    const result = await db.delete(templates).where(eq(templates.id, id));
    return (result.rowCount ?? 0) > 0;
  }

  // Contracts
  async getAllContracts(): Promise<Contract[]> {
    return await db.select().from(contracts);
  }

  async getContractsByUserId(userId: number): Promise<Contract[]> {
    return await db.select().from(contracts).where(eq(contracts.userId, userId));
  }

  async getContractsByClientId(clientId: number): Promise<Contract[]> {
    return await db.select().from(contracts).where(eq(contracts.clientId, clientId));
  }

  async getContract(id: number): Promise<Contract | undefined> {
    const [contract] = await db.select().from(contracts).where(eq(contracts.id, id));
    return contract || undefined;
  }

  async getContractByRemoteToken(token: string): Promise<Contract | undefined> {
    const [contract] = await db.select().from(contracts).where(eq(contracts.remoteSignatureToken, token));
    return contract || undefined;
  }

  async createContract(insertContract: InsertContract): Promise<Contract> {
    const [contract] = await db
      .insert(contracts)
      .values(insertContract)
      .returning();
    return contract;
  }

  async updateContract(id: number, updateData: Partial<InsertContract>): Promise<Contract | undefined> {
    const [contract] = await db
      .update(contracts)
      .set(updateData)
      .where(eq(contracts.id, id))
      .returning();
    return contract || undefined;
  }

  // Company Settings
  async getCompanySettings(): Promise<CompanySettings | undefined> {
    const [settings] = await db.select().from(companySettings).limit(1);
    return settings || undefined;
  }

  async createCompanySettings(insertSettings: InsertCompanySettings): Promise<CompanySettings> {
    const [settings] = await db
      .insert(companySettings)
      .values(insertSettings)
      .returning();
    return settings;
  }

  async updateCompanySettings(id: number, updateData: Partial<InsertCompanySettings>): Promise<CompanySettings | undefined> {
    const [settings] = await db
      .update(companySettings)
      .set(updateData)
      .where(eq(companySettings.id, id))
      .returning();
    return settings || undefined;
  }

  // Template Categories
  async getAllTemplateCategories(): Promise<TemplateCategory[]> {
    return await db.select().from(templateCategories);
  }

  async getTemplateCategory(id: number): Promise<TemplateCategory | undefined> {
    const [category] = await db.select().from(templateCategories).where(eq(templateCategories.id, id));
    return category || undefined;
  }

  async createTemplateCategory(insertCategory: InsertTemplateCategory): Promise<TemplateCategory> {
    const [category] = await db
      .insert(templateCategories)
      .values(insertCategory)
      .returning();
    return category;
  }

  async updateTemplateCategory(id: number, updateData: Partial<InsertTemplateCategory>): Promise<TemplateCategory | undefined> {
    const [category] = await db
      .update(templateCategories)
      .set(updateData)
      .where(eq(templateCategories.id, id))
      .returning();
    return category || undefined;
  }

  async deleteTemplateCategory(id: number): Promise<boolean> {
    const result = await db.delete(templateCategories).where(eq(templateCategories.id, id));
    return true;
  }

  // Contract Series
  async getContractSeries(prefix: string, year: number): Promise<ContractSeries | undefined> {
    const [series] = await db.select().from(contractSeries)
      .where(and(eq(contractSeries.prefix, prefix), eq(contractSeries.year, year)));
    return series || undefined;
  }

  async createContractSeries(insertSeries: InsertContractSeries): Promise<ContractSeries> {
    const [series] = await db
      .insert(contractSeries)
      .values(insertSeries)
      .returning();
    return series;
  }

  async incrementContractSeriesNumber(prefix: string, year: number): Promise<number> {
    let series = await this.getContractSeries(prefix, year);
    
    if (!series) {
      series = await this.createContractSeries({ prefix, year, lastNumber: 1 });
      return 1;
    }
    
    const newNumber = series.lastNumber + 1;
    await db
      .update(contractSeries)
      .set({ lastNumber: newNumber })
      .where(eq(contractSeries.id, series.id));
    
    return newNumber;
  }

  // User Signatures
  async getUserSignatures(userId: number): Promise<UserSignature[]> {
    return await db.select().from(userSignatures).where(eq(userSignatures.userId, userId));
  }

  async getUserSignature(id: number): Promise<UserSignature | undefined> {
    const [sig] = await db.select().from(userSignatures).where(eq(userSignatures.id, id));
    return sig || undefined;
  }

  async createUserSignature(signature: InsertUserSignature): Promise<UserSignature> {
    const [created] = await db.insert(userSignatures).values(signature).returning();
    return created;
  }

  async updateUserSignature(id: number, signature: Partial<InsertUserSignature>): Promise<UserSignature | undefined> {
    const [updated] = await db.update(userSignatures).set(signature).where(eq(userSignatures.id, id)).returning();
    return updated || undefined;
  }

  async deleteUserSignature(id: number): Promise<boolean> {
    const result = await db.delete(userSignatures).where(eq(userSignatures.id, id)).returning();
    return result.length > 0;
  }

  async setDefaultUserSignature(userId: number, signatureId: number): Promise<void> {
    await db.update(userSignatures)
      .set({ isDefault: false })
      .where(eq(userSignatures.userId, userId));
    await db.update(userSignatures)
      .set({ isDefault: true })
      .where(and(eq(userSignatures.id, signatureId), eq(userSignatures.userId, userId)));
  }

  async getDefaultUserSignature(userId: number): Promise<UserSignature | undefined> {
    const [sig] = await db.select().from(userSignatures)
      .where(and(eq(userSignatures.userId, userId), eq(userSignatures.isDefault, true)));
    if (sig) return sig;
    const [first] = await db.select().from(userSignatures)
      .where(eq(userSignatures.userId, userId))
      .limit(1);
    return first || undefined;
  }
}

export const storage = new DatabaseStorage();
