
import React from 'react';
import { Plus, Check, Info, AlertTriangle, Send } from 'lucide-react';
import { MedicalSupply } from '../types';

interface SupplyCardProps {
  supply: MedicalSupply;
  onAddToCart: (supply: MedicalSupply) => void;
  onRequestRestock?: (supply: MedicalSupply) => void;
  isInCart: boolean;
}

const SupplyCard: React.FC<SupplyCardProps> = ({ supply, onAddToCart, onRequestRestock, isInCart }) => {
  const isOutOfStock = supply.stock <= 0;

  return (
    <div className={`group bg-white rounded-2xl border ${isOutOfStock ? 'border-amber-100' : 'border-slate-200'} overflow-hidden hover:shadow-xl transition-all duration-300`}>
      <div className="relative h-48 overflow-hidden">
        <img 
          src={supply.image} 
          alt={supply.name}
          className={`w-full h-full object-cover group-hover:scale-110 transition-transform duration-500 ${isOutOfStock ? 'grayscale opacity-60' : ''}`}
        />
        <div className="absolute top-3 left-3">
          <span className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider bg-white/90 backdrop-blur rounded text-slate-700 border border-slate-200">
            {supply.category}
          </span>
        </div>
        {isOutOfStock && (
          <div className="absolute top-3 right-3">
            <span className="px-2 py-1 text-[10px] font-black uppercase tracking-wider bg-amber-500 text-white rounded shadow-sm">
              Unavailable
            </span>
          </div>
        )}
      </div>
      <div className="p-5">
        <div className="flex justify-between items-start mb-2">
          <h3 className="font-bold text-slate-900 leading-tight min-h-[2.5rem] line-clamp-2">
            {supply.name}
          </h3>
          <button className="text-slate-400 hover:text-blue-500 transition-colors">
            <Info className="w-4 h-4" />
          </button>
        </div>
        <p className="text-sm text-slate-500 line-clamp-2 mb-4 h-10">
          {supply.description}
        </p>
        <div className="flex items-center justify-between mt-auto">
          <div>
            <span className="text-xs text-slate-400 block">Starting at</span>
            <span className="text-lg font-bold text-slate-900">₹{supply.price.toLocaleString('en-IN')}</span>
          </div>
          
          {isOutOfStock ? (
            <button
              onClick={() => onRequestRestock?.(supply)}
              className="flex items-center space-x-2 px-3 py-2 bg-amber-50 text-amber-700 rounded-xl hover:bg-amber-100 transition-all font-bold text-xs border border-amber-200"
            >
              <Send className="w-3 h-3" />
              <span>Request Restock</span>
            </button>
          ) : (
            <button
              onClick={() => onAddToCart(supply)}
              className={`flex items-center justify-center w-10 h-10 rounded-xl transition-all ${
                isInCart 
                  ? 'bg-green-100 text-green-600' 
                  : 'bg-blue-600 text-white hover:bg-blue-700 shadow-md hover:shadow-lg'
              }`}
            >
              {isInCart ? <Check className="w-5 h-5" /> : <Plus className="w-5 h-5" />}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default SupplyCard;
