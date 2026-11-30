
import React, { useState, useEffect } from 'react';
import { HashRouter, Routes, Route, Link, useNavigate, useLocation } from 'react-router-dom';
import { 
  Product, Order, InventoryLog, User, OrderStatus, LogType, OrderItem, OrderType, RawMaterial 
} from './types';
import { storageService } from './services/storageService';
import { supabaseService } from './services/supabaseService';
import { CATEGORIES } from './constants';
import { supabase } from './services/supabaseClient';
import { ImportExcelView } from './components/ImportExcelView';
import { QRGenerator } from './components/QRGenerator';
import { SignaturePad } from './components/SignaturePad';

const DELETE_PASSWORD = import.meta.env.VITE_DELETE_PASSWORD as string | undefined;

const AMAZON_LOW_STOCK = 100;
const RAW_LOW_STOCK = 3;
const SHIRT_PRICE = 349;
const RAW_SIZES = ['S', 'M', 'L', 'XL'];
const RAW_COLORS = ['Blanco', 'Negro'];
const AMAZON_DESIGNS = [
  'T-Shirt Soy Oveja Negra Full',
  'T-Shirt Oveja Negra Minimal Black',
  'T-Shirt Soy Oveja Negra Blanca',
  'T-Shirt Oveja Negra Minimal Blanca',
  'T-Shirt Soy Oveja Negra Black'
];

const DESIGN_CODES: Record<string, string> = {
  'T-Shirt Soy Oveja Negra Full': 'SONF',
  'T-Shirt Oveja Negra Minimal Black': 'ONMB',
  'T-Shirt Soy Oveja Negra Blanca': 'SONB',
  'T-Shirt Oveja Negra Minimal Blanca': 'ONMBL',
  'T-Shirt Soy Oveja Negra Black': 'SONBK'
};

const COLOR_CODES: Record<string, string> = {
  Blanco: 'WHT',
  Negro: 'BLK'
};

const buildAmazonSku = (design: string, size: string, color: string) => {
  const designCode = DESIGN_CODES[design] || 'TSH';
  const colorCode = COLOR_CODES[color] || 'CLR';
  return `AMZ-${designCode}-${size}-${colorCode}`;
};

const buildAmazonName = (design: string, size: string, color: string) => {
  return `${design} - ${size} - ${color}`;
};

const BUNDLES = [
  {
    id: 'BND-001',
    name: 'Libro Poder Personal + Playera Ovejas Negras',
    price: 650,
    requires: 'shirt'
  },
  {
    id: 'BND-002',
    name: 'Libro Poder Personal + Taza',
    price: 495,
    requires: 'mug'
  },
  {
    id: 'BND-003',
    name: 'Libro Poder Personal + Libro Los 10 Principios de la Lucidez',
    price: 660,
    requires: 'book'
  }
];

const getOrderItemUnitPrice = (item: OrderItem, productPriceMap: Map<string, number>) => {
  if (typeof item.unitPrice === 'number') return item.unitPrice;
  return productPriceMap.get(item.productId) ?? 0;
};

const getOrderTotal = (order: Order, productPriceMap: Map<string, number>) => {
  return order.items.reduce((sum, item) => {
    return sum + item.quantity * getOrderItemUnitPrice(item, productPriceMap);
  }, 0);
};

const toLocalDateInputValue = (timestamp = Date.now()) => {
  const offset = new Date(timestamp).getTimezoneOffset() * 60000;
  return new Date(timestamp - offset).toISOString().slice(0, 10);
};

const parseDateInputToTimestamp = (value?: string) => {
  if (!value) return Date.now();
  const parts = value.split('-').map(Number);
  if (parts.length !== 3 || parts.some(n => !Number.isFinite(n))) return Date.now();
  const [year, month, day] = parts;
  return new Date(year, month - 1, day, 12, 0, 0, 0).getTime();
};

const ProductThumb: React.FC<{ name: string; imageUrl?: string; className?: string }> = ({ name, imageUrl, className }) => {
  const [failed, setFailed] = useState(false);
  const showImage = Boolean(imageUrl) && !failed;
  return (
    <div className={`rounded-xl bg-slate-100 border border-slate-200 overflow-hidden flex items-center justify-center ${className || 'w-12 h-12'}`}>
      {showImage ? (
        <img
          src={imageUrl}
          alt={name}
          className="w-full h-full object-cover"
          onError={() => setFailed(true)}
        />
      ) : (
        <i className="fas fa-image text-slate-400 text-sm"></i>
      )}
    </div>
  );
};
// --- Components ---

const Layout: React.FC<{ children: React.ReactNode, user: User | null, onLogout: () => void }> = ({ children, user, onLogout }) => {
  const location = useLocation();

  const NavItem = ({ to, icon, label, exact = false }: { to: string, icon: string, label: string, exact?: boolean }) => {
    const isActive = exact ? location.pathname === to : location.pathname.startsWith(to);
    return (
      <Link 
        to={to} 
        className={`flex flex-col items-center justify-center w-full h-full space-y-1 transition-colors ${
          isActive ? 'text-indigo-600' : 'text-slate-500 hover:text-slate-800'
        }`}
      >
        <i className={`fas ${icon} text-lg`}></i>
        <span className="text-[10px] font-medium uppercase tracking-wider">{label}</span>
      </Link>
    );
  };

  if (!user) return <>{children}</>;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 pb-20">
      <header className="sticky top-0 z-40 w-full bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between shadow-sm">
        <div className="flex items-center space-x-2">
          <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center">
            <i className="fas fa-boxes-stacked text-white text-sm"></i>
          </div>
          <h1 className="font-bold text-lg text-slate-800 tracking-tight">InvExpert</h1>
        </div>
        <div className="flex items-center space-x-4">
          <div className="text-right hidden sm:block">
            <p className="text-xs font-bold text-slate-900">Tienda</p>
            <p className="text-[10px] text-indigo-400 uppercase tracking-tighter">Sesión Activa</p>
          </div>
          <Link to="/import" title="Importar Excel" className="p-2 text-slate-400 hover:text-emerald-600 transition-colors">
            <i className="fas fa-file-excel"></i>
          </Link>
          <button onClick={onLogout} className="p-2 text-slate-400 hover:text-red-500 transition-colors">
            <i className="fas fa-sign-out-alt"></i>
          </button>
        </div>
      </header>

      <main className="flex-1 p-4 max-w-lg mx-auto w-full">
        {children}
      </main>

      <nav className="fixed bottom-0 left-0 right-0 z-40 h-16 bg-white border-t border-slate-200 flex items-center justify-around px-2 shadow-lg">
        <NavItem to="/" icon="fa-chart-pie" label="Panel" exact />
        <NavItem to="/inventory" icon="fa-box" label="Stock" />
        <NavItem to="/orders" icon="fa-file-invoice" label="Órdenes" />
        <NavItem to="/scan" icon="fa-qrcode" label="Escanear" />
        <NavItem to="/logs" icon="fa-history" label="Logs" />
        <NavItem to="/reports" icon="fa-chart-line" label="Reporte" />
        <NavItem to="/amazon" icon="fa-boxes" label="Amazon" />
      </nav>
    </div>
  );
};

// --- Views ---

const LoginView: React.FC<{ onLogin: (user: User) => void }> = ({ onLogin }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    const { data, error: authError } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password
    });
    if (authError || !data.user) {
      setError('Correo o contraseña incorrectos.');
      setLoading(false);
      return;
    }
    onLogin({ id: data.user.id, name: data.user.email || 'Usuario' });
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-indigo-900 text-white">
      <div className="w-20 h-20 bg-white/20 backdrop-blur-md rounded-2xl flex items-center justify-center mb-6 animate-in zoom-in-50 duration-500">
        <i className="fas fa-boxes-stacked text-4xl text-white"></i>
      </div>
      <h1 className="text-3xl font-black mb-1 text-center tracking-tight">InvExpert</h1>
      <p className="text-indigo-200 mb-10 text-center max-w-xs font-medium text-sm">Acceso Privado - Inventario</p>
      
      <form onSubmit={handleSubmit} className="w-full max-w-xs space-y-4">
        <div className="space-y-1">
          <label className="text-[10px] font-bold text-indigo-200 uppercase ml-1 tracking-widest">Correo Electrónico</label>
          <div className="relative">
            <i className="fas fa-envelope absolute left-4 top-1/2 -translate-y-1/2 text-indigo-400"></i>
            <input 
              type="email" 
              required
              className="w-full pl-11 pr-4 py-4 bg-white/10 border border-white/20 rounded-2xl focus:bg-white focus:text-indigo-900 focus:outline-none transition-all placeholder:text-indigo-300/50"
              placeholder="correo@ejemplo.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-[10px] font-bold text-indigo-200 uppercase ml-1 tracking-widest">Contraseña</label>
          <div className="relative">
            <i className="fas fa-lock absolute left-4 top-1/2 -translate-y-1/2 text-indigo-400"></i>
            <input 
              type="password" 
              required
              className="w-full pl-11 pr-4 py-4 bg-white/10 border border-white/20 rounded-2xl focus:bg-white focus:text-indigo-900 focus:outline-none transition-all placeholder:text-indigo-300/50"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
        </div>

        {error && (
          <p className="text-rose-400 text-[10px] font-black text-center bg-rose-400/10 py-3 rounded-xl border border-rose-400/20 uppercase tracking-wider animate-in fade-in zoom-in-95 duration-200">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className={`w-full py-5 px-6 bg-white text-indigo-900 font-black rounded-2xl shadow-2xl transition-all active:scale-95 flex items-center justify-center space-x-3 ${loading ? 'opacity-70 cursor-not-allowed' : 'hover:bg-indigo-50'}`}
        >
          {loading ? (
            <i className="fas fa-circle-notch fa-spin"></i>
          ) : (
            <>
              <i className="fas fa-sign-in-alt"></i>
              <span>INGRESAR</span>
            </>
          )}
        </button>
      </form>
      
      <p className="mt-12 text-[9px] text-indigo-300/60 uppercase tracking-[0.2em] font-bold">Protección Interna InvExpert</p>
    </div>
  );
};

const Dashboard: React.FC<{ products: Product[], orders: Order[], logs: InventoryLog[]; rawMaterials: RawMaterial[] }> = ({ products, orders, logs, rawMaterials }) => {
  const lowStockItems = products.filter(p => !p.sku.startsWith('AMZ-') && p.stock <= p.minStock);
  const lowAmazonItems = products.filter(p => p.amazonEnabled && p.amazonStock <= AMAZON_LOW_STOCK);
  const rawMap = rawMaterials.reduce((acc, r) => {
    const key = `${r.size}-${r.color}`;
    const existing = acc.get(key);
    if (!existing || r.qty > existing.qty) {
      acc.set(key, r);
    }
    return acc;
  }, new Map<string, RawMaterial>());
  const rawAlertItems = RAW_SIZES.flatMap(size =>
    RAW_COLORS.map(color => {
      const key = `${size}-${color}`;
      const qty = Number(rawMap.get(key)?.qty ?? 0);
      return { id: key, size, color, qty };
    })
  );
  const lowRawItems = rawAlertItems.filter(r => r.qty <= RAW_LOW_STOCK);
  const pendingOrders = orders.filter(o => o.status === OrderStatus.PENDING);
  const pendingByAge = [...pendingOrders].sort((a, b) => a.createdAt - b.createdAt);
  const pendingNames = pendingByAge.map(o => o.recipientName).filter(Boolean);
  const completedToday = orders.filter(o => (o.status === OrderStatus.DELIVERED) && new Date(o.deliveredAt || o.createdAt).toDateString() === new Date().toDateString());
  const [showAllRawAlerts, setShowAllRawAlerts] = useState(false);
  const [showAllPendingNames, setShowAllPendingNames] = useState(false);

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="grid grid-cols-2 gap-4">
        <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100 flex flex-col items-center">
          <span className="text-3xl font-black text-indigo-600">{products.length}</span>
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Productos</span>
        </div>
        <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100 flex flex-col items-center">
          <span className="text-3xl font-black text-amber-500">{lowStockItems.length}</span>
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Bajo Stock</span>
        </div>
        <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100 flex flex-col items-center">
          <span className="text-3xl font-black text-blue-500">{pendingOrders.length}</span>
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Pendientes</span>
        </div>
        <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100 flex flex-col items-center">
          <span className="text-3xl font-black text-emerald-500">{completedToday.length}</span>
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Salidas Hoy</span>
        </div>
      </div>

      {pendingNames.length > 0 ? (
        <section className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <h2 className="font-bold text-slate-800">
              Pendientes: {pendingNames.length}
            </h2>
            {pendingNames.length > 3 ? (
              <button
                onClick={() => setShowAllPendingNames(prev => !prev)}
                className="text-xs text-indigo-600 font-bold"
              >
                {showAllPendingNames ? 'Ver menos' : 'Ver más'}
              </button>
            ) : null}
          </div>
          <p className="text-sm text-slate-700 font-medium">
            {(showAllPendingNames ? pendingNames : pendingNames.slice(0, 3)).join(', ')}
          </p>
        </section>
      ) : null}

      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-bold text-slate-800">Alertas Stock</h2>
          <Link to="/inventory" className="text-xs text-indigo-600 font-bold">Ver todo</Link>
        </div>
        {lowStockItems.length > 0 ? (
          <div className="space-y-2">
            {lowStockItems.slice(0, 3).map(p => (
              <div key={p.id} className="bg-red-50 p-3 rounded-xl border border-red-100 flex justify-between items-center">
                <span className="text-sm font-bold text-slate-900">{p.name}</span>
                <span className="text-xs font-black text-red-600">{p.stock} unid.</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-center py-8 text-xs text-slate-400 bg-white rounded-2xl border border-dashed border-slate-200">Sin alertas</p>
        )}
      </section>

      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-bold text-slate-800">Alertas Amazon</h2>
          <Link to="/amazon" className="text-xs text-indigo-600 font-bold">Ver todo</Link>
        </div>
        {lowAmazonItems.length > 0 ? (
          <div className="space-y-2">
            {lowAmazonItems.slice(0, 3).map(p => (
              <div key={p.id} className="bg-amber-50 p-3 rounded-xl border border-amber-100 flex justify-between items-center">
                <span className="text-sm font-bold text-slate-900">{p.name}</span>
                <span className="text-xs font-black text-amber-600">{p.amazonStock} unid.</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-center py-8 text-xs text-slate-400 bg-white rounded-2xl border border-dashed border-slate-200">Sin alertas</p>
        )}
      </section>

      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-bold text-slate-800">
            Alertas Materia Prima: {lowRawItems.length}
          </h2>
          {lowRawItems.length > 0 ? (
            <button
              onClick={() => setShowAllRawAlerts(prev => !prev)}
              className="text-xs text-indigo-600 font-bold"
            >
              {showAllRawAlerts ? 'Ver menos' : 'Ver todo'}
            </button>
          ) : null}
        </div>
        {lowRawItems.length > 0 ? (
          <div className="space-y-2">
            {(showAllRawAlerts ? lowRawItems : lowRawItems.slice(0, 3)).map(r => (
              <div key={r.id} className="bg-rose-50 p-3 rounded-xl border border-rose-100 flex justify-between items-center">
                <span className="text-sm font-bold text-slate-900">{r.size} · {r.color}</span>
                <span className="text-xs font-black text-rose-600">{r.qty} unid.</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-center py-8 text-xs text-slate-400 bg-white rounded-2xl border border-dashed border-slate-200">Sin alertas</p>
        )}
      </section>
    </div>
  );
};

const ProductFormModal: React.FC<{ isOpen: boolean, onClose: () => void, onSave: (p: Partial<Product>) => void }> = ({ isOpen, onClose, onSave }) => {
  const [formData, setFormData] = useState({ sku: '', name: '', imageUrl: '', category: CATEGORIES[0], stock: 0, minStock: 5, price: 0 });
  const [bundleId, setBundleId] = useState(BUNDLES[0]?.id ?? '');
  const activeBundle = BUNDLES.find(bundle => bundle.id === bundleId);

  useEffect(() => {
    if (formData.category !== 'Bundle' || !activeBundle) return;
    setFormData(prev => ({
      ...prev,
      sku: activeBundle.id,
      name: activeBundle.name,
      price: activeBundle.price
    }));
  }, [formData.category, activeBundle]);
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
      <div className="bg-white w-full max-w-sm rounded-3xl shadow-2xl p-6 space-y-4">
        <h3 className="text-lg font-black text-slate-800">Nuevo Producto</h3>
        <div className="space-y-3">
          <select
            className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl"
            value={formData.category}
            onChange={e => setFormData({ ...formData, category: e.target.value })}
          >
            {CATEGORIES.map(category => (
              <option key={category} value={category}>{category}</option>
            ))}
          </select>
          {formData.category === 'Bundle' ? (
            <select
              className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl"
              value={bundleId}
              onChange={e => setBundleId(e.target.value)}
            >
              {BUNDLES.map(bundle => (
                <option key={bundle.id} value={bundle.id}>
                  {bundle.name} - ${bundle.price}
                </option>
              ))}
            </select>
          ) : null}
          <input placeholder="SKU (ej: TAZ-123)" className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl" value={formData.sku} onChange={e => setFormData({...formData, sku: e.target.value})} />
          <input placeholder="Nombre del Artículo" className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} />
          <input
            placeholder="URL de imagen (opcional)"
            className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl"
            value={formData.imageUrl}
            onChange={e => setFormData({...formData, imageUrl: e.target.value})}
          />
          <div className="flex space-x-2">
            <div className="w-1/2">
              <label className="text-[10px] font-bold text-slate-400 uppercase ml-1">Stock</label>
              <input type="number" className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl" onChange={e => setFormData({...formData, stock: parseInt(e.target.value) || 0})} />
            </div>
            <div className="w-1/2">
              <label className="text-[10px] font-bold text-slate-400 uppercase ml-1">Precio</label>
              <input
                type="number"
                className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl"
                value={formData.price}
                onChange={e => setFormData({...formData, price: parseFloat(e.target.value) || 0})}
                readOnly={formData.category === 'Bundle'}
              />
            </div>
          </div>
        </div>
        <div className="flex space-x-2 pt-2">
          <button onClick={onClose} className="flex-1 py-3 font-bold text-slate-400">Cancelar</button>
          <button onClick={() => { if(formData.name && formData.sku) { onSave(formData); onClose(); } else alert("Faltan datos"); }} className="flex-1 py-3 bg-indigo-600 text-white rounded-xl font-bold">Guardar</button>
        </div>
      </div>
    </div>
  );
};

const InventoryListView: React.FC<{ 
  products: Product[], 
  rawMaterials: RawMaterial[],
  onAddStock: (pid: string, qty: number) => void, 
  onRemoveStock: (pid: string, qty: number) => void,
  onUpdateProductImage: (pid: string, imageUrl: string) => void,
  onDeleteProduct: (pid: string) => void,
  onAddProduct: (p: Partial<Product>) => void,
  onAddRawStock: (size: string, color: string, qty: number) => void,
  onRemoveRawStock: (size: string, color: string, qty: number) => void,
  onConvertRaw: (design: string, size: string, color: string, qty: number) => void
}> = ({ products, rawMaterials, onAddStock, onRemoveStock, onUpdateProductImage, onDeleteProduct, onAddProduct, onAddRawStock, onRemoveRawStock, onConvertRaw }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [rawSize, setRawSize] = useState(RAW_SIZES[0]);
  const [rawColor, setRawColor] = useState(RAW_COLORS[0]);
  const [rawQty, setRawQty] = useState(1);
  const [convertDesign, setConvertDesign] = useState(AMAZON_DESIGNS[0]);
  const [convertSize, setConvertSize] = useState(RAW_SIZES[0]);
  const [convertColor, setConvertColor] = useState(RAW_COLORS[0]);
  const [convertQty, setConvertQty] = useState(1);
  const filtered = products.filter(p => p.name.toLowerCase().includes(searchTerm.toLowerCase()) || p.sku.toLowerCase().includes(searchTerm.toLowerCase()));
  const rawMap: Map<string, RawMaterial> = rawMaterials.reduce((acc, r) => {
    const key = `${r.size}-${r.color}`;
    const existing = acc.get(key);
    if (!existing || r.qty > existing.qty) {
      acc.set(key, r);
    }
    return acc;
  }, new Map<string, RawMaterial>());

  return (
    <div className="space-y-4">
      <ProductFormModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} onSave={onAddProduct} />
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-black text-slate-800">Stock Físico</h2>
        <button onClick={() => setIsModalOpen(true)} className="bg-indigo-600 text-white p-2 rounded-xl shadow-lg flex items-center space-x-2 px-4">
          <i className="fas fa-plus text-xs"></i>
          <span className="text-xs font-bold">Nuevo</span>
        </button>
      </div>
      <div className="relative">
        <i className="fas fa-search absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"></i>
        <input 
          type="text" 
          placeholder="Buscar..." 
          className="w-full pl-12 pr-4 py-3 bg-white border border-slate-200 rounded-2xl shadow-sm focus:ring-2 focus:ring-indigo-500"
          value={searchTerm}
          onChange={e => setSearchTerm(e.target.value)}
        />
      </div>
      <div className="space-y-3 pb-4">
        {filtered.map(p => (
          <div key={p.id} className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100 flex justify-between items-center gap-3">
            <ProductThumb name={p.name} imageUrl={p.imageUrl} className="w-14 h-14 shrink-0" />
            <div className="flex-1 min-w-0">
              <span className="text-[10px] font-mono bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded uppercase">{p.sku}</span>
              <h3 className="text-sm font-bold text-slate-800 mt-1 line-clamp-2">{p.name}</h3>
              <p className="text-xs text-indigo-500 font-bold">${p.price}</p>
            </div>
            <div className="text-right">
              <span className={`text-lg font-black ${p.stock <= p.minStock ? 'text-red-500' : 'text-slate-800'}`}>{p.stock}</span>
              <div className="mt-2 flex space-x-1">
                <button
                  onClick={() => {
                    const q = prompt(`Restar stock a ${p.name}:`);
                    if (q) onRemoveStock(p.id, parseInt(q));
                  }}
                  className="p-2 bg-rose-50 text-rose-600 rounded-lg"
                  title="Restar stock"
                >
                  <i className="fas fa-minus text-xs"></i>
                </button>
                <button onClick={() => {const q = prompt(`Añadir stock a ${p.name}:`); if(q) onAddStock(p.id, parseInt(q));}} className="p-2 bg-emerald-50 text-emerald-600 rounded-lg"><i className="fas fa-plus text-xs"></i></button>
                <button
                  onClick={() => {
                    const q = prompt(`URL de imagen para ${p.name} (deja vacío para quitarla):`, p.imageUrl || '');
                    if (q === null) return;
                    onUpdateProductImage(p.id, q);
                  }}
                  className="p-2 bg-indigo-50 text-indigo-600 rounded-lg"
                  title="Editar imagen"
                >
                  <i className="fas fa-image text-xs"></i>
                </button>
                <button onClick={() => confirm(`¿Borrar ${p.name}?`) && onDeleteProduct(p.id)} className="p-2 bg-rose-50 text-rose-600 rounded-lg"><i className="fas fa-trash-alt text-xs"></i></button>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm space-y-4">
        <h3 className="text-lg font-black text-slate-800">Materia Prima</h3>

        <div className="grid grid-cols-2 gap-3">
          {RAW_SIZES.flatMap(size =>
            RAW_COLORS.map(color => {
              const key = `${size}-${color}`;
              const qty = rawMap.get(key)?.qty ?? 0;
              return (
                <div key={key} className="bg-slate-50 rounded-xl p-3 border border-slate-100">
                  <p className="text-xs font-bold text-slate-500 uppercase">{size} · {color}</p>
                  <p className="text-lg font-black text-slate-800">{qty}</p>
                </div>
              );
            })
          )}
        </div>

        <div className="pt-2 border-t border-slate-100 space-y-3">
          <label className="text-[10px] font-bold text-slate-400 uppercase ml-1">Agregar stock MP</label>
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_120px] gap-2">
            <select
              className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl outline-none"
              value={rawSize}
              onChange={e => setRawSize(e.target.value)}
            >
              {RAW_SIZES.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
            <select
              className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl outline-none"
              value={rawColor}
              onChange={e => setRawColor(e.target.value)}
            >
              {RAW_COLORS.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
            <input
              type="number"
              min="1"
              className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl outline-none"
              value={rawQty}
              onChange={e => setRawQty(parseInt(e.target.value) || 1)}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              onClick={() => onAddRawStock(rawSize, rawColor, rawQty)}
              className="w-full px-4 py-3 bg-emerald-600 text-white rounded-xl font-bold"
            >
              Agregar
            </button>
            <button
              onClick={() => onRemoveRawStock(rawSize, rawColor, rawQty)}
              className="w-full px-4 py-3 bg-rose-600 text-white rounded-xl font-bold"
            >
              Quitar
            </button>
          </div>
        </div>

        <div className="pt-2 border-t border-slate-100 space-y-3">
          <label className="text-[10px] font-bold text-slate-400 uppercase ml-1">Convertir a producto</label>
          <select
            className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl outline-none"
            value={convertDesign}
            onChange={e => setConvertDesign(e.target.value)}
          >
            {AMAZON_DESIGNS.map(d => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
          <div className="flex flex-col sm:flex-row gap-2">
            <select
              className="flex-1 px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl outline-none"
              value={convertSize}
              onChange={e => setConvertSize(e.target.value)}
            >
              {RAW_SIZES.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
            <select
              className="flex-1 px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl outline-none"
              value={convertColor}
              onChange={e => setConvertColor(e.target.value)}
            >
              {RAW_COLORS.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
            <input
              type="number"
              min="1"
              className="w-24 px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl outline-none"
              value={convertQty}
              onChange={e => setConvertQty(parseInt(e.target.value) || 1)}
            />
            <button
              onClick={() => onConvertRaw(convertDesign, convertSize, convertColor, convertQty)}
              className="px-4 py-3 bg-indigo-600 text-white rounded-xl font-bold"
            >
              Convertir
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

const CreateOrderView: React.FC<{ products: Product[], onCreate: (recipient: string, items: OrderItem[], type: OrderType, extra: any) => void }> = ({ products, onCreate }) => {
  const [recipient, setRecipient] = useState('');
  const [cart, setCart] = useState<OrderItem[]>([]);
  const [selectedProduct, setSelectedProduct] = useState('');
  const [productSearch, setProductSearch] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [orderType, setOrderType] = useState<OrderType>('PICKUP');
  const [shippingProvider, setShippingProvider] = useState('');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [sellerName, setSellerName] = useState('');
  const [authorizedBy, setAuthorizedBy] = useState('');
  const [transactionDate, setTransactionDate] = useState(toLocalDateInputValue());
  const [bundleId, setBundleId] = useState(BUNDLES[0]?.id ?? '');
  const [bundleShirtId, setBundleShirtId] = useState('');
  const [bundleMugId, setBundleMugId] = useState('');
  const navigate = useNavigate();
  const bundle = BUNDLES.find(b => b.id === bundleId);
  const shirts = products.filter(p => p.sku.startsWith('AMZ-'));
  const mugs = products.filter(p => p.sku.startsWith('TAZ-') || p.name.toLowerCase().includes('taza'));
  const normalizeText = (value: string) => value.toLowerCase().trim();
  const powerBook =
    products.find(p => normalizeText(p.sku) === 'lib-001') ??
    products.find(
      p =>
        normalizeText(p.name).includes('poder personal') &&
        normalizeText(p.category).includes('libro')
    );
  const lucidezBook =
    products.find(p => normalizeText(p.sku) === 'lib-002') ??
    products.find(p => normalizeText(p.name).includes('lucidez'));

  const upsertCartItem = (nextItem: OrderItem) => {
    const nextLineId = nextItem.lineId || nextItem.productId;
    setCart(prev => {
      const existing = prev.find(item => (item.lineId || item.productId) === nextLineId);
      if (existing) {
        return prev.map(item =>
          (item.lineId || item.productId) === nextLineId ? { ...item, quantity: item.quantity + nextItem.quantity } : item
        );
      }
      return [...prev, { ...nextItem, lineId: nextLineId }];
    });
  };

  const addProductToCart = (product: Product, qty: number, unitPrice = product.price) => {
    upsertCartItem({
      lineId: `PRODUCT-${product.id}`,
      productId: product.id,
      name: product.name,
      quantity: qty,
      unitPrice,
      affectsStock: true
    });
  };

  const addBundleChargeToCart = (selectedBundle: { id: string; name: string; price: number }) => {
    upsertCartItem({
      lineId: `BUNDLE-${selectedBundle.id}`,
      productId: `BUNDLE-${selectedBundle.id}`,
      name: `Bundle: ${selectedBundle.name}`,
      quantity: 1,
      unitPrice: selectedBundle.price,
      affectsStock: false,
      isBundleCharge: true,
      bundleId: selectedBundle.id,
      bundleName: selectedBundle.name
    });
  };

  const addBundleComponentToCart = (product: Product, selectedBundle: { id: string }, qty: number) => {
    upsertCartItem({
      lineId: `BUNDLECOMP-${selectedBundle.id}-${product.id}`,
      productId: product.id,
      name: product.name,
      quantity: qty,
      unitPrice: 0,
      affectsStock: true,
      bundleId: selectedBundle.id
    });
  };

  const removeCartItem = (target: OrderItem) => {
    if (target.isBundleCharge && target.bundleId) {
      setCart(prev => prev.filter(item => item.bundleId !== target.bundleId));
      return;
    }
    const targetLineId = target.lineId || target.productId;
    setCart(prev => prev.filter(item => (item.lineId || item.productId) !== targetLineId));
  };

  const visibleCartItems = cart.filter(item => !(item.bundleId && !item.isBundleCharge));
  const filteredProductOptions = products.filter(p =>
    p.name.toLowerCase().includes(productSearch.toLowerCase()) ||
    p.sku.toLowerCase().includes(productSearch.toLowerCase())
  );

  const handleAddBundle = () => {
    if (!bundle) {
      alert('No se encontró el bundle seleccionado.');
      return;
    }

    if (!powerBook) {
      alert('No se encontró el libro base (Poder Personal). Verifica SKU/nombre en inventario.');
      return;
    }

    if (bundle.requires === 'shirt') {
      const shirt = products.find(p => String(p.id) === String(bundleShirtId));
      if (!shirt) {
        alert('Selecciona una playera válida para el bundle.');
        return;
      }
      addBundleComponentToCart(powerBook, bundle, 1);
      addBundleComponentToCart(shirt, bundle, 1);
      addBundleChargeToCart(bundle);
      return;
    }

    if (bundle.requires === 'mug') {
      const mug = products.find(p => String(p.id) === String(bundleMugId));
      if (!mug) {
        alert('Selecciona una taza válida para el bundle.');
        return;
      }
      addBundleComponentToCart(powerBook, bundle, 1);
      addBundleComponentToCart(mug, bundle, 1);
      addBundleChargeToCart(bundle);
      return;
    }

    if (bundle.requires === 'book') {
      if (!lucidezBook) {
        alert('No se encontró el libro de lucidez.');
        return;
      }
      addBundleComponentToCart(powerBook, bundle, 1);
      addBundleComponentToCart(lucidezBook, bundle, 1);
      addBundleChargeToCart(bundle);
    }
  };

  const handleCreate = () => {
    if (!recipient || cart.length === 0) return alert("Faltan datos obligatorios (Cliente y Productos)");
    if (orderType === 'GIFT' && !authorizedBy) return alert("Debes indicar quién autoriza el regalo");
    
    onCreate(recipient, cart, orderType, { 
      shippingProvider, 
      trackingNumber, 
      sellerName,
      authorizedBy,
      transactionDate
    });
    navigate('/orders');
  };

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-black text-slate-800">Salida de Mercancía</h2>
      
      <div className="bg-white p-1 rounded-2xl border border-slate-200 flex shadow-sm overflow-x-auto no-scrollbar">
        {(['PICKUP', 'SHIPPING', 'DIRECT_SALE', 'GIFT'] as OrderType[]).map(t => (
          <button 
            key={t}
            onClick={() => setOrderType(t)}
            className={`flex-1 min-w-[80px] py-3 text-[10px] font-bold rounded-xl transition-all whitespace-nowrap ${orderType === t ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-500 hover:bg-slate-50'}`}
          >
            {t === 'PICKUP' ? 'RECOGER' : t === 'SHIPPING' ? 'ENVÍO' : t === 'DIRECT_SALE' ? 'VENTA' : 'REGALO'}
          </button>
        ))}
      </div>

      <div className="bg-white p-4 rounded-2xl border border-slate-100 space-y-4 shadow-sm">
        <div className="space-y-1">
          <label className="text-[10px] font-bold text-slate-400 uppercase ml-1">FECHA DE MOVIMIENTO</label>
          <input
            type="date"
            className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl outline-none"
            value={transactionDate}
            onChange={e => setTransactionDate(e.target.value)}
          />
        </div>
        <div className="space-y-1">
          <label className="text-[10px] font-bold text-slate-400 uppercase ml-1">
            {orderType === 'GIFT' ? 'A QUIÉN SE LE OBSEQUIÓ' : 'CLIENTE / DESTINATARIO'}
          </label>
          <input placeholder="Nombre completo" className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none" value={recipient} onChange={e => setRecipient(e.target.value)} />
        </div>

        {orderType === 'GIFT' && (
          <div className="space-y-1 animate-in slide-in-from-top-2 duration-300">
            <label className="text-[10px] font-bold text-indigo-600 uppercase ml-1">AUTORIZADO POR</label>
            <input placeholder="Nombre de quien autoriza" className="w-full px-4 py-3 bg-indigo-50 border border-indigo-100 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none font-bold" value={authorizedBy} onChange={e => setAuthorizedBy(e.target.value)} />
          </div>
        )}

        {orderType === 'SHIPPING' && (
          <div className="space-y-2 animate-in slide-in-from-top-2 duration-300">
            <input placeholder="Paquetería (ej: DHL, FedEx)" className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl" value={shippingProvider} onChange={e => setShippingProvider(e.target.value)} />
            <input placeholder="Número de Guía" className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl" value={trackingNumber} onChange={e => setTrackingNumber(e.target.value)} />
          </div>
        )}
        
        {orderType === 'DIRECT_SALE' && (
          <div className="space-y-1 animate-in slide-in-from-top-2 duration-300">
            <label className="text-[10px] font-bold text-slate-400 uppercase ml-1">VENDEDOR</label>
            <input placeholder="Nombre del vendedor" className="w-full px-4 py-3 bg-indigo-50 border border-indigo-100 rounded-xl font-bold" value={sellerName} onChange={e => setSellerName(e.target.value)} />
          </div>
        )}
      </div>

      <div className="bg-white p-4 rounded-2xl border border-slate-100 space-y-3 shadow-sm">
        <label className="text-[10px] font-bold text-slate-400 uppercase ml-1">AÑADIR PRODUCTOS</label>
        <input
          type="text"
          placeholder="Buscar producto..."
          className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl outline-none"
          value={productSearch}
          onChange={e => setProductSearch(e.target.value)}
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
          {filteredProductOptions.map(p => (
            <button
              key={p.id}
              type="button"
              onClick={() => setSelectedProduct(p.id)}
              className={`text-left p-2 border rounded-xl transition ${
                selectedProduct === p.id ? 'border-indigo-500 bg-indigo-50' : 'border-slate-100 bg-white hover:border-indigo-200'
              }`}
            >
              <div className="flex items-center gap-2">
                <ProductThumb name={p.name} imageUrl={p.imageUrl} className="w-12 h-12 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-800 truncate">{p.name}</p>
                  <p className="text-[10px] text-slate-400">{p.sku}</p>
                  <p className="text-[10px] font-bold text-indigo-600">Disp: {p.stock}</p>
                </div>
              </div>
            </button>
          ))}
          {filteredProductOptions.length === 0 && (
            <p className="text-xs text-slate-400 px-1">No hay productos para esa búsqueda.</p>
          )}
        </div>
        <div className="flex space-x-2">
          <div className="w-24">
             <input type="number" min="1" className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl outline-none" value={quantity} onChange={e => setQuantity(parseInt(e.target.value) || 1)} />
          </div>
          <button onClick={() => {
            const p = products.find(prod => prod.id === selectedProduct);
            if(p) { 
              addProductToCart(p, quantity);
              setSelectedProduct(''); 
              setQuantity(1);
            }
          }} className="flex-1 bg-slate-800 text-white rounded-xl font-bold transition-transform active:scale-95">Añadir</button>
        </div>
      </div>

      <div className="bg-white p-4 rounded-2xl border border-slate-100 space-y-3 shadow-sm">
        <label className="text-[10px] font-bold text-slate-400 uppercase ml-1">AGREGAR BUNDLE</label>
        <select
          className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl outline-none"
          value={bundleId}
          onChange={e => setBundleId(e.target.value)}
        >
          {BUNDLES.map(b => (
            <option key={b.id} value={b.id}>{b.name}</option>
          ))}
        </select>
        <p className="text-xs text-slate-500 font-medium">Precio: ${bundle?.price ?? 0}</p>
        {bundle?.requires === 'shirt' ? (
          <select
            className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl outline-none"
            value={bundleShirtId}
            onChange={e => setBundleShirtId(e.target.value)}
          >
            <option value="">Selecciona playera</option>
            {shirts.map(s => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        ) : null}
        {bundle?.requires === 'mug' ? (
          <select
            className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl outline-none"
            value={bundleMugId}
            onChange={e => setBundleMugId(e.target.value)}
          >
            <option value="">Selecciona taza</option>
            {mugs.map(m => (
              <option key={m.id} value={m.id}>{m.name}</option>
            ))}
          </select>
        ) : null}
        <button onClick={handleAddBundle} className="w-full py-3 bg-indigo-600 text-white rounded-xl font-bold">
          Agregar bundle
        </button>
      </div>

      <div className="space-y-2">
        {visibleCartItems.length > 0 && <label className="text-[10px] font-bold text-slate-400 uppercase ml-1">LISTA DE SALIDA</label>}
        {visibleCartItems.map(item => (
          <div key={item.lineId || item.productId} className="bg-white p-3 rounded-xl border border-slate-200 flex justify-between items-center animate-in fade-in slide-in-from-left-2">
            <div>
              <p className="text-sm font-bold text-slate-800">{item.name}</p>
              <p className="text-xs text-indigo-600 font-medium">Cantidad: {item.quantity}</p>
            </div>
            <button onClick={() => removeCartItem(item)} className="text-rose-400 p-2 hover:bg-rose-50 rounded-lg"><i className="fas fa-trash-alt"></i></button>
          </div>
        ))}
      </div>

      <button onClick={handleCreate} className="w-full py-5 bg-indigo-600 text-white rounded-2xl font-black shadow-xl transition-all active:scale-95 hover:bg-indigo-700">
        {orderType === 'GIFT' ? 'REGISTRAR OBSEQUIO' : 'GENERAR MOVIMIENTO'}
      </button>
    </div>
  );
};

const OrdersListView: React.FC<{ orders: Order[], products: Product[] }> = ({ orders, products }) => {
  const navigate = useNavigate();
  const productPriceMap = new Map<string, number>(products.map(p => [p.id, p.price]));
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-black text-slate-800">Órdenes de Salida</h2>
        <button onClick={() => navigate('/orders/new')} className="bg-indigo-600 text-white p-2 rounded-xl shadow-lg px-4 flex items-center space-x-2">
          <i className="fas fa-plus text-xs"></i>
          <span className="text-xs font-bold uppercase">Nueva</span>
        </button>
      </div>
      <div className="space-y-3">
        {orders.length === 0 ? (
          <div className="text-center py-20 bg-white rounded-3xl border border-dashed border-slate-200">
            <i className="fas fa-file-invoice text-4xl text-slate-200 mb-3"></i>
            <p className="text-slate-400 text-sm">No hay órdenes registradas</p>
          </div>
        ) : (
          orders.map(o => (
            <Link key={o.id} to={`/orders/${o.id}`} className="block bg-white p-4 rounded-2xl shadow-sm border border-slate-100 hover:border-indigo-200 transition-colors">
              <div className="flex justify-between items-start mb-2">
                <span className="text-[10px] font-mono text-slate-400 bg-slate-50 px-1.5 py-0.5 rounded">#{o.id.slice(0,6)}</span>
                <div className="flex space-x-2">
                   {o.type === 'GIFT' && <span className="text-[10px] font-black px-2 py-0.5 rounded uppercase bg-purple-100 text-purple-700">Regalo</span>}
                   <span className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                    o.status === OrderStatus.PENDING
                      ? 'bg-amber-100 text-amber-700'
                      : o.status === OrderStatus.RETURNED
                        ? 'bg-rose-100 text-rose-700'
                        : 'bg-emerald-100 text-emerald-700'
                  }`}>
                    {o.status === OrderStatus.PENDING ? 'Pendiente' : o.status === OrderStatus.RETURNED ? 'Devuelta' : 'Entregado'}
                  </span>
                </div>
              </div>
              <h3 className="font-bold text-slate-800 line-clamp-1">{o.recipientName}</h3>
              <p className="text-sm font-black text-emerald-600 mt-1">
                Total: ${getOrderTotal(o, productPriceMap).toFixed(2)}
              </p>
              <div className="flex justify-between items-center mt-2">
                <p className="text-[10px] text-slate-400 font-medium uppercase">{new Date(o.createdAt).toLocaleDateString()}</p>
                <p className="text-[10px] font-bold text-indigo-600 uppercase">
                  {o.items.length} {o.items.length === 1 ? 'ítem' : 'ítems'}
                </p>
              </div>
            </Link>
          ))
        )}
      </div>
    </div>
  );
};

const OrderDetailView: React.FC<{ order: Order, products: Product[], onComplete: (signature: string) => void, onReturn: (orderId: string) => Promise<boolean>, onDelete: (orderId: string) => Promise<boolean> }> = ({ order, products, onComplete, onReturn, onDelete }) => {
  const [showFulfillment, setShowFulfillment] = useState(false);
  const qrPrintRef = React.useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const productPriceMap = new Map<string, number>(products.map(p => [p.id, p.price]));
  const orderTotal = getOrderTotal(order, productPriceMap);
  if (!order) return null;

  const handleDelete = async () => {
    const ok = await onDelete(order.id);
    if (ok) {
      navigate('/orders');
    }
  };

  const handleReturn = async () => {
    const ok = await onReturn(order.id);
    if (ok) {
      navigate('/orders');
    }
  };

  const handlePrintQr = () => {
    const qrImage = qrPrintRef.current?.querySelector('img');
    if (!qrImage?.src) {
      alert('QR no disponible para imprimir');
      return;
    }
    const printWindow = window.open('', '_blank', 'width=480,height=640');
    if (!printWindow) {
      alert('Permite ventanas emergentes para imprimir');
      return;
    }
    const escapedName = order.recipientName.replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const escapedTotal = orderTotal.toFixed(2);
    printWindow.document.write(`
      <!doctype html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>QR ${escapedName}</title>
          <style>
            body { font-family: Arial, sans-serif; margin: 24px; text-align: center; }
            img { width: 220px; height: 220px; }
            .name { margin-top: 12px; font-size: 18px; font-weight: 700; }
            .total { margin-top: 8px; font-size: 16px; font-weight: 700; color: #065f46; }
          </style>
        </head>
        <body>
          <img src="${qrImage.src}" alt="QR" />
          <div class="name">${escapedName}</div>
          <div class="total">Total: $${escapedTotal}</div>
        </body>
      </html>
    `);
    printWindow.document.close();
    const image = printWindow.document.images[0];
    image.onload = () => {
      printWindow.focus();
      printWindow.print();
      printWindow.close();
    };
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div className="flex items-center space-x-2">
        <button onClick={() => navigate('/orders')} className="text-slate-400 p-2 hover:bg-slate-100 rounded-full transition-colors"><i className="fas fa-arrow-left"></i></button>
        <h2 className="text-xl font-black text-slate-800">Detalle de Salida</h2>
      </div>

      {order.type === 'PICKUP' && order.status === OrderStatus.PENDING && (
        <div ref={qrPrintRef} className="bg-white p-6 rounded-3xl shadow-lg text-center border border-slate-100">
          <QRGenerator value={order.id} />
          <p className="mt-3 text-base font-semibold text-slate-800">{order.recipientName}</p>
          <p className="text-[10px] font-bold text-slate-400 mt-2 uppercase tracking-widest">CÓDIGO DE RECOLECCIÓN</p>
          <button
            onClick={handlePrintQr}
            className="mt-4 w-full py-2 text-sm font-bold text-indigo-700 bg-indigo-50 rounded-xl border border-indigo-100 hover:bg-indigo-100"
          >
            Imprimir QR
          </button>
        </div>
      )}

      <div className="bg-white p-6 rounded-2xl shadow-sm space-y-4 border border-slate-100">
        <div className="flex justify-between items-start">
           <div>
            <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">
              {order.type === 'GIFT' ? 'Beneficiario' : 'Cliente'}
            </p>
            <p className="text-lg font-bold text-slate-900 leading-tight">{order.recipientName}</p>
          </div>
          <div className="text-right">
            <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Tipo</p>
            <span className={`text-[10px] font-black px-2 py-1 rounded uppercase ${order.type === 'GIFT' ? 'bg-purple-100 text-purple-700' : 'bg-slate-100 text-slate-600'}`}>
              {order.type === 'PICKUP' ? 'Recolección' : order.type === 'SHIPPING' ? 'Envío' : order.type === 'DIRECT_SALE' ? 'Venta' : 'Regalo'}
            </span>
          </div>
        </div>

        {order.type === 'GIFT' && order.authorizedBy && (
          <div className="bg-indigo-50 p-3 rounded-xl border border-indigo-100">
            <p className="text-[10px] font-bold text-indigo-400 uppercase">Autorizado por</p>
            <p className="text-sm font-bold text-indigo-900">{order.authorizedBy}</p>
          </div>
        )}

        {order.shippingProvider && (
           <div className="grid grid-cols-2 gap-4 pt-2">
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase">Paquetería</p>
                <p className="text-xs font-bold text-slate-700">{order.shippingProvider}</p>
              </div>
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase">Guía</p>
                <p className="text-xs font-bold text-slate-700">{order.trackingNumber}</p>
              </div>
           </div>
        )}

        <div className="pt-4 border-t border-slate-50">
          <p className="text-[10px] font-bold text-slate-400 mb-3 uppercase tracking-wider">Resumen de Orden</p>
          <div className="mb-3 bg-emerald-50 border border-emerald-100 rounded-xl p-3">
            <p className="text-[10px] font-bold text-emerald-700 uppercase">Total de la orden</p>
            <p className="text-lg font-black text-emerald-800">${orderTotal.toFixed(2)}</p>
          </div>
          <div className="bg-slate-50 rounded-xl p-3 flex justify-between items-center">
            <p className="text-[11px] font-bold text-slate-500 uppercase">Ítems</p>
            <p className="text-sm font-black text-slate-800">
              {order.items.reduce((sum, item) => sum + item.quantity, 0)}
            </p>
          </div>
        </div>
      </div>

      {order.status === OrderStatus.PENDING && (
        <div className="space-y-4">
          {!showFulfillment ? (
            <button onClick={() => setShowFulfillment(true)} className="w-full py-4 bg-emerald-600 text-white rounded-2xl font-black shadow-xl animate-in fade-in duration-300">FIRMAR ENTREGA</button>
          ) : (
            <div className="bg-white p-6 rounded-3xl shadow-xl space-y-4 border border-emerald-100 animate-in zoom-in-95 duration-300">
              <h3 className="font-black text-center text-slate-800">Confirmación de Recibido</h3>
              <p className="text-xs text-center text-slate-400 px-4">Por favor, firme en el recuadro para confirmar la entrega física.</p>
              <SignaturePad onSave={onComplete} />
              <button onClick={() => setShowFulfillment(false)} className="w-full text-slate-400 text-xs py-2 font-bold uppercase tracking-widest">Cancelar proceso</button>
            </div>
          )}
        </div>
      )}

      {order.status !== OrderStatus.PENDING && (
        <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm space-y-4">
          <div className={`flex items-center space-x-3 ${order.status === OrderStatus.RETURNED ? 'text-rose-600' : 'text-emerald-600'}`}>
            <div className={`w-10 h-10 rounded-full flex items-center justify-center ${order.status === OrderStatus.RETURNED ? 'bg-rose-100' : 'bg-emerald-100'}`}>
              <i className={`fas ${order.status === OrderStatus.RETURNED ? 'fa-rotate-left' : 'fa-check'}`}></i>
            </div>
            <div>
              <p className="font-black uppercase text-sm tracking-tight">
                {order.status === OrderStatus.RETURNED ? 'Movimiento Devuelto' : 'Movimiento Completado'}
              </p>
              <p className="text-[10px] text-slate-400 font-medium">{order.deliveredAt ? new Date(order.deliveredAt).toLocaleString() : '-'}</p>
            </div>
          </div>
          {order.signature && order.status !== OrderStatus.RETURNED && (
            <div className="pt-4 border-t border-slate-50">
              <p className="text-[10px] font-bold text-slate-400 uppercase mb-2">Firma Digital</p>
              <img src={order.signature} alt="Firma" className="max-h-32 mx-auto bg-slate-50 rounded-xl" />
            </div>
          )}
        </div>
      )}

      {order.status === OrderStatus.DELIVERED && (
        <button
          onClick={handleReturn}
          className="w-full py-3 text-amber-700 font-bold rounded-2xl border border-amber-200 bg-amber-50 hover:bg-amber-100 transition"
        >
          Registrar devolución
        </button>
      )}

      <button
        onClick={handleDelete}
        className="w-full py-3 text-rose-600 font-bold rounded-2xl border border-rose-200 bg-rose-50 hover:bg-rose-100 transition"
      >
        Eliminar orden
      </button>
    </div>
  );
};

const LogsView: React.FC<{ logs: InventoryLog[] }> = ({ logs }) => (
  <div className="space-y-6">
    <h2 className="text-xl font-black text-slate-800">Historial de Movimientos</h2>
    <div className="space-y-3">
      {logs.length === 0 ? (
        <div className="text-center py-20 bg-white rounded-3xl border border-dashed border-slate-200">
           <p className="text-slate-400 text-sm italic">Sin historial de entradas o salidas</p>
        </div>
      ) : (
        logs.map(log => (
          <div key={log.id} className="bg-white p-4 rounded-2xl border border-slate-100 flex justify-between items-center shadow-sm">
            <div className="flex items-center space-x-3">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs ${log.type === LogType.ENTRY ? 'bg-emerald-100 text-emerald-600' : 'bg-rose-100 text-rose-600'}`}>
                <i className={`fas ${log.type === LogType.ENTRY ? 'fa-arrow-down' : 'fa-arrow-up'}`}></i>
              </div>
              <div>
                <p className="text-sm font-bold text-slate-800 line-clamp-1">{log.productName}</p>
                <p className="text-[10px] text-slate-400 font-medium">{new Date(log.timestamp).toLocaleString()}</p>
              </div>
            </div>
            <div className="text-right">
              <span className={`text-sm font-black ${log.type === LogType.ENTRY ? 'text-emerald-500' : 'text-rose-500'}`}>
                {log.type === LogType.ENTRY ? '+' : '-'}{log.quantity}
              </span>
              <p className="text-[9px] text-slate-300 font-bold uppercase">{log.userName}</p>
            </div>
          </div>
        ))
      )}
    </div>
  </div>
);

const getMonthKey = (timestamp: number) => {
  const date = new Date(timestamp);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
};

type ReportRow = { id: string; name: string; units: number; sales: number };

const ReportsView: React.FC<{ logs: InventoryLog[], products: Product[], orders: Order[] }> = ({ logs, products, orders }) => {
  const productPriceMap = new Map<string, number>(products.map(p => [p.id, p.price]));
  const orderKeys = orders.map(o => getMonthKey(o.createdAt));
  const amazonSaleLogs = logs.filter(l => l.type === LogType.AMAZON_SALE);
  const monthKeys = Array.from(new Set([...orderKeys, ...amazonSaleLogs.map(l => getMonthKey(l.timestamp))])).sort().reverse();
  const availableYears = Array.from(
    new Set<number>([
      ...orders.map(o => new Date(o.createdAt).getFullYear()),
      ...amazonSaleLogs.map(l => new Date(l.timestamp).getFullYear())
    ])
  ).sort((a, b) => b - a);
  const currentYear = new Date().getFullYear();
  const [selectedYear, setSelectedYear] = useState<number>(availableYears.includes(currentYear) ? currentYear : (availableYears[0] || currentYear));
  const [selectedMonth, setSelectedMonth] = useState<string>(String(new Date().getMonth() + 1).padStart(2, '0'));
  const months = [
    { value: '01', label: 'Enero' },
    { value: '02', label: 'Febrero' },
    { value: '03', label: 'Marzo' },
    { value: '04', label: 'Abril' },
    { value: '05', label: 'Mayo' },
    { value: '06', label: 'Junio' },
    { value: '07', label: 'Julio' },
    { value: '08', label: 'Agosto' },
    { value: '09', label: 'Septiembre' },
    { value: '10', label: 'Octubre' },
    { value: '11', label: 'Noviembre' },
    { value: '12', label: 'Diciembre' }
  ];

  const periodOrders = orders.filter(o => {
    if (o.status === OrderStatus.RETURNED) return false;
    const date = new Date(o.createdAt);
    if (date.getFullYear() !== selectedYear) return false;
    if (selectedMonth === 'all') return true;
    return String(date.getMonth() + 1).padStart(2, '0') === selectedMonth;
  });
  const periodAmazonLogs = amazonSaleLogs.filter(l => {
    const date = new Date(l.timestamp);
    if (date.getFullYear() !== selectedYear) return false;
    if (selectedMonth === 'all') return true;
    return String(date.getMonth() + 1).padStart(2, '0') === selectedMonth;
  });
  const productTotals: Map<string, ReportRow> = new Map();
  for (const order of periodOrders) {
    for (const item of order.items) {
      const existing = productTotals.get(item.productId);
      const entry = existing || { id: item.productId, name: item.name, units: 0, sales: 0 };
      const unitPrice = getOrderItemUnitPrice(item, productPriceMap);
      entry.units += item.quantity;
      entry.sales += item.quantity * unitPrice;
      productTotals.set(item.productId, entry);
    }
  }
  for (const log of periodAmazonLogs) {
    const existing = productTotals.get(log.productId);
    const entry = existing || { id: log.productId, name: log.productName, units: 0, sales: 0 };
    const price = productPriceMap.get(log.productId) ?? 0;
    entry.units += log.quantity;
    entry.sales += log.quantity * price;
    productTotals.set(log.productId, entry);
  }

  const rows: ReportRow[] = Array.from(productTotals.values()).sort((a, b) => b.sales - a.sales);
  const topRows = rows.slice(0, 5);
  const maxSales = topRows.reduce((max, row) => Math.max(max, row.sales), 0);
  const totalUnits = rows.reduce((sum, r) => sum + r.units, 0);
  const totalSales = rows.reduce((sum, r) => sum + r.sales, 0);
  const periodLabel = selectedMonth === 'all' ? `${selectedYear}` : `${selectedYear}-${selectedMonth}`;

  const downloadCsv = () => {
    if (rows.length === 0) {
      alert('No hay movimientos para este periodo');
      return;
    }
    const header = ['Producto', 'Unidades', 'Ventas'];
    const body = rows.map(r => [r.name, r.units.toString(), r.sales.toFixed(2)]);
    const lines = [header, ...body].map(cols => cols.map(v => `"${v.replace(/"/g, '""')}"`).join(','));
    const csv = lines.join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `reporte-${periodLabel}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-black text-slate-800">Reporte de Ventas</h2>
        <button
          onClick={downloadCsv}
          className="text-xs font-bold px-3 py-2 rounded-xl bg-slate-900 text-white"
        >
          Descargar CSV
        </button>
      </div>

      <div className="bg-white p-4 rounded-2xl border border-slate-100 space-y-3 shadow-sm">
        <label className="text-[10px] font-bold text-slate-400 uppercase ml-1">Periodo</label>
        <select
          className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl outline-none"
          value={selectedYear}
          onChange={e => setSelectedYear(parseInt(e.target.value, 10))}
        >
          {availableYears.length === 0 ? (
            <option value={selectedYear}>{selectedYear}</option>
          ) : (
            availableYears.map(year => (
              <option key={year} value={year}>{year}</option>
            ))
          )}
        </select>
        <select
          className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl outline-none"
          value={selectedMonth}
          onChange={e => setSelectedMonth(e.target.value)}
        >
          <option value="all">Todo el año</option>
          {months.map(m => (
            <option key={m.value} value={m.value}>{m.label}</option>
          ))}
        </select>
        <p className="text-xs text-slate-400">Periodo seleccionado: {periodLabel}</p>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100">
          <p className="text-[10px] font-bold text-slate-400 uppercase">Unidades</p>
          <p className="text-2xl font-black text-slate-800">{totalUnits}</p>
        </div>
        <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100">
          <p className="text-[10px] font-bold text-slate-400 uppercase">Ventas</p>
          <p className="text-2xl font-black text-emerald-600">${totalSales.toFixed(2)}</p>
        </div>
      </div>

      <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm">
        <h3 className="text-sm font-bold text-slate-700 mb-3">Top productos (ventas)</h3>
        {topRows.length === 0 ? (
          <p className="text-xs text-slate-400">Sin movimientos para este periodo.</p>
        ) : (
          <div className="space-y-3">
            {topRows.map(row => (
              <div key={row.id} className="space-y-1">
                <div className="flex items-center justify-between text-xs font-bold text-slate-600">
                  <span className="truncate">{row.name}</span>
                  <span>${row.sales.toFixed(2)}</span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-100">
                  <div
                    className="h-2 rounded-full bg-indigo-600"
                    style={{ width: `${maxSales ? (row.sales / maxSales) * 100 : 0}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm">
        <h3 className="text-sm font-bold text-slate-700 mb-3">Detalle por producto</h3>
        {rows.length === 0 ? (
          <p className="text-xs text-slate-400">Sin movimientos para este periodo.</p>
        ) : (
          <div className="space-y-3">
            {rows.map(r => (
              <div key={r.name} className="flex items-center justify-between border-b border-slate-50 pb-2">
                <div>
                  <p className="text-sm font-bold text-slate-800">{r.name}</p>
                  <p className="text-[10px] text-slate-400">Unidades: {r.units}</p>
                </div>
                <p className="text-sm font-black text-emerald-600">${r.sales.toFixed(2)}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

const AmazonView: React.FC<{
  products: Product[];
  onTransfer: (productId: string, qty: number, transactionDate?: string) => Promise<void>;
  onSale: (productId: string, qty: number, transactionDate?: string) => Promise<void>;
  onEnable: (productId: string) => Promise<void>;
  onCreate: (product: Partial<Product>) => Promise<void>;
}> = ({ products, onTransfer, onSale, onEnable, onCreate }) => {
  const [selectedProduct, setSelectedProduct] = useState('');
  const [enableProduct, setEnableProduct] = useState('');
  const [transferQty, setTransferQty] = useState(1);
  const [saleQty, setSaleQty] = useState(1);
  const [amazonTransactionDate, setAmazonTransactionDate] = useState(toLocalDateInputValue());
  const [busy, setBusy] = useState(false);
  const [newAmazon, setNewAmazon] = useState({ sku: '', name: '', imageUrl: '', category: CATEGORIES[0], amazonStock: 0, price: 0 });

  const amazonProducts = products.filter(p => p.amazonEnabled);
  const nonAmazonProducts = products.filter(p => !p.amazonEnabled);

  const handleTransfer = async () => {
    if (!selectedProduct) return alert('Selecciona un producto');
    if (!Number.isFinite(transferQty) || transferQty <= 0) return alert('Cantidad inválida');
    setBusy(true);
    try {
      await onTransfer(selectedProduct, transferQty, amazonTransactionDate);
      setTransferQty(1);
    } finally {
      setBusy(false);
    }
  };

  const handleSale = async () => {
    if (!selectedProduct) return alert('Selecciona un producto');
    if (!Number.isFinite(saleQty) || saleQty <= 0) return alert('Cantidad inválida');
    setBusy(true);
    try {
      await onSale(selectedProduct, saleQty, amazonTransactionDate);
      setSaleQty(1);
    } finally {
      setBusy(false);
    }
  };

  const handleEnable = async () => {
    if (!enableProduct) return alert('Selecciona un producto');
    setBusy(true);
    try {
      await onEnable(enableProduct);
      setEnableProduct('');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateAmazon = async () => {
    if (!newAmazon.name || !newAmazon.sku) return alert('Faltan datos');
    setBusy(true);
    try {
      await onCreate({
        sku: newAmazon.sku,
        name: newAmazon.name,
        imageUrl: newAmazon.imageUrl,
        category: newAmazon.category,
        stock: 0,
        amazonStock: newAmazon.amazonStock || 0,
        amazonEnabled: true,
        minStock: 5,
        price: newAmazon.price || 0
      });
      setNewAmazon({ sku: '', name: '', imageUrl: '', category: CATEGORIES[0], amazonStock: 0, price: 0 });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-black text-slate-800">Amazon</h2>

      <div className="bg-white p-4 rounded-2xl border border-slate-100 space-y-3 shadow-sm">
        <label className="text-[10px] font-bold text-slate-400 uppercase ml-1">Habilitar producto existente</label>
        <div className="flex flex-col sm:flex-row gap-2">
          <select
            className="w-full sm:flex-1 px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl outline-none"
            value={enableProduct}
            onChange={e => setEnableProduct(e.target.value)}
          >
            <option value="">Seleccionar...</option>
            {nonAmazonProducts.map(p => (
              <option key={p.id} value={p.id}>
                {p.name} (Local: {p.stock})
              </option>
            ))}
          </select>
          <button
            onClick={handleEnable}
            disabled={busy}
            className="w-full sm:w-auto px-4 py-3 bg-slate-800 text-white rounded-xl font-bold disabled:opacity-60"
          >
            Habilitar
          </button>
        </div>
      </div>

      <div className="bg-white p-4 rounded-2xl border border-slate-100 space-y-3 shadow-sm">
        <label className="text-[10px] font-bold text-slate-400 uppercase ml-1">Crear producto Amazon</label>
        <div className="space-y-2">
          <input
            placeholder="SKU"
            className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl"
            value={newAmazon.sku}
            onChange={e => setNewAmazon(prev => ({ ...prev, sku: e.target.value }))}
          />
          <input
            placeholder="Nombre"
            className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl"
            value={newAmazon.name}
            onChange={e => setNewAmazon(prev => ({ ...prev, name: e.target.value }))}
          />
          <input
            placeholder="URL de imagen (opcional)"
            className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl"
            value={newAmazon.imageUrl}
            onChange={e => setNewAmazon(prev => ({ ...prev, imageUrl: e.target.value }))}
          />
          <div className="flex space-x-2">
            <select
              className="flex-1 px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl outline-none"
              value={newAmazon.category}
              onChange={e => setNewAmazon(prev => ({ ...prev, category: e.target.value }))}
            >
              {CATEGORIES.map(c => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <input
              type="number"
              placeholder="Precio"
              className="w-28 px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl outline-none"
              value={newAmazon.price}
              onChange={e => setNewAmazon(prev => ({ ...prev, price: parseFloat(e.target.value) || 0 }))}
            />
          </div>
          <input
            type="number"
            placeholder="Stock Amazon"
            className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl outline-none"
            value={newAmazon.amazonStock}
            onChange={e => setNewAmazon(prev => ({ ...prev, amazonStock: parseInt(e.target.value) || 0 }))}
          />
          <button
            onClick={handleCreateAmazon}
            disabled={busy}
            className="w-full bg-indigo-600 text-white rounded-xl font-bold py-3 disabled:opacity-60"
          >
            Crear en Amazon
          </button>
        </div>
      </div>

      <div className="bg-white p-4 rounded-2xl border border-slate-100 space-y-3 shadow-sm">
        <label className="text-[10px] font-bold text-slate-400 uppercase ml-1">Producto</label>
        <div className="space-y-1">
          <label className="text-[10px] font-bold text-slate-400 uppercase ml-1">FECHA DE TRANSACCIÓN</label>
          <input
            type="date"
            className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl outline-none"
            value={amazonTransactionDate}
            onChange={e => setAmazonTransactionDate(e.target.value)}
          />
        </div>
        <select
          className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl outline-none"
          value={selectedProduct}
          onChange={e => setSelectedProduct(e.target.value)}
        >
          <option value="">Seleccionar...</option>
          {amazonProducts.map(p => (
            <option key={p.id} value={p.id}>
              {p.name} (Local: {p.stock}, Amazon: {p.amazonStock})
            </option>
          ))}
        </select>
      </div>

      <div className="bg-white p-4 rounded-2xl border border-slate-100 space-y-3 shadow-sm">
        <label className="text-[10px] font-bold text-slate-400 uppercase ml-1">Enviar a Amazon</label>
        <div className="flex space-x-2">
          <input
            type="number"
            min="1"
            className="w-24 px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl outline-none"
            value={transferQty}
            onChange={e => setTransferQty(parseInt(e.target.value) || 1)}
          />
          <button
            onClick={handleTransfer}
            disabled={busy}
            className="flex-1 bg-indigo-600 text-white rounded-xl font-bold transition-transform active:scale-95 disabled:opacity-60"
          >
            Enviar
          </button>
        </div>
      </div>

      <div className="bg-white p-4 rounded-2xl border border-slate-100 space-y-3 shadow-sm">
        <label className="text-[10px] font-bold text-slate-400 uppercase ml-1">Registrar venta Amazon</label>
        <div className="flex space-x-2">
          <input
            type="number"
            min="1"
            className="w-24 px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl outline-none"
            value={saleQty}
            onChange={e => setSaleQty(parseInt(e.target.value) || 1)}
          />
          <button
            onClick={handleSale}
            disabled={busy}
            className="flex-1 bg-emerald-600 text-white rounded-xl font-bold transition-transform active:scale-95 disabled:opacity-60"
          >
            Registrar
          </button>
        </div>
      </div>

      <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm">
        <h3 className="text-sm font-bold text-slate-700 mb-3">Inventario Amazon</h3>
        <div className="space-y-3">
          {amazonProducts.map(p => (
            <div key={p.id} className="flex items-center justify-between border-b border-slate-50 pb-2">
              <div>
                <p className="text-sm font-bold text-slate-800">{p.name}</p>
                <p className="text-[10px] text-slate-400">
                  Amazon: {p.amazonStock} · Local: {p.stock}
                </p>
              </div>
              {p.amazonStock <= AMAZON_LOW_STOCK ? (
                <span className="text-[10px] font-black px-2 py-1 rounded uppercase bg-rose-100 text-rose-700">
                  Bajo stock
                </span>
              ) : (
                <span className="text-[10px] font-black px-2 py-1 rounded uppercase bg-emerald-100 text-emerald-700">
                  OK
                </span>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// --- Main App Logic ---

export default function App() {
  const [user, setUser] = useState<User | null>(storageService.getCurrentUser());
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [logs, setLogs] = useState<InventoryLog[]>([]);
  const [rawMaterials, setRawMaterials] = useState<RawMaterial[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadData = async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      await supabaseService.seedProductsIfEmpty();
      await supabaseService.seedRawMaterialsIfMissing();
      const [loadedProducts, loadedOrders, loadedLogs, loadedRawMaterials] = await Promise.all([
        supabaseService.getProducts(),
        supabaseService.getOrders(),
        supabaseService.getLogs(),
        supabaseService.getRawMaterials()
      ]);
      setProducts(loadedProducts);
      setOrders(loadedOrders);
      setLogs(loadedLogs);
      setRawMaterials(loadedRawMaterials);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error cargando datos';
      setLoadError(message);
    } finally {
      setIsLoading(false);
    }
  };

  const refreshRawMaterials = async () => {
    try {
      const updated = await supabaseService.getRawMaterials();
      setRawMaterials(updated);
    } catch (err) {
      // Best-effort refresh; keep current UI if it fails.
    }
  };

  useEffect(() => {
    storageService.setCurrentUser(user);
  }, [user]);

  // La sesión válida es la de Supabase Auth; si no existe, se pide iniciar sesión.
  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      if (!data.session) setUser(null);
    });
  }, []);

  useEffect(() => {
    void loadData();
  }, []);

  const addStock = async (pid: string, qty: number) => {
    if (!Number.isFinite(qty) || qty <= 0) {
      alert('Cantidad invalida');
      return;
    }
    const p = products.find(prod => prod.id === pid);
    if (!p) return;
    const newStock = p.stock + qty;
    const log: InventoryLog = {
      id: Math.random().toString(36).slice(2, 9),
      timestamp: Date.now(),
      type: LogType.ENTRY,
      productId: pid,
      productName: p.name,
      quantity: qty,
      userId: user?.id || 'sys',
      userName: user?.name || 'Sistema'
    };

    try {
      await supabaseService.updateProductStock(pid, newStock);
      await supabaseService.addLog(log);
      setProducts(prev => prev.map(pr => pr.id === pid ? { ...pr, stock: newStock } : pr));
      setLogs(prev => [log, ...prev]);
    } catch (err) {
      alert('No se pudo actualizar el stock');
    }
  };

  const removeStock = async (pid: string, qty: number) => {
    if (!Number.isFinite(qty) || qty <= 0) {
      alert('Cantidad invalida');
      return;
    }
    const p = products.find(prod => prod.id === pid);
    if (!p) return;
    if (qty > p.stock) {
      alert(`No puedes restar ${qty}. Solo hay ${p.stock} unidades disponibles.`);
      return;
    }
    const newStock = p.stock - qty;
    const log: InventoryLog = {
      id: Math.random().toString(36).slice(2, 9),
      timestamp: Date.now(),
      type: LogType.EXIT,
      productId: pid,
      productName: p.name,
      quantity: qty,
      userId: user?.id || 'sys',
      userName: user?.name || 'Sistema'
    };

    try {
      await supabaseService.updateProductStock(pid, newStock);
      await supabaseService.addLog(log);
      setProducts(prev => prev.map(pr => pr.id === pid ? { ...pr, stock: newStock } : pr));
      setLogs(prev => [log, ...prev]);
    } catch (err) {
      alert('No se pudo actualizar el stock');
    }
  };

  const updateProductImage = async (pid: string, imageUrl: string) => {
    const product = products.find(p => p.id === pid);
    if (!product) return;
    const nextImageUrl = imageUrl.trim();
    try {
      await supabaseService.updateProduct(pid, { imageUrl: nextImageUrl });
      setProducts(prev => prev.map(p => p.id === pid ? { ...p, imageUrl: nextImageUrl || undefined } : p));
    } catch (err) {
      const message = err instanceof Error ? err.message.toLowerCase() : '';
      if (message.includes('image_url') || message.includes('imageurl')) {
        alert('No se pudo guardar la imagen porque falta la columna image_url en products. En Supabase SQL ejecuta: ALTER TABLE products ADD COLUMN IF NOT EXISTS image_url text;');
        return;
      }
      alert('No se pudo actualizar la imagen del producto');
    }
  };

  const createOrder = async (recipient: string, items: OrderItem[], type: OrderType, extra: any) => {
    // PICKUP queda pendiente para firma/entrega, pero el stock se descuenta al crear la orden.
    const isInstant = type === 'DIRECT_SALE' || type === 'GIFT' || type === 'SHIPPING';
    const stockItems = items.filter(item => item.affectsStock !== false);
    const transactionTimestamp = parseDateInputToTimestamp(extra?.transactionDate);
    
    const newOrder: Omit<Order, 'id'> = {
      type, 
      items, 
      recipientName: recipient, 
      delivererId: user?.id || 'u1', 
      delivererName: user?.name || 'Administrador',
      createdAt: transactionTimestamp, 
      status: isInstant ? OrderStatus.DELIVERED : OrderStatus.PENDING, 
      deliveredAt: isInstant ? transactionTimestamp : undefined, 
      ...extra
    };

    for (const item of stockItems) {
      const p = products.find(prod => prod.id === item.productId);
      if (!p) {
        alert(`Producto no encontrado: ${item.name}`);
        return;
      }
      if (p.stock < item.quantity) {
        alert(`Stock insuficiente para ${item.name}`);
        return;
      }
    }

    try {
      const createdOrder = await supabaseService.createOrder(newOrder);
      const newLogs: InventoryLog[] = [];

      for (const item of stockItems) {
        const p = products.find(prod => prod.id === item.productId);
        if (!p) continue;
        const updatedStock = p.stock - item.quantity;
        await supabaseService.updateProductStock(item.productId, updatedStock);

        const log: InventoryLog = {
          id: Math.random().toString(36).slice(2, 9),
          timestamp: transactionTimestamp,
          type: LogType.EXIT,
          productId: item.productId,
          productName: `${item.name} (${type === 'GIFT' ? 'Regalo' : 'Salida'})`,
          quantity: item.quantity,
          userId: user?.id || 'u1',
          userName: user?.name || 'Admin',
          orderId: createdOrder.id
        };
        await supabaseService.addLog(log);
        newLogs.push(log);
      }

      const itemMap = new Map(stockItems.map(item => [item.productId, item.quantity]));
      setProducts(prev =>
        prev.map(prod =>
          itemMap.has(prod.id)
            ? { ...prod, stock: prod.stock - (itemMap.get(prod.id) || 0) }
            : prod
        )
      );
      setLogs(prev => [...newLogs, ...prev]);
      setOrders(prev => [createdOrder, ...prev]);
    } catch (err) {
      alert('No se pudo crear la orden');
    }
  };

  const fulfillOrder = async (orderId: string, signature: string) => {
    const order = orders.find(o => o.id === orderId);
    if (!order) return;

    try {
      await supabaseService.updateOrderStatus(orderId, OrderStatus.DELIVERED, Date.now(), signature);
      setOrders(prev =>
        prev.map(o => o.id === orderId ? {
          ...o,
          status: OrderStatus.DELIVERED,
          deliveredAt: Date.now(),
          signature
        } : o)
      );
    } catch (err) {
      alert('No se pudo completar la orden');
    }
  };

  const returnOrder = async (orderId: string): Promise<boolean> => {
    const order = orders.find(o => o.id === orderId);
    if (!order) {
      alert('Orden no encontrada');
      return false;
    }
    if (order.status === OrderStatus.RETURNED) {
      alert('Esta orden ya fue devuelta.');
      return false;
    }

    const confirmed = confirm('¿Registrar devolución total de esta orden? Esto devolverá stock y restará su impacto en ventas.');
    if (!confirmed) return false;

    const stockItems = order.items.filter(item =>
      item.affectsStock !== false &&
      !item.isBundleCharge &&
      !item.productId.startsWith('BUNDLE-')
    );

    try {
      for (const item of stockItems) {
        const p = products.find(prod => prod.id === item.productId);
        if (!p) continue;
        const updatedStock = p.stock + item.quantity;
        await supabaseService.updateProductStock(item.productId, updatedStock);

        const log: InventoryLog = {
          id: Math.random().toString(36).slice(2, 9),
          timestamp: Date.now(),
          type: LogType.ENTRY,
          productId: item.productId,
          productName: `${item.name} (Devolución)`,
          quantity: item.quantity,
          userId: user?.id || 'u1',
          userName: user?.name || 'Admin',
          orderId
        };
        await supabaseService.addLog(log);
        setLogs(prev => [log, ...prev]);
      }

      await supabaseService.updateOrderStatus(orderId, OrderStatus.RETURNED, Date.now(), undefined);
      const itemMap = new Map(stockItems.map(item => [item.productId, item.quantity]));
      setProducts(prev =>
        prev.map(prod =>
          itemMap.has(prod.id)
            ? { ...prod, stock: prod.stock + (itemMap.get(prod.id) || 0) }
            : prod
        )
      );
      setOrders(prev =>
        prev.map(o => o.id === orderId ? {
          ...o,
          status: OrderStatus.RETURNED,
          deliveredAt: Date.now(),
          signature: undefined
        } : o)
      );
      return true;
    } catch (err) {
      alert('No se pudo registrar la devolución');
      return false;
    }
  };

  const deleteOrder = async (orderId: string): Promise<boolean> => {
    if (!DELETE_PASSWORD) {
      alert('Configura VITE_DELETE_PASSWORD en .env.local');
      return false;
    }
    const input = prompt('Contraseña para eliminar');
    if (!input) return false;
    if (input !== DELETE_PASSWORD) {
      alert('Contraseña incorrecta');
      return false;
    }
    const confirmed = confirm('¿Eliminar esta orden? Esta acción no se puede deshacer.');
    if (!confirmed) return false;

    try {
      await supabaseService.deleteOrder(orderId);
      await supabaseService.deleteLogsByOrderId(orderId);
      setOrders(prev => prev.filter(o => o.id !== orderId));
      setLogs(prev => prev.filter(l => l.orderId !== orderId));
      return true;
    } catch (err) {
      alert('No se pudo eliminar la orden');
      return false;
    }
  };

  const transferToAmazon = async (productId: string, qty: number, transactionDate?: string): Promise<void> => {
    const product = products.find(p => p.id === productId);
    if (!product) return;
    if (!product.amazonEnabled) {
      alert(`El producto ${product.name} no está habilitado para Amazon`);
      return;
    }
    if (product.stock < qty) {
      alert(`Stock insuficiente para ${product.name}`);
      return;
    }
    const newLocalStock = product.stock - qty;
    const newAmazonStock = product.amazonStock + qty;
    const transactionTimestamp = parseDateInputToTimestamp(transactionDate);
    const log: InventoryLog = {
      id: Math.random().toString(36).slice(2, 9),
      timestamp: transactionTimestamp,
      type: LogType.AMAZON_TRANSFER,
      productId: product.id,
      productName: product.name,
      quantity: qty,
      userId: user?.id || 'u1',
      userName: user?.name || 'Admin'
    };

    try {
      await supabaseService.updateProductStocks(product.id, newLocalStock, newAmazonStock);
      await supabaseService.addLog(log);
      setProducts(prev => prev.map(p => p.id === product.id ? { ...p, stock: newLocalStock, amazonStock: newAmazonStock } : p));
      setLogs(prev => [log, ...prev]);
    } catch (err) {
      alert('No se pudo transferir a Amazon');
    }
  };

  const recordAmazonSale = async (productId: string, qty: number, transactionDate?: string): Promise<void> => {
    const product = products.find(p => p.id === productId);
    if (!product) return;
    if (!product.amazonEnabled) {
      alert(`El producto ${product.name} no está habilitado para Amazon`);
      return;
    }
    if (product.amazonStock < qty) {
      alert(`Stock Amazon insuficiente para ${product.name}`);
      return;
    }
    const newAmazonStock = product.amazonStock - qty;
    const transactionTimestamp = parseDateInputToTimestamp(transactionDate);
    const log: InventoryLog = {
      id: Math.random().toString(36).slice(2, 9),
      timestamp: transactionTimestamp,
      type: LogType.AMAZON_SALE,
      productId: product.id,
      productName: product.name,
      quantity: qty,
      userId: user?.id || 'u1',
      userName: user?.name || 'Admin'
    };

    try {
      await supabaseService.updateAmazonStock(product.id, newAmazonStock);
      await supabaseService.addLog(log);
      setProducts(prev => prev.map(p => p.id === product.id ? { ...p, amazonStock: newAmazonStock } : p));
      setLogs(prev => [log, ...prev]);
    } catch (err) {
      alert('No se pudo registrar la venta Amazon');
    }
  };

  const enableAmazon = async (productId: string): Promise<void> => {
    const product = products.find(p => p.id === productId);
    if (!product) return;
    try {
      await supabaseService.setAmazonEnabled(product.id, true);
      setProducts(prev => prev.map(p => p.id === product.id ? { ...p, amazonEnabled: true } : p));
    } catch (err) {
      alert('No se pudo habilitar para Amazon');
    }
  };

  const createAmazonProduct = async (product: Partial<Product>): Promise<void> => {
    try {
      const created = await supabaseService.addProduct(product);
      setProducts(prev => [...prev, created]);
    } catch (err) {
      alert('No se pudo crear el producto Amazon');
    }
  };

  const addRawStock = async (size: string, color: string, qty: number): Promise<void> => {
    if (!Number.isFinite(qty) || qty <= 0) {
      alert('Cantidad inválida');
      return;
    }
    const rawCandidates = rawMaterials.filter(r => r.size === size && r.color === color);
    const raw = rawCandidates.sort((a, b) => b.qty - a.qty)[0];
    try {
      if (!raw) {
        const created = await supabaseService.addRawMaterial(size, color, qty);
        setRawMaterials(prev => [...prev, created]);
        await refreshRawMaterials();
        return;
      }
      const newQty = raw.qty + qty;
      await supabaseService.updateRawMaterialQty(raw.id, newQty);
      setRawMaterials(prev => prev.map(r => r.id === raw.id ? { ...r, qty: newQty } : r));
      await refreshRawMaterials();
    } catch (err) {
      alert('No se pudo actualizar materia prima');
    }
  };

  const removeRawStock = async (size: string, color: string, qty: number): Promise<void> => {
    if (!Number.isFinite(qty) || qty <= 0) {
      alert('Cantidad inválida');
      return;
    }
    const rawCandidates = rawMaterials.filter(r => r.size === size && r.color === color);
    const raw = rawCandidates.sort((a, b) => b.qty - a.qty)[0];
    if (!raw) {
      alert('Materia prima no encontrada');
      return;
    }
    if (raw.qty < qty) {
      alert('No hay suficiente materia prima para descontar');
      return;
    }
    const newQty = raw.qty - qty;
    try {
      await supabaseService.updateRawMaterialQty(raw.id, newQty);
      setRawMaterials(prev => prev.map(r => r.id === raw.id ? { ...r, qty: newQty } : r));
      await refreshRawMaterials();
    } catch (err) {
      alert('No se pudo actualizar materia prima');
    }
  };

  const convertRawToProduct = async (design: string, size: string, color: string, qty: number): Promise<void> => {
    if (!Number.isFinite(qty) || qty <= 0) {
      alert('Cantidad inválida');
      return;
    }
    const rawCandidates = rawMaterials.filter(r => r.size === size && r.color === color);
    const raw = rawCandidates.sort((a, b) => b.qty - a.qty)[0];
    if (!raw) {
      alert('Materia prima no encontrada');
      return;
    }
    if (raw.qty < qty) {
      alert('Stock insuficiente de materia prima');
      return;
    }
    const sku = buildAmazonSku(design, size, color);
    const name = buildAmazonName(design, size, color);
    const existing = products.find(p => p.sku === sku);

    try {
      const newRawQty = raw.qty - qty;
      await supabaseService.updateRawMaterialQty(raw.id, newRawQty);
      setRawMaterials(prev => prev.map(r => r.id === raw.id ? { ...r, qty: newRawQty } : r));
      await refreshRawMaterials();

      if (existing) {
        const newStock = existing.stock + qty;
        const nextPrice = existing.price > 0 ? existing.price : SHIRT_PRICE;
        if (existing.price > 0) {
          await supabaseService.updateProductStock(existing.id, newStock);
        } else {
          await supabaseService.updateProduct(existing.id, { stock: newStock, price: nextPrice });
        }
        setProducts(prev => prev.map(p => p.id === existing.id ? { ...p, stock: newStock, price: nextPrice } : p));
      } else {
        const created = await supabaseService.addProduct({
          sku,
          name,
          category: 'Mercancía',
          stock: qty,
          amazonStock: 0,
          amazonEnabled: false,
          minStock: 5,
          price: SHIRT_PRICE
        });
        setProducts(prev => [...prev, created]);
      }
    } catch (err) {
      alert('No se pudo convertir materia prima');
    }
  };

  if (!user) return <LoginView onLogin={setUser} />;

  return (
    <HashRouter>
      <Layout user={user} onLogout={() => { void supabase.auth.signOut(); setUser(null); }}>
        {isLoading ? (
          <div className="py-20 text-center text-slate-400">Cargando datos...</div>
        ) : loadError ? (
          <div className="bg-white p-6 rounded-2xl border border-rose-200 text-center space-y-3">
            <p className="text-sm font-bold text-rose-600">Error al cargar datos</p>
            <p className="text-xs text-slate-500">{loadError}</p>
            <button onClick={loadData} className="px-4 py-2 bg-slate-900 text-white text-xs rounded-lg">Reintentar</button>
          </div>
        ) : (
          <Routes>
            <Route path="/" element={<Dashboard products={products} orders={orders} logs={logs} rawMaterials={rawMaterials} />} />
            <Route
              path="/inventory"
              element={
                <InventoryListView
                  products={products}
                  rawMaterials={rawMaterials}
                  onAddStock={addStock}
                  onRemoveStock={removeStock}
                  onUpdateProductImage={updateProductImage}
                  onAddRawStock={addRawStock}
                  onRemoveRawStock={removeRawStock}
                  onConvertRaw={convertRawToProduct}
                  onAddProduct={p => {
                    const payload: Partial<Product> = {
                      sku: p.sku || '?',
                      name: p.name || '?',
                      imageUrl: p.imageUrl || undefined,
                      category: p.category || 'Otros',
                      stock: p.stock || 0,
                      amazonStock: 0,
                      amazonEnabled: false,
                      minStock: p.minStock || 5,
                      price: p.price || 0
                    };
                    void supabaseService.addProduct(payload)
                      .then(newProduct => setProducts(prev => [...prev, newProduct]))
                      .catch(() => alert('No se pudo crear el producto'));
                  }}
                  onDeleteProduct={id => {
                    void supabaseService.deleteProduct(id)
                      .then(() => setProducts(prev => prev.filter(p => p.id !== id)))
                      .catch(() => alert('No se pudo borrar el producto'));
                  }}
                />
              }
            />
            <Route path="/orders" element={<OrdersListView orders={orders} products={products} />} />
            <Route path="/orders/new" element={<CreateOrderView products={products} onCreate={createOrder} />} />
            <Route path="/orders/:id" element={<OrderRouteWrapper orders={orders} products={products} onFulfill={fulfillOrder} onReturn={returnOrder} onDelete={deleteOrder} />} />
            <Route path="/scan" element={<ScannerWrapper />} />
            <Route path="/logs" element={<LogsView logs={logs} />} />
            <Route path="/reports" element={<ReportsView logs={logs} products={products} orders={orders} />} />
            <Route path="/import" element={<ImportExcelView onImported={loadData} />} />
            <Route path="/amazon" element={<AmazonRouteWrapper products={products} onTransfer={transferToAmazon} onSale={recordAmazonSale} onEnable={enableAmazon} onCreate={createAmazonProduct} />} />
          </Routes>
        )}
      </Layout>
    </HashRouter>
  );
}

const OrderRouteWrapper = ({ orders, products, onFulfill, onReturn, onDelete }: { orders: Order[], products: Product[], onFulfill: (id: string, s: string) => void, onReturn: (id: string) => Promise<boolean>, onDelete: (id: string) => Promise<boolean> }) => {
  const location = useLocation();
  const parts = location.pathname.split('/');
  const id = parts[parts.length - 1];
  const order = orders.find(o => o.id === id);
  const navigate = useNavigate();
  if (!order) return <div className="p-4 text-center text-slate-400">Orden no encontrada</div>;
  return <OrderDetailView order={order} products={products} onComplete={s => { onFulfill(order.id, s); navigate('/orders'); }} onReturn={onReturn} onDelete={onDelete} />;
};

const AmazonRouteWrapper = ({
  products,
  onTransfer,
  onSale,
  onEnable,
  onCreate
}: 
{
  products: Product[];
  onTransfer: (id: string, qty: number, transactionDate?: string) => Promise<void>;
  onSale: (id: string, qty: number, transactionDate?: string) => Promise<void>;
  onEnable: (id: string) => Promise<void>;
  onCreate: (product: Partial<Product>) => Promise<void>;
}) => (
  <AmazonView products={products} onTransfer={onTransfer} onSale={onSale} onEnable={onEnable} onCreate={onCreate} />
);

const ScannerWrapper = () => {
  const navigate = useNavigate();
  useEffect(() => {
    let sc = new (window as any).Html5Qrcode("reader");
    sc.start({ facingMode: "environment" }, { fps: 10, qrbox: 250 }, (txt: string) => { 
      sc.stop(); 
      navigate(`/orders/${txt}`); 
    }, () => {});
    return () => { 
      try { sc.stop(); } catch(e){} 
    };
  }, [navigate]);

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <h2 className="text-xl font-black text-slate-800">Escáner de Salidas</h2>
      <div id="reader" className="overflow-hidden rounded-3xl bg-slate-900 aspect-square border-4 border-white shadow-2xl relative">
        <div className="absolute inset-0 border-2 border-indigo-500/30 animate-pulse pointer-events-none"></div>
      </div>
      <div className="bg-indigo-50 p-4 rounded-2xl border border-indigo-100 flex items-center space-x-3">
        <i className="fas fa-info-circle text-indigo-500"></i>
        <p className="text-xs text-indigo-700 font-medium">Escanea el código QR que se generó en la orden de recolección para procesar la entrega.</p>
      </div>
    </div>
  );
};
