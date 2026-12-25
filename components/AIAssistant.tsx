
import React, { useState } from 'react';
import { Sparkles, Send, Loader2, X, MessageCircle } from 'lucide-react';
import { MedicalSupply } from '../types';
import { getSupplyRecommendations } from '../services/geminiService';

interface AIAssistantProps {
  inventory: MedicalSupply[];
  onAddFromAI: (itemIds: string[]) => void;
}

const AIAssistant: React.FC<AIAssistantProps> = ({ inventory, onAddFromAI }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<{ advice: string; recommendedItemIds: string[] } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;

    setLoading(true);
    const result = await getSupplyRecommendations(query, inventory);
    setResponse(result);
    setLoading(false);
  };

  return (
    <div className="fixed bottom-6 right-6 z-40">
      {isOpen ? (
        <div className="bg-white w-96 rounded-2xl shadow-2xl border border-slate-200 overflow-hidden animate-in slide-in-from-bottom-4 duration-300">
          <div className="bg-blue-600 p-4 flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Sparkles className="w-5 h-5 text-blue-200" />
              <h3 className="font-bold text-white">MedFlow AI Clinical Guide</h3>
            </div>
            <button onClick={() => setIsOpen(false)} className="text-blue-100 hover:text-white">
              <X className="w-5 h-5" />
            </button>
          </div>
          
          <div className="h-80 overflow-y-auto p-4 custom-scrollbar bg-slate-50">
            {!response && !loading && (
              <div className="text-center py-8">
                <div className="bg-blue-100 p-4 rounded-full w-16 h-16 flex items-center justify-center mx-auto mb-4">
                  <MessageCircle className="w-8 h-8 text-blue-600" />
                </div>
                <p className="text-sm text-slate-600 px-4">
                  "I'm starting my General Surgery rotation. What kit do I need?"
                  <br />
                  "Find me simulation tools for suturing."
                </p>
              </div>
            )}

            {loading && (
              <div className="flex flex-col items-center justify-center h-full space-y-4">
                <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
                <p className="text-xs text-slate-500">Consulting clinical database...</p>
              </div>
            )}

            {response && !loading && (
              <div className="space-y-4">
                <div className="bg-blue-50 border border-blue-100 p-3 rounded-xl text-sm text-slate-700 leading-relaxed">
                  {response.advice}
                </div>
                {response.recommendedItemIds.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Recommended Gear</p>
                    <div className="grid grid-cols-1 gap-2">
                      {response.recommendedItemIds.map(id => {
                        const item = inventory.find(i => i.id === id);
                        if (!item) return null;
                        return (
                          <div key={id} className="flex items-center justify-between p-2 bg-white rounded-lg border border-slate-200 shadow-sm">
                            <span className="text-xs font-medium text-slate-900 truncate pr-2">{item.name}</span>
                            <span className="text-xs text-blue-600 font-bold">₹{item.price.toLocaleString('en-IN')}</span>
                          </div>
                        );
                      })}
                    </div>
                    <button 
                      onClick={() => onAddFromAI(response.recommendedItemIds)}
                      className="w-full mt-2 bg-slate-900 text-white text-xs font-bold py-2 rounded-lg hover:bg-slate-800 transition-colors"
                    >
                      Add All to Cart
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          <form onSubmit={handleSubmit} className="p-4 border-t border-slate-100 flex space-x-2">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ask for rotation equipment..."
              className="flex-1 text-sm bg-slate-100 border-none rounded-xl px-4 focus:ring-2 focus:ring-blue-500"
            />
            <button 
              disabled={loading || !query.trim()}
              className="bg-blue-600 text-white p-2 rounded-xl disabled:opacity-50 hover:bg-blue-700 transition-colors shadow-lg"
            >
              <Send className="w-5 h-5" />
            </button>
          </form>
        </div>
      ) : (
        <button
          onClick={() => setIsOpen(true)}
          className="bg-blue-600 text-white p-4 rounded-full shadow-2xl hover:scale-110 transition-transform flex items-center justify-center group relative"
        >
          <Sparkles className="w-6 h-6" />
          <span className="absolute right-full mr-4 bg-slate-900 text-white text-xs py-2 px-3 rounded-lg whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity shadow-xl">
            MedFlow AI Guide
          </span>
        </button>
      )}
    </div>
  );
};

export default AIAssistant;
