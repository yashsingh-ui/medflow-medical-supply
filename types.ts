
export type Category = 'Surgical' | 'Diagnostic' | 'PPE' | 'Wound Care' | 'Simulation' | 'Instruments' | 'Medicine';
export type UserRole = 'Customer' | 'Admin';
export type UserStatus = 'pending' | 'active';
export type OrderStatus = 'pending' | 'processing' | 'shipped' | 'delivered';
export type RequestStatus = 'pending' | 'reviewed' | 'fulfilled';
export type LicenseStatus = 'pending' | 'verified' | 'rejected';

export interface BulkTier {
  minQty: number;
  discountPercent: number;
}

export interface MedicalSupply {
  id: string;
  name: string;
  description: string;
  price: number;
  category: Category;
  stock: number;
  image: string;
  specs?: string[];
  sku?: string;
  batchNumber?: string;
  expiryDate?: string; // YYYY-MM-DD
  supplier?: string;
  gstRate?: number; // percentage e.g. 0, 5, 12, 18
  bulkTiers?: BulkTier[];
}

export interface CartItem extends MedicalSupply {
  quantity: number;
}

export interface Order {
  id?: number;
  invoiceNumber?: string;
  userId: string;
  username: string;
  customerName?: string;
  items: CartItem[];
  subtotal?: number;
  discountTotal?: number;
  gstTotal?: number;
  total: number;
  status: OrderStatus;
  poNumber?: string;
  department?: string;
  deliveryAddress?: string;
  couponCode?: string;
  adminNotes?: string;
  timestamp: string;
  updatedAt?: string;
}

export interface MedicineRequest {
  id?: number;
  userId: string;
  username: string;
  medicineName: string;
  category: string;
  reason: string;
  status: RequestStatus;
  adminNotes?: string;
  convertedSupplyId?: string;
  timestamp: string;
  updatedAt?: string;
}

export interface LicenseDocument {
  fileName: string;
  fileType: string;
  fileSize: number;
  licenseNumber: string;
  dataUrl: string;
  uploadedAt: string;
  status: LicenseStatus;
  reviewNote?: string;
}

export interface User {
  id: string;
  username: string;
  password?: string; // Legacy plaintext fallback only (migrated on login)
  passwordHash?: string;
  passwordSalt?: string;
  name: string;
  role: UserRole;
  avatar: string;
  status: UserStatus;
  specialization?: string;
  license?: LicenseDocument;
  favorites?: string[];
}

export interface AuditLog {
  id?: number;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  entityType: 'supply' | 'order' | 'user' | 'request' | 'system' | 'license';
  entityId?: string;
  details: string;
  timestamp: string;
}

export interface InventoryStats {
  category: Category;
  count: number;
  value: number;
}

export interface AIRecommendationResult {
  advice: string;
  recommendedItemIds: string[];
  budgetDetected?: number | null;
  totalEstimate?: number;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  recommendedItemIds?: string[];
  budgetDetected?: number | null;
  totalEstimate?: number;
  timestamp: string;
}
