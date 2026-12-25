
import React, { useState } from 'react';
import { X, Trash2, Plus, Minus, CreditCard, ShoppingCart, Loader2, CheckCircle } from 'lucide-react';
import { CartItem } from '../types';

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  items: CartItem[];
  onUpdateQuantity: (id: string, delta: number) => void;
  onRemove: (id: string) => void;
  onCheckout: () => Promise<void>;
}

const CartDrawer: React.FC<CartDrawerProps> = ({ isOpen, onClose, items, onUpdateQuantity, onRemove, onCheckout }) => {
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);

  const handleCheckout = async () => {
    setIsCheckingOut(true);
    try {
      await onCheckout();
      setIsSuccess(true);
      setTimeout(() => {
        setIsSuccess(false);
        onClose();
      }, 2000);
    } catch (e) {
      alert("Checkout failed. Please try again.");
    } finally {
      setIsCheckingOut(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[60] overflow-hidden">
      <div className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm" onClick={onClose} />
      
      <div className="absolute inset-y-0 right-0 max-w-md w-full bg-white shadow-2xl flex flex-col">
        <div className="p-6 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-xl font-bold text-black">Procurement Cart</h2>
          <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-full">
            <X className="w-6 h-6 text-slate-500" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 custom-scrollbar">
          {isSuccess ? (
            <div className="h-full flex flex-col items-center justify-center text-center space-y-4">
              <CheckCircle className="w-20 h-20 text-emerald-500 animate-bounce" />
              <h3 className="text-2xl font-bold text-black">Order Placed!</h3>
              <p className="text-slate-600">Your supply request has been sent to administration for approval.</p>
            </div>
          ) : items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-slate-500 space-y-4">
              <div className="bg-slate-100 p-6 rounded-full">
                <ShoppingCart className="w-12 h-12" />
              </div>
              <p className="text-lg font-medium">Your cart is empty</p>
              <button onClick={onClose} className="text-blue-600 hover:underline">Browse supplies</button>
            </div>
          ) : (
            <div className="space-y-6">
              {items.map((item) => (
                <div key={item.id} className="flex space-x-4">
                  <img src={item.image} alt={item.name} className="w-20 h-20 rounded-lg object-cover border border-slate-200" />
                  <div className="flex-1 min-w-0">
                    <h3 className="text-sm font-bold text-black truncate">{item.name}</h3>
                    <p className="text-sm text-slate-500">₹{item.price.toLocaleString('en-IN')} / unit</p>
                    <div className="mt-2 flex items-center justify-between">
                      <div className="flex items-center border border-slate-200 rounded-lg bg-slate-50">
                        <button onClick={() => onUpdateQuantity(item.id, -1)} className="p-1 hover:bg-slate-100"><Minus className="w-4 h-4 text-slate-500" /></button>
                        <span className="px-3 text-sm font-bold text-black">{item.quantity}</span>
                        <button onClick={() => onUpdateQuantity(item.id, 1)} className="p-1 hover:bg-slate-100"><Plus className="w-4 h-4 text-slate-500" /></button>
                      </div>
                      <button onClick={() => onRemove(item.id)} className="text-red-500 hover:text-red-600 p-1"><Trash2 className="w-4 h-4" /></button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {items.length > 0 && !isSuccess && (
          <div className="p-6 border-t border-slate-100 bg-slate-50">
            <div className="flex justify-between mb-2">
              <span className="text-slate-500">Subtotal</span>
              <span className="font-bold text-black">₹{total.toLocaleString('en-IN')}</span>
            </div>
            <div className="flex justify-between mb-6">
              <span className="text-slate-500">Tax (Estimated GST)</span>
              <span className="font-bold text-black">₹{(total * 0.08).toLocaleString('en-IN')}</span>
            </div>
            <div className="flex justify-between mb-6 pt-4 border-t border-slate-200">
              <span className="text-lg font-bold text-black">Total</span>
              <span className="text-lg font-bold text-black">₹{(total * 1.08).toLocaleString('en-IN')}</span>
            </div>
            <button 
              disabled={isCheckingOut}
              onClick={handleCheckout}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-4 rounded-xl flex items-center justify-center space-x-2 transition-all shadow-lg hover:shadow-xl shadow-blue-200 disabled:opacity-50"
            >
              {isCheckingOut ? <Loader2 className="w-5 h-5 animate-spin" /> : <CreditCard className="w-5 h-5" />}
              <span>{isCheckingOut ? 'Processing...' : 'Place Procurement Request'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default CartDrawer;
