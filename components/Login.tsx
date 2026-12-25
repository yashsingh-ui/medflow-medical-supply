
import React, { useState } from 'react';
import { Activity, ShieldCheck, UserCircle, Key, ArrowRight, Loader2, UserPlus, Info, Lock, ShoppingBag } from 'lucide-react';
import { User, UserRole } from '../types';
import { db } from '../services/db';

interface LoginProps {
  onLogin: (user: User) => void;
}

const Login: React.FC<LoginProps> = ({ onLogin }) => {
  const [activePortal, setActivePortal] = useState<UserRole>('Customer');
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Form State
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setLoading(true);

    try {
      if (mode === 'login') {
        const cleanUsername = username.trim().toLowerCase();
        const authenticated = await db.authenticateUser(cleanUsername, password);

        if (authenticated) {
          // Check if user is logging into the correct portal
          if (authenticated.role !== activePortal) {
            setError(`This account does not have ${activePortal} privileges.`);
            setLoading(false);
            return;
          }

          if (authenticated.status === 'active' || authenticated.role === 'Admin') {
            onLogin(authenticated);
          } else {
            setError('Your customer account is pending admin approval.');
          }
        } else {
          setError('Invalid credentials for this portal.');
        }
      } else {
        // Register (Only allowed for Customers)
        const cleanUsername = username.trim().toLowerCase();
        const existing = await db.findUserByUsername(cleanUsername);
        if (existing) {
          setError('Username already taken.');
        } else {
          const newUser: User = {
            id: `user-${Date.now()}`,
            username: cleanUsername,
            name: name.trim(),
            role: 'Customer',
            avatar: `https://images.unsplash.com/photo-1594824476967-48c8b964273f?auto=format&fit=crop&q=80&w=100`,
            status: 'pending',
            specialization: 'General Healthcare',
            favorites: [],
          };
          await db.registerUser(newUser, password);
          setSuccess('Access request sent! Please wait for admin approval.');
          setMode('login');
          setUsername(cleanUsername);
          setPassword('');
        }
      }
    } catch (err) {
      setError('An error occurred. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const togglePortal = (portal: UserRole) => {
    setActivePortal(portal);
    setMode('login');
    setError(null);
    setSuccess(null);
  };

  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
      <div className="max-w-4xl w-full bg-white rounded-[2.5rem] shadow-2xl overflow-hidden border border-slate-200 flex flex-col md:flex-row min-h-[600px]">
        
        {/* Left Side: Dynamic Branding */}
        <div className={`hidden md:flex p-12 text-white flex-col justify-between relative overflow-hidden transition-colors duration-500 ${
          activePortal === 'Admin' ? 'bg-slate-900' : 'bg-blue-600'
        }`}>
          <div className="relative z-10">
            <div className="flex items-center space-x-3 mb-12">
              <div className="bg-white/20 backdrop-blur-md p-2 rounded-xl">
                <Activity className="w-8 h-8 text-white" />
              </div>
              <span className="text-2xl font-black tracking-tight">MedFlow</span>
            </div>
            
            <h1 className="text-4xl font-bold leading-tight mb-6">
              {activePortal === 'Admin' 
                ? 'Administrative Control Center.' 
                : 'Healthcare Procurement Portal.'}
            </h1>
            <p className="text-blue-100 text-lg mb-8 leading-relaxed opacity-90">
              {activePortal === 'Admin' 
                ? 'Manage inventory, verify customer access, and oversee clinical logistics operations.' 
                : 'Access high-quality medical supplies and professional clinical equipment for your facility.'}
            </p>

            <div className="space-y-4">
              <div className="flex items-start space-x-3">
                <div className="bg-white/10 p-1.5 rounded-lg mt-1">
                  <ShieldCheck className="w-4 h-4 text-blue-200" />
                </div>
                <div>
                  <h4 className="font-bold text-sm">Clinical Standard</h4>
                  <p className="text-xs text-blue-200 opacity-80">Verified medical grade supply management.</p>
                </div>
              </div>
            </div>
          </div>

          <div className="relative z-10 text-xs text-blue-300 font-medium opacity-50">
            © 2025 MedFlow v2.5 • Unified Medical Systems
          </div>

          {/* Abstract Decorations */}
          <div className={`absolute top-[-10%] right-[-10%] w-64 h-64 rounded-full blur-3xl transition-colors duration-500 ${
            activePortal === 'Admin' ? 'bg-indigo-500/20' : 'bg-white/10'
          }`}></div>
        </div>

        {/* Right Side: Auth Form */}
        <div className="flex-1 p-8 md:p-12 flex flex-col">
          
          {/* Portal Switcher */}
          <div className="flex p-1 bg-slate-100 rounded-2xl mb-10 self-center md:self-start">
            <button
              onClick={() => togglePortal('Customer')}
              className={`flex items-center space-x-2 px-6 py-2.5 rounded-xl text-sm font-bold transition-all ${
                activePortal === 'Customer' 
                  ? 'bg-white text-blue-600 shadow-md' 
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              <ShoppingBag className="w-4 h-4" />
              <span>Customer</span>
            </button>
            <button
              onClick={() => togglePortal('Admin')}
              className={`flex items-center space-x-2 px-6 py-2.5 rounded-xl text-sm font-bold transition-all ${
                activePortal === 'Admin' 
                  ? 'bg-white text-slate-900 shadow-md' 
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              <Lock className="w-4 h-4" />
              <span>Admin</span>
            </button>
          </div>

          <div className="mb-8 text-center md:text-left">
            <h2 className="text-3xl font-black text-black mb-2 tracking-tight">
              {mode === 'login' ? `${activePortal} Login` : 'Create Customer Profile'}
            </h2>
            <p className="text-slate-500 text-sm font-medium">
              {mode === 'login' 
                ? `Authorized ${activePortal} access only.` 
                : 'Registration is for medical professionals and healthcare facilities.'}
            </p>
          </div>

          {error && (
            <div className="mb-6 p-4 bg-red-50 border border-red-100 rounded-2xl text-red-700 text-sm flex items-center space-x-2 animate-in fade-in slide-in-from-top-2">
              <Info className="w-4 h-4 flex-shrink-0" />
              <span className="font-medium">{error}</span>
            </div>
          )}

          {success && (
            <div className="mb-6 p-4 bg-emerald-50 border border-emerald-100 rounded-2xl text-emerald-700 text-sm flex items-center space-x-2 animate-in fade-in slide-in-from-top-2">
              <ShieldCheck className="w-4 h-4 flex-shrink-0" />
              <span className="font-medium">{success}</span>
            </div>
          )}

          <form onSubmit={handleAuth} className="space-y-5">
            {mode === 'register' && (
              <div className="animate-in fade-in slide-in-from-left-2 duration-300">
                <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">Full Name / Facility</label>
                <div className="relative">
                  <UserCircle className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full pl-12 pr-4 py-4 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all text-sm outline-none text-black font-medium"
                    placeholder="e.g. City General Clinic"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">Username</label>
              <div className="relative">
                <UserCircle className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value.toLowerCase())}
                  className="w-full pl-12 pr-4 py-4 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all text-sm outline-none text-black font-medium"
                  placeholder={activePortal === 'Admin' ? 'admin_id' : 'customer_handle'}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">Secure Password</label>
              <div className="relative">
                <Key className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-12 pr-4 py-4 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all text-sm outline-none text-black font-medium"
                  placeholder="••••••••"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className={`w-full py-4 rounded-2xl flex items-center justify-center space-x-2 transition-all shadow-xl font-bold text-white disabled:opacity-50 ${
                activePortal === 'Admin' 
                  ? 'bg-slate-900 hover:bg-black shadow-slate-200' 
                  : 'bg-blue-600 hover:bg-blue-700 shadow-blue-100'
              }`}
            >
              {loading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <>
                  <span>{mode === 'login' ? `Enter ${activePortal} Portal` : 'Request Approval'}</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          <div className="mt-auto pt-8">
            {activePortal === 'Customer' && (
              <div className="text-center">
                <p className="text-sm text-slate-500 mb-3">
                  {mode === 'login' ? "New procurement customer?" : "Already requested access?"}
                </p>
                <button
                  onClick={() => setMode(mode === 'login' ? 'register' : 'login')}
                  className="text-sm font-extrabold text-blue-600 hover:text-blue-700 flex items-center justify-center space-x-1 mx-auto transition-colors"
                >
                  {mode === 'login' ? (
                    <>
                      <UserPlus className="w-4 h-4" />
                      <span>Create Account</span>
                    </>
                  ) : (
                    <span>Back to Portal Login</span>
                  )}
                </button>
              </div>
            )}
            
            {activePortal === 'Admin' && (
              <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 flex items-start space-x-3">
                 <Info className="w-4 h-4 text-slate-400 mt-0.5" />
                 <p className="text-[10px] text-slate-500 font-medium leading-normal">
                   <b>Admin Note:</b> Self-registration is disabled for security. Admin accounts must be provisioned by the system root. 
                   <br/><br/>
                   Default System Root: <span className="text-black font-mono">admin / password</span>
                 </p>
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
};

export default Login;
