
import React, { useState, useEffect, useMemo } from 'react';
import {
  Plus, AlertCircle, Edit3, Trash2, Search, ArrowLeft, LayoutDashboard,
  Box, CheckCircle2, DollarSign, RefreshCw, Database, Users, CheckCircle,
  XCircle, Clock, ShoppingBag, User as UserIcon, Save, Camera, MessageSquare,
  Menu, X, FileText, Download, ArrowRightCircle, ChevronDown, ChevronUp, ShieldCheck
} from 'lucide-react';
import {
  MedicalSupply,
  Category,
  User,
  Order,
  OrderStatus,
  MedicineRequest,
  RequestStatus,
  AuditLog,
  LicenseStatus,
} from '../types';
import { CATEGORIES, CATEGORY_GST_RATES, getDaysUntilExpiry, getSupplyGstRate } from '../constants';
import { db, DB_NAME, DB_VERSION } from '../services/db';
import { exportSuppliesCsv, exportOrdersCsv, exportAuditLogsCsv } from '../services/csv';

export type AdminTab = 'dashboard' | 'inventory' | 'orders' | 'requests' | 'users' | 'audit' | 'profile' | 'settings';

interface AdminDashboardProps {
  user: User;
  supplies: MedicalSupply[];
  onAddSupply: (supply: MedicalSupply) => Promise<void> | void;
  onUpdateSupply: (supply: MedicalSupply) => Promise<void> | void;
  onDeleteSupply: (id: string) => Promise<void> | void;
  onExit: () => void;
  onResetDb: () => Promise<void> | void;
  onUpdateUser: (updatedUser: User) => void;
  initialTab?: AdminTab;
  onTabChange?: (tab: AdminTab) => void;
}

interface SupplyFormState {
  id?: string;
  sku: string;
  name: string;
  description: string;
  price: string;
  category: Category;
  stock: string;
  gstRate: string;
  batchNumber: string;
  expiryDate: string;
  supplier: string;
  specsText: string;
  image: string;
}

const DEFAULT_IMAGE = 'https://images.unsplash.com/photo-1516549655169-df83a0774514?auto=format&fit=crop&q=80&w=400';

const emptySupplyForm = (category: Category = 'Surgical'): SupplyFormState => ({
  sku: '',
  name: '',
  description: '',
  price: '',
  category,
  stock: '0',
  gstRate: String(CATEGORY_GST_RATES[category]),
  batchNumber: '',
  expiryDate: '',
  supplier: '',
  specsText: '',
  image: DEFAULT_IMAGE,
});

const ORDER_STATUS_STYLES: Record<OrderStatus, string> = {
  pending: 'bg-amber-100 text-amber-800 border-amber-200',
  processing: 'bg-blue-100 text-blue-800 border-blue-200',
  shipped: 'bg-indigo-100 text-indigo-800 border-indigo-200',
  delivered: 'bg-emerald-100 text-emerald-800 border-emerald-200',
};

const REQUEST_STATUS_STYLES: Record<RequestStatus, string> = {
  pending: 'bg-amber-100 text-amber-800',
  reviewed: 'bg-blue-100 text-blue-800',
  fulfilled: 'bg-emerald-100 text-emerald-800',
};

const AdminDashboard: React.FC<AdminDashboardProps> = ({
  user,
  supplies,
  onAddSupply,
  onUpdateSupply,
  onDeleteSupply,
  onExit,
  onResetDb,
  onUpdateUser,
  initialTab = 'dashboard',
  onTabChange,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>(initialTab);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  // Supply Add / Edit form
  const [isSupplyFormOpen, setIsSupplyFormOpen] = useState(false);
  const [editingSupplyId, setEditingSupplyId] = useState<string | null>(null);
  const [convertingRequestId, setConvertingRequestId] = useState<number | null>(null);
  const [supplyForm, setSupplyForm] = useState<SupplyFormState>(emptySupplyForm());
  const [isSavingSupply, setIsSavingSupply] = useState(false);

  // DB Data
  const [allUsers, setAllUsers] = useState<User[]>([]);
  const [allOrders, setAllOrders] = useState<Order[]>([]);
  const [allRequests, setAllRequests] = useState<MedicineRequest[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);

  // Order expansion & notes
  const [expandedOrderId, setExpandedOrderId] = useState<number | null>(null);
  const [orderNotesDraft, setOrderNotesDraft] = useState<Record<number, string>>({});

  // Request notes
  const [requestNotesDraft, setRequestNotesDraft] = useState<Record<number, string>>({});

  // License preview modal
  const [reviewingUser, setReviewingUser] = useState<User | null>(null);
  const [licenseNote, setLicenseNote] = useState('');

  // Profile Form State
  const [profileForm, setProfileForm] = useState({
    name: user.name,
    username: user.username,
    newPassword: '',
    avatar: user.avatar,
  });
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  // Toast & In-app Confirm Modal
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [confirmState, setConfirmState] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    destructive?: boolean;
    onConfirm: () => Promise<void> | void;
  } | null>(null);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast(prev => (prev?.message === message ? null : prev));
    }, 3500);
  };

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    setProfileForm({
      name: user.name,
      username: user.username,
      newPassword: '',
      avatar: user.avatar,
    });
  }, [user]);

  useEffect(() => {
    loadData();
  }, []);

  const switchTab = (tab: AdminTab) => {
    setActiveTab(tab);
    setIsSidebarOpen(false);
    onTabChange?.(tab);
  };

  const loadData = async () => {
    const [users, orders, requests, logs] = await Promise.all([
      db.getAllUsers(),
      db.getOrders(),
      db.getMedicineRequests(),
      db.getAuditLogs(),
    ]);
    setAllUsers(users);
    setAllOrders(orders);
    setAllRequests(requests);
    setAuditLogs(logs);
  };

  // --- USER ACTIONS ---
  const handleUpdateUserStatus = async (userId: string, status: 'active' | 'pending') => {
    await db.updateUserStatus(userId, status, user);
    await loadData();
    showToast(status === 'active' ? 'Customer account approved.' : 'Account moved to pending.');
  };

  const requestDeleteUser = (target: User) => {
    if (target.id === user.id) {
      showToast('You cannot delete your own active admin account.', 'error');
      return;
    }
    setConfirmState({
      title: 'Remove Account',
      message: `Remove @${target.username} (${target.name}) from the system? This cannot be undone.`,
      confirmLabel: 'Remove Account',
      destructive: true,
      onConfirm: async () => {
        await db.deleteUser(target.id, user);
        await loadData();
        showToast(`Removed @${target.username}.`);
      },
    });
  };

  const handleReviewLicense = async (status: LicenseStatus) => {
    if (!reviewingUser) return;
    await db.reviewUserLicense(reviewingUser.id, status, licenseNote.trim(), user);
    setReviewingUser(null);
    setLicenseNote('');
    await loadData();
    showToast(`License marked as ${status}.`);
  };

  // --- ORDER ACTIONS ---
  const handleUpdateOrderStatus = async (orderId: number, status: OrderStatus) => {
    await db.updateOrder(orderId, { status }, user);
    await loadData();
    showToast(`Order #${orderId} updated to "${status}".`);
  };

  const handleSaveOrderNote = async (orderId: number) => {
    const note = (orderNotesDraft[orderId] ?? '').trim();
    await db.updateOrder(orderId, { adminNotes: note }, user);
    await loadData();
    showToast(`Saved note for Order #${orderId}.`);
  };

  // --- REQUEST ACTIONS ---
  const handleUpdateRequestStatus = async (requestId: number, status: RequestStatus) => {
    const note = requestNotesDraft[requestId];
    await db.updateMedicineRequestStatus(
      requestId,
      status,
      note !== undefined ? { adminNotes: note.trim() } : undefined,
      user
    );
    await loadData();
    showToast(`Request #${requestId} marked as "${status}".`);
  };

  const handleConvertRequestToSupply = (req: MedicineRequest) => {
    const validCategory: Category = CATEGORIES.includes(req.category as Category)
      ? (req.category as Category)
      : 'Medicine';
    setEditingSupplyId(null);
    setConvertingRequestId(req.id ?? null);
    setSupplyForm({
      ...emptySupplyForm(validCategory),
      name: req.medicineName,
      description: req.reason || `${req.medicineName} sourced per clinical request.`,
      stock: '25',
    });
    switchTab('inventory');
    setIsSupplyFormOpen(true);
  };

  // --- SUPPLY ACTIONS ---
  const openAddSupplyForm = () => {
    setEditingSupplyId(null);
    setConvertingRequestId(null);
    setSupplyForm(emptySupplyForm('Surgical'));
    setIsSupplyFormOpen(true);
  };

  const openEditSupplyForm = (supply: MedicalSupply) => {
    setEditingSupplyId(supply.id);
    setConvertingRequestId(null);
    setSupplyForm({
      id: supply.id,
      sku: supply.sku || '',
      name: supply.name,
      description: supply.description || '',
      price: String(supply.price),
      category: supply.category,
      stock: String(supply.stock),
      gstRate: String(getSupplyGstRate(supply)),
      batchNumber: supply.batchNumber || '',
      expiryDate: supply.expiryDate || '',
      supplier: supply.supplier || '',
      specsText: (supply.specs || []).join(', '),
      image: supply.image || DEFAULT_IMAGE,
    });
    setIsSupplyFormOpen(true);
  };

  const handleSaveSupply = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = supplyForm.name.trim();
    const price = parseFloat(supplyForm.price);
    const stock = parseInt(supplyForm.stock, 10);
    const gstRate = parseFloat(supplyForm.gstRate);

    if (!name || Number.isNaN(price) || price < 0) {
      showToast('Please enter a valid item name and non-negative price.', 'error');
      return;
    }

    setIsSavingSupply(true);
    try {
      const supplyId =
        editingSupplyId ||
        `sup-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

      const existing = editingSupplyId ? supplies.find(s => s.id === editingSupplyId) : undefined;

      const payload: MedicalSupply = {
        ...existing,
        id: supplyId,
        sku: supplyForm.sku.trim() || existing?.sku || `MF-${supplyForm.category.slice(0, 3).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`,
        name,
        description: supplyForm.description.trim() || `${name} - professional clinical supply.`,
        price,
        category: supplyForm.category,
        stock: Number.isNaN(stock) ? 0 : Math.max(0, stock),
        gstRate: Number.isNaN(gstRate) ? CATEGORY_GST_RATES[supplyForm.category] : Math.max(0, gstRate),
        batchNumber: supplyForm.batchNumber.trim() || undefined,
        expiryDate: supplyForm.expiryDate || undefined,
        supplier: supplyForm.supplier.trim() || undefined,
        specs: supplyForm.specsText
          .split(',')
          .map(s => s.trim())
          .filter(Boolean),
        image: supplyForm.image.trim() || DEFAULT_IMAGE,
      };

      if (editingSupplyId) {
        await onUpdateSupply(payload);
        showToast(`Updated "${payload.name}".`);
      } else {
        await onAddSupply(payload);
        if (convertingRequestId !== null) {
          await db.updateMedicineRequestStatus(
            convertingRequestId,
            'fulfilled',
            { convertedSupplyId: payload.id, adminNotes: 'Added to active inventory.' },
            user
          );
          showToast(`Added "${payload.name}" and fulfilled request #${convertingRequestId}.`);
        } else {
          showToast(`Added "${payload.name}" to inventory.`);
        }
      }

      setIsSupplyFormOpen(false);
      setEditingSupplyId(null);
      setConvertingRequestId(null);
      setSupplyForm(emptySupplyForm());
      await loadData();
    } catch (err) {
      showToast('Failed to save supply record.', 'error');
    } finally {
      setIsSavingSupply(false);
    }
  };

  const requestDeleteSupply = (supply: MedicalSupply) => {
    setConfirmState({
      title: 'Delete Supply Item',
      message: `Permanently delete "${supply.name}" from inventory?`,
      confirmLabel: 'Delete Item',
      destructive: true,
      onConfirm: async () => {
        await onDeleteSupply(supply.id);
        await loadData();
        showToast(`Deleted "${supply.name}".`);
      },
    });
  };

  // --- PROFILE ACTIONS ---
  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUsername = profileForm.username.trim().toLowerCase();
    if (!profileForm.name.trim() || !cleanUsername) {
      showToast('Display name and username are required.', 'error');
      return;
    }

    setIsSavingProfile(true);
    try {
      const updated = await db.updateUserProfile(
        user.id,
        {
          name: profileForm.name.trim(),
          username: cleanUsername,
          avatar: profileForm.avatar.trim() || user.avatar,
          newPassword: profileForm.newPassword.trim() || undefined,
        },
        user
      );
      onUpdateUser(updated);
      setProfileForm(prev => ({ ...prev, newPassword: '' }));
      await loadData();
      showToast('Profile successfully updated and synced!');
    } catch {
      showToast('Failed to update profile. Username might already be taken.', 'error');
    } finally {
      setIsSavingProfile(false);
    }
  };

  const requestResetDatabase = () => {
    setConfirmState({
      title: 'Hard Factory Reset',
      message: 'This will permanently delete all orders, user registrations, medicine requests, audit logs, and custom inventory records, restoring initial defaults.',
      confirmLabel: 'Confirm & Purge',
      destructive: true,
      onConfirm: async () => {
        await onResetDb();
        await loadData();
        showToast('Database purged and restored to clinical defaults.');
      },
    });
  };

  // --- FILTERED & DERIVED DATA ---
  const q = searchTerm.trim().toLowerCase();

  const lowStockItems = useMemo(() => supplies.filter(s => s.stock < 10), [supplies]);
  const expiringSoonItems = useMemo(() => {
    return supplies
      .map(s => ({ supply: s, days: getDaysUntilExpiry(s.expiryDate) }))
      .filter((x): x is { supply: MedicalSupply; days: number } => x.days !== null && x.days <= 90)
      .sort((a, b) => a.days - b.days);
  }, [supplies]);

  const totalValue = useMemo(
    () => supplies.reduce((acc, s) => acc + s.price * s.stock, 0),
    [supplies]
  );

  const filteredSupplies = useMemo(() => {
    if (!q) return supplies;
    return supplies.filter(
      s =>
        s.name.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q) ||
        (s.sku || '').toLowerCase().includes(q) ||
        (s.supplier || '').toLowerCase().includes(q) ||
        (s.batchNumber || '').toLowerCase().includes(q)
    );
  }, [supplies, q]);

  const filteredOrders = useMemo(() => {
    if (!q) return allOrders;
    return allOrders.filter(
      o =>
        o.username.toLowerCase().includes(q) ||
        (o.invoiceNumber || '').toLowerCase().includes(q) ||
        (o.poNumber || '').toLowerCase().includes(q) ||
        o.status.toLowerCase().includes(q) ||
        (o.department || '').toLowerCase().includes(q)
    );
  }, [allOrders, q]);

  const filteredRequests = useMemo(() => {
    if (!q) return allRequests;
    return allRequests.filter(
      r =>
        r.medicineName.toLowerCase().includes(q) ||
        r.username.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q) ||
        r.reason.toLowerCase().includes(q) ||
        r.status.toLowerCase().includes(q)
    );
  }, [allRequests, q]);

  const filteredUsers = useMemo(() => {
    if (!q) return allUsers;
    return allUsers.filter(
      u =>
        u.name.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q) ||
        u.status.toLowerCase().includes(q)
    );
  }, [allUsers, q]);

  const filteredAuditLogs = useMemo(() => {
    if (!q) return auditLogs;
    return auditLogs.filter(
      l =>
        l.action.toLowerCase().includes(q) ||
        l.actorName.toLowerCase().includes(q) ||
        l.entityType.toLowerCase().includes(q) ||
        l.details.toLowerCase().includes(q)
    );
  }, [auditLogs, q]);

  const pendingUsersCount = allUsers.filter(u => u.status === 'pending').length;
  const pendingRequestsCount = allRequests.filter(r => r.status === 'pending').length;
  const pendingOrdersCount = allOrders.filter(o => o.status === 'pending').length;

  const navItems: { id: AdminTab; icon: React.ComponentType<{ className?: string }>; label: string; badge?: number }[] = [
    { id: 'dashboard', icon: LayoutDashboard, label: 'Overview' },
    { id: 'inventory', icon: Box, label: 'Inventory' },
    { id: 'orders', icon: ShoppingBag, label: 'Customer Orders', badge: pendingOrdersCount },
    { id: 'requests', icon: MessageSquare, label: 'Medicine Requests', badge: pendingRequestsCount },
    { id: 'users', icon: Users, label: 'Customers', badge: pendingUsersCount },
    { id: 'audit', icon: FileText, label: 'Audit Log' },
    { id: 'profile', icon: UserIcon, label: 'My Profile' },
    { id: 'settings', icon: Database, label: 'Maintenance' },
  ];

  const renderExpiryBadge = (expiryDate?: string) => {
    const days = getDaysUntilExpiry(expiryDate);
    if (days === null) return <span className="text-xs text-slate-400">—</span>;
    if (days < 0) {
      return <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-red-100 text-red-700">Expired</span>;
    }
    if (days <= 30) {
      return <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-red-100 text-red-700">{days}d left</span>;
    }
    if (days <= 90) {
      return <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-100 text-amber-800">{days}d left</span>;
    }
    return <span className="text-xs text-slate-600 font-medium">{expiryDate}</span>;
  };

  return (
    <div className="flex bg-slate-50 min-h-[calc(100vh-64px)] relative">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-[70] flex items-center space-x-2 px-5 py-3 rounded-2xl shadow-2xl border font-bold text-sm animate-in fade-in slide-in-from-bottom-4 duration-200 ${
            toast.type === 'error'
              ? 'bg-red-600 text-white border-red-500'
              : 'bg-slate-900 text-white border-slate-700'
          }`}
        >
          {toast.type === 'error' ? <AlertCircle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Confirm Modal */}
      {confirmState && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full p-8 border border-slate-200">
            <h3 className="text-xl font-black text-black mb-2">{confirmState.title}</h3>
            <p className="text-sm text-slate-600 leading-relaxed mb-6">{confirmState.message}</p>
            <div className="flex justify-end space-x-3">
              <button
                onClick={() => setConfirmState(null)}
                className="px-5 py-2.5 rounded-xl bg-slate-100 text-slate-700 font-bold text-sm hover:bg-slate-200"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  const fn = confirmState.onConfirm;
                  setConfirmState(null);
                  await fn();
                }}
                className={`px-5 py-2.5 rounded-xl font-bold text-sm text-white ${
                  confirmState.destructive ? 'bg-red-600 hover:bg-red-700' : 'bg-blue-600 hover:bg-blue-700'
                }`}
              >
                {confirmState.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* License Preview Modal */}
      {reviewingUser && reviewingUser.license && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white rounded-3xl shadow-2xl max-w-lg w-full p-6 border border-slate-200">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-lg font-black text-black">License Verification</h3>
                <p className="text-xs text-slate-500">@{reviewingUser.username} • #{reviewingUser.license.licenseNumber}</p>
              </div>
              <button onClick={() => setReviewingUser(null)} className="p-2 rounded-full hover:bg-slate-100">
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 mb-4 text-center">
              {reviewingUser.license.fileType.startsWith('image/') ? (
                <img
                  src={reviewingUser.license.dataUrl}
                  alt="License"
                  className="max-h-64 mx-auto rounded-xl object-contain"
                />
              ) : (
                <div className="py-8">
                  <FileText className="w-10 h-10 text-blue-600 mx-auto mb-2" />
                  <p className="text-sm font-bold text-black">{reviewingUser.license.fileName}</p>
                  <a
                    href={reviewingUser.license.dataUrl}
                    download={reviewingUser.license.fileName}
                    className="inline-block mt-3 text-xs font-bold text-blue-600 hover:underline"
                  >
                    Download Document
                  </a>
                </div>
              )}
            </div>
            <textarea
              rows={2}
              placeholder="Optional verification note..."
              value={licenseNote}
              onChange={e => setLicenseNote(e.target.value)}
              className="w-full p-3 border border-slate-200 rounded-xl text-sm font-medium text-black mb-4"
            />
            <div className="flex justify-end space-x-2">
              <button
                onClick={() => handleReviewLicense('rejected')}
                className="px-4 py-2 rounded-xl bg-red-100 text-red-700 font-bold text-sm hover:bg-red-200"
              >
                Reject
              </button>
              <button
                onClick={() => handleReviewLicense('verified')}
                className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-bold text-sm hover:bg-emerald-700"
              >
                Verify License
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Sidebar Backdrop */}
      {isSidebarOpen && (
        <div
          className="fixed inset-0 bg-slate-900/50 z-40 lg:hidden"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`w-64 bg-slate-900 text-white flex flex-col fixed top-16 bottom-0 left-0 z-50 overflow-y-auto transition-transform duration-200 lg:translate-x-0 ${
          isSidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="p-6 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center space-x-3 min-w-0">
            <img src={user.avatar} className="w-10 h-10 rounded-full border border-slate-700 object-cover" alt="Avatar" />
            <div className="min-w-0">
              <p className="font-bold text-sm truncate">{user.name}</p>
              <p className="text-[10px] text-slate-400 uppercase font-black">Admin Access</p>
            </div>
          </div>
          <button onClick={() => setIsSidebarOpen(false)} className="lg:hidden text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 px-4 py-6 space-y-1.5">
          {navItems.map(tab => (
            <button
              key={tab.id}
              onClick={() => switchTab(tab.id)}
              className={`w-full flex items-center space-x-3 px-4 py-3 rounded-xl transition-all ${
                activeTab === tab.id ? 'bg-blue-600 shadow-lg text-white' : 'text-slate-400 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <tab.icon className="w-5 h-5 flex-shrink-0" />
              <span className="font-bold text-sm">{tab.label}</span>
              {tab.badge && tab.badge > 0 ? (
                <span className="ml-auto px-2 py-0.5 text-[10px] font-black bg-red-500 text-white rounded-full">
                  {tab.badge}
                </span>
              ) : null}
            </button>
          ))}
        </nav>

        <div className="p-4 border-t border-slate-800">
          <button
            onClick={onExit}
            className="w-full flex items-center justify-center space-x-2 bg-slate-800 py-3 rounded-xl hover:bg-slate-700 transition-all font-bold text-sm"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Return to Store</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 lg:ml-64 p-4 sm:p-8 min-w-0">
        <header className="flex flex-col md:flex-row md:justify-between md:items-center gap-4 mb-8">
          <div className="flex items-center space-x-3">
            <button
              onClick={() => setIsSidebarOpen(true)}
              className="lg:hidden p-2 rounded-xl bg-white border border-slate-200 text-slate-700 shadow-sm"
              aria-label="Open admin menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div>
              <h1 className="text-2xl sm:text-3xl font-black text-black capitalize">
                {activeTab === 'users'
                  ? 'Customer Directory'
                  : activeTab === 'orders'
                  ? 'Customer Orders'
                  : activeTab === 'requests'
                  ? 'Procurement Requests'
                  : activeTab === 'audit'
                  ? 'Audit Log'
                  : activeTab}
              </h1>
              <p className="text-slate-600 text-sm font-medium">MedFlow Clinical Management Portal</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 md:flex-initial">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder={`Search ${activeTab}...`}
                className="pl-10 pr-4 py-2 border border-slate-200 rounded-lg bg-white text-black font-medium focus:ring-2 focus:ring-blue-500 w-full md:w-64 text-sm"
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
              />
            </div>

            {activeTab === 'inventory' && (
              <>
                <button
                  onClick={() => exportSuppliesCsv(supplies)}
                  className="bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 px-3 py-2 rounded-lg flex items-center space-x-2 font-bold text-sm"
                >
                  <Download className="w-4 h-4" />
                  <span className="hidden sm:inline">Export CSV</span>
                </button>
                <button
                  onClick={openAddSupplyForm}
                  className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center space-x-2 font-bold text-sm shadow-lg transition-all"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Item</span>
                </button>
              </>
            )}

            {activeTab === 'orders' && (
              <button
                onClick={() => exportOrdersCsv(allOrders)}
                className="bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 px-3 py-2 rounded-lg flex items-center space-x-2 font-bold text-sm"
              >
                <Download className="w-4 h-4" />
                <span>Export CSV</span>
              </button>
            )}

            {activeTab === 'audit' && (
              <button
                onClick={() => exportAuditLogsCsv(auditLogs)}
                className="bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 px-3 py-2 rounded-lg flex items-center space-x-2 font-bold text-sm"
              >
                <Download className="w-4 h-4" />
                <span>Export CSV</span>
              </button>
            )}
          </div>
        </header>

        {/* OVERVIEW */}
        {activeTab === 'dashboard' && (
          <div className="space-y-8">
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-5">
              {[
                { label: 'Inventory Value', value: `₹${totalValue.toLocaleString('en-IN')}`, icon: DollarSign, color: 'text-emerald-600', bg: 'bg-emerald-50' },
                { label: 'Pending Orders', value: pendingOrdersCount, icon: ShoppingBag, color: 'text-blue-600', bg: 'bg-blue-50' },
                { label: 'Pending Access', value: pendingUsersCount, icon: Users, color: 'text-amber-600', bg: 'bg-amber-50' },
                { label: 'Low Stock (<10)', value: lowStockItems.length, icon: AlertCircle, color: 'text-red-600', bg: 'bg-red-50' },
                { label: 'Expiring ≤90d', value: expiringSoonItems.length, icon: Clock, color: 'text-orange-600', bg: 'bg-orange-50' },
              ].map((stat, i) => (
                <div key={i} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                  <div className={`${stat.bg} w-11 h-11 rounded-xl flex items-center justify-center mb-3`}>
                    <stat.icon className={`w-5 h-5 ${stat.color}`} />
                  </div>
                  <p className="text-[11px] font-black text-slate-500 uppercase tracking-widest">{stat.label}</p>
                  <p className="text-2xl font-black text-black mt-0.5">{stat.value}</p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                <h2 className="text-lg font-bold text-black mb-5">Recent Account Requests</h2>
                <div className="space-y-3">
                  {allUsers.filter(u => u.status === 'pending').map(u => (
                    <div key={u.id} className="flex items-center justify-between p-4 bg-slate-50 rounded-xl">
                      <div className="flex items-center space-x-3">
                        <div className="w-10 h-10 bg-slate-200 rounded-full flex items-center justify-center font-bold text-black">
                          {u.name[0]}
                        </div>
                        <div>
                          <p className="font-bold text-black text-sm">{u.name}</p>
                          <p className="text-xs text-slate-500">@{u.username}</p>
                        </div>
                      </div>
                      <div className="flex space-x-2">
                        <button
                          onClick={() => handleUpdateUserStatus(u.id, 'active')}
                          className="p-2 bg-emerald-100 text-emerald-600 rounded-lg hover:bg-emerald-200"
                          title="Approve user"
                        >
                          <CheckCircle className="w-5 h-5" />
                        </button>
                        <button
                          onClick={() => requestDeleteUser(u)}
                          className="p-2 bg-red-100 text-red-600 rounded-lg hover:bg-red-200"
                          title="Reject user"
                        >
                          <XCircle className="w-5 h-5" />
                        </button>
                      </div>
                    </div>
                  ))}
                  {pendingUsersCount === 0 && (
                    <p className="text-slate-500 text-center py-8 font-medium text-sm">No pending account requests.</p>
                  )}
                </div>
              </div>

              <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                <h2 className="text-lg font-bold text-black mb-5">FEFO Expiry Alerts (≤90 Days)</h2>
                <div className="space-y-3">
                  {expiringSoonItems.slice(0, 5).map(({ supply, days }) => (
                    <div key={supply.id} className="flex items-center justify-between p-4 bg-slate-50 rounded-xl border border-slate-100">
                      <div className="min-w-0 pr-3">
                        <p className="font-bold text-black text-sm truncate">{supply.name}</p>
                        <p className="text-xs text-slate-500">
                          Batch: {supply.batchNumber || 'N/A'} • Stock: {supply.stock}
                        </p>
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-black whitespace-nowrap ${
                          days <= 30 ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {days < 0 ? 'EXPIRED' : `${days}d left`}
                      </span>
                    </div>
                  ))}
                  {expiringSoonItems.length === 0 && (
                    <p className="text-slate-500 text-center py-8 font-medium text-sm">No items expiring within 90 days.</p>
                  )}
                </div>
              </div>
            </div>

            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
              <div className="flex items-center justify-between mb-5">
                <h2 className="text-lg font-bold text-black">Unfulfilled Procurement Requests</h2>
                <button
                  onClick={() => switchTab('requests')}
                  className="text-xs font-bold text-blue-600 hover:underline"
                >
                  View all
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {allRequests.filter(r => r.status === 'pending').slice(0, 6).map(r => (
                  <div key={r.id} className="p-4 bg-slate-50 rounded-xl border border-slate-100">
                    <div className="flex justify-between items-start mb-1.5">
                      <p className="font-bold text-black text-sm">{r.medicineName}</p>
                      <span className="text-[10px] font-black bg-blue-100 text-blue-700 px-2 py-0.5 rounded">{r.category}</span>
                    </div>
                    <p className="text-xs text-slate-500 line-clamp-2 mb-3">{r.reason}</p>
                    <button
                      onClick={() => handleConvertRequestToSupply(r)}
                      className="text-xs font-bold text-blue-600 hover:underline flex items-center space-x-1"
                    >
                      <ArrowRightCircle className="w-3.5 h-3.5" />
                      <span>Convert to Inventory</span>
                    </button>
                  </div>
                ))}
                {pendingRequestsCount === 0 && (
                  <p className="text-slate-500 col-span-full text-center py-8 font-medium text-sm">No pending procurement requests.</p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* INVENTORY */}
        {activeTab === 'inventory' && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            {isSupplyFormOpen && (
              <form onSubmit={handleSaveSupply} className="p-6 sm:p-8 bg-blue-50/60 border-b border-slate-200">
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <h3 className="text-xl font-bold text-black">
                      {editingSupplyId
                        ? 'Edit Supply Record'
                        : convertingRequestId !== null
                        ? `Convert Request #${convertingRequestId} to Supply`
                        : 'New Supply Record'}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">All changes are persisted and logged in the Audit Log.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setIsSupplyFormOpen(false);
                      setEditingSupplyId(null);
                      setConvertingRequestId(null);
                    }}
                    className="p-2 hover:bg-white rounded-full"
                  >
                    <X className="w-5 h-5 text-slate-500" />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase mb-1">Item Name *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Surgical Mask Pack"
                      className="w-full p-3 border border-slate-200 rounded-xl bg-white text-black text-sm font-medium"
                      value={supplyForm.name}
                      onChange={e => setSupplyForm({ ...supplyForm, name: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase mb-1">SKU</label>
                    <input
                      type="text"
                      placeholder="Auto-generated if blank"
                      className="w-full p-3 border border-slate-200 rounded-xl bg-white text-black text-sm font-medium"
                      value={supplyForm.sku}
                      onChange={e => setSupplyForm({ ...supplyForm, sku: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase mb-1">Category</label>
                    <select
                      className="w-full p-3 border border-slate-200 rounded-xl bg-white text-black text-sm font-bold"
                      value={supplyForm.category}
                      onChange={e => {
                        const cat = e.target.value as Category;
                        setSupplyForm({
                          ...supplyForm,
                          category: cat,
                          gstRate: String(CATEGORY_GST_RATES[cat]),
                        });
                      }}
                    >
                      {CATEGORIES.map(c => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase mb-1">Price (₹) *</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      required
                      placeholder="0.00"
                      className="w-full p-3 border border-slate-200 rounded-xl bg-white text-black text-sm font-medium"
                      value={supplyForm.price}
                      onChange={e => setSupplyForm({ ...supplyForm, price: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase mb-1">Stock Quantity</label>
                    <input
                      type="number"
                      min="0"
                      placeholder="0"
                      className="w-full p-3 border border-slate-200 rounded-xl bg-white text-black text-sm font-medium"
                      value={supplyForm.stock}
                      onChange={e => setSupplyForm({ ...supplyForm, stock: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase mb-1">GST Rate (%)</label>
                    <input
                      type="number"
                      min="0"
                      max="28"
                      step="0.5"
                      className="w-full p-3 border border-slate-200 rounded-xl bg-white text-black text-sm font-medium"
                      value={supplyForm.gstRate}
                      onChange={e => setSupplyForm({ ...supplyForm, gstRate: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase mb-1">Batch / Lot Number</label>
                    <input
                      type="text"
                      placeholder="e.g. BT-MED-2026"
                      className="w-full p-3 border border-slate-200 rounded-xl bg-white text-black text-sm font-medium"
                      value={supplyForm.batchNumber}
                      onChange={e => setSupplyForm({ ...supplyForm, batchNumber: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase mb-1">Expiry Date</label>
                    <input
                      type="date"
                      className="w-full p-3 border border-slate-200 rounded-xl bg-white text-black text-sm font-medium"
                      value={supplyForm.expiryDate}
                      onChange={e => setSupplyForm({ ...supplyForm, expiryDate: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase mb-1">Supplier</label>
                    <input
                      type="text"
                      placeholder="e.g. BioPharma Critical"
                      className="w-full p-3 border border-slate-200 rounded-xl bg-white text-black text-sm font-medium"
                      value={supplyForm.supplier}
                      onChange={e => setSupplyForm({ ...supplyForm, supplier: e.target.value })}
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-[10px] font-black text-slate-500 uppercase mb-1">Description</label>
                    <textarea
                      rows={2}
                      placeholder="Clinical description, intended use, storage conditions..."
                      className="w-full p-3 border border-slate-200 rounded-xl bg-white text-black text-sm font-medium resize-none"
                      value={supplyForm.description}
                      onChange={e => setSupplyForm({ ...supplyForm, description: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase mb-1">Image URL</label>
                    <input
                      type="text"
                      placeholder="https://..."
                      className="w-full p-3 border border-slate-200 rounded-xl bg-white text-black text-sm font-medium"
                      value={supplyForm.image}
                      onChange={e => setSupplyForm({ ...supplyForm, image: e.target.value })}
                    />
                  </div>
                  <div className="md:col-span-3">
                    <label className="block text-[10px] font-black text-slate-500 uppercase mb-1">Specs (comma-separated)</label>
                    <input
                      type="text"
                      placeholder="e.g. ISO Certified, Sterile, Latex Free"
                      className="w-full p-3 border border-slate-200 rounded-xl bg-white text-black text-sm font-medium"
                      value={supplyForm.specsText}
                      onChange={e => setSupplyForm({ ...supplyForm, specsText: e.target.value })}
                    />
                  </div>
                </div>

                <div className="mt-6 flex flex-wrap gap-3">
                  <button
                    type="submit"
                    disabled={isSavingSupply}
                    className="bg-blue-600 hover:bg-blue-700 text-white px-7 py-2.5 rounded-xl font-bold text-sm shadow-lg disabled:opacity-50"
                  >
                    {isSavingSupply ? 'Saving...' : editingSupplyId ? 'Save Changes' : 'Save Record'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsSupplyFormOpen(false);
                      setEditingSupplyId(null);
                      setConvertingRequestId(null);
                    }}
                    className="bg-slate-200 text-slate-700 px-6 py-2.5 rounded-xl font-bold text-sm hover:bg-slate-300"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left min-w-[760px]">
                <thead className="bg-slate-50 border-b border-slate-100">
                  <tr>
                    <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-widest">Asset</th>
                    <th className="px-4 py-4 text-xs font-bold text-slate-500 uppercase tracking-widest">Category</th>
                    <th className="px-4 py-4 text-xs font-bold text-slate-500 uppercase tracking-widest">Price / GST</th>
                    <th className="px-4 py-4 text-xs font-bold text-slate-500 uppercase tracking-widest">Stock</th>
                    <th className="px-4 py-4 text-xs font-bold text-slate-500 uppercase tracking-widest">Batch / Expiry</th>
                    <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-widest text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredSupplies.map(s => (
                    <tr key={s.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center space-x-3">
                          <img src={s.image} alt={s.name} className="w-10 h-10 rounded-lg object-cover border border-slate-100" />
                          <div className="min-w-0">
                            <p className="font-bold text-black text-sm">{s.name}</p>
                            <p className="text-[11px] text-slate-400 font-mono">{s.sku || s.id}{s.supplier ? ` • ${s.supplier}` : ''}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <span className="px-2.5 py-1 bg-slate-100 text-slate-700 text-[10px] font-bold rounded-full uppercase">
                          {s.category}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <p className="font-black text-black text-sm">₹{s.price.toLocaleString('en-IN')}</p>
                        <p className="text-[10px] text-slate-500 font-bold">GST {getSupplyGstRate(s)}%</p>
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex items-center space-x-2">
                          <div className={`w-2 h-2 rounded-full ${s.stock <= 0 ? 'bg-red-600' : s.stock < 10 ? 'bg-amber-500 animate-pulse' : 'bg-emerald-500'}`} />
                          <span className="font-bold text-black text-sm">{s.stock}</span>
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <p className="text-xs font-mono text-slate-600">{s.batchNumber || '—'}</p>
                        <div className="mt-0.5">{renderExpiryBadge(s.expiryDate)}</div>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex justify-end space-x-2">
                          <button
                            onClick={() => openEditSupplyForm(s)}
                            className="p-2 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 transition-colors"
                            title="Edit supply"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => requestDeleteSupply(s)}
                            className="p-2 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 transition-colors"
                            title="Delete supply"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredSupplies.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-16 text-center text-slate-500 font-bold">
                        No supplies match "{searchTerm}".
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ORDERS */}
        {activeTab === 'orders' && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left min-w-[760px]">
                <thead className="bg-slate-50 border-b border-slate-100">
                  <tr>
                    <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-widest">Invoice / Customer</th>
                    <th className="px-4 py-4 text-xs font-bold text-slate-500 uppercase tracking-widest">Total</th>
                    <th className="px-4 py-4 text-xs font-bold text-slate-500 uppercase tracking-widest">Items</th>
                    <th className="px-4 py-4 text-xs font-bold text-slate-500 uppercase tracking-widest">Status</th>
                    <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-widest text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredOrders.map(order => {
                    const isExpanded = expandedOrderId === order.id;
                    return (
                      <React.Fragment key={order.id}>
                        <tr className="hover:bg-slate-50/50">
                          <td className="px-6 py-4">
                            <p className="font-bold text-black text-sm">
                              {order.invoiceNumber || `Order #${order.id}`}
                              <span className="ml-2 text-xs font-semibold text-slate-500">@{order.username}</span>
                            </p>
                            <p className="text-[11px] text-slate-400 font-mono">
                              {new Date(order.timestamp).toLocaleString()}
                              {order.poNumber ? ` • PO: ${order.poNumber}` : ''}
                            </p>
                          </td>
                          <td className="px-4 py-4 font-black text-black text-sm">₹{order.total.toLocaleString('en-IN')}</td>
                          <td className="px-4 py-4 text-slate-600 text-sm">
                            {order.items.reduce((s, i) => s + i.quantity, 0)} unit(s) ({order.items.length} SKU)
                          </td>
                          <td className="px-4 py-4">
                            <select
                              value={order.status}
                              onChange={e => handleUpdateOrderStatus(order.id!, e.target.value as OrderStatus)}
                              className={`px-3 py-1.5 rounded-xl text-xs font-black uppercase border outline-none cursor-pointer ${ORDER_STATUS_STYLES[order.status]}`}
                            >
                              <option value="pending">pending</option>
                              <option value="processing">processing</option>
                              <option value="shipped">shipped</option>
                              <option value="delivered">delivered</option>
                            </select>
                          </td>
                          <td className="px-6 py-4 text-right">
                            <button
                              onClick={() => {
                                const next = isExpanded ? null : order.id!;
                                setExpandedOrderId(next);
                                if (next !== null && orderNotesDraft[order.id!] === undefined) {
                                  setOrderNotesDraft(prev => ({ ...prev, [order.id!]: order.adminNotes || '' }));
                                }
                              }}
                              className="inline-flex items-center space-x-1 text-xs font-bold text-blue-600 hover:underline"
                            >
                              <span>{isExpanded ? 'Hide' : 'Manage'}</span>
                              {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                            </button>
                          </td>
                        </tr>
                        {isExpanded && (
                          <tr className="bg-slate-50/70">
                            <td colSpan={5} className="px-6 py-5">
                              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                                <div>
                                  <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2">Line Items</p>
                                  <div className="space-y-2">
                                    {order.items.map(item => (
                                      <div key={item.id} className="flex justify-between items-center bg-white p-2.5 rounded-xl border border-slate-200 text-xs">
                                        <span className="font-bold text-black">{item.name} × {item.quantity}</span>
                                        <span className="font-bold text-slate-700">₹{(item.price * item.quantity).toLocaleString('en-IN')}</span>
                                      </div>
                                    ))}
                                  </div>
                                  {(order.department || order.deliveryAddress) && (
                                    <div className="mt-3 text-xs text-slate-600 space-y-1">
                                      {order.department && <p><b>Department:</b> {order.department}</p>}
                                      {order.deliveryAddress && <p><b>Address:</b> {order.deliveryAddress}</p>}
                                    </div>
                                  )}
                                </div>
                                <div>
                                  <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2">
                                    Admin / Fulfillment Notes
                                  </label>
                                  <textarea
                                    rows={3}
                                    value={orderNotesDraft[order.id!] ?? order.adminNotes ?? ''}
                                    onChange={e =>
                                      setOrderNotesDraft(prev => ({ ...prev, [order.id!]: e.target.value }))
                                    }
                                    placeholder="Tracking number, dispatch carrier, approval notes..."
                                    className="w-full p-3 bg-white border border-slate-200 rounded-xl text-xs font-medium text-black mb-2"
                                  />
                                  <button
                                    onClick={() => handleSaveOrderNote(order.id!)}
                                    className="px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-bold hover:bg-black"
                                  >
                                    Save Note
                                  </button>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                  {filteredOrders.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-16 text-center text-slate-500 font-bold">
                        {searchTerm ? `No orders match "${searchTerm}".` : 'No customer orders yet.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* MEDICINE REQUESTS */}
        {activeTab === 'requests' && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left min-w-[760px]">
                <thead className="bg-slate-50 border-b border-slate-100">
                  <tr>
                    <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-widest">Medicine / Item</th>
                    <th className="px-4 py-4 text-xs font-bold text-slate-500 uppercase tracking-widest">Requester</th>
                    <th className="px-4 py-4 text-xs font-bold text-slate-500 uppercase tracking-widest">Justification / Notes</th>
                    <th className="px-4 py-4 text-xs font-bold text-slate-500 uppercase tracking-widest">Status</th>
                    <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-widest text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredRequests.map(req => (
                    <tr key={req.id} className="hover:bg-slate-50/50">
                      <td className="px-6 py-4">
                        <p className="font-bold text-black text-sm">{req.medicineName}</p>
                        <p className="text-[10px] text-slate-500 uppercase font-black">{req.category}</p>
                      </td>
                      <td className="px-4 py-4">
                        <p className="font-bold text-black text-sm">@{req.username}</p>
                        <p className="text-[10px] text-slate-400">{new Date(req.timestamp).toLocaleDateString()}</p>
                      </td>
                      <td className="px-4 py-4 max-w-xs">
                        <p className="text-xs text-slate-700 mb-1.5">{req.reason}</p>
                        <input
                          type="text"
                          placeholder="Add admin note..."
                          value={requestNotesDraft[req.id!] ?? req.adminNotes ?? ''}
                          onChange={e =>
                            setRequestNotesDraft(prev => ({ ...prev, [req.id!]: e.target.value }))
                          }
                          className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-black"
                        />
                      </td>
                      <td className="px-4 py-4">
                        <select
                          value={req.status}
                          onChange={e => handleUpdateRequestStatus(req.id!, e.target.value as RequestStatus)}
                          className={`px-2.5 py-1.5 rounded-xl text-[10px] font-black uppercase border border-transparent cursor-pointer ${REQUEST_STATUS_STYLES[req.status]}`}
                        >
                          <option value="pending">pending</option>
                          <option value="reviewed">reviewed</option>
                          <option value="fulfilled">fulfilled</option>
                        </select>
                      </td>
                      <td className="px-6 py-4 text-right">
                        {req.status !== 'fulfilled' ? (
                          <button
                            onClick={() => handleConvertRequestToSupply(req)}
                            className="inline-flex items-center space-x-1 px-3 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-bold hover:bg-blue-700"
                          >
                            <ArrowRightCircle className="w-3.5 h-3.5" />
                            <span>Add to Inventory</span>
                          </button>
                        ) : (
                          <span className="text-[10px] font-bold text-emerald-600 uppercase">
                            {req.convertedSupplyId ? 'Stocked' : 'Fulfilled'}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                  {filteredRequests.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-16 text-center text-slate-500 font-bold">
                        {searchTerm ? `No requests match "${searchTerm}".` : 'No procurement requests from customers yet.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* USERS */}
        {activeTab === 'users' && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left min-w-[760px]">
                <thead className="bg-slate-50 border-b border-slate-100">
                  <tr>
                    <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase">Customer</th>
                    <th className="px-4 py-4 text-xs font-bold text-slate-500 uppercase">Handle</th>
                    <th className="px-4 py-4 text-xs font-bold text-slate-500 uppercase">Role</th>
                    <th className="px-4 py-4 text-xs font-bold text-slate-500 uppercase">License</th>
                    <th className="px-4 py-4 text-xs font-bold text-slate-500 uppercase">Status</th>
                    <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredUsers.map(u => (
                    <tr key={u.id} className="hover:bg-slate-50/50">
                      <td className="px-6 py-4">
                        <div className="flex items-center space-x-3">
                          <img src={u.avatar} alt={u.name} className="w-8 h-8 rounded-full border object-cover" />
                          <span className="font-bold text-black text-sm">{u.name}</span>
                        </div>
                      </td>
                      <td className="px-4 py-4 font-mono text-xs text-black">@{u.username}</td>
                      <td className="px-4 py-4">
                        <span className="text-[10px] font-black uppercase px-2 py-1 bg-slate-100 rounded text-slate-700">
                          {u.role}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        {u.license ? (
                          <button
                            onClick={() => {
                              setReviewingUser(u);
                              setLicenseNote(u.license?.reviewNote || '');
                            }}
                            className={`inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-[10px] font-black uppercase ${
                              u.license.status === 'verified'
                                ? 'bg-emerald-100 text-emerald-700'
                                : u.license.status === 'rejected'
                                ? 'bg-red-100 text-red-700'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            <ShieldCheck className="w-3 h-3" />
                            <span>{u.license.status}</span>
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400">Not uploaded</span>
                        )}
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex items-center space-x-2">
                          {u.status === 'active' ? (
                            <CheckCircle className="w-4 h-4 text-emerald-500" />
                          ) : (
                            <Clock className="w-4 h-4 text-amber-500" />
                          )}
                          <span className="capitalize font-bold text-black text-sm">{u.status}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex justify-end items-center space-x-3">
                          {u.status === 'pending' ? (
                            <button
                              onClick={() => handleUpdateUserStatus(u.id, 'active')}
                              className="text-xs font-black text-blue-600 hover:underline"
                            >
                              Approve
                            </button>
                          ) : u.role !== 'Admin' ? (
                            <button
                              onClick={() => handleUpdateUserStatus(u.id, 'pending')}
                              className="text-xs font-bold text-amber-600 hover:underline"
                            >
                              Suspend
                            </button>
                          ) : null}
                          {u.id !== user.id && (
                            <button
                              onClick={() => requestDeleteUser(u)}
                              className="text-red-400 hover:text-red-600"
                              title="Remove account"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredUsers.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-16 text-center text-slate-500 font-bold">
                        No users match "{searchTerm}".
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* AUDIT LOG */}
        {activeTab === 'audit' && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left min-w-[760px]">
                <thead className="bg-slate-50 border-b border-slate-100">
                  <tr>
                    <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase">Timestamp</th>
                    <th className="px-4 py-4 text-xs font-bold text-slate-500 uppercase">Actor</th>
                    <th className="px-4 py-4 text-xs font-bold text-slate-500 uppercase">Action</th>
                    <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredAuditLogs.map(log => (
                    <tr key={log.id} className="hover:bg-slate-50/50">
                      <td className="px-6 py-3.5 text-xs font-mono text-slate-500 whitespace-nowrap">
                        {new Date(log.timestamp).toLocaleString()}
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-bold text-black text-xs">{log.actorName}</p>
                        <p className="text-[10px] text-slate-400 uppercase">{log.actorRole}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-[10px] font-bold">
                          {log.action}
                        </span>
                      </td>
                      <td className="px-6 py-3.5 text-xs text-slate-700">{log.details}</td>
                    </tr>
                  ))}
                  {filteredAuditLogs.length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-16 text-center text-slate-500 font-bold">
                        {searchTerm ? `No audit entries match "${searchTerm}".` : 'No audit events recorded yet.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* PROFILE */}
        {activeTab === 'profile' && (
          <div className="max-w-3xl mx-auto">
            <div className="bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden">
              <div className="h-32 bg-slate-900 relative">
                <div className="absolute -bottom-12 left-8">
                  <div className="relative group">
                    <img
                      src={profileForm.avatar || DEFAULT_IMAGE}
                      className="w-24 h-24 rounded-3xl border-4 border-white object-cover shadow-lg"
                      alt="Profile"
                    />
                    <div className="absolute inset-0 bg-black/40 rounded-3xl opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none">
                      <Camera className="w-6 h-6 text-white" />
                    </div>
                  </div>
                </div>
              </div>
              <div className="pt-16 pb-10 px-8">
                <div className="mb-8">
                  <h2 className="text-2xl font-black text-black mb-1">Update Admin Credentials</h2>
                  <p className="text-slate-500 font-medium text-sm">
                    Manage your identification and password. Passwords are stored as salted PBKDF2 hashes.
                  </p>
                </div>

                <form onSubmit={handleSaveProfile} className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-xs font-black text-slate-400 uppercase tracking-widest ml-1">Display Name</label>
                    <input
                      type="text"
                      required
                      className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl font-bold text-black outline-none focus:ring-2 focus:ring-blue-500 transition-all"
                      value={profileForm.name}
                      onChange={e => setProfileForm({ ...profileForm, name: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-black text-slate-400 uppercase tracking-widest ml-1">Admin Username</label>
                    <input
                      type="text"
                      required
                      className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl font-bold text-black outline-none focus:ring-2 focus:ring-blue-500 transition-all"
                      value={profileForm.username}
                      onChange={e => setProfileForm({ ...profileForm, username: e.target.value.toLowerCase() })}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-black text-slate-400 uppercase tracking-widest ml-1">New Password (Optional)</label>
                    <input
                      type="password"
                      className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl font-bold text-black outline-none focus:ring-2 focus:ring-blue-500 transition-all"
                      value={profileForm.newPassword}
                      onChange={e => setProfileForm({ ...profileForm, newPassword: e.target.value })}
                      placeholder="Leave blank to keep current password"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-black text-slate-400 uppercase tracking-widest ml-1">Avatar URL</label>
                    <input
                      type="text"
                      className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl font-bold text-black outline-none focus:ring-2 focus:ring-blue-500 transition-all"
                      value={profileForm.avatar}
                      onChange={e => setProfileForm({ ...profileForm, avatar: e.target.value })}
                    />
                  </div>
                  <div className="md:col-span-2 pt-2">
                    <button
                      type="submit"
                      disabled={isSavingProfile}
                      className="w-full bg-slate-900 text-white py-4 rounded-2xl font-black text-lg shadow-xl shadow-slate-200 hover:bg-black transition-all flex items-center justify-center space-x-2 disabled:opacity-50"
                    >
                      {isSavingProfile ? <RefreshCw className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
                      <span>{isSavingProfile ? 'Persisting to DB...' : 'Commit Changes'}</span>
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        )}

        {/* SETTINGS */}
        {activeTab === 'settings' && (
          <div className="max-w-2xl bg-white p-8 sm:p-10 rounded-3xl border border-slate-200 shadow-xl space-y-8">
            <h2 className="text-2xl font-black text-black flex items-center space-x-3">
              <Database className="w-7 h-7 text-blue-600" />
              <span>System Administration</span>
            </h2>
            <div className="p-6 bg-red-50 rounded-2xl border border-red-100">
              <h4 className="font-black text-red-900 text-lg mb-2">Hard Factory Reset</h4>
              <p className="text-red-700 text-sm mb-6 font-medium leading-relaxed">
                Warning: This operation permanently deletes all customer orders, user registrations, medicine requests,
                audit logs, and custom inventory records. The database will be restored to initial clinical defaults.
              </p>
              <button
                onClick={requestResetDatabase}
                className="flex items-center space-x-2 bg-red-600 text-white px-7 py-3 rounded-xl font-bold hover:bg-red-700 shadow-lg shadow-red-200 transition-all"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Confirm & Purge</span>
              </button>
            </div>
            <div className="p-6 bg-slate-50 rounded-2xl border border-slate-200">
              <h4 className="font-black text-black mb-4">DB Metadata</h4>
              <div className="grid grid-cols-2 gap-3 text-sm font-bold">
                <div className="text-slate-500">Database Name</div>
                <div className="text-black">{DB_NAME}</div>
                <div className="text-slate-500">Storage Engine</div>
                <div className="text-black">IndexedDB v{DB_VERSION}.0</div>
                <div className="text-slate-500">Auth Hashing</div>
                <div className="text-black">PBKDF2-SHA256 (Salted)</div>
                <div className="text-slate-500">Node Status</div>
                <div className="text-emerald-600 flex items-center space-x-1">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Online & Persistent</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default AdminDashboard;
