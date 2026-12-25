
import { MedicalSupply, Category, BulkTier } from './types';

// Category-accurate Indian GST rates (percentage)
export const CATEGORY_GST_RATES: Record<Category, number> = {
  Medicine: 5,
  Surgical: 12,
  Diagnostic: 12,
  Instruments: 12,
  'Wound Care': 5,
  PPE: 12,
  Simulation: 18,
};

export const DEFAULT_BULK_TIERS: BulkTier[] = [
  { minQty: 5, discountPercent: 5 },
  { minQty: 15, discountPercent: 10 },
  { minQty: 30, discountPercent: 15 },
];

export const PROMO_CODES: Record<string, { discountPercent: number; description: string }> = {
  MED10: { discountPercent: 10, description: '10% Institutional Procurement Discount' },
  CLINIC5: { discountPercent: 5, description: '5% First Order Clinic Discount' },
  BULK15: { discountPercent: 15, description: '15% Hospital Bulk Order Offer' },
};

// Helper to get effective GST rate for a supply
export const getSupplyGstRate = (supply: Pick<MedicalSupply, 'category' | 'gstRate'>): number => {
  if (typeof supply.gstRate === 'number' && !Number.isNaN(supply.gstRate)) {
    return supply.gstRate;
  }
  return CATEGORY_GST_RATES[supply.category] ?? 12;
};

// Helper to compute bulk discount percentage for a quantity
export const getBulkDiscountPercent = (
  supply: Pick<MedicalSupply, 'bulkTiers'>,
  quantity: number
): number => {
  const tiers = (supply.bulkTiers && supply.bulkTiers.length > 0) ? supply.bulkTiers : DEFAULT_BULK_TIERS;
  const sorted = [...tiers].sort((a, b) => b.minQty - a.minQty);
  const match = sorted.find(t => quantity >= t.minQty);
  return match ? match.discountPercent : 0;
};

// Helper to compute unit price after bulk discount
export const getEffectiveUnitPrice = (
  supply: Pick<MedicalSupply, 'price' | 'bulkTiers'>,
  quantity: number
): number => {
  const discountPct = getBulkDiscountPercent(supply, quantity);
  return supply.price * (1 - discountPct / 100);
};

// Helper to compute days until expiry (returns null if no expiryDate)
export const getDaysUntilExpiry = (expiryDate?: string): number | null => {
  if (!expiryDate) return null;
  const exp = new Date(expiryDate);
  if (Number.isNaN(exp.getTime())) return null;
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const expDay = new Date(exp.getFullYear(), exp.getMonth(), exp.getDate()).getTime();
  return Math.ceil((expDay - startOfToday) / (1000 * 60 * 60 * 24));
};

// Dynamic date helper so demo expiry alerts always look realistic relative to current date
const addDaysISO = (days: number): string => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
};

// Initial medical supplies for the store in INR
export const INITIAL_SUPPLIES: MedicalSupply[] = [
  // --- INSTRUMENTS ---
  {
    id: '1',
    sku: 'MF-INST-001',
    name: 'Precision Surgical Set',
    description: 'High-grade stainless steel instruments for general surgery rotations.',
    price: 24999,
    category: 'Instruments',
    stock: 15,
    image: 'https://images.unsplash.com/photo-1579154273151-51296e838947?auto=format&fit=crop&q=80&w=400',
    specs: ['ISO Certified', 'Auto-clavable', 'Titanium Coated'],
    batchNumber: 'BT-INST-2501',
    expiryDate: addDaysISO(720),
    supplier: 'SurgiPrecision India',
    gstRate: 12,
    bulkTiers: [{ minQty: 3, discountPercent: 6 }, { minQty: 8, discountPercent: 12 }],
  },
  {
    id: 'inst-2',
    sku: 'MF-INST-002',
    name: 'Mayo-Hegar Needle Holder',
    description: '6-inch straight needle holder with cross-serrated jaws for precise suturing.',
    price: 1850,
    category: 'Instruments',
    stock: 40,
    image: 'https://images.unsplash.com/photo-1516549655169-df83a0774514?auto=format&fit=crop&q=80&w=400',
    specs: ['Stainless Steel', 'Tungsten Carbide Inserts', 'German Grade'],
    batchNumber: 'BT-INST-2509',
    expiryDate: addDaysISO(900),
    supplier: 'SurgiPrecision India',
    gstRate: 12,
  },

  // --- DIAGNOSTIC ---
  {
    id: '2',
    sku: 'MF-DIAG-001',
    name: 'Digital Stethoscope Gen 3',
    description: 'Advanced amplification and noise cancellation for cardiac monitoring.',
    price: 38500,
    category: 'Diagnostic',
    stock: 8,
    image: 'https://images.unsplash.com/photo-1584982324559-4ec4d8058253?auto=format&fit=crop&q=80&w=400',
    specs: ['Bluetooth Enabled', '40x Amplification', 'OLED Display'],
    batchNumber: 'BT-DIAG-3011',
    expiryDate: addDaysISO(850),
    supplier: 'CardioTech Diagnostics',
    gstRate: 12,
    bulkTiers: [{ minQty: 3, discountPercent: 5 }, { minQty: 10, discountPercent: 12 }],
  },
  {
    id: 'diag-2',
    sku: 'MF-DIAG-002',
    name: 'Ophthalmoscope & Otoscope Set',
    description: 'Professional grade diagnostic set with fiber optic lighting for clear examinations.',
    price: 25999,
    category: 'Diagnostic',
    stock: 12,
    image: 'https://images.unsplash.com/photo-1576091160550-2173dba999ef?auto=format&fit=crop&q=80&w=400',
    specs: ['LED Illumination', 'Rechargeable Handle', 'Disposable Specula Included'],
    batchNumber: 'BT-DIAG-3014',
    expiryDate: addDaysISO(640),
    supplier: 'OptiMed Global',
    gstRate: 12,
  },
  {
    id: 'diag-3',
    sku: 'MF-DIAG-003',
    name: 'Aneroid Sphygmomanometer',
    description: 'Hospital-grade manual blood pressure cuff with high-precision gauge.',
    price: 4500,
    category: 'Diagnostic',
    stock: 25,
    image: 'https://images.unsplash.com/photo-1576086213369-97a306d36557?auto=format&fit=crop&q=80&w=400',
    specs: ['Latex Free', 'Adult Size Cuff', 'Nylon Carrying Case'],
    batchNumber: 'BT-DIAG-3020',
    expiryDate: addDaysISO(540),
    supplier: 'CardioTech Diagnostics',
    gstRate: 12,
  },
  {
    id: 'diag-4',
    sku: 'MF-DIAG-004',
    name: 'Infrared Forehead Thermometer',
    description: 'Non-contact clinical thermometer for rapid temperature screening.',
    price: 3200,
    category: 'Diagnostic',
    stock: 60,
    image: 'https://images.unsplash.com/photo-1584210710306-790173bc551c?auto=format&fit=crop&q=80&w=400',
    specs: ['1-second Reading', 'Fever Alarm', 'Memory Storage (32 slots)'],
    batchNumber: 'BT-DIAG-3088',
    expiryDate: addDaysISO(400),
    supplier: 'OptiMed Global',
    gstRate: 12,
  },

  // --- PPE ---
  {
    id: '3',
    sku: 'MF-PPE-001',
    name: 'N95 Respirator Pack (50pcs)',
    description: 'NIOSH approved surgical masks for high-risk clinical environments.',
    price: 6500,
    category: 'PPE',
    stock: 120,
    image: 'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&q=80&w=400',
    specs: ['Fluid Resistant', 'Latex Free', '95% Filter Efficiency'],
    batchNumber: 'BT-PPE-4102',
    expiryDate: addDaysISO(82),
    supplier: 'SafeShield MedCare',
    gstRate: 12,
  },
  {
    id: 'ppe-2',
    sku: 'MF-PPE-002',
    name: 'Nitrile Exam Gloves (100ct)',
    description: 'Powder-free, medical-grade nitrile gloves with textured fingertips.',
    price: 1450,
    category: 'PPE',
    stock: 450,
    image: 'https://images.unsplash.com/photo-1588776814546-1ffcf47267a5?auto=format&fit=crop&q=80&w=400',
    specs: ['5 mil Thickness', 'Ambidextrous', 'Hypoallergenic'],
    batchNumber: 'BT-PPE-4201',
    expiryDate: addDaysISO(365),
    supplier: 'SafeShield MedCare',
    gstRate: 12,
  },
  {
    id: 'ppe-3',
    sku: 'MF-PPE-003',
    name: 'Full Face Shield (10-Pack)',
    description: 'Anti-fog protective shields with wrap-around design for full facial protection.',
    price: 1800,
    category: 'PPE',
    stock: 100,
    image: 'https://images.unsplash.com/photo-1584622781564-1d9876a3e842?auto=format&fit=crop&q=80&w=400',
    specs: ['Optically Clear', 'Adjustable Headband', 'Foam Padding'],
    batchNumber: 'BT-PPE-4309',
    expiryDate: addDaysISO(600),
    supplier: 'SafeShield MedCare',
    gstRate: 12,
  },

  // --- SIMULATION ---
  {
    id: '4',
    sku: 'MF-SIM-001',
    name: 'Suture Practice Kit Pro',
    description: 'Realistic tissue model and comprehensive toolset for skill labs.',
    price: 4500,
    category: 'Simulation',
    stock: 45,
    image: 'https://images.unsplash.com/photo-1551076805-e1869033e561?auto=format&fit=crop&q=80&w=400',
    specs: ['Multi-layer Skin Pad', '12 Suture Types', 'Educational Guide'],
    batchNumber: 'BT-SIM-1010',
    expiryDate: addDaysISO(1095),
    supplier: 'MedEd Trainers',
    gstRate: 18,
  },
  {
    id: 'sim-2',
    sku: 'MF-SIM-002',
    name: 'IV Cannulation Trainer',
    description: 'Life-like arm model with realistic vein flashback and skin feel.',
    price: 14500,
    category: 'Simulation',
    stock: 15,
    image: 'https://images.unsplash.com/photo-1516549655169-df83a0774514?auto=format&fit=crop&q=80&w=400',
    specs: ['Replaceable Skin/Veins', 'Blood Bag Stand', 'Simulated Blood Powder'],
    batchNumber: 'BT-SIM-1022',
    expiryDate: addDaysISO(1095),
    supplier: 'MedEd Trainers',
    gstRate: 18,
  },

  // --- SURGICAL ---
  {
    id: 's1',
    sku: 'MF-SURG-001',
    name: 'Sterile Scalpel Blades #10',
    description: 'Carbon steel sterile surgical blades, pack of 100 individual foil packs.',
    price: 3200,
    category: 'Surgical',
    stock: 200,
    image: 'https://images.unsplash.com/photo-1512678080530-7760d81faba6?auto=format&fit=crop&q=80&w=400',
    specs: ['Gamma Sterilized', 'Carbon Steel', 'Standard Fit'],
    batchNumber: 'BT-SURG-7701',
    expiryDate: addDaysISO(45),
    supplier: 'Apex Surgical Supply',
    gstRate: 12,
  },
  {
    id: 's2',
    sku: 'MF-SURG-002',
    name: 'Hemostatic Forceps (Curved)',
    description: 'Precision clamping tool for vascular and general surgical procedures.',
    price: 1450,
    category: 'Surgical',
    stock: 30,
    image: 'https://images.unsplash.com/photo-1603398938378-e54ecb44638c?auto=format&fit=crop&q=80&w=400',
    specs: ['Stainless Steel', 'Locking Mechanism', 'Reusable'],
    batchNumber: 'BT-SURG-7715',
    expiryDate: addDaysISO(800),
    supplier: 'Apex Surgical Supply',
    gstRate: 12,
  },

  // --- WOUND CARE ---
  {
    id: 'w1',
    sku: 'MF-WC-001',
    name: 'Hydrocolloid Dressing (10x10cm)',
    description: 'Self-adhesive dressing for moderate exudate and pressure ulcers.',
    price: 1950,
    category: 'Wound Care',
    stock: 75,
    image: 'https://images.unsplash.com/photo-1583947215259-38e31be8751f?auto=format&fit=crop&q=80&w=400',
    specs: ['Waterproof', 'Latex Free', 'Promotes Healing'],
    batchNumber: 'BT-WC-5001',
    expiryDate: addDaysISO(240),
    supplier: 'DermaHeal Labs',
    gstRate: 5,
  },
  {
    id: 'w2',
    sku: 'MF-WC-002',
    name: 'Povidone-Iodine Solution (500ml)',
    description: 'Antiseptic solution for pre-operative and post-operative skin cleansing.',
    price: 1200,
    category: 'Wound Care',
    stock: 40,
    image: 'https://images.unsplash.com/photo-1584017911766-d451b3d0e843?auto=format&fit=crop&q=80&w=400',
    specs: ['10% Strength', 'Hospital Grade', 'Non-stinging'],
    batchNumber: 'BT-WC-5018',
    expiryDate: addDaysISO(24),
    supplier: 'DermaHeal Labs',
    gstRate: 5,
  },
  {
    id: 'w-extra-1',
    sku: 'MF-WC-003',
    name: 'Elastic Crepe Bandage (10cm)',
    description: 'High-quality cotton elastic bandage for sprains, strains, and joint support.',
    price: 450,
    category: 'Wound Care',
    stock: 150,
    image: 'https://images.unsplash.com/photo-1603398938378-e54ecb44638c?auto=format&fit=crop&q=80&w=400',
    specs: ['Reusable', 'Washable', 'Cotton Stretch'],
    batchNumber: 'BT-WC-5104',
    expiryDate: addDaysISO(500),
    supplier: 'DermaHeal Labs',
    gstRate: 5,
  },
  {
    id: 'w-extra-5',
    sku: 'MF-WC-004',
    name: 'Negative Pressure Wound Kit',
    description: 'Advanced vacuum-assisted closure (VAC) kit for chronic non-healing wounds.',
    price: 8500,
    category: 'Wound Care',
    stock: 10,
    image: 'https://images.unsplash.com/photo-1581056771107-24ca5f033842?auto=format&fit=crop&q=80&w=400',
    specs: ['Portable Pump', 'Sterile Foam', 'Canister Included'],
    batchNumber: 'BT-WC-5209',
    expiryDate: addDaysISO(310),
    supplier: 'DermaHeal Labs',
    gstRate: 12,
  },
  {
    id: 'w-extra-6',
    sku: 'MF-WC-005',
    name: 'Honey-Impregnated Gauze',
    description: 'Clinical grade Manuka honey dressings for burns and surgical wounds.',
    price: 2100,
    category: 'Wound Care',
    stock: 25,
    image: 'https://images.unsplash.com/photo-1584362923321-791ab3da6d2e?auto=format&fit=crop&q=80&w=400',
    specs: ['Antimicrobial', 'Moist Healing', 'Sterile'],
    batchNumber: 'BT-WC-5300',
    expiryDate: addDaysISO(180),
    supplier: 'DermaHeal Labs',
    gstRate: 5,
  },

  // --- MEDICINE ---
  {
    id: 'm-out-stock',
    sku: 'MF-MED-000',
    name: 'Remdesivir 100mg Injection',
    description: 'Broad-spectrum antiviral medication for critical hospital inpatient care.',
    price: 4800,
    category: 'Medicine',
    stock: 0,
    image: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?auto=format&fit=crop&q=80&w=400',
    specs: ['Critical Care', 'Intravenous Use', 'Specialized Handling'],
    batchNumber: 'BT-MED-9000',
    expiryDate: addDaysISO(120),
    supplier: 'BioPharma Critical',
    gstRate: 5,
  },
  {
    id: 'm1',
    sku: 'MF-MED-001',
    name: 'Amoxicillin 500mg (100 Caps)',
    description: 'Broad-spectrum antibiotic for bacterial infections. Professional use only.',
    price: 3500,
    category: 'Medicine',
    stock: 50,
    image: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?auto=format&fit=crop&q=80&w=400',
    specs: ['Prescription Required', '100 Capsules', 'Blister Packed'],
    batchNumber: 'BT-MED-9012',
    expiryDate: addDaysISO(28),
    supplier: 'BioPharma Critical',
    gstRate: 5,
  },
  {
    id: 'm3',
    sku: 'MF-MED-002',
    name: 'Epinephrine Auto-Injector',
    description: 'Emergency treatment for life-threatening allergic reactions (anaphylaxis).',
    price: 9500,
    category: 'Medicine',
    stock: 20,
    image: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?auto=format&fit=crop&q=80&w=400',
    specs: ['0.3mg Dose', 'Adult Strength', 'Fast Acting'],
    batchNumber: 'BT-MED-9034',
    expiryDate: addDaysISO(55),
    supplier: 'BioPharma Critical',
    gstRate: 5,
  },
  {
    id: 'm7',
    sku: 'MF-MED-003',
    name: 'Insulin Glargine (Lantus)',
    description: 'Long-acting basal insulin for glycemic control in adults and pediatric patients.',
    price: 22500,
    category: 'Medicine',
    stock: 15,
    image: 'https://images.unsplash.com/photo-1583947581924-860bda6a26df?auto=format&fit=crop&q=80&w=400',
    specs: ['SoloStar Pen', '100 units/mL', 'Refrigerated Storage (2-8°C)'],
    batchNumber: 'BT-MED-9077',
    expiryDate: addDaysISO(18),
    supplier: 'BioPharma Critical',
    gstRate: 0,
  },
  {
    id: 'm-extra-5',
    sku: 'MF-MED-004',
    name: 'Pantoprazole 40mg (100 Tabs)',
    description: 'Proton pump inhibitor for treating gastroesophageal reflux disease and ulcers.',
    price: 1450,
    category: 'Medicine',
    stock: 80,
    image: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?auto=format&fit=crop&q=80&w=400',
    specs: ['Acid Control', 'Gastro-resistant', 'Clinical Pack'],
    batchNumber: 'BT-MED-9115',
    expiryDate: addDaysISO(290),
    supplier: 'CiplaMed Institutional',
    gstRate: 5,
  },
  {
    id: 'm-extra-6',
    sku: 'MF-MED-005',
    name: 'Telmisartan 40mg (30 Tabs)',
    description: 'Angiotensin II receptor antagonist used to treat hypertension (high blood pressure).',
    price: 420,
    category: 'Medicine',
    stock: 150,
    image: 'https://images.unsplash.com/photo-1512069772995-ec65ed45afd6?auto=format&fit=crop&q=80&w=400',
    specs: ['BP Management', 'Once Daily', 'Stable Formula'],
    batchNumber: 'BT-MED-9199',
    expiryDate: addDaysISO(410),
    supplier: 'CiplaMed Institutional',
    gstRate: 5,
  }
];

// Available categories for filtering
export const CATEGORIES: Category[] = ['Surgical', 'Diagnostic', 'PPE', 'Wound Care', 'Simulation', 'Instruments', 'Medicine'];
