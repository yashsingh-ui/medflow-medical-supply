
import { MedicalSupply, Category, Order, AuditLog } from '../types';
import { CATEGORIES, CATEGORY_GST_RATES } from '../constants';

const escapeCsv = (val: unknown): string => {
  const str = String(val ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

export const downloadCsv = (filename: string, headers: string[], rows: unknown[][]): void => {
  const lines = [
    headers.map(escapeCsv).join(','),
    ...rows.map(row => row.map(escapeCsv).join(',')),
  ];
  const blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

export const exportSuppliesCsv = (supplies: MedicalSupply[]): void => {
  const headers = ['id', 'sku', 'name', 'category', 'price', 'stock', 'gstRate', 'batchNumber', 'expiryDate', 'supplier', 'description', 'specs', 'image'];
  const rows = supplies.map(s => [
    s.id,
    s.sku || '',
    s.name,
    s.category,
    s.price,
    s.stock,
    s.gstRate ?? CATEGORY_GST_RATES[s.category],
    s.batchNumber || '',
    s.expiryDate || '',
    s.supplier || '',
    s.description,
    (s.specs || []).join('|'),
    s.image,
  ]);
  downloadCsv(`medflow-inventory-${new Date().toISOString().split('T')[0]}.csv`, headers, rows);
};

export const exportOrdersCsv = (orders: Order[]): void => {
  const headers = ['id', 'invoiceNumber', 'username', 'status', 'poNumber', 'department', 'itemsCount', 'subtotal', 'discountTotal', 'gstTotal', 'total', 'timestamp', 'adminNotes'];
  const rows = orders.map(o => [
    o.id ?? '',
    o.invoiceNumber || '',
    o.username,
    o.status,
    o.poNumber || '',
    o.department || '',
    o.items.reduce((s, i) => s + i.quantity, 0),
    o.subtotal ?? '',
    o.discountTotal ?? 0,
    o.gstTotal ?? '',
    o.total.toFixed(2),
    o.timestamp,
    o.adminNotes || '',
  ]);
  downloadCsv(`medflow-orders-${new Date().toISOString().split('T')[0]}.csv`, headers, rows);
};

export const exportAuditLogsCsv = (logs: AuditLog[]): void => {
  const headers = ['id', 'timestamp', 'actorName', 'actorRole', 'action', 'entityType', 'entityId', 'details'];
  const rows = logs.map(l => [
    l.id ?? '',
    l.timestamp,
    l.actorName,
    l.actorRole,
    l.action,
    l.entityType,
    l.entityId || '',
    l.details,
  ]);
  downloadCsv(`medflow-audit-logs-${new Date().toISOString().split('T')[0]}.csv`, headers, rows);
};

// RFC 4180 minimal CSV line parser supporting quoted fields
const parseCsvLine = (line: string): string[] => {
  const out: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      out.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  out.push(current.trim());
  return out;
};

export const parseSuppliesCsv = (csvText: string): { items: MedicalSupply[]; errors: string[] } => {
  const lines = csvText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .filter(l => l.trim().length > 0);

  if (lines.length < 2) {
    return { items: [], errors: ['CSV file must contain a header row and at least one supply row.'] };
  }

  const headers = parseCsvLine(lines[0]).map(h => h.toLowerCase());
  const idx = (name: string) => headers.indexOf(name.toLowerCase());

  const nameIdx = idx('name');
  const priceIdx = idx('price');
  if (nameIdx === -1 || priceIdx === -1) {
    return { items: [], errors: ['CSV header must include at least "name" and "price" columns.'] };
  }

  const items: MedicalSupply[] = [];
  const errors: string[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const name = cols[nameIdx] || '';
    const price = parseFloat(cols[priceIdx] || '');
    if (!name || Number.isNaN(price) || price < 0) {
      errors.push(`Row ${i + 1}: Invalid name or price.`);
      continue;
    }

    const rawCat = cols[idx('category')] || 'Surgical';
    const category = (CATEGORIES.includes(rawCat as Category) ? rawCat : 'Surgical') as Category;
    const stock = Math.max(0, parseInt(cols[idx('stock')] || '0', 10) || 0);
    const gstRaw = cols[idx('gstRate')];
    const gstRate = gstRaw ? parseFloat(gstRaw) : CATEGORY_GST_RATES[category];
    const specsRaw = cols[idx('specs')] || '';
    const idRaw = cols[idx('id')] || '';

    items.push({
      id: idRaw || `csv-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
      sku: cols[idx('sku')] || `MF-${category.slice(0, 3).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`,
      name,
      description: cols[idx('description')] || `${name} - clinical grade supply.`,
      price,
      category,
      stock,
      gstRate: Number.isNaN(gstRate) ? CATEGORY_GST_RATES[category] : gstRate,
      batchNumber: cols[idx('batchNumber')] || undefined,
      expiryDate: cols[idx('expiryDate')] || undefined,
      supplier: cols[idx('supplier')] || undefined,
      specs: specsRaw ? specsRaw.split('|').map(s => s.trim()).filter(Boolean) : undefined,
      image: cols[idx('image')] || 'https://images.unsplash.com/photo-1516549655169-df83a0774514?auto=format&fit=crop&q=80&w=400',
    });
  }

  return { items, errors };
};
