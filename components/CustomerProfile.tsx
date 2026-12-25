
import React, { useState, useEffect } from 'react';
import { User, MedicineRequest } from '../types';
import { db } from '../services/db';
import { 
  User as UserIcon, Package, Clock, Send, CheckCircle, 
  AlertCircle, ChevronRight, Briefcase, Mail, Shield, PlusCircle, Loader2, Pill
} from 'lucide-react';

interface CustomerProfileProps {
  user: User;
  onClose: () => void;
  initialRequestName?: string;
}

const CustomerProfile: React.FC<CustomerProfileProps> = ({ user, onClose, initialRequestName }) => {
  const [requestForm, setRequestForm] = useState({
    name: initialRequestName || '',
    category: initialRequestName ? 'Medicine' : 'Diagnostic',
    reason: ''
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [myRequests, setMyRequests] = useState<MedicineRequest[]>([]);
  const [activeTab, setActiveTab] = useState<'profile' | 'medicines'>('profile');

  useEffect(() => {
    loadRequests();
  }, []);

  const loadRequests = async () => {
    const all = await db.getMedicineRequests();
    setMyRequests(all.filter(r => r.userId === user.id));
  };

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    
    const newRequest: MedicineRequest = {
      userId: user.id,
      username: user.username,
      medicineName: requestForm.name,
      category: requestForm.category,
      reason: requestForm.reason,
      status: 'pending',
      timestamp: new Date().toISOString()
    };

    try {
      await db.addMedicineRequest(newRequest);
      setRequestForm({ name: '', category: 'Medicine', reason: '' });
      setShowSuccess(true);
      loadRequests();
      setTimeout(() => setShowSuccess(false), 3000);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-20">
      <div className="mb-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-black">Healthcare Account</h1>
          <p className="text-slate-500 font-medium">Professional Identity & Procurement Center</p>
        </div>
        <div className="flex items-center bg-slate-100 p-1 rounded-2xl">
          <button 
            onClick={() => setActiveTab('profile')}
            className={`px-6 py-2 rounded-xl font-bold transition-all flex items-center space-x-2 ${activeTab === 'profile' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500'}`}
          >
            <UserIcon className="w-4 h-4" />
            <span>Profile info</span>
          </button>
          <button 
            onClick={() => setActiveTab('medicines')}
            className={`px-6 py-2 rounded-xl font-bold transition-all flex items-center space-x-2 ${activeTab === 'medicines' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500'}`}
          >
            <Pill className="w-4 h-4" />
            <span>Procurement & Meds</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {activeTab === 'profile' ? (
          <>
            <div className="space-y-6">
              <div className="bg-white p-8 rounded-[2rem] border border-slate-200 shadow-xl shadow-slate-200/50">
                <div className="flex flex-col items-center text-center mb-8">
                  <div className="relative mb-4">
                    <img src={user.avatar} className="w-24 h-24 rounded-3xl border-4 border-blue-50 object-cover shadow-lg" alt="Avatar" />
                    <div className="absolute -bottom-1 -right-1 bg-emerald-500 border-4 border-white w-6 h-6 rounded-full" />
                  </div>
                  <h2 className="text-xl font-bold text-black">{user.name}</h2>
                  <p className="text-sm font-bold text-blue-600 uppercase tracking-widest">{user.role}</p>
                </div>
                <div className="space-y-4">
                  <div className="flex items-center space-x-3 p-3 bg-slate-50 rounded-xl">
                    <Mail className="w-5 h-5 text-slate-400" />
                    <div className="min-w-0">
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-tighter">Username</p>
                      <p className="text-sm font-bold text-black truncate">@{user.username}</p>
                    </div>
                  </div>
                  <div className="flex items-center space-x-3 p-3 bg-slate-50 rounded-xl">
                    <Briefcase className="w-5 h-5 text-slate-400" />
                    <div className="min-w-0">
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-tighter">Specialization</p>
                      <p className="text-sm font-bold text-black truncate">{user.specialization || 'General Practice'}</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div className="lg:col-span-2">
              <div className="bg-white p-8 rounded-[2rem] border border-slate-200 shadow-xl shadow-slate-200/50 h-full">
                <h3 className="text-xl font-bold text-black mb-6">Security & Professional Details</h3>
                <div className="p-10 border-2 border-dashed border-slate-100 rounded-[2rem] text-center">
                  <Shield className="w-12 h-12 text-slate-200 mx-auto mb-4" />
                  <p className="text-slate-400 font-medium">Verify your clinical license to unlock high-priority medicine orders.</p>
                  <button className="mt-6 bg-slate-100 text-slate-700 px-8 py-3 rounded-xl font-bold hover:bg-slate-200 transition-all">Upload License</button>
                </div>
              </div>
            </div>
          </>
        ) : (
          <div className="lg:col-span-3 grid grid-cols-1 lg:grid-cols-3 gap-8 animate-in fade-in slide-in-from-right-4 duration-300">
             <div className="lg:col-span-2 space-y-8">
                <div className="bg-white p-8 rounded-[2rem] border border-slate-200 shadow-xl shadow-slate-200/50">
                  <div className="flex items-center space-x-3 mb-6">
                    <PlusCircle className="w-6 h-6 text-blue-600" />
                    <h3 className="text-xl font-bold text-black">Medicine Supply Request</h3>
                  </div>
                  {showSuccess && (
                    <div className="mb-6 p-4 bg-emerald-50 border border-emerald-100 text-emerald-700 rounded-2xl flex items-center space-x-2 animate-in zoom-in duration-300">
                      <CheckCircle className="w-5 h-5" />
                      <span className="font-bold">Restock request logged with logistics.</span>
                    </div>
                  )}
                  <form onSubmit={handleSubmitRequest} className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="space-y-2">
                        <label className="text-xs font-black text-slate-400 uppercase tracking-widest ml-1">Medication Name</label>
                        <input required type="text" placeholder="e.g. Paracetamol 500mg" className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl font-bold text-black outline-none focus:ring-2 focus:ring-blue-500 transition-all" value={requestForm.name} onChange={e => setRequestForm({...requestForm, name: e.target.value})} />
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs font-black text-slate-400 uppercase tracking-widest ml-1">Category</label>
                        <select className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl font-bold text-black outline-none focus:ring-2 focus:ring-blue-500 transition-all" value={requestForm.category} onChange={e => setRequestForm({...requestForm, category: e.target.value})}>
                          <option>Medicine</option>
                          <option>Surgical</option>
                          <option>Diagnostic</option>
                          <option>PPE</option>
                          <option>Wound Care</option>
                        </select>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-black text-slate-400 uppercase tracking-widest ml-1">Clinical Requirement</label>
                      <textarea required rows={3} placeholder="Provide reasoning for medicine restock or addition..." className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl font-bold text-black outline-none focus:ring-2 focus:ring-blue-500 transition-all resize-none" value={requestForm.reason} onChange={e => setRequestForm({...requestForm, reason: e.target.value})} />
                    </div>
                    <button type="submit" disabled={isSubmitting} className="flex items-center justify-center space-x-2 bg-blue-600 hover:bg-blue-700 text-white font-black py-4 px-8 rounded-2xl shadow-lg shadow-blue-100 transition-all disabled:opacity-50">
                      {isSubmitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
                      <span>Dispatch Request</span>
                    </button>
                  </form>
                </div>

                <div className="bg-white p-8 rounded-[2rem] border border-slate-200 shadow-xl shadow-slate-200/50">
                  <h3 className="text-xl font-bold text-black mb-6">Clinical Request History</h3>
                  <div className="space-y-4">
                    {myRequests.length > 0 ? (
                      myRequests.slice().reverse().map(req => (
                        <div key={req.id} className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100">
                          <div className="flex items-center space-x-4">
                            <div className="bg-white p-2 rounded-xl border border-slate-200"><Pill className="w-6 h-6 text-blue-600" /></div>
                            <div>
                              <p className="font-bold text-black">{req.medicineName}</p>
                              <p className="text-xs text-slate-500">{req.category} • {new Date(req.timestamp).toLocaleDateString()}</p>
                            </div>
                          </div>
                          <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase ${req.status === 'pending' ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'}`}>{req.status}</span>
                        </div>
                      ))
                    ) : (
                      <p className="text-center py-10 text-slate-500 font-medium">No procurement requests yet.</p>
                    )}
                  </div>
                </div>
             </div>
             <div className="space-y-6">
                <div className="bg-indigo-600 p-8 rounded-[2rem] text-white shadow-xl shadow-indigo-200">
                  <AlertCircle className="w-10 h-10 mb-4 text-indigo-200" />
                  <h3 className="text-lg font-bold mb-2">Unavailable Medicine?</h3>
                  <p className="text-indigo-100 text-sm mb-6 leading-relaxed">If a required medication is not in our catalog or currently out of stock, use the request form. Our sourcing team updates inventory every 24 hours.</p>
                </div>
             </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default CustomerProfile;
