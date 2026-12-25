
import React, { useState } from 'react';
import { ShoppingCart, Search, User, Menu, Activity, LogOut, ChevronDown } from 'lucide-react';
import { User as UserType } from '../types';

interface NavbarProps {
  user: UserType | null;
  cartCount: number;
  onOpenCart: () => void;
  onSearch: (query: string) => void;
  onLogout: () => void;
  onOpenProfile: () => void;
}

const Navbar: React.FC<NavbarProps> = ({ user, cartCount, onOpenCart, onSearch, onLogout, onOpenProfile }) => {
  const [isProfileOpen, setIsProfileOpen] = useState(false);

  return (
    <nav className="sticky top-0 z-50 bg-white border-b border-slate-200 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          {/* Logo */}
          <div className="flex items-center space-x-2">
            <div className="bg-blue-600 p-2 rounded-lg">
              <Activity className="w-6 h-6 text-white" />
            </div>
            <span className="text-xl font-bold text-slate-900 tracking-tight">MedFlow</span>
          </div>

          {/* Search Bar */}
          <div className="hidden md:flex flex-1 max-w-lg mx-8">
            <div className="relative w-full">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <Search className="h-5 w-5 text-slate-400" />
              </div>
              <input
                type="text"
                onChange={(e) => onSearch(e.target.value)}
                className="block w-full pl-10 pr-3 py-2 border border-slate-300 rounded-full bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all text-sm"
                placeholder="Search professional supplies and equipment..."
              />
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center space-x-4">
            {user?.role === 'Customer' && (
              <button 
                onClick={onOpenCart}
                className="relative p-2 text-slate-600 hover:text-blue-600 hover:bg-blue-50 rounded-full transition-colors"
              >
                <ShoppingCart className="w-6 h-6" />
                {cartCount > 0 && (
                  <span className="absolute top-0 right-0 flex items-center justify-center w-5 h-5 text-xs font-bold text-white bg-red-500 rounded-full border-2 border-white">
                    {cartCount}
                  </span>
                )}
              </button>
            )}

            <div className="h-8 w-px bg-slate-200 hidden sm:block"></div>
            
            <div className="relative">
              <button 
                onClick={() => setIsProfileOpen(!isProfileOpen)}
                className="flex items-center space-x-2 p-1 pl-1 pr-2 rounded-full hover:bg-slate-100 transition-colors"
              >
                <img 
                  src={user?.avatar || "https://picsum.photos/seed/med/100/100"} 
                  alt="Profile" 
                  className="w-8 h-8 rounded-full border border-slate-200 object-cover"
                />
                <div className="hidden sm:flex flex-col items-start leading-none">
                  <span className="text-sm font-bold text-slate-900">{user?.name}</span>
                  <span className="text-[10px] font-medium text-slate-500 uppercase tracking-tighter">{user?.role}</span>
                </div>
                <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${isProfileOpen ? 'rotate-180' : ''}`} />
              </button>

              {isProfileOpen && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setIsProfileOpen(false)} />
                  <div className="absolute right-0 mt-2 w-48 bg-white rounded-xl shadow-xl border border-slate-100 py-1 z-20 animate-in fade-in zoom-in duration-200">
                    <div className="px-4 py-2 border-b border-slate-50">
                      <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Account</p>
                    </div>
                    <button 
                      onClick={() => {
                        setIsProfileOpen(false);
                        onOpenProfile();
                      }}
                      className="w-full flex items-center space-x-2 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 transition-colors"
                    >
                      <User className="w-4 h-4" />
                      <span>My Profile</span>
                    </button>
                    <button 
                      onClick={() => {
                        setIsProfileOpen(false);
                        onLogout();
                      }}
                      className="w-full flex items-center space-x-2 px-4 py-2 text-sm text-red-600 hover:bg-red-50 transition-colors"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
