
import React, { useState, useEffect, useMemo } from 'react';
import Navbar from './components/Navbar';
import CartDrawer from './components/CartDrawer';
import SupplyCard from './components/SupplyCard';
import AIAssistant from './components/AIAssistant';
import AdminDashboard, { AdminTab } from './components/AdminDashboard';
import CustomerProfile from './components/CustomerProfile';
import Login from './components/Login';
import { CATEGORIES } from './constants';
import { MedicalSupply, CartItem, Category, User, Order } from './types';
import { db } from './services/db';
import { Briefcase, Activity, ShieldCheck, Zap, Layers, Lock, Database, SearchX, Plus } from 'lucide-react';

const App: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [view, setView] = useState<'store' | 'admin' | 'profile'>('store');
  const [adminTab, setAdminTab] = useState<AdminTab>('dashboard');
  const [supplies, setSupplies] = useState<MedicalSupply[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<Category | 'All'>('All');
  const [isDbLoading, setIsDbLoading] = useState(true);
  const [pendingRequestName, setPendingRequestName] = useState<string | undefined>();

  useEffect(() => {
    const initApp = async () => {
      try {
        await db.init();
        const storedSupplies = await db.getAllSupplies();
        setSupplies(storedSupplies);

        const savedUser = localStorage.getItem('medflow_user');
        if (savedUser) {
          const parsedUser = db.sanitizeUser(JSON.parse(savedUser));
          setUser(parsedUser);
          if (parsedUser.role === 'Admin') {
            setView('admin');
            setAdminTab('dashboard');
          }
        }

        const savedCart = localStorage.getItem('medflow_cart');
        if (savedCart) setCart(JSON.parse(savedCart));
      } catch (e) {
        console.error("Database initialization failed", e);
      } finally {
        setIsDbLoading(false);
      }
    };
    initApp();
  }, []);

  useEffect(() => {
    localStorage.setItem('medflow_cart', JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    if (user) localStorage.setItem('medflow_user', JSON.stringify(user));
    else localStorage.removeItem('medflow_user');
  }, [user]);

  const filteredSupplies = useMemo(() => {
    return supplies.filter(item => {
      const matchesSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          item.description.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesCategory = selectedCategory === 'All' || item.category === selectedCategory;
      return matchesSearch && matchesCategory;
    });
  }, [supplies, searchQuery, selectedCategory]);

  const handleLogin = (newUser: User) => {
    const safeUser = db.sanitizeUser(newUser);
    setUser(safeUser);
    if (safeUser.role === 'Admin') {
      setAdminTab('dashboard');
      setView('admin');
    } else {
      setView('store');
    }
  };

  const handleLogout = () => {
    setUser(null);
    setView('store');
    setCart([]);
  };

  const handleAddToCart = (supply: MedicalSupply) => {
    setCart(prev => {
      const existing = prev.find(item => item.id === supply.id);
      if (existing) {
        return prev.map(item => 
          item.id === supply.id ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [...prev, { ...supply, quantity: 1 }];
    });
  };

  const handleRequestRestock = (supply: MedicalSupply) => {
    setPendingRequestName(supply.name);
    setView('profile');
  };

  const handleUpdateQuantity = (id: string, delta: number) => {
    setCart(prev => prev.map(item => {
      if (item.id === id) {
        const newQty = Math.max(1, item.quantity + delta);
        return { ...item, quantity: newQty };
      }
      return item;
    }));
  };

  const handleRemoveFromCart = (id: string) => {
    setCart(prev => prev.filter(item => item.id !== id));
  };

  const handleCheckout = async () => {
    if (!user) return;
    const order: Order = {
      userId: user.id,
      username: user.username,
      items: cart,
      total: cart.reduce((sum, item) => sum + (item.price * item.quantity), 0) * 1.08,
      status: 'pending',
      timestamp: new Date().toISOString()
    };
    await db.placeOrder(order, user);
    const updatedSupplies = await db.getAllSupplies();
    setSupplies(updatedSupplies);
    setCart([]);
  };

  const handleAddSupply = async (newSupply: MedicalSupply) => {
    await db.addSupply(newSupply, user || undefined);
    const updated = await db.getAllSupplies();
    setSupplies(updated);
  };

  const handleUpdateSupply = async (updatedSupply: MedicalSupply) => {
    await db.updateSupply(updatedSupply, user || undefined);
    const updated = await db.getAllSupplies();
    setSupplies(updated);
  };

  const handleDeleteSupply = async (id: string) => {
    await db.deleteSupply(id, user || undefined);
    const updated = await db.getAllSupplies();
    setSupplies(updated);
  };

  const handleResetDatabase = async () => {
    await db.clearAll();
    const updated = await db.getAllSupplies();
    setSupplies(updated);
  };

  const handleUpdateUser = (updatedUser: User) => {
    setUser(updatedUser);
  };

  const handleAddFromAI = (itemIds: string[]) => {
    itemIds.forEach(id => {
      const item = supplies.find(s => s.id === id);
      if (item) {
        handleAddToCart(item);
      }
    });
  };

  if (isDbLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 space-y-4">
        <Activity className="w-12 h-12 text-blue-600 animate-pulse" />
        <p className="text-black font-bold animate-pulse">Consulting Database...</p>
      </div>
    );
  }

  if (!user) return <Login onLogin={handleLogin} />;

  const Navigation = (
    <Navbar 
      user={user} 
      cartCount={cart.reduce((s, i) => s + i.quantity, 0)} 
      onOpenCart={() => setIsCartOpen(true)} 
      onSearch={setSearchQuery} 
      onLogout={handleLogout}
      onOpenProfile={() => {
        if (user.role === 'Admin') {
          setAdminTab('profile');
          setView('admin');
        } else {
          setPendingRequestName(undefined);
          setView('profile');
        }
      }}
    />
  );

  if (view === 'admin' && user.role === 'Admin') {
    return (
      <div className="min-h-screen">
        {Navigation}
        <AdminDashboard 
          user={user}
          supplies={supplies}
          onAddSupply={handleAddSupply}
          onDeleteSupply={handleDeleteSupply}
          onUpdateSupply={handleUpdateSupply} 
          onExit={() => setView('store')}
          onResetDb={handleResetDatabase}
          onUpdateUser={handleUpdateUser}
          initialTab={adminTab}
          onTabChange={setAdminTab}
        />
      </div>
    );
  }

  if (view === 'profile' && user.role === 'Customer') {
    return (
      <div className="min-h-screen bg-slate-50">
        {Navigation}
        <CustomerProfile 
          user={user} 
          onClose={() => setView('store')} 
          initialRequestName={pendingRequestName}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 pb-20">
      {Navigation}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">
        {user.role === 'Admin' && (
          <div className="flex justify-end mb-4">
            <button onClick={() => setView('admin')} className="flex items-center space-x-2 text-xs font-bold text-indigo-500 hover:text-indigo-700 uppercase tracking-widest bg-white border border-indigo-100 px-4 py-2 rounded-lg shadow-sm">
              <Lock className="w-3 h-3" />
              <span>Admin Dashboard</span>
            </button>
          </div>
        )}

        <div className="bg-gradient-to-r from-blue-600 to-indigo-700 rounded-3xl p-8 sm:p-12 mb-12 text-white relative overflow-hidden shadow-2xl shadow-blue-200">
          <div className="relative z-10 max-w-2xl">
            <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-blue-500/30 backdrop-blur-md border border-white/20 text-blue-100 text-xs font-bold uppercase tracking-wider mb-6">
              <Database className="w-3 h-3" />
              <span>Professional Synced Inventory</span>
            </div>
            <h1 className="text-4xl sm:text-5xl font-black mb-6 tracking-tight">Precision Clinical Logistics.</h1>
            <p className="text-lg text-blue-100 mb-8 font-medium leading-relaxed">Secure procurement system for healthcare professionals. From surgical instruments to critical medications.</p>
          </div>
          <div className="absolute top-[-10%] right-[-10%] w-96 h-96 bg-white/10 rounded-full blur-3xl"></div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-12">
          {[
            { label: 'DB Items', value: supplies.length, icon: Layers, color: 'text-blue-600', bg: 'bg-blue-100' },
            { label: 'Status', value: 'Active', icon: Activity, color: 'text-emerald-600', bg: 'bg-emerald-100' },
            { label: 'Persistence', value: 'Synced', icon: ShieldCheck, color: 'text-amber-600', bg: 'bg-amber-100' },
            { label: 'User Type', value: user.role, icon: Briefcase, color: 'text-purple-600', bg: 'bg-purple-100' }
          ].map((stat, i) => (
            <div key={i} className="bg-white p-4 rounded-2xl border border-slate-200 flex items-center space-x-4 shadow-sm">
              <div className={`${stat.bg} ${stat.color} p-3 rounded-xl`}><stat.icon className="w-6 h-6" /></div>
              <div>
                <p className="text-2xl font-bold text-black">{stat.value}</p>
                <p className="text-xs font-bold text-slate-500 uppercase tracking-wide">{stat.label}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-8 space-y-4 sm:space-y-0">
          <div className="flex items-center space-x-2 overflow-x-auto pb-2 sm:pb-0 custom-scrollbar">
            <button onClick={() => setSelectedCategory('All')} className={`px-4 py-2 rounded-full text-sm font-bold whitespace-nowrap transition-all ${selectedCategory === 'All' ? 'bg-black text-white' : 'bg-white text-slate-600 border border-slate-200'}`}>All Supplies</button>
            {CATEGORIES.map(cat => (
              <button key={cat} onClick={() => setSelectedCategory(cat)} className={`px-4 py-2 rounded-full text-sm font-bold whitespace-nowrap transition-all ${selectedCategory === cat ? 'bg-blue-600 text-white shadow-lg' : 'bg-white text-slate-600 border border-slate-200'}`}>{cat}</button>
            ))}
          </div>
          <div className="text-sm text-slate-500 font-bold">Showing <span className="text-black">{filteredSupplies.length}</span> items</div>
        </div>

        {filteredSupplies.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {filteredSupplies.map(supply => (
              <SupplyCard 
                key={supply.id} 
                supply={supply} 
                onAddToCart={handleAddToCart} 
                onRequestRestock={handleRequestRestock}
                isInCart={cart.some(i => i.id === supply.id)} 
              />
            ))}
          </div>
        ) : (
          <div className="text-center py-20 bg-white rounded-3xl border border-dashed border-slate-200">
            <SearchX className="w-16 h-16 text-slate-200 mx-auto mb-4" />
            <h3 className="text-xl font-bold text-black mb-2">Clinical Asset Not Found</h3>
            <p className="text-slate-500 max-w-md mx-auto mb-8 font-medium">We couldn't find any results for "{searchQuery}". You can request our procurement team to source this medication or item for you.</p>
            <button 
              onClick={() => {
                setPendingRequestName(searchQuery);
                setView('profile');
              }}
              className="inline-flex items-center space-x-2 bg-blue-600 text-white px-8 py-3 rounded-xl font-bold hover:bg-blue-700 transition-all shadow-lg"
            >
              <Plus className="w-5 h-5" />
              <span>Request New Item</span>
            </button>
          </div>
        )}
      </main>

      <AIAssistant inventory={supplies} onAddFromAI={handleAddFromAI} />
      <CartDrawer 
        isOpen={isCartOpen} 
        onClose={() => setIsCartOpen(false)} 
        items={cart} 
        onUpdateQuantity={handleUpdateQuantity} 
        onRemove={handleRemoveFromCart}
        onCheckout={handleCheckout}
      />
    </div>
  );
};

export default App;
