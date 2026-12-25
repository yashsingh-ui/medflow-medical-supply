
import {
  MedicalSupply,
  User,
  Order,
  OrderStatus,
  MedicineRequest,
  RequestStatus,
  LicenseDocument,
  LicenseStatus,
  AuditLog,
} from '../types';
import { INITIAL_SUPPLIES } from '../constants';
import { hashPassword, verifyPassword } from './crypto';

export const DB_NAME = 'MedFlowDB';
export const DB_VERSION = 5; // Bumped for audit logs, hashed auth, license verification & FEFO fields

const STORES = {
  SUPPLIES: 'supplies',
  ORDERS: 'orders',
  USERS: 'users',
  REQUESTS: 'requests',
  AUDIT_LOGS: 'auditLogs',
} as const;

class DatabaseService {
  private db: IDBDatabase | null = null;

  async init(): Promise<void> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        if (!db.objectStoreNames.contains(STORES.SUPPLIES)) {
          db.createObjectStore(STORES.SUPPLIES, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORES.ORDERS)) {
          db.createObjectStore(STORES.ORDERS, { keyPath: 'id', autoIncrement: true });
        }
        if (!db.objectStoreNames.contains(STORES.USERS)) {
          const userStore = db.createObjectStore(STORES.USERS, { keyPath: 'id' });
          userStore.createIndex('username', 'username', { unique: true });
        }
        if (!db.objectStoreNames.contains(STORES.REQUESTS)) {
          db.createObjectStore(STORES.REQUESTS, { keyPath: 'id', autoIncrement: true });
        }
        if (!db.objectStoreNames.contains(STORES.AUDIT_LOGS)) {
          db.createObjectStore(STORES.AUDIT_LOGS, { keyPath: 'id', autoIncrement: true });
        }
      };

      request.onsuccess = (event) => {
        this.db = (event.target as IDBOpenDBRequest).result;
        this.seedInitialData().then(resolve).catch(reject);
      };

      request.onerror = () => reject(request.error);
    });
  }

  private async seedInitialData(): Promise<void> {
    const supplies = await this.getAllSupplies();
    if (supplies.length === 0) {
      for (const item of INITIAL_SUPPLIES) {
        await this.put(STORES.SUPPLIES, item);
      }
    } else {
      // Backfill missing batch/expiry/supplier/gstRate metadata on legacy records without overwriting user edits
      const initialMap = new Map(INITIAL_SUPPLIES.map(s => [s.id, s]));
      for (const s of supplies) {
        const seed = initialMap.get(s.id);
        if (seed && (!s.batchNumber || !s.expiryDate || !s.supplier || s.gstRate === undefined)) {
          await this.put(STORES.SUPPLIES, {
            ...seed,
            ...s,
            batchNumber: s.batchNumber || seed.batchNumber,
            expiryDate: s.expiryDate || seed.expiryDate,
            supplier: s.supplier || seed.supplier,
            sku: s.sku || seed.sku,
            gstRate: s.gstRate ?? seed.gstRate,
            bulkTiers: s.bulkTiers || seed.bulkTiers,
          });
        }
      }
    }

    const users = await this.getAllUsers();
    const adminExists = users.some(u => u.role === 'Admin');
    if (!adminExists) {
      const { hash, salt } = await hashPassword('password');
      await this.registerUser({
        id: 'admin-primary',
        username: 'admin',
        passwordHash: hash,
        passwordSalt: salt,
        name: 'System Admin',
        role: 'Admin',
        avatar: 'https://images.unsplash.com/photo-1559839734-2b71f1536783?auto=format&fit=crop&q=80&w=100',
        status: 'active',
        favorites: [],
      });
    } else {
      // Migrate any legacy plaintext password records to hashed passwords
      for (const u of users) {
        if (u.password && !u.passwordHash) {
          const { hash, salt } = await hashPassword(u.password);
          const migrated: User = { ...u, passwordHash: hash, passwordSalt: salt };
          delete migrated.password;
          await this.put(STORES.USERS, migrated);
        }
      }
    }
  }

  // --- AUDIT LOGS ---
  async addAuditLog(entry: Omit<AuditLog, 'id' | 'timestamp'>): Promise<void> {
    await this.put(STORES.AUDIT_LOGS, {
      ...entry,
      timestamp: new Date().toISOString(),
    });
  }

  async getAuditLogs(): Promise<AuditLog[]> {
    const logs = await this.getAll<AuditLog>(STORES.AUDIT_LOGS);
    return logs.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }

  // --- SUPPLIES ---
  async getAllSupplies(): Promise<MedicalSupply[]> {
    return this.getAll<MedicalSupply>(STORES.SUPPLIES);
  }

  async addSupply(supply: MedicalSupply, actor?: User): Promise<void> {
    await this.put(STORES.SUPPLIES, supply);
    if (actor) {
      await this.addAuditLog({
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: 'SUPPLY_CREATED',
        entityType: 'supply',
        entityId: supply.id,
        details: `Added "${supply.name}" (${supply.category}, ₹${supply.price}, stock: ${supply.stock})`,
      });
    }
  }

  async updateSupply(supply: MedicalSupply, actor?: User): Promise<void> {
    const prev = await this.getById<MedicalSupply>(STORES.SUPPLIES, supply.id);
    await this.put(STORES.SUPPLIES, supply);
    if (actor) {
      const stockDiff = prev ? ` (stock: ${prev.stock} → ${supply.stock})` : '';
      await this.addAuditLog({
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: 'SUPPLY_UPDATED',
        entityType: 'supply',
        entityId: supply.id,
        details: `Updated "${supply.name}"${stockDiff}, price ₹${supply.price}`,
      });
    }
  }

  async bulkUpsertSupplies(supplies: MedicalSupply[], actor?: User): Promise<void> {
    for (const supply of supplies) {
      await this.put(STORES.SUPPLIES, supply);
    }
    if (actor) {
      await this.addAuditLog({
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: 'SUPPLY_BULK_IMPORT',
        entityType: 'supply',
        details: `Imported ${supplies.length} supply record(s) via CSV.`,
      });
    }
  }

  async deleteSupply(id: string, actor?: User): Promise<void> {
    const existing = await this.getById<MedicalSupply>(STORES.SUPPLIES, id);
    await this.delete(STORES.SUPPLIES, id);
    if (actor) {
      await this.addAuditLog({
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: 'SUPPLY_DELETED',
        entityType: 'supply',
        entityId: id,
        details: `Deleted supply "${existing?.name || id}"`,
      });
    }
  }

  // --- USERS & AUTH ---
  async registerUser(user: User, rawPassword?: string): Promise<User> {
    const toSave: User = { ...user, favorites: user.favorites || [] };
    if (rawPassword) {
      const { hash, salt } = await hashPassword(rawPassword);
      toSave.passwordHash = hash;
      toSave.passwordSalt = salt;
      delete toSave.password;
    }
    await this.put(STORES.USERS, toSave);
    return toSave;
  }

  async authenticateUser(username: string, password: string): Promise<User | null> {
    const user = await this.findUserByUsername(username);
    if (!user) return null;

    if (user.passwordHash && user.passwordSalt) {
      const ok = await verifyPassword(password, user.passwordSalt, user.passwordHash);
      return ok ? this.sanitizeUser(user) : null;
    }

    // Legacy plaintext fallback (immediately upgrade to hashed on success)
    if (user.password && user.password === password) {
      const { hash, salt } = await hashPassword(password);
      const upgraded: User = { ...user, passwordHash: hash, passwordSalt: salt };
      delete upgraded.password;
      await this.put(STORES.USERS, upgraded);
      return this.sanitizeUser(upgraded);
    }

    return null;
  }

  // Strip password hash/salt from objects placed in React state or localStorage
  sanitizeUser(user: User): User {
    const { password, passwordHash, passwordSalt, ...safe } = user;
    return safe as User;
  }

  async getAllUsers(): Promise<User[]> {
    return this.getAll<User>(STORES.USERS);
  }

  async findUserByUsername(username: string): Promise<User | null> {
    return new Promise((resolve, reject) => {
      if (!this.db) return reject('DB not initialized');
      const transaction = this.db.transaction(STORES.USERS, 'readonly');
      const store = transaction.objectStore(STORES.USERS);
      const index = store.index('username');
      const request = index.get(username);
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
    });
  }

  async updateUserStatus(userId: string, status: 'active' | 'pending', actor?: User): Promise<void> {
    const user = await this.getById<User>(STORES.USERS, userId);
    if (user) {
      user.status = status;
      await this.put(STORES.USERS, user);
      if (actor) {
        await this.addAuditLog({
          actorId: actor.id,
          actorName: actor.name,
          actorRole: actor.role,
          action: status === 'active' ? 'USER_APPROVED' : 'USER_SET_PENDING',
          entityType: 'user',
          entityId: userId,
          details: `Set @${user.username} status to "${status}".`,
        });
      }
    }
  }

  async updateUserProfile(
    userId: string,
    updates: Partial<User> & { newPassword?: string },
    actor?: User
  ): Promise<User> {
    const user = await this.getById<User>(STORES.USERS, userId);
    if (!user) throw new Error('User not found');

    const { newPassword, password, ...safeUpdates } = updates;
    const updatedUser: User = { ...user, ...safeUpdates };

    if (newPassword && newPassword.trim().length > 0) {
      const { hash, salt } = await hashPassword(newPassword);
      updatedUser.passwordHash = hash;
      updatedUser.passwordSalt = salt;
      delete updatedUser.password;
    }

    await this.put(STORES.USERS, updatedUser);
    if (actor) {
      await this.addAuditLog({
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: 'PROFILE_UPDATED',
        entityType: 'user',
        entityId: userId,
        details: `Updated profile details for @${updatedUser.username}.`,
      });
    }
    return this.sanitizeUser(updatedUser);
  }

  async updateUserFavorites(userId: string, favorites: string[]): Promise<User> {
    const user = await this.getById<User>(STORES.USERS, userId);
    if (!user) throw new Error('User not found');
    user.favorites = favorites;
    await this.put(STORES.USERS, user);
    return this.sanitizeUser(user);
  }

  async updateUserLicense(userId: string, license: LicenseDocument): Promise<User> {
    const user = await this.getById<User>(STORES.USERS, userId);
    if (!user) throw new Error('User not found');
    user.license = license;
    await this.put(STORES.USERS, user);
    await this.addAuditLog({
      actorId: user.id,
      actorName: user.name,
      actorRole: user.role,
      action: 'LICENSE_UPLOADED',
      entityType: 'license',
      entityId: userId,
      details: `Uploaded license #${license.licenseNumber} (${license.fileName}).`,
    });
    return this.sanitizeUser(user);
  }

  async reviewUserLicense(
    userId: string,
    status: LicenseStatus,
    reviewNote: string,
    actor?: User
  ): Promise<void> {
    const user = await this.getById<User>(STORES.USERS, userId);
    if (!user || !user.license) return;
    user.license = { ...user.license, status, reviewNote };
    await this.put(STORES.USERS, user);
    if (actor) {
      await this.addAuditLog({
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: `LICENSE_${status.toUpperCase()}`,
        entityType: 'license',
        entityId: userId,
        details: `Marked @${user.username}'s license as "${status}"${reviewNote ? `: ${reviewNote}` : ''}`,
      });
    }
  }

  async deleteUser(userId: string, actor?: User): Promise<void> {
    const user = await this.getById<User>(STORES.USERS, userId);
    await this.delete(STORES.USERS, userId);
    if (actor) {
      await this.addAuditLog({
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: 'USER_DELETED',
        entityType: 'user',
        entityId: userId,
        details: `Removed account @${user?.username || userId}.`,
      });
    }
  }

  // --- ORDERS (WITH ATOMIC STOCK CHECK & DECREMENT) ---
  async placeOrder(order: Order, actor?: User): Promise<Order> {
    if (!this.db) throw new Error('DB not initialized');

    return new Promise((resolve, reject) => {
      const tx = this.db!.transaction([STORES.SUPPLIES, STORES.ORDERS, STORES.AUDIT_LOGS], 'readwrite');
      const supplyStore = tx.objectStore(STORES.SUPPLIES);
      const orderStore = tx.objectStore(STORES.ORDERS);
      const auditStore = tx.objectStore(STORES.AUDIT_LOGS);

      // Verify & decrement stock for each cart line
      const verifyNext = (idx: number) => {
        if (idx >= order.items.length) {
          const invoiceNumber =
            order.invoiceNumber ||
            `MF-INV-${new Date().getFullYear()}-${String(Math.floor(10000 + Math.random() * 90000))}`;
          const finalOrder: Order = {
            ...order,
            invoiceNumber,
            updatedAt: order.timestamp,
          };
          const addReq = orderStore.add(finalOrder);
          addReq.onsuccess = () => {
            const newId = addReq.result as number;
            finalOrder.id = newId;
            if (actor) {
              auditStore.add({
                actorId: actor.id,
                actorName: actor.name,
                actorRole: actor.role,
                action: 'ORDER_PLACED',
                entityType: 'order',
                entityId: String(newId),
                details: `Order ${invoiceNumber} placed (${order.items.length} line item(s), ₹${order.total.toFixed(2)})${order.poNumber ? ` • PO: ${order.poNumber}` : ''}`,
                timestamp: new Date().toISOString(),
              });
            }
          };
          return;
        }

        const item = order.items[idx];
        const getReq = supplyStore.get(item.id);
        getReq.onsuccess = () => {
          const supply = getReq.result as MedicalSupply | undefined;
          if (!supply) {
            tx.abort();
            reject(new Error(`Item "${item.name}" is no longer available.`));
            return;
          }
          if (supply.stock < item.quantity) {
            tx.abort();
            reject(new Error(`Insufficient stock for "${supply.name}". Only ${supply.stock} left.`));
            return;
          }
          supply.stock -= item.quantity;
          supplyStore.put(supply);
          verifyNext(idx + 1);
        };
        getReq.onerror = () => {
          tx.abort();
          reject(getReq.error);
        };
      };

      verifyNext(0);
      tx.oncomplete = () => resolve(order);
      tx.onerror = () => reject(tx.error || new Error('Order transaction failed.'));
    });
  }

  async getOrders(): Promise<Order[]> {
    const orders = await this.getAll<Order>(STORES.ORDERS);
    return orders.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }

  async updateOrder(
    orderId: number,
    updates: { status?: OrderStatus; adminNotes?: string },
    actor?: User
  ): Promise<void> {
    const order = await this.getById<Order>(STORES.ORDERS, orderId);
    if (!order) return;
    const prevStatus = order.status;
    const updated: Order = {
      ...order,
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    await this.put(STORES.ORDERS, updated);
    if (actor) {
      await this.addAuditLog({
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: 'ORDER_UPDATED',
        entityType: 'order',
        entityId: String(orderId),
        details: `Order ${order.invoiceNumber || `#${orderId}`} updated (${prevStatus} → ${updated.status})${updates.adminNotes ? ` • Note: ${updates.adminNotes}` : ''}`,
      });
    }
  }

  // Kept for backwards compatibility
  async updateOrderStatus(orderId: number, status: OrderStatus, actor?: User): Promise<void> {
    return this.updateOrder(orderId, { status }, actor);
  }

  // --- MEDICINE REQUESTS ---
  async addMedicineRequest(req: MedicineRequest, actor?: User): Promise<void> {
    await this.put(STORES.REQUESTS, req);
    if (actor) {
      await this.addAuditLog({
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: 'REQUEST_CREATED',
        entityType: 'request',
        details: `Requested "${req.medicineName}" (${req.category}).`,
      });
    }
  }

  async getMedicineRequests(): Promise<MedicineRequest[]> {
    const list = await this.getAll<MedicineRequest>(STORES.REQUESTS);
    return list.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }

  async updateMedicineRequestStatus(
    requestId: number,
    status: RequestStatus,
    extras?: { adminNotes?: string; convertedSupplyId?: string },
    actor?: User
  ): Promise<void> {
    const req = await this.getById<MedicineRequest>(STORES.REQUESTS, requestId);
    if (!req) return;
    const updated: MedicineRequest = {
      ...req,
      status,
      adminNotes: extras?.adminNotes ?? req.adminNotes,
      convertedSupplyId: extras?.convertedSupplyId ?? req.convertedSupplyId,
      updatedAt: new Date().toISOString(),
    };
    await this.put(STORES.REQUESTS, updated);
    if (actor) {
      await this.addAuditLog({
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: 'REQUEST_UPDATED',
        entityType: 'request',
        entityId: String(requestId),
        details: `Request "${req.medicineName}" marked "${status}"${extras?.convertedSupplyId ? ` (converted to supply ${extras.convertedSupplyId})` : ''}.`,
      });
    }
  }

  // --- LOW-LEVEL IDB HELPERS ---
  private async getById<T>(storeName: string, id: IDBValidKey): Promise<T | null> {
    return new Promise((resolve, reject) => {
      if (!this.db) return reject('DB not initialized');
      const transaction = this.db.transaction(storeName, 'readonly');
      const store = transaction.objectStore(storeName);
      const request = store.get(id);
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
    });
  }

  private async getAll<T>(storeName: string): Promise<T[]> {
    return new Promise((resolve, reject) => {
      if (!this.db) return resolve([]);
      const transaction = this.db.transaction(storeName, 'readonly');
      const store = transaction.objectStore(storeName);
      const request = store.getAll();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  private async put(storeName: string, data: unknown): Promise<void> {
    return new Promise((resolve, reject) => {
      if (!this.db) return reject('DB not initialized');
      const transaction = this.db.transaction(storeName, 'readwrite');
      const store = transaction.objectStore(storeName);
      const request = store.put(data);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  private async delete(storeName: string, id: IDBValidKey): Promise<void> {
    return new Promise((resolve, reject) => {
      if (!this.db) return reject('DB not initialized');
      const transaction = this.db.transaction(storeName, 'readwrite');
      const store = transaction.objectStore(storeName);
      const request = store.delete(id);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  async clearAll(): Promise<void> {
    return new Promise((resolve, reject) => {
      if (!this.db) return resolve();
      const stores = Object.values(STORES);
      const transaction = this.db.transaction(stores, 'readwrite');
      stores.forEach(s => transaction.objectStore(s).clear());
      transaction.oncomplete = () => {
        this.seedInitialData().then(resolve).catch(reject);
      };
      transaction.onerror = () => reject(transaction.error);
    });
  }
}

export const db = new DatabaseService();
