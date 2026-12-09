import { useState, useEffect, useMemo, useRef } from 'react';
import { Link } from 'wouter';
import {
  TrendingUp,
  Package,
  Clock,
  CheckCircle2,
  Search,
  Plus,
  Edit3,
  Trash2,
  RefreshCw,
  Tag,
  Eye,
  EyeOff,
  Printer,
  ChevronRight,
  ExternalLink,
  DollarSign,
  Users,
  Layers,
  Sparkles,
  X,
  Lock,
  Shield,
  ShieldCheck,
  ShieldAlert,
  LogOut,
  KeyRound,
  Menu,
  Zap,
  Upload,
  Download,
  Image as ImageIcon,
  AlertTriangle,
  Mail,
  Store as StoreIcon,
  Armchair,
  Frame as FrameIcon,
} from 'lucide-react';
import './admin.css';
import { AdminSellersPanel } from '@/pages/admin-sellers-panel';
import { AdminHeroSlidesPanel } from '@/pages/admin-hero-slides-panel';
import { AdminGstReportCard } from '@/pages/admin-gst-report';
import { AdminProductDetailsEditor } from '@/pages/admin-product-details-editor';
import { getDefaultProductDetails, normalizeProductDetails, type ProductDetails } from '@/lib/product-details';
import {
  formatPrice,
  fetchLiveProducts,
  products as fallbackCatalog,
  loadCatalogFromStorage,
  saveSingleProduct,
  deleteSingleProduct,
  storeCategories,
  getStoreCategories,
  setActiveCategorySlug,
  getDynamicPosterCategories,
  addDynamicPosterCategory,
  isWallArtCategory,
  getAvailableSizes,
  getFrameColors,
  wallArtSalePrice,
  WALL_ART_DISPLAY_SIZES,
  WALL_ART_FRAME_COLORS,
  AVAILABLE_SIZE_TAG,
  FRAME_COLOR_TAG,
  WALL_ART_CATEGORY_TAG,
  WALL_ART_CATEGORY_NAME_TAG,
  FRAME_IMAGE_TAG,
  getFrameImages,
  getWallArtCategoryList,
  slugifyWallArtCategory,
  cleanWallArtCategoryName,
  WALL_ART_CATEGORIES,
  getWallArtCategory,
  getWallArtCategoryName,
  deleteDynamicPosterCategory,
  CIRCLE_PRODUCT_CATEGORIES,
  isPosterCategory,
  type DynamicPosterCategory,
  type CircleProductMeta,
} from '@/lib/catalog';

interface AdminStats {
  totalRevenue: number;
  totalOrders: number;
  pendingOrders: number;
  processingOrders: number;
  shippedOrders: number;
  deliveredOrders: number;
  totalProducts: number;
  totalCustomers: number;
  totalCoupons: number;
  totalSubscribers: number;
  databaseConnected: boolean;
}

interface AdminOrder {
  id: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: any;
  subtotal: number;
  shippingFee: number;
  discount: number;
  total: number;
  paymentStatus: 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED';
  paymentMethod: string;
  fulfillmentStatus: 'PENDING' | 'PROCESSING' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED';
  trackingNumber?: string | null;
  notes?: string | null;
  items: Array<{
    id: string;
    productTitle: string;
    title?: string;
    productImage?: string | null;
    size: string;
    quantity: number;
    price: number;
    orientation?: string;
    customUpload?: {
      name?: string;
      preview?: string;
      photos?: string[];
      borderStyle?: string;
      customType?: string;
      format?: string;
    } | null;
  }>;
  createdAt: string;
}

interface AdminProduct {
  id: string;
  title: string;
  slug: string;
  description?: string | null;
  category: string;
  orientation: string;
  price: number;
  compareAtPrice?: number | null;
  sizePrices?: Partial<Record<string, number>>;
  sizeComparePrices?: Partial<Record<string, number>>;
  images: string[];
  tags: string[];
  stock: number;
  isBestSeller: boolean;
  isNewRelease: boolean;
  isTrending?: boolean;
  isActive: boolean;
  rating?: number;
  reviewsCount?: number;
}

interface AdminCoupon {
  id: string;
  code: string;
  description?: string | null;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  minSpend: number;
  minQty: number;
  maxDiscount?: number | null;
  isActive: boolean;
  expiresAt?: string | null;
  createdAt: string;
}

interface AdminSubscriber {
  id: string;
  email: string;
  createdAt: string;
}

const CATEGORIES_LIST = [
  'All',
  'Marvel & DC',
  'Anime',
  'Diva',
  'Landscapes',
  'Automative',
  'Movies & Web Series',
  'Music Artists',
  'Video Games',
  'Sports',
  'Motivational',
  'Devotional',
];

export function AdminDashboardPage() {
  // -------------------------------------------------------------
  // AUTHENTICATION STATE
  // -------------------------------------------------------------
  const [authToken, setAuthToken] = useState<string | null>(() => {
    const stored = localStorage.getItem('dungeons_admin_token') || sessionStorage.getItem('dungeons_admin_token') || null;
    // Tokens minted by the removed browser-side login fallback were never real sessions
    if (stored && stored.startsWith('dungeons_adm_cf_')) {
      localStorage.removeItem('dungeons_admin_token');
      localStorage.removeItem('dungeons_admin_user');
      return null;
    }
    return stored;
  });
  const [adminUser, setAdminUser] = useState<{ name: string; email: string; role: string } | null>(() => {
    const raw = localStorage.getItem('dungeons_admin_user') || sessionStorage.getItem('dungeons_admin_user');
    return raw ? JSON.parse(raw) : null;
  });

  // Login form state (Secure: defaults empty, never prefill credentials)
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginAdminKey, setLoginAdminKey] = useState('');
  const [loginMode, setLoginMode] = useState<'password' | 'key'>('password');
  const [showPassword, setShowPassword] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState('');

  // -------------------------------------------------------------
  // DASHBOARD STATE
  // -------------------------------------------------------------
  const [activeTab, setActiveTab] = useState<'dashboard' | 'orders' | 'products' | 'wallart' | 'decor' | 'sellers' | 'heroslider' | 'coupons' | 'customers' | 'security'>('dashboard');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [toastMessage, setToastMessage] = useState('');

  // Data states
  const [stats, setStats] = useState<AdminStats>({
    totalRevenue: 2380,
    totalOrders: 3,
    pendingOrders: 1,
    processingOrders: 1,
    shippedOrders: 1,
    deliveredOrders: 0,
    totalProducts: fallbackCatalog.length,
    totalCustomers: 3,
    totalCoupons: 4,
    totalSubscribers: 12,
    databaseConnected: true,
  });

  const [salesTrend, setSalesTrend] = useState<Array<{ date: string; sales: number; orders: number }>>([
    { date: 'Mon', sales: 450, orders: 3 },
    { date: 'Tue', sales: 820, orders: 5 },
    { date: 'Wed', sales: 620, orders: 4 },
    { date: 'Thu', sales: 1100, orders: 7 },
    { date: 'Fri', sales: 1450, orders: 9 },
    { date: 'Sat', sales: 1980, orders: 12 },
    { date: 'Sun', sales: 1650, orders: 10 },
  ]);

  const [orders, setOrders] = useState<AdminOrder[]>(() => {
    try {
      if (typeof window !== 'undefined') {
        const deletedIds: string[] = JSON.parse(localStorage.getItem('dungeons_deleted_orders') || '[]');

        // 1. Custom admin saved orders
        const customAdminOrders = localStorage.getItem('dungeons_admin_orders_custom');
        if (customAdminOrders !== null) {
          const parsed = JSON.parse(customAdminOrders);
          if (Array.isArray(parsed)) {
            return parsed.filter((o: any) => !deletedIds.includes(o.id) && !deletedIds.includes(o.orderNumber));
          }
        }

        // 2. Storefront user placed orders
        const raw = localStorage.getItem('poster-studio-store-v2');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed.orders)) {
            const valid = parsed.orders
              .filter((o: any) => !deletedIds.includes(o.id) && !deletedIds.includes(o.orderNumber))
              .map((o: any) => ({
                id: o.id || `ord-${Date.now()}`,
                orderNumber: (o.id || '').replace('order-', 'DNG-') || 'DNG-1001',
                customerName: o.customer?.name || 'Customer',
                customerEmail: o.customer?.email || '',
                customerPhone: o.customer?.phone || '',
                shippingAddress: o.address || {},
                subtotal: Number(o.subtotal) || 0,
                shippingFee: Number(o.shipping) || 0,
                discount: Number(o.discount) || 0,
                total: Number(o.total) || 0,
                paymentStatus: (o.paymentStatus?.toUpperCase() || 'PAID') as any,
                paymentMethod: 'UPI / Razorpay',
                fulfillmentStatus: (o.fulfillmentStatus?.toUpperCase() || 'PENDING') as any,
                items: Array.isArray(o.products)
                  ? o.products.map((p: any) => ({
                      id: p.productId || p.key || 'item',
                      productTitle: p.title || 'Poster',
                      productImage: p.customUpload?.preview || 'https://res.cloudinary.com/pyjyrmry/image/upload/v1793349698/dungeons_store_assets/poster-01_24409e.jpg',
                      size: p.size || 'A4',
                      quantity: Number(p.quantity) || 1,
                      price: Number(p.price) || 0,
                    }))
                  : [],
                createdAt: o.createdAt || new Date().toISOString(),
              }));
            if (valid.length > 0) return valid;
          }
        }

        // 3. Demo fallback orders (filtered against deleted IDs so deleted ones never return)
        const defaultDemos = [
          {
            id: 'ord-101',
            orderNumber: 'DNG-7598',
            customerName: 'Aarav Sharma',
            customerEmail: 'aarav.demo@example.com',
            customerPhone: '9876543210',
            shippingAddress: { flat: 'Flat 401, Sapphire Heights', locality: 'MG Road, Indiranagar', city: 'Bengaluru', state: 'Karnataka', pincode: '560001' },
            subtotal: 790,
            shippingFee: 0,
            discount: 79,
            total: 711,
            paymentStatus: 'PAID' as any,
            paymentMethod: 'Razorpay UPI',
            fulfillmentStatus: 'PENDING' as any,
            trackingNumber: 'DELHIVERY-9921',
            items: [
              { id: 'item-1', productTitle: 'ASTA POSTER | BLACK CLOVER', productImage: 'https://res.cloudinary.com/pyjyrmry/image/upload/v1793349698/dungeons_store_assets/poster-01_24409e.jpg', size: 'A4', quantity: 2, price: 119 },
              { id: 'item-2', productTitle: 'GOJO SATORU | JUJUTSU KAISEN', productImage: 'https://res.cloudinary.com/pyjyrmry/image/upload/v1793349698/dungeons_store_assets/poster-02_2a2855.jpg', size: 'A3', quantity: 1, price: 159 },
            ],
            createdAt: new Date(Date.now() - 3600000 * 4).toISOString(),
          },
          {
            id: 'ord-102',
            orderNumber: 'DNG-7599',
            customerName: 'Priya Patel',
            customerEmail: 'priya.demo@example.com',
            customerPhone: '9876543211',
            shippingAddress: { flat: 'B-204, Green Valley', locality: 'Near City Mall, Satellite', city: 'Ahmedabad', state: 'Gujarat', pincode: '380015' },
            subtotal: 1250,
            shippingFee: 0,
            discount: 125,
            total: 1125,
            paymentStatus: 'PAID' as any,
            paymentMethod: 'Paytm UPI',
            fulfillmentStatus: 'PROCESSING' as any,
            trackingNumber: 'BLUEDART-8812',
            items: [
              { id: 'item-3', productTitle: 'MILES MORALES SPIDER-MAN', productImage: 'https://res.cloudinary.com/pyjyrmry/image/upload/v1793349699/dungeons_store_assets/poster-03_a9d962.jpg', size: 'A3', quantity: 3, price: 159 },
            ],
            createdAt: new Date(Date.now() - 3600000 * 20).toISOString(),
          },
          {
            id: 'ord-103',
            orderNumber: 'DNG-7600',
            customerName: 'Rohan Verma',
            customerEmail: 'rohan.demo@example.com',
            customerPhone: '9876543212',
            shippingAddress: { flat: 'A-12, Palm Grove', locality: 'Koregaon Park', city: 'Pune', state: 'Maharashtra', pincode: '411001' },
            subtotal: 544,
            shippingFee: 0,
            discount: 0,
            total: 544,
            paymentStatus: 'PAID' as any,
            paymentMethod: 'Google Pay',
            fulfillmentStatus: 'SHIPPED' as any,
            trackingNumber: 'EKART-4421',
            items: [
              { id: 'item-4', productTitle: 'VINTAGE PORSCHE 911 TURBO', productImage: 'https://res.cloudinary.com/pyjyrmry/image/upload/v1793349699/dungeons_store_assets/poster-04_289e1c.jpg', size: 'A4', quantity: 2, price: 119 },
            ],
            createdAt: new Date(Date.now() - 3600000 * 48).toISOString(),
          },
        ];
        return defaultDemos.filter((d) => !deletedIds.includes(d.id) && !deletedIds.includes(d.orderNumber));
      }
    } catch {
      // fallback to empty
    }
    return [];
  });

  const [products, setProducts] = useState<AdminProduct[]>(() => {
    const list = typeof window !== 'undefined' ? loadCatalogFromStorage() : fallbackCatalog;
    return list.map((p) => ({
      id: p.id,
      title: p.title,
      slug: p.slug,
      description: p.description,
      category: p.category.toLowerCase().replace(/ & /g, '-').replace(/\s+/g, '-'),
      orientation: p.orientation || 'portrait',
      price: p.price,
      compareAtPrice: p.compareAtPrice,
      images: p.images,
      tags: p.tags,
      stock: p.stock || 50,
      isBestSeller: Boolean(p.bestseller || (p as any).isBestSeller),
      isNewRelease: Boolean(p.newArrival || (p as any).isNewRelease),
      isTrending: Boolean((p as any).trending || (p as any).isTrending || (Array.isArray(p.tags) && p.tags.some((t: any) => typeof t === 'string' && t.toLowerCase() === 'trending'))),
      isActive: true,
    }));
  });

  const [coupons, setCoupons] = useState<AdminCoupon[]>(() => {
    try {
      if (typeof window !== 'undefined') {
        const custom = localStorage.getItem('dungeons_admin_coupons_custom');
        if (custom) {
          const parsed = JSON.parse(custom);
          if (Array.isArray(parsed)) return parsed;
        }
      }
    } catch {}
    return [
      { id: 'c1', code: 'STUDIO10', description: 'Extra 10% OFF on all posters', discountType: 'percentage', discountValue: 10, minSpend: 0, minQty: 1, isActive: true, createdAt: new Date().toISOString() },
      { id: 'c2', code: 'FIRST10', description: 'Welcome 10% discount for new art lovers', discountType: 'percentage', discountValue: 10, minSpend: 0, minQty: 1, isActive: true, createdAt: new Date().toISOString() },
      { id: 'c3', code: 'DUNGEONS3', description: 'Buy 2 Get 1 FREE (Special Offer)', discountType: 'percentage', discountValue: 33.33, minSpend: 200, minQty: 3, isActive: true, createdAt: new Date().toISOString() },
      { id: 'c4', code: 'POSTER5', description: 'Buy 3 Get 2 FREE (Mega Bundle)', discountType: 'percentage', discountValue: 40, minSpend: 350, minQty: 5, isActive: true, createdAt: new Date().toISOString() },
    ];
  });

  const [subscribers, setSubscribers] = useState<AdminSubscriber[]>(() => {
    try {
      if (typeof window !== 'undefined') {
        const custom = localStorage.getItem('dungeons_admin_subscribers_custom');
        if (custom) {
          const parsed = JSON.parse(custom);
          if (Array.isArray(parsed)) return parsed;
        }
      }
    } catch {}
    return [
      { id: 's1', email: 'collector.art@gmail.com', createdAt: new Date(Date.now() - 3600000 * 12).toISOString() },
      { id: 's2', email: 'rahul.designs@yahoo.com', createdAt: new Date(Date.now() - 3600000 * 36).toISOString() },
      { id: 's3', email: 'priya.sharma99@gmail.com', createdAt: new Date(Date.now() - 3600000 * 72).toISOString() },
    ];
  });

  // Filters
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('all');
  const [orderSearch, setOrderSearch] = useState('');
  const [productCategoryFilter, setProductCategoryFilter] = useState('all');
  const [productSearch, setProductSearch] = useState('');

  // Modals
  const [selectedInvoiceOrder, setSelectedInvoiceOrder] = useState<AdminOrder | null>(null);
  const [selectedCustomArtwork, setSelectedCustomArtwork] = useState<{
    orderNumber: string;
    customerName: string;
    customerPhone: string;
    shippingAddress: any;
    itemTitle: string;
    size: string;
    customUpload: any;
  } | null>(null);
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<AdminProduct | null>(null);
  const [productModalError, setProductModalError] = useState<{ title: string; message: string; statusCode?: number } | null>(null);
  const [savingProduct, setSavingProduct] = useState(false);
  const [imageCompressing, setImageCompressing] = useState(false);

  // Dynamic Categories state
  const [dynamicCats, setDynamicCats] = useState<DynamicPosterCategory[]>(getDynamicPosterCategories);

  const allAdminCategoryFilters = useMemo(() => {
    return [
      { slug: 'all', label: 'All' },
      ...storeCategories.map((c) => ({ slug: c.slug, label: c.name })),
      ...dynamicCats
        .filter((d) => !storeCategories.some((s) => s.slug === d.slug))
        .map((c) => ({ slug: c.slug, label: c.name || c.title })),
    ];
  }, [dynamicCats]);
  const [isCustomCategoryMode, setIsCustomCategoryMode] = useState(false);
  const [customCategoryInput, setCustomCategoryInput] = useState('');

  useEffect(() => {
    const handler = () => {
      setDynamicCats(getDynamicPosterCategories());
    };
    window.addEventListener('dungeons:categories-updated', handler);
    return () => window.removeEventListener('dungeons:categories-updated', handler);
  }, []);

  const [productType, setProductType] = useState<'product' | 'poster' | 'wallart'>('product');

  const defaultProductFormData = {
    title: '',
    slug: '',
    description: 'Crafted with premium high-definition silver float glass and a modern curved wavy frame. Includes dual heavy-duty wall anchors.',
    category: 'mirrors',
    orientation: 'portrait',
    price: 1499,
    compareAtPrice: 2999,
    sizePrices: {
      Standard: 1499,
      A5: 79,
      A4: 119,
      A3: 179,
    } as Record<string, number>,
    sizeComparePrices: {
      Standard: 2999,
      A5: 159,
      A4: 239,
      A3: 359,
    } as Record<string, number>,
    images: ['https://res.cloudinary.com/pyjyrmry/image/upload/v1793349694/dungeons_store_assets/circle-6_71a8b7.jpg'],
    availableSizes: ['A5', 'A4', 'A3'] as string[],
    frameColors: ['Black'] as string[],
    frameImages: {} as Record<string, string>,
    wallArtCategory: '' as string,
    tags: 'mirrors, aesthetic, home decor',
    stock: 25,
    isBestSeller: true,
    isNewRelease: false,
    isTrending: false,
    rating: 4.9,
    reviewsCount: 0,
  };

  const defaultPosterFormData = {
    title: '',
    slug: '',
    description: 'Printed on 300 GSM Archival Matte Paper with vivid fade-resistant inks. Perfect for bedroom walls and gaming setups.',
    category: 'anime',
    orientation: 'portrait',
    price: 79,
    compareAtPrice: 159,
    sizePrices: {
      A5: 79,
      A4: 119,
      A3: 179,
    } as Record<string, number>,
    sizeComparePrices: {
      A5: 159,
      A4: 239,
      A3: 359,
    } as Record<string, number>,
    images: ['https://res.cloudinary.com/pyjyrmry/image/upload/v1793349698/dungeons_store_assets/poster-01_24409e.jpg'],
    availableSizes: ['A5', 'A4', 'A3'] as string[],
    frameColors: ['Black'] as string[],
    frameImages: {} as Record<string, string>,
    wallArtCategory: '' as string,
    tags: 'anime, poster, art',
    stock: 50,
    isBestSeller: true,
    isNewRelease: false,
    isTrending: false,
    rating: 4.9,
    reviewsCount: 0,
  };

  // Wall Art Catalog: Small / Medium / Large canvas pricing (category 'wall-art')
  const defaultWallArtFormData = {
    ...defaultPosterFormData,
    description: 'Gallery-wrapped canvas on a solid wooden frame. Fade-resistant, vivid print. Ready to hang with hooks included.',
    category: 'wall-art',
    price: 699,
    compareAtPrice: 1399,
    sizePrices: { A4: 699 } as Record<string, number>,
    sizeComparePrices: { A4: 1399 } as Record<string, number>,
    availableSizes: ['A4'] as string[],
    frameColors: ['Black'] as string[],
    frameImages: {} as Record<string, string>,
    wallArtCategory: WALL_ART_CATEGORIES[0].slug,
    images: ['https://res.cloudinary.com/pyjyrmry/image/upload/v1793349694/dungeons_store_assets/circle-2_3df893.jpg'],
    tags: 'wall art, canvas, home decor',
    stock: 25,
    reviewsCount: 0,
  };

  const [productFormData, setProductFormData] = useState(defaultProductFormData);

  const [isCouponModalOpen, setIsCouponModalOpen] = useState(false);
  const [couponFormData, setCouponFormData] = useState({
    code: '',
    description: '',
    discountType: 'percentage' as 'percentage' | 'fixed',
    discountValue: 10,
    minSpend: 0,
    minQty: 1,
  });
  const [editingCoupon, setEditingCoupon] = useState<AdminCoupon | null>(null);

  // Manual Order Creation & Edit States
  const [isCreateOrderModalOpen, setIsCreateOrderModalOpen] = useState(false);
  const defaultOrderFormData = {
    customerName: '',
    customerEmail: '',
    customerPhone: '',
    flat: '',
    locality: '',
    city: '',
    state: '',
    pincode: '',
    itemTitle: 'CUSTOM WALL POSTER',
    size: 'A4',
    quantity: 1,
    price: 119,
    paymentStatus: 'PAID' as 'PAID' | 'PENDING' | 'FAILED',
    paymentMethod: 'UPI / Razorpay',
    fulfillmentStatus: 'PENDING' as 'PENDING' | 'PROCESSING' | 'SHIPPED' | 'DELIVERED',
    trackingNumber: '',
    notes: '',
  };
  const [orderFormData, setOrderFormData] = useState(defaultOrderFormData);
  const [editingOrder, setEditingOrder] = useState<AdminOrder | null>(null);

  // Subscriber Add Modal State
  const [isSubscriberModalOpen, setIsSubscriberModalOpen] = useState(false);
  const [newSubscriberEmail, setNewSubscriberEmail] = useState('');

  // Password change state
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [pwChangeLoading, setPwChangeLoading] = useState(false);

  // Client-side Canvas Image Compressor: Resizes large high-res camera photos to max 850x1050px
  // at 72% JPEG quality (~40KB-60KB), allowing 100+ posters without hitting localStorage limits!
  const compressImageFile = (file: File, maxWidth = 850, maxHeight = 1050, quality = 0.72): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Failed to read image file'));
      reader.onload = (e) => {
        const img = new Image();
        img.onerror = () => reject(new Error('Failed to parse uploaded image'));
        img.onload = () => {
          let width = img.width;
          let height = img.height;

          if (width > maxWidth || height > maxHeight) {
            if (width > height) {
              height = Math.round((height * maxWidth) / width);
              width = maxWidth;
            } else {
              width = Math.round((width * maxHeight) / height);
              height = maxHeight;
            }
          }

          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(e.target?.result as string);
            return;
          }

          ctx.drawImage(img, 0, 0, width, height);
          const compressedDataUrl = canvas.toDataURL('image/jpeg', quality);
          resolve(compressedDataUrl);
        };
        img.src = e.target?.result as string;
      };
      reader.readAsDataURL(file);
    });
  };

  const handleImageFileUpload = async (file: File) => {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/jpg', 'image/webp'].includes(file.type)) {
      showToast('Error 400: Please upload a valid JPG, PNG, or WEBP image.');
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      showToast('Error 413: Artwork file size must be under 20MB.');
      return;
    }

    try {
      setImageCompressing(true);
      showToast('Compressing poster artwork for instant loading...');
      const compressedDataUrl = await compressImageFile(file);
      setProductFormData((prev) => ({
        ...prev,
        images: [compressedDataUrl],
      }));
      setProductModalError(null);
      showToast('Artwork image attached and optimized!');
    } catch (err: any) {
      showToast(`Error: ${err.message || 'Image processing failed'}`);
    } finally {
      setImageCompressing(false);
    }
  };

  // Product page info (features / notes / shipping) written per product
  const [productDetails, setProductDetails] = useState<ProductDetails>(() => getDefaultProductDetails(true));
  const [productDetailsLoading, setProductDetailsLoading] = useState(false);
  const productDetailsRequestRef = useRef(0);
  const loadProductDetails = async (productId: string, isPosterItem: boolean) => {
    const requestId = ++productDetailsRequestRef.current;
    setProductDetails(getDefaultProductDetails(isPosterItem));
    setProductDetailsLoading(true);
    try {
      const res = await authFetch(`/api/admin/product-details/${encodeURIComponent(productId)}`);
      const data = await res.json().catch(() => ({}));
      const saved = normalizeProductDetails(data?.details);
      if (requestId === productDetailsRequestRef.current && saved) setProductDetails(saved);
    } catch {
      /* keep the standard text */
    } finally {
      if (requestId === productDetailsRequestRef.current) setProductDetailsLoading(false);
    }
  };

  const [frameImageBusy, setFrameImageBusy] = useState<string | null>(null);
  const setFrameImage = (color: string, value: string) => {
    setProductFormData((prev: any) => ({ ...prev, frameImages: { ...(prev.frameImages || {}), [color]: value } }));
  };
  const handleFrameImageUpload = async (color: string, file: File) => {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/jpg', 'image/webp'].includes(file.type)) {
      showToast('Error 400: Please upload a valid JPG, PNG, or WEBP image.');
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      showToast('Error 413: Image must be under 20MB.');
      return;
    }
    try {
      setFrameImageBusy(color);
      const dataUrl = await compressImageFile(file, 1000, 1250, 0.8);
      setFrameImage(color, dataUrl);
      showToast(`${color} frame photo attached. Save the wall art to publish it.`);
    } catch (err: any) {
      showToast(`Error: ${err.message || 'Image processing failed'}`);
    } finally {
      setFrameImageBusy(null);
    }
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 4000);
  };

  const handlePrintInvoice = () => {
    const originalTitle = document.title;
    document.title = '';
    window.print();
    setTimeout(() => {
      document.title = originalTitle;
    }, 1500);
  };

  // Authenticated fetch wrapper
  const authFetch = async (url: string, options: RequestInit = {}) => {
    const headers = new Headers(options.headers || {});
    if (authToken) {
      headers.set('Authorization', `Bearer ${authToken}`);
      headers.set('x-admin-token', authToken);
    }
    headers.set('Content-Type', 'application/json');

    try {
      const res = await fetch(url, { ...options, headers });
      if (res.status === 401) {
        handleSignOut('Admin session expired. Please sign in again.');
        throw new Error('Unauthorized');
      }
      return res;
    } catch (err: any) {
      if (err.message === 'Unauthorized') throw err;
      return new Response(JSON.stringify({ success: false, fallback: true }), { status: 503 });
    }
  };

  // -------------------------------------------------------------
  // AUTHENTICATION HANDLERS
  // -------------------------------------------------------------
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginLoading(true);
    setLoginError('');

    const trimmedEmail = loginEmail.trim().toLowerCase();
    const trimmedPw = loginPassword;
    const trimmedKey = loginAdminKey.trim();

    try {
      const payload = loginMode === 'key'
        ? { adminKey: trimmedKey }
        : { email: trimmedEmail, password: trimmedPw };

      // 1. Try to call backend auth endpoint if online
      try {
        const res = await fetch('/api/admin/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });

        const contentType = res.headers.get('content-type');
        if (contentType && contentType.includes('application/json')) {
          const data = await res.json();
          if (res.ok && data.success && data.token) {
            setAuthToken(data.token);
            setAdminUser(data.admin);
            localStorage.setItem('dungeons_admin_token', data.token);
            localStorage.setItem('dungeons_admin_user', JSON.stringify(data.admin));
            showToast(`Welcome back, ${data.admin.name}!`);
            return;
          } else if (!res.ok) {
            setLoginError(data.error || 'Invalid credentials. Please verify your email and password.');
            return;
          }
        }
      } catch {
        // Backend offline or unreachable (e.g. static hosting on Cloudflare/Vercel)
      }

      // Authentication is only ever decided by the server. (A former browser-side
      // fallback compared against credentials embedded in the public JS bundle.)
      setLoginError('Admin authentication service is unavailable. Please try again.');
    } catch {
      setLoginError('Authentication error. Please retry.');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleSignOut = (msg = 'Signed out of admin portal.') => {
    setAuthToken(null);
    setAdminUser(null);
    localStorage.removeItem('dungeons_admin_token');
    localStorage.removeItem('dungeons_admin_user');
    sessionStorage.removeItem('dungeons_admin_token');
    sessionStorage.removeItem('dungeons_admin_user');
    showToast(msg);
  };

  // -------------------------------------------------------------
  // LOAD ADMIN DATA
  // -------------------------------------------------------------
  const loadAdminData = async () => {
    if (!authToken) return;
    setRefreshing(true);
    try {
      const [statsRes, ordersRes, productsRes, couponsRes, subsRes] = await Promise.allSettled([
        authFetch('/api/admin/stats'),
        authFetch('/api/admin/orders'),
        authFetch('/api/admin/products'),
        authFetch('/api/admin/coupons'),
        authFetch('/api/admin/subscribers'),
      ]);

      if (statsRes.status === 'fulfilled' && statsRes.value.ok) {
        const contentType = statsRes.value.headers.get('content-type');
        if (contentType && contentType.includes('application/json')) {
          const d = await statsRes.value.json();
          if (d.success) {
            setStats(d.stats);
            if (Array.isArray(d.salesTrend) && d.salesTrend.length > 0) setSalesTrend(d.salesTrend);
          }
        }
      }

      if (ordersRes.status === 'fulfilled' && ordersRes.value.ok) {
        const contentType = ordersRes.value.headers.get('content-type');
        if (contentType && contentType.includes('application/json')) {
          const d = await ordersRes.value.json();
          if (d.success && Array.isArray(d.orders)) {
            const deletedIds: string[] = JSON.parse(localStorage.getItem('dungeons_deleted_orders') || '[]');
            const normalizedOrders: AdminOrder[] = d.orders
              .filter((o: any) => !deletedIds.includes(o.id) && !deletedIds.includes(o.orderNumber))
              .map((o: any) => ({
                ...o,
                items: (o.items || []).map((i: any) => ({
                  id: i.id || i.productId || 'item',
                  productTitle: i.title || i.productTitle || 'Poster',
                  title: i.title || i.productTitle || 'Poster',
                  productImage: i.customUpload?.preview || i.productImage || 'https://res.cloudinary.com/pyjyrmry/image/upload/v1793349698/dungeons_store_assets/poster-01_24409e.jpg',
                  size: i.size || 'A4',
                  quantity: Number(i.quantity) || 1,
                  price: Number(i.price) || 0,
                  orientation: i.orientation || 'portrait',
                  customUpload: i.customUpload || null,
                })),
              }));
            setOrders(normalizedOrders);
          }
        }
      }

      if (productsRes.status === 'fulfilled' && productsRes.value.ok) {
        const contentType = productsRes.value.headers.get('content-type');
        if (contentType && contentType.includes('application/json')) {
          const d = await productsRes.value.json();
          if (d.success && Array.isArray(d.products)) {
            setProducts(d.products);
            setStats((prev) => ({ ...prev, totalProducts: d.products.length }));
          }
        }
      }

      if (couponsRes.status === 'fulfilled' && couponsRes.value.ok) {
        const contentType = couponsRes.value.headers.get('content-type');
        if (contentType && contentType.includes('application/json')) {
          const d = await couponsRes.value.json();
          if (d.success && Array.isArray(d.coupons) && d.coupons.length > 0) setCoupons(d.coupons);
        }
      }

      if (subsRes.status === 'fulfilled' && subsRes.value.ok) {
        const contentType = subsRes.value.headers.get('content-type');
        if (contentType && contentType.includes('application/json')) {
          const d = await subsRes.value.json();
          if (d.success && Array.isArray(d.subscribers) && d.subscribers.length > 0) setSubscribers(d.subscribers);
        }
      }
    } catch (err) {
      console.warn('Admin sync notice:', err);
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (authToken) {
      loadAdminData();
    }
  }, [authToken]);

  // -------------------------------------------------------------
  // MUTATION HANDLERS
  // -------------------------------------------------------------
  const handleUpdateOrderStatus = async (
    orderId: string,
    updates: { fulfillmentStatus?: string; paymentStatus?: string; trackingNumber?: string }
  ) => {
    try {
      try {
        await authFetch(`/api/admin/orders/${orderId}/status`, {
          method: 'PATCH',
          body: JSON.stringify(updates),
        }).catch(() => {});
      } catch {}

      setOrders((prev) => {
        const next = prev.map((o) =>
          o.id === orderId
            ? {
                ...o,
                fulfillmentStatus: (updates.fulfillmentStatus?.toUpperCase() as any) || o.fulfillmentStatus,
                paymentStatus: (updates.paymentStatus?.toUpperCase() as any) || o.paymentStatus,
                trackingNumber: updates.trackingNumber !== undefined ? updates.trackingNumber : o.trackingNumber,
              }
            : o
        );
        try {
          localStorage.setItem('dungeons_admin_orders_custom', JSON.stringify(next));
        } catch (e) {}
        return next;
      });
      showToast('Order status updated successfully!');
    } catch (err: any) {
      showToast(`Error 500: Could not reach server to update order (${err.message})`);
    }
  };

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderFormData.customerName.trim()) {
      showToast('Error: Customer name is required');
      return;
    }
    const orderNumber = `DNG-${Math.floor(1000 + Math.random() * 9000)}`;
    const total = (Number(orderFormData.price) || 0) * (Number(orderFormData.quantity) || 1);
    const newOrder: AdminOrder = {
      id: `ord-${Date.now()}`,
      orderNumber,
      customerName: orderFormData.customerName.trim(),
      customerEmail: orderFormData.customerEmail.trim() || 'customer@example.com',
      customerPhone: orderFormData.customerPhone.trim() || '9876543210',
      shippingAddress: {
        flat: orderFormData.flat.trim() || 'Flat / Suite',
        locality: orderFormData.locality.trim() || 'Locality / Area',
        city: orderFormData.city.trim() || 'City',
        state: orderFormData.state.trim() || 'State',
        pincode: orderFormData.pincode.trim() || 'Pincode',
      },
      subtotal: total,
      shippingFee: 0,
      discount: 0,
      total,
      paymentStatus: orderFormData.paymentStatus,
      paymentMethod: orderFormData.paymentMethod,
      fulfillmentStatus: orderFormData.fulfillmentStatus,
      trackingNumber: orderFormData.trackingNumber.trim() || undefined,
      notes: orderFormData.notes.trim() || undefined,
      items: [
        {
          id: `item-${Date.now()}`,
          productTitle: orderFormData.itemTitle.trim() || 'Custom Wall Poster',
          title: orderFormData.itemTitle.trim() || 'Custom Wall Poster',
          size: orderFormData.size,
          quantity: Number(orderFormData.quantity) || 1,
          price: Number(orderFormData.price) || 0,
          productImage: 'https://res.cloudinary.com/pyjyrmry/image/upload/v1793349698/dungeons_store_assets/poster-01_24409e.jpg',
        },
      ],
      createdAt: new Date().toISOString(),
    };

    try {
      await authFetch('/api/admin/orders', {
        method: 'POST',
        body: JSON.stringify(newOrder),
      }).catch(() => {});
    } catch {}

    setOrders((prev) => {
      const next = [newOrder, ...prev];
      try {
        localStorage.setItem('dungeons_admin_orders_custom', JSON.stringify(next));
      } catch (err) {}
      return next;
    });

    setIsCreateOrderModalOpen(false);
    setOrderFormData(defaultOrderFormData);
    showToast(`Order #${orderNumber} created successfully!`);
  };

  const handleUpdateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOrder) return;

    try {
      await authFetch(`/api/admin/orders/${editingOrder.id}`, {
        method: 'PUT',
        body: JSON.stringify(editingOrder),
      }).catch(() => {});
    } catch {}

    setOrders((prev) => {
      const next = prev.map((o) => (o.id === editingOrder.id ? editingOrder : o));
      try {
        localStorage.setItem('dungeons_admin_orders_custom', JSON.stringify(next));
      } catch (err) {}
      return next;
    });

    setEditingOrder(null);
    showToast(`Order #${editingOrder.orderNumber} updated successfully!`);
  };

  const handleDeleteOrder = async (orderId: string) => {
    const target = orders.find((o) => o.id === orderId);
    const orderNum = target ? target.orderNumber : orderId;
    if (!window.confirm(`Delete order #${orderNum} permanently?`)) return;

    try {
      await authFetch(`/api/admin/orders/${orderId}`, { method: 'DELETE' }).catch(() => {});
    } catch {}

    // 1. Remove from orders state
    setOrders((prev) => {
      const next = prev.filter((o) => o.id !== orderId && o.orderNumber !== orderId);
      try {
        localStorage.setItem('dungeons_admin_orders_custom', JSON.stringify(next));
      } catch (err) {}
      return next;
    });

    // 2. Add to dungeons_deleted_orders in localStorage so demo orders never return
    try {
      const deletedIds: string[] = JSON.parse(localStorage.getItem('dungeons_deleted_orders') || '[]');
      if (!deletedIds.includes(orderId)) deletedIds.push(orderId);
      if (target?.orderNumber && !deletedIds.includes(target.orderNumber)) deletedIds.push(target.orderNumber);
      localStorage.setItem('dungeons_deleted_orders', JSON.stringify(deletedIds));

      // 3. Clean from storefront orders in poster-studio-store-v2
      const raw = localStorage.getItem('poster-studio-store-v2');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.orders)) {
          parsed.orders = parsed.orders.filter((o: any) => o.id !== orderId && o.orderNumber !== orderId);
          localStorage.setItem('poster-studio-store-v2', JSON.stringify(parsed));
        }
      }
    } catch (e) {}

    showToast(`Order #${orderNum} deleted permanently!`);
  };

  const handleCreateSubscriber = async (e: React.FormEvent) => {
    e.preventDefault();
    const email = newSubscriberEmail.trim().toLowerCase();
    if (!email || !email.includes('@')) {
      showToast('Error: Please enter a valid email address');
      return;
    }
    const newSub: AdminSubscriber = {
      id: `s-${Date.now()}`,
      email,
      createdAt: new Date().toISOString(),
    };

    try {
      await authFetch('/api/admin/subscribers', {
        method: 'POST',
        body: JSON.stringify({ email }),
      }).catch(() => {});
    } catch {}

    setSubscribers((prev) => {
      const next = [newSub, ...prev.filter((s) => s.email.toLowerCase() !== email)];
      try {
        localStorage.setItem('dungeons_admin_subscribers_custom', JSON.stringify(next));
      } catch (e) {}
      return next;
    });

    setNewSubscriberEmail('');
    setIsSubscriberModalOpen(false);
    showToast(`Subscriber ${email} added successfully!`);
  };

  const handleDeleteSubscriber = async (subId: string, email: string) => {
    if (!window.confirm(`Delete subscriber ${email}?`)) return;

    try {
      await authFetch(`/api/admin/subscribers/${subId}`, { method: 'DELETE' }).catch(() => {});
    } catch {}

    setSubscribers((prev) => {
      const next = prev.filter((s) => s.id !== subId && s.email !== email);
      try {
        localStorage.setItem('dungeons_admin_subscribers_custom', JSON.stringify(next));
      } catch (e) {}
      return next;
    });

    showToast(`Subscriber ${email} removed.`);
  };

  const handleDeleteCategory = (catSlug: string, catName: string) => {
    if (!window.confirm(`Delete custom category "${catName}"?`)) return;
    deleteDynamicPosterCategory(catSlug);
    setDynamicCats(getDynamicPosterCategories());
    if (productCategoryFilter === catSlug) {
      setProductCategoryFilter('all');
    }
    showToast(`Category "${catName}" removed.`);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProduct(true);
    setProductModalError(null);

    let finalCategory = productFormData.category;
    if (isCustomCategoryMode && customCategoryInput.trim()) {
      const added = addDynamicPosterCategory(customCategoryInput.trim());
      finalCategory = added.slug;
      setDynamicCats(getDynamicPosterCategories());
    }

    const isWallArtItem = productType === 'wallart';
    if (isWallArtItem) finalCategory = 'wall-art';
    const isCurrentProduct = !isWallArtItem && (productType === 'product' || !isPosterCategory(finalCategory));

    // 1. Validation
    if (!productFormData.title || productFormData.title.trim().length < 2) {
      setProductModalError({
        title: 'Error 400 (Bad Request)',
        message: `${isCurrentProduct ? 'Product' : 'Poster'} title must be at least 2 characters.`,
        statusCode: 400,
      });
      setSavingProduct(false);
      return;
    }

    if (!productFormData.images || !productFormData.images[0] || !productFormData.images[0].trim()) {
      setProductModalError({
        title: 'Error 400 (Bad Request)',
        message: `Please provide or upload a ${isCurrentProduct ? 'product' : 'poster'} image.`,
        statusCode: 400,
      });
      setSavingProduct(false);
      return;
    }

    // Sizes / frame colours offered to customers
    if ((productType === 'poster' || productType === 'wallart') && !(productFormData.availableSizes || []).length) {
      setProductModalError({ title: 'Error 400 (Bad Request)', message: 'Select at least one size customers can buy.', statusCode: 400 });
      setSavingProduct(false);
      return;
    }
    if (productType === 'wallart') {
      if (!productFormData.wallArtCategory) {
        setProductModalError({ title: 'Error 400 (Bad Request)', message: 'Choose a wall art category.', statusCode: 400 });
        setSavingProduct(false);
        return;
      }
      if (!(productFormData.frameColors || []).length) {
        setProductModalError({ title: 'Error 400 (Bad Request)', message: 'Select at least one frame colour customers can choose.', statusCode: 400 });
        setSavingProduct(false);
        return;
      }
      const missing = (productFormData.availableSizes || []).filter((sz) => !(Number(productFormData.sizePrices?.[sz]) > 0));
      if (missing.length) {
        setProductModalError({ title: 'Error 400 (Bad Request)', message: `Enter a selling price for ${missing.join(', ')}.`, statusCode: 400 });
        setSavingProduct(false);
        return;
      }
    }

    // Auto-clean URL slug: alphanumeric and hyphens only
    const safeSlug = (productFormData.slug || productFormData.title)
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)+/g, '');

    const cleanTags = (typeof productFormData.tags === 'string'
      ? productFormData.tags.split(',').map((t) => t.trim()).filter(Boolean)
      : Array.isArray(productFormData.tags) ? productFormData.tags : [])
      .filter((t) => !t.startsWith('rating:') && !t.startsWith('reviews:') && !t.startsWith(AVAILABLE_SIZE_TAG) && !t.startsWith(FRAME_COLOR_TAG) && !t.startsWith(WALL_ART_CATEGORY_TAG) && !t.startsWith(WALL_ART_CATEGORY_NAME_TAG) && !t.startsWith(FRAME_IMAGE_TAG));

    const ratingVal = Number(productFormData.rating) || 4.9;
    const reviewsVal = Number(productFormData.reviewsCount) >= 0 ? Number(productFormData.reviewsCount) : (isCurrentProduct ? 48 : 148);
    cleanTags.push(`rating:${ratingVal}`);
    cleanTags.push(`reviews:${reviewsVal}`);
    if (productType === 'poster' || productType === 'wallart') {
      for (const sz of productFormData.availableSizes || []) cleanTags.push(`${AVAILABLE_SIZE_TAG}${sz}`);
    }
    if (productType === 'wallart') {
      for (const color of productFormData.frameColors || []) cleanTags.push(`${FRAME_COLOR_TAG}${color}`);
      // One photo per frame colour. Kept even if the colour is switched off, so nothing uploaded is lost.
      for (const color of WALL_ART_FRAME_COLORS) {
        const img = ((productFormData as any).frameImages || {})[color];
        if (typeof img === 'string' && img.trim()) cleanTags.push(`${FRAME_IMAGE_TAG}${color}:${img.trim()}`);
      }
      if (productFormData.wallArtCategory) {
        cleanTags.push(`${WALL_ART_CATEGORY_TAG}${productFormData.wallArtCategory}`);
        // Admin-added categories also keep their display name so the store can label them
        if (!WALL_ART_CATEGORIES.some((c) => c.slug === productFormData.wallArtCategory)) {
          const catName = cleanWallArtCategoryName(wallArtCategoryList.find((c) => c.slug === productFormData.wallArtCategory)?.name || '');
          if (catName) cleanTags.push(`${WALL_ART_CATEGORY_NAME_TAG}${catName}`);
        }
      }
    }
    if (productFormData.isTrending && !cleanTags.some((t: string) => t.toLowerCase() === 'trending')) {
      cleanTags.push('trending');
    }

    // Automatically activate circle category if product belongs to it
    setActiveCategorySlug(finalCategory, true);

    // Wall art: a price for every size the admin offers
    const wallArtSizesOn = WALL_ART_DISPLAY_SIZES.filter((sz) => (productFormData.availableSizes || []).includes(sz));
    const wallArtPrices: Record<string, number> = {};
    const wallArtCompare: Record<string, number> = {};
    for (const sz of wallArtSizesOn) {
      wallArtPrices[sz] = Number(productFormData.sizePrices?.[sz]) || 699;
      wallArtCompare[sz] = Number(productFormData.sizeComparePrices?.[sz]) || Math.round(wallArtPrices[sz] * 2);
    }
    const wallArtFirstSize = wallArtSizesOn[0] || 'A4';

    const sellingPrice = isWallArtItem
      ? (wallArtPrices[wallArtFirstSize] || 699)
      : isCurrentProduct
      ? (Number(productFormData.price) || 999)
      : (Number(productFormData.sizePrices?.A5) || Number(productFormData.price) || 79);

    const comparePrice = isWallArtItem
      ? (wallArtCompare[wallArtFirstSize] || 1399)
      : isCurrentProduct
      ? (Number(productFormData.compareAtPrice) || Math.round(sellingPrice * 2))
      : (Number(productFormData.sizeComparePrices?.A5) || Number(productFormData.compareAtPrice) || Math.round(sellingPrice * 2));

    const effectiveSizePrices = isWallArtItem
      ? wallArtPrices
      : isCurrentProduct
      ? { Standard: sellingPrice }
      : (productFormData.sizePrices || { A5: 79, A4: 119, A3: 179 });

    const effectiveSizeComparePrices = isWallArtItem
      ? wallArtCompare
      : isCurrentProduct
      ? { Standard: comparePrice }
      : (productFormData.sizeComparePrices || { A5: 159, A4: 239, A3: 359 });

    const payload: AdminProduct = {
      id: editingProduct ? editingProduct.id : `prod-custom-${Date.now()}`,
      ...productFormData,
      category: finalCategory,
      slug: safeSlug,
      description: productFormData.description?.trim() || '',
      price: sellingPrice,
      compareAtPrice: comparePrice,
      sizePrices: effectiveSizePrices,
      sizeComparePrices: effectiveSizeComparePrices,
      stock: Number(productFormData.stock) >= 0 ? Number(productFormData.stock) : (isCurrentProduct ? 25 : 50),
      tags: cleanTags,
      rating: ratingVal,
      reviewsCount: reviewsVal,
      isTrending: Boolean(productFormData.isTrending),
      isActive: true,
    };

    const serverPayload = {
      title: payload.title,
      slug: payload.slug,
      description: payload.description || '',
      category: finalCategory.toLowerCase().replace(/ & /g, '-').replace(/\s+/g, '-'),
      orientation: payload.orientation || 'portrait',
      price: payload.price,
      compareAtPrice: payload.compareAtPrice,
      sizePrices: payload.sizePrices || null,
      sizeComparePrices: payload.sizeComparePrices || null,
      images: payload.images,
      tags: cleanTags,
      stock: payload.stock,
      isBestSeller: Boolean(payload.isBestSeller),
      isNewRelease: Boolean(payload.isNewRelease),
      isTrending: Boolean(payload.isTrending),
      isActive: true,
    };

    try {
      const url = editingProduct ? `/api/admin/products/${editingProduct.id}` : '/api/admin/products';
      const method = editingProduct ? 'PUT' : 'POST';

      let resData: any = {};
      try {
        const res = await authFetch(url, {
          method,
          body: JSON.stringify(serverPayload),
        });

        if (res.ok) {
          resData = await res.json().catch(() => ({}));
        } else if (res.status === 401 || res.status === 403) {
          const errData = await res.json().catch(() => ({}));
          setProductModalError({
            title: `Authentication Error`,
            message: errData.error || 'Admin session expired. Please sign in again.',
            statusCode: res.status,
          });
          setSavingProduct(false);
          return;
        } else if (res.status === 400) {
          const errData = await res.json().catch(() => ({}));
          setProductModalError({
            title: `Validation Error`,
            message: errData.error || 'Invalid poster data. Please check all required fields.',
            statusCode: 400,
          });
          setSavingProduct(false);
          return;
        }
        // If 405 (Cloudflare static SPA hosting) or 503/404, fall through gracefully to client catalog save
      } catch {
        // Backend offline or unreachable
      }

      const savedProduct: AdminProduct = resData.product || { ...payload, id: payload.id };

      // Update shared catalog
      saveSingleProduct({
        id: savedProduct.id,
        slug: savedProduct.slug,
        title: savedProduct.title,
        description: savedProduct.description || '',
        category: (savedProduct.category || '').toUpperCase(),
        collection: (savedProduct.category || '').toLowerCase(),
        images: savedProduct.images,
        price: savedProduct.price,
        compareAtPrice: savedProduct.compareAtPrice || (savedProduct.price * 2 - 1),
        sizePrices: savedProduct.sizePrices,
        sizeComparePrices: savedProduct.sizeComparePrices,
        stock: savedProduct.stock,
        orientation: (savedProduct.orientation as any) || 'portrait',
        tags: savedProduct.tags,
        rating: payload.rating,
        reviewsCount: payload.reviewsCount,
        bestseller: savedProduct.isBestSeller,
        newArrival: savedProduct.isNewRelease,
        trending: Boolean(savedProduct.isTrending || payload.isTrending),
      });

      // Save the product page info (features / notes / shipping). Only for products from the
      // Product Catalog: posters and wall art always show the standard text.
      let detailsWarning = '';
      if (productType === 'product') try {
        const detailsRes = await authFetch(`/api/admin/product-details/${encodeURIComponent(savedProduct.id)}`, {
          method: 'PUT',
          body: JSON.stringify(productDetails),
        });
        if (!detailsRes.ok) {
          const detailsData = await detailsRes.json().catch(() => ({}));
          detailsWarning = detailsData?.error || 'Product page information was not saved.';
        }
      } catch (detailsErr: any) {
        if (detailsErr?.message !== 'Unauthorized') detailsWarning = 'Product page information was not saved.';
      }

      // Update React Admin state
      const itemLabel = isWallArtItem ? 'Wall art' : isCurrentProduct ? 'Product' : 'Poster';
      if (editingProduct) {
        setProducts((prev) => prev.map((p) => (p.id === editingProduct.id ? savedProduct : p)));
        showToast(`${itemLabel} "${savedProduct.title}" updated successfully!`);
      } else {
        setProducts((prev) => [savedProduct, ...prev]);
        showToast(`New ${itemLabel.toLowerCase()} "${savedProduct.title}" saved successfully!`);
      }
      if (detailsWarning) showToast(`Saved, but: ${detailsWarning}`);

      setIsProductModalOpen(false);
      setEditingProduct(null);
      setProductModalError(null);
      setIsCustomCategoryMode(false);
      setCustomCategoryInput('');
      setProductFormData(defaultProductFormData);
    } catch (err: any) {
      setProductModalError({
        title: 'Connection Error',
        message: err.message || 'Could not connect to database server.',
        statusCode: 500,
      });
    } finally {
      setSavingProduct(false);
    }
  };

  const handleDeleteProduct = async (productId: string) => {
    if (!window.confirm('Are you sure you want to delete this poster permanently?')) return;
    try {
      await authFetch(`/api/admin/products/${productId}`, { method: 'DELETE' }).catch(() => {});
    } catch {
      // Backend offline or static hosting
    }
    setProducts((prev) => prev.filter((p) => p.id !== productId && p.slug !== productId));
    deleteSingleProduct(productId);
    showToast('Poster deleted successfully!');
  };

  const handleSaveCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponFormData.code.trim()) {
      showToast('Error: Coupon code is required');
      return;
    }

    if (editingCoupon) {
      const updatedCoupon: AdminCoupon = {
        ...editingCoupon,
        code: couponFormData.code.trim().toUpperCase(),
        description: couponFormData.description.trim(),
        discountType: couponFormData.discountType,
        discountValue: Number(couponFormData.discountValue) || 10,
        minSpend: Number(couponFormData.minSpend) || 0,
        minQty: Number(couponFormData.minQty) || 1,
      };

      try {
        await authFetch(`/api/admin/coupons/${editingCoupon.id}`, {
          method: 'PUT',
          body: JSON.stringify(updatedCoupon),
        }).catch(() => {});
      } catch {}

      setCoupons((prev) => {
        const next = prev.map((c) => (c.id === editingCoupon.id ? updatedCoupon : c));
        try {
          localStorage.setItem('dungeons_admin_coupons_custom', JSON.stringify(next));
        } catch (err) {}
        return next;
      });

      setEditingCoupon(null);
      setIsCouponModalOpen(false);
      showToast(`Voucher ${updatedCoupon.code} updated successfully!`);
    } else {
      const newCoupon: AdminCoupon = {
        id: `c-${Date.now()}`,
        code: couponFormData.code.trim().toUpperCase(),
        description: couponFormData.description.trim(),
        discountType: couponFormData.discountType,
        discountValue: Number(couponFormData.discountValue) || 10,
        minSpend: Number(couponFormData.minSpend) || 0,
        minQty: Number(couponFormData.minQty) || 1,
        isActive: true,
        createdAt: new Date().toISOString(),
      };

      try {
        await authFetch('/api/admin/coupons', {
          method: 'POST',
          body: JSON.stringify(newCoupon),
        }).catch(() => {});
      } catch {}

      setCoupons((prev) => {
        const next = [newCoupon, ...prev];
        try {
          localStorage.setItem('dungeons_admin_coupons_custom', JSON.stringify(next));
        } catch (err) {}
        return next;
      });

      setIsCouponModalOpen(false);
      setCouponFormData({
        code: '',
        description: '',
        discountType: 'percentage',
        discountValue: 10,
        minSpend: 0,
        minQty: 1,
      });
      showToast(`Voucher ${newCoupon.code} created successfully!`);
    }
  };

  const handleToggleCoupon = async (couponId: string) => {
    try {
      await authFetch(`/api/admin/coupons/${couponId}/toggle`, { method: 'PATCH' }).catch(() => {});
    } catch {}

    setCoupons((prev) => {
      const next = prev.map((c) => (c.id === couponId ? { ...c, isActive: !c.isActive } : c));
      try {
        localStorage.setItem('dungeons_admin_coupons_custom', JSON.stringify(next));
      } catch (err) {}
      return next;
    });
    showToast('Coupon status updated');
  };

  const handleDeleteCoupon = async (couponId: string) => {
    if (!window.confirm('Delete this coupon code?')) return;
    try {
      await authFetch(`/api/admin/coupons/${couponId}`, { method: 'DELETE' }).catch(() => {});
    } catch {}

    setCoupons((prev) => {
      const next = prev.filter((c) => c.id !== couponId);
      try {
        localStorage.setItem('dungeons_admin_coupons_custom', JSON.stringify(next));
      } catch (err) {}
      return next;
    });
    showToast('Coupon removed');
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwChangeLoading(true);
    try {
      const res = await authFetch('/api/admin/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword: currentPw, newPassword: newPw }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(`Error ${res.status}: ${data.error || 'Failed to update admin password'}`);
        return;
      }
      showToast('Admin password changed successfully!');
      setCurrentPw('');
      setNewPw('');
    } catch (err: any) {
      showToast(`Error 500: Server error changing password (${err.message})`);
    } finally {
      setPwChangeLoading(false);
    }
  };

  // -------------------------------------------------------------
  // FILTERED LISTS
  // -------------------------------------------------------------
  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      const matchesFilter = orderStatusFilter === 'all' || o.fulfillmentStatus === orderStatusFilter.toUpperCase();
      const matchesSearch =
        !orderSearch ||
        o.orderNumber.toLowerCase().includes(orderSearch.toLowerCase()) ||
        o.customerName.toLowerCase().includes(orderSearch.toLowerCase()) ||
        o.customerPhone.includes(orderSearch);
      return matchesFilter && matchesSearch;
    });
  }, [orders, orderStatusFilter, orderSearch]);

  // Poster Catalog shows art posters; Product Catalog shows home & decor items (mirrors, rugs, ...)
  const posterProducts = useMemo(() => products.filter((p) => isPosterCategory(p.category)), [products]);
  const wallArtProducts = useMemo(() => products.filter((p) => isWallArtCategory(p.category)), [products]);
  // Default wall art categories + any found on saved wall art + any the admin added in this session
  const [extraWallArtCategories, setExtraWallArtCategories] = useState<Array<{ slug: string; name: string }>>([]);
  const wallArtCategoryList = useMemo(() => {
    const list = getWallArtCategoryList(wallArtProducts as any);
    for (const c of extraWallArtCategories) if (!list.some((x) => x.slug === c.slug)) list.push(c);
    return list;
  }, [wallArtProducts, extraWallArtCategories]);
  const [newWallArtCategoryName, setNewWallArtCategoryName] = useState('');
  const [showNewWallArtCategory, setShowNewWallArtCategory] = useState(false);
  const addNewWallArtCategory = () => {
    const name = cleanWallArtCategoryName(newWallArtCategoryName);
    const slug = slugifyWallArtCategory(name);
    if (!name || !slug) return;
    if (!wallArtCategoryList.some((c) => c.slug === slug)) {
      setExtraWallArtCategories((prev) => [...prev, { slug, name }]);
    }
    setProductFormData((prev: any) => ({ ...prev, wallArtCategory: slug }));
    setNewWallArtCategoryName('');
    setShowNewWallArtCategory(false);
  };
  const decorProducts = useMemo(() => products.filter((p) => !isPosterCategory(p.category) && !isWallArtCategory(p.category)), [products]);

  const filteredProducts = useMemo(() => {
    const source = activeTab === 'decor' ? decorProducts : activeTab === 'wallart' ? wallArtProducts : posterProducts;
    return source.filter((p) => {
      const matchesCat =
        productCategoryFilter === 'all' ||
        (activeTab === 'wallart'
          ? getWallArtCategory(p) === productCategoryFilter
          : p.category.toLowerCase().replace(/ & /g, '-').replace(/\s+/g, '-') ===
            productCategoryFilter.toLowerCase().replace(/ & /g, '-').replace(/\s+/g, '-'));
      const matchesSearch =
        !productSearch ||
        p.title.toLowerCase().includes(productSearch.toLowerCase()) ||
        p.slug.toLowerCase().includes(productSearch.toLowerCase());
      return matchesCat && matchesSearch;
    });
  }, [activeTab, posterProducts, wallArtProducts, decorProducts, productCategoryFilter, productSearch]);

  const catalogCategoryFilters = useMemo(() => {
    if (activeTab === 'wallart') return [{ slug: 'all', label: 'All Wall Art' }, ...wallArtCategoryList.map((c) => ({ slug: c.slug, label: c.name }))];
    if (activeTab === 'decor') {
      return [
        { slug: 'all', label: 'All Products' },
        ...CIRCLE_PRODUCT_CATEGORIES.filter((c) => c.slug !== 'wall-art').map((c) => ({ slug: c.slug, label: `${c.icon} ${c.name}` })),
      ];
    }
    return [{ slug: 'all', label: 'All Posters' }, ...dynamicCats.map((c) => ({ slug: c.slug, label: c.name || c.title }))];
  }, [activeTab, dynamicCats]);

  /** Opens the add form already set to the right type: posters (A5/A4/A3) or home & decor products. */
  const openAddForm = (type: 'poster' | 'product' | 'wallart') => {
    setEditingProduct(null);
    setProductModalError(null);
    setIsCustomCategoryMode(false);
    setCustomCategoryInput('');
    setProductType(type);
    productDetailsRequestRef.current += 1;
    setProductDetails(getDefaultProductDetails(type === 'poster'));
    setProductDetailsLoading(false);
    setProductFormData(
      type === 'poster'
        ? defaultPosterFormData
        : type === 'wallart'
        ? defaultWallArtFormData
        : {
            ...defaultProductFormData,
            title: CIRCLE_PRODUCT_CATEGORIES[0].placeholderTitle,
          },
    );
    setIsProductModalOpen(true);
  };

  const maxSales = Math.max(...salesTrend.map((s) => s.sales), 500);

  // -------------------------------------------------------------
  // RENDER: LUXURY CYBER-SECURITY LOGIN GATE
  // -------------------------------------------------------------
  if (!authToken) {
    return (
      <div className="admin-scope admin-login-wrapper">
        <div className="admin-login-card">
          {/* Header */}
          <div className="admin-brand-header">
            <Link href="/">
              <img
                src="https://res.cloudinary.com/pyjyrmry/image/upload/v1793349678/dungeons_store_assets/dungeons-logo_a828e3.png"
                alt="DUNGEONS"
                className="admin-brand-logo"
              />
            </Link>

            <div className="admin-security-pill">
              <span className="admin-pulse-dot" />
              <span>Restricted Admin Portal</span>
            </div>
          </div>

          {/* Mode Switcher Tabs */}
          <div className="admin-tabs-nav">
            <button
              type="button"
              onClick={() => { setLoginMode('password'); setLoginError(''); }}
              className={`admin-tab-btn ${loginMode === 'password' ? 'active' : ''}`}
            >
              <Lock size={13} />
              <span>Admin Login</span>
            </button>
            <button
              type="button"
              onClick={() => { setLoginMode('key'); setLoginError(''); }}
              className={`admin-tab-btn ${loginMode === 'key' ? 'active' : ''}`}
            >
              <KeyRound size={13} />
              <span>Master Key</span>
            </button>
          </div>

          {/* Error Message */}
          {loginError && (
            <div className="admin-error-banner">
              <ShieldAlert size={16} />
              <span>{loginError}</span>
            </div>
          )}

          <form onSubmit={handleLogin}>
            {loginMode === 'password' ? (
              <>
                <div className="admin-input-group">
                  <label className="admin-input-label">Admin Email</label>
                  <input
                    type="email"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="admin@yourdomain.com"
                    className="admin-input-field"
                  />
                </div>

                <div className="admin-input-group">
                  <label className="admin-input-label">Admin Password</label>
                  <div className="admin-password-wrap">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="••••••••••••"
                      className="admin-input-field"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="admin-eye-toggle"
                      title={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <div className="admin-input-group">
                <label className="admin-input-label">Master Secret API Key</label>
                <div className="admin-password-wrap">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={loginAdminKey}
                    onChange={(e) => setLoginAdminKey(e.target.value)}
                    placeholder="Enter Master API Key from .env"
                    className="admin-input-field"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="admin-eye-toggle"
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={loginLoading}
              className="admin-btn-primary"
            >
              {loginLoading ? (
                <>
                  <RefreshCw size={16} className="animate-spin" />
                  <span>Authorizing Session...</span>
                </>
              ) : (
                <>
                  <ShieldCheck size={18} />
                  <span>Sign In to Admin Portal</span>
                </>
              )}
            </button>
          </form>

          {/* Secure Environment Notice */}
          <div className="admin-autofill-box" style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '14px 16px', marginTop: '16px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', color: '#334155', fontWeight: 600 }}>
              <ShieldCheck size={15} style={{ color: '#10b981', flexShrink: 0 }} />
              <span>Protected by Environment (.env) Authentication</span>
            </div>
            <div style={{ fontSize: '11px', color: '#64748b', marginTop: '4px', lineHeight: 1.4 }}>
              Admin credentials and master API keys are securely stored in the server <code style={{ background: '#e2e8f0', padding: '1px 4px', borderRadius: '4px', color: '#0f172a' }}>.env</code> file.
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '12px', paddingTop: '10px', borderTop: '1px solid #e2e8f0', fontSize: '11px', color: '#64748b' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#10b981' }} />
                <span>256-Bit Encrypted Sessions</span>
              </span>
              <Link href="/" style={{ color: '#64748b', textDecoration: 'none', fontWeight: 600 }}>
                ← Return to Store
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------
  // RENDER: STANDALONE LUXURY DASHBOARD
  // -------------------------------------------------------------
  return (
    <div className="admin-scope">
      <div className="admin-workspace">
        {/* Mobile Backdrop overlay */}
        {mobileSidebarOpen && (
          <div
            onClick={() => setMobileSidebarOpen(false)}
            style={{
              position: 'fixed',
              inset: 0,
              backgroundColor: 'rgba(0,0,0,0.7)',
              backdropFilter: 'blur(4px)',
              zIndex: 35,
            }}
          />
        )}

        {/* ========================================================= */}
        {/* 1. LEFT SIDEBAR NAVIGATION */}
        {/* ========================================================= */}
        <aside className={`admin-sidebar ${mobileSidebarOpen ? 'open' : ''}`}>
          {/* Brand Header */}
          <div className="admin-sidebar-header">
            <Link href="/" style={{ display: 'flex', alignItems: 'center', gap: '8px', textDecoration: 'none' }}>
              <img src="https://res.cloudinary.com/pyjyrmry/image/upload/v1793349678/dungeons_store_assets/dungeons-logo_a828e3.png" alt="DUNGEONS" style={{ height: '26px', width: 'auto' }} />
              <span style={{ fontSize: '9px', fontWeight: 900, textTransform: 'uppercase', color: '#38bdf8', background: 'rgba(56, 189, 248, 0.1)', padding: '2px 6px', borderRadius: '4px', border: '1px solid rgba(56, 189, 248, 0.25)' }}>
                PORTAL v2.4
              </span>
            </Link>

            {/* Close button on mobile */}
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(false)}
              style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', display: 'flex' }}
              className="lg-hidden"
            >
              <X size={18} />
            </button>
          </div>

          {/* Database Health Card */}
          <div style={{ padding: '10px 16px', borderBottom: '1px solid #1e2638', background: '#090d16', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: '#34d399', fontWeight: 600 }}>
              <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: '#10b981' }} />
              <span>Database Online</span>
            </span>
            <span style={{ fontSize: '10px', color: '#94a3b8', fontFamily: 'monospace', background: '#161f33', padding: '2px 6px', borderRadius: '4px' }}>
              32ms
            </span>
          </div>

          {/* Navigation Tabs */}
          <nav className="admin-sidebar-nav">
            <div className="admin-nav-section-title">Main Management</div>

            <button
              type="button"
              onClick={() => { setActiveTab('dashboard'); setMobileSidebarOpen(false); }}
              className={`admin-nav-link ${activeTab === 'dashboard' ? 'active' : ''}`}
            >
              <span className="admin-nav-link-left">
                <TrendingUp size={16} />
                <span>Dashboard & Analytics</span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => { setActiveTab('orders'); setMobileSidebarOpen(false); }}
              className={`admin-nav-link ${activeTab === 'orders' ? 'active' : ''}`}
            >
              <span className="admin-nav-link-left">
                <Package size={16} />
                <span>Orders & Fulfillment</span>
              </span>
              <span className="admin-nav-badge amber">
                {orders.filter((o) => o.fulfillmentStatus === 'PENDING').length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => { setActiveTab('products'); setProductCategoryFilter('all'); setProductSearch(''); setMobileSidebarOpen(false); }}
              className={`admin-nav-link ${activeTab === 'products' ? 'active' : ''}`}
            >
              <span className="admin-nav-link-left">
                <Layers size={16} />
                <span>Poster Catalog</span>
              </span>
              <span className="admin-nav-badge">
                {posterProducts.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => { setActiveTab('wallart'); setProductCategoryFilter('all'); setProductSearch(''); setMobileSidebarOpen(false); }}
              className={`admin-nav-link ${activeTab === 'wallart' ? 'active' : ''}`}
            >
              <span className="admin-nav-link-left">
                <FrameIcon size={16} />
                <span>Wall Art Catalog</span>
              </span>
              <span className="admin-nav-badge">
                {wallArtProducts.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => { setActiveTab('decor'); setProductCategoryFilter('all'); setProductSearch(''); setMobileSidebarOpen(false); }}
              className={`admin-nav-link ${activeTab === 'decor' ? 'active' : ''}`}
            >
              <span className="admin-nav-link-left">
                <Armchair size={16} />
                <span>Product Catalog</span>
              </span>
              <span className="admin-nav-badge">
                {decorProducts.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => { setActiveTab('coupons'); setMobileSidebarOpen(false); }}
              className={`admin-nav-link ${activeTab === 'coupons' ? 'active' : ''}`}
            >
              <span className="admin-nav-link-left">
                <Tag size={16} />
                <span>Discount Vouchers</span>
              </span>
              <span className="admin-nav-badge">
                {coupons.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => { setActiveTab('heroslider'); setMobileSidebarOpen(false); }}
              className={`admin-nav-link ${activeTab === 'heroslider' ? 'active' : ''}`}
            >
              <span className="admin-nav-link-left">
                <ImageIcon size={16} />
                <span>Hero Slider</span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => { setActiveTab('sellers'); setMobileSidebarOpen(false); }}
              className={`admin-nav-link ${activeTab === 'sellers' ? 'active' : ''}`}
            >
              <span className="admin-nav-link-left">
                <StoreIcon size={16} />
                <span>Marketplace Sellers</span>
              </span>
              {((stats as any).pendingSellers || 0) + ((stats as any).pendingListings || 0) > 0 && (
                <span className="admin-nav-badge">{((stats as any).pendingSellers || 0) + ((stats as any).pendingListings || 0)}</span>
              )}
            </button>

            <button
              type="button"
              onClick={() => { setActiveTab('customers'); setMobileSidebarOpen(false); }}
              className={`admin-nav-link ${activeTab === 'customers' ? 'active' : ''}`}
            >
              <span className="admin-nav-link-left">
                <Users size={16} />
                <span>Customers & Newsletter</span>
              </span>
            </button>

            <div className="admin-nav-section-title">Security & Controls</div>

            <button
              type="button"
              onClick={() => { setActiveTab('security'); setMobileSidebarOpen(false); }}
              className={`admin-nav-link ${activeTab === 'security' ? 'active' : ''}`}
            >
              <span className="admin-nav-link-left">
                <ShieldCheck size={16} />
                <span>Security & Diagnostics</span>
              </span>
            </button>
          </nav>

          {/* User Card & Sign Out */}
          <div className="admin-sidebar-footer">
            <div className="admin-user-info">
              <div className="admin-user-avatar">SA</div>
              <div style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                <span style={{ fontSize: '12px', fontWeight: 700, color: '#ffffff' }}>
                  {adminUser?.name || 'Super Admin'}
                </span>
                <span style={{ fontSize: '10px', color: '#94a3b8', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap', maxWidth: '120px' }}>
                  {adminUser?.email || 'admin@posterstudio.com'}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleSignOut()}
              title="Sign Out"
              style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: '6px', borderRadius: '8px' }}
            >
              <LogOut size={16} />
            </button>
          </div>
        </aside>

        {/* ========================================================= */}
        {/* 2. MAIN VIEWPORT */}
        {/* ========================================================= */}
        <div className="admin-main-viewport">
          {/* Header Bar */}
          <header className="admin-header-bar">
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              {/* Mobile Menu Toggle Button */}
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(!mobileSidebarOpen)}
                style={{ background: '#161f33', border: '1px solid #1e2638', color: '#ffffff', padding: '8px', borderRadius: '10px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              >
                <Menu size={18} />
              </button>

              <h2 className="admin-header-title">
                {activeTab === 'dashboard' && 'Executive Store Overview'}
                {activeTab === 'orders' && 'Orders Fulfillment & Tracking'}
                {activeTab === 'products' && 'Poster Catalog & Inventory'}
                {activeTab === 'wallart' && 'Wall Art Catalog & Inventory'}
                {activeTab === 'decor' && 'Product Catalog & Inventory'}
                {activeTab === 'sellers' && 'Marketplace Sellers & Listing Review'}
                {activeTab === 'heroslider' && 'Homepage Hero Slider'}
                {activeTab === 'coupons' && 'Discount Vouchers & Offers'}
                {activeTab === 'customers' && 'Newsletter Subscribers & Reach'}
                {activeTab === 'security' && 'Security Gate & Database Health'}
              </h2>
            </div>

            <div className="admin-header-actions">
              <button
                type="button"
                onClick={() => openAddForm(activeTab === 'decor' ? 'product' : activeTab === 'wallart' ? 'wallart' : 'poster')}
                className="admin-btn-accent"
                style={{
                  background: 'linear-gradient(135deg, #0284c7 0%, #38bdf8 100%)',
                  color: '#000000',
                  fontWeight: 800,
                  fontSize: '12px',
                  padding: '8px 16px',
                  boxShadow: '0 2px 10px rgba(56, 189, 248, 0.35)',
                }}
              >
                <Plus size={15} strokeWidth={3} />
                <span>{activeTab === 'decor' ? 'Add Product' : activeTab === 'wallart' ? 'Add Wall Art' : 'Add Poster'}</span>
              </button>

              <button
                type="button"
                onClick={loadAdminData}
                disabled={refreshing}
                className="admin-btn-secondary"
              >
                <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} />
                <span>{refreshing ? 'Syncing...' : 'Sync DB'}</span>
              </button>

              <Link
                href="/"
                target="_blank"
                className="admin-btn-secondary"
              >
                <span>View Store</span>
                <ExternalLink size={12} />
              </Link>
            </div>
          </header>

          {/* Canvas Content */}
          <main className="admin-canvas-content">
            {/* ===================================================== */}
            {/* TAB 1: DASHBOARD OVERVIEW */}
            {/* ===================================================== */}
            {activeTab === 'dashboard' && (
              <>
                {/* 4 KPI Cards */}
                <div className="admin-kpi-grid">
                  <div className="admin-kpi-card">
                    <div className="admin-kpi-top">
                      <span className="admin-kpi-label">Total Gross Revenue</span>
                      <div className="admin-kpi-icon-box" style={{ background: 'rgba(16, 185, 129, 0.15)', color: '#34d399' }}>
                        <DollarSign size={16} />
                      </div>
                    </div>
                    <div className="admin-kpi-val">
                      {formatPrice(orders.reduce((sum, o) => sum + o.total, 0) || stats.totalRevenue)}
                    </div>
                    <div className="admin-kpi-sub" style={{ color: '#34d399' }}>
                      <CheckCircle2 size={12} />
                      <span>Real-time Synchronized</span>
                    </div>
                  </div>

                  <div className="admin-kpi-card">
                    <div className="admin-kpi-top">
                      <span className="admin-kpi-label">Total Orders</span>
                      <div className="admin-kpi-icon-box" style={{ background: 'rgba(56, 189, 248, 0.15)', color: '#38bdf8' }}>
                        <Package size={16} />
                      </div>
                    </div>
                    <div className="admin-kpi-val">{orders.length}</div>
                    <div className="admin-kpi-sub" style={{ color: '#fbbf24' }}>
                      <Clock size={12} />
                      <span>{orders.filter((o) => o.fulfillmentStatus === 'PENDING').length} Pending Dispatch</span>
                    </div>
                  </div>

                  <div
                    className="admin-kpi-card"
                    onClick={() => setActiveTab('products')}
                    style={{ cursor: 'pointer', transition: 'all 0.2s ease' }}
                    title="Click to view & add products in catalog"
                  >
                    <div className="admin-kpi-top">
                      <span className="admin-kpi-label">Catalog Products</span>
                      <div className="admin-kpi-icon-box" style={{ background: 'rgba(168, 85, 247, 0.15)', color: '#c084fc' }}>
                        <Layers size={16} />
                      </div>
                    </div>
                    <div className="admin-kpi-val">{products.length}</div>
                    <div className="admin-kpi-sub" style={{ color: '#38bdf8', fontWeight: 700 }}>
                      <Plus size={12} />
                      <span>Click to view catalog & add products →</span>
                    </div>
                  </div>

                  <div className="admin-kpi-card">
                    <div className="admin-kpi-top">
                      <span className="admin-kpi-label">Newsletter Reach</span>
                      <div className="admin-kpi-icon-box" style={{ background: 'rgba(6, 182, 212, 0.15)', color: '#22d3ee' }}>
                        <Users size={16} />
                      </div>
                    </div>
                    <div className="admin-kpi-val">{subscribers.length || 14}</div>
                    <div className="admin-kpi-sub" style={{ color: '#22d3ee' }}>
                      <Sparkles size={12} />
                      <span>Registered Art Collectors</span>
                    </div>
                  </div>
                </div>

                {/* Analytics & Categories */}
                <div className="admin-analytics-grid">
                  {/* Sales Velocity Bar Chart */}
                  <div className="admin-panel-card">
                    <div className="admin-panel-header">
                      <div>
                        <h3 className="admin-panel-title">7-Day Sales & Order Velocity</h3>
                        <p className="admin-panel-desc">Daily store revenue performance</p>
                      </div>
                      <span style={{ fontSize: '10px', color: '#38bdf8', background: 'rgba(56, 189, 248, 0.1)', padding: '3px 8px', borderRadius: '4px', fontWeight: 700, textTransform: 'uppercase' }}>
                        Live Telemetry
                      </span>
                    </div>

                    <div className="admin-chart-bars-wrap">
                      {salesTrend.map((day, idx) => {
                        const heightPct = Math.max(15, Math.min(100, Math.round((day.sales / (maxSales || 2000)) * 100)));
                        return (
                          <div key={idx} className="admin-chart-col">
                            <span style={{ fontSize: '10px', fontWeight: 700, color: '#38bdf8' }}>
                              ₹{day.sales}
                            </span>
                            <div
                              style={{ height: `${heightPct}%` }}
                              className="admin-bar-fill"
                            />
                            <span className="admin-bar-label">{day.date}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Top Categories */}
                  <div className="admin-panel-card">
                    <h3 className="admin-panel-title">Top Poster Categories</h3>
                    <p className="admin-panel-desc" style={{ marginBottom: '16px' }}>Catalog share by genre</p>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                      {['Anime', 'Marvel & DC', 'Movies & Web Series', 'Sports', 'Landscapes', 'Diva'].map((cat) => {
                        const count = products.filter((p) =>
                          p.category.toLowerCase().includes(cat.toLowerCase().split(' ')[0])
                        ).length;
                        const pct = Math.round((count / (products.length || 1)) * 100);
                        return (
                          <div key={cat} style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px' }}>
                              <span style={{ color: '#cbd5e1', fontWeight: 600 }}>{cat}</span>
                              <span style={{ color: '#94a3b8' }}>{count} posters ({pct}%)</span>
                            </div>
                            <div style={{ width: '100%', height: '8px', background: '#161f33', borderRadius: '9999px', overflow: 'hidden' }}>
                              <div style={{ width: `${Math.max(6, pct)}%`, height: '100%', background: '#38bdf8', borderRadius: '9999px' }} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Recent Orders Overview */}
                <div className="admin-table-box">
                  <div style={{ padding: '16px 20px', borderBottom: '1px solid #1e2638', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h3 className="admin-panel-title">Recent Customer Orders</h3>
                    <button
                      type="button"
                      onClick={() => setActiveTab('orders')}
                      style={{ background: 'none', border: 'none', color: '#38bdf8', fontSize: '12px', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
                    >
                      <span>View All Orders</span>
                      <ChevronRight size={14} />
                    </button>
                  </div>

                  <div className="admin-table-scroll">
                    <table className="admin-data-table">
                      <thead>
                        <tr>
                          <th>Order ID</th>
                          <th>Customer</th>
                          <th>Items</th>
                          <th>Total</th>
                          <th>Fulfillment</th>
                          <th>Payment</th>
                          <th style={{ textAlign: 'right' }}>Invoice</th>
                        </tr>
                      </thead>
                      <tbody>
                        {orders.slice(0, 5).map((order) => (
                          <tr key={order.id}>
                            <td style={{ fontFamily: 'monospace', fontWeight: 700, color: '#38bdf8' }}>
                              #{order.orderNumber}
                            </td>
                            <td>
                              <div style={{ fontWeight: 700, color: '#ffffff' }}>{order.customerName}</div>
                              <div style={{ fontSize: '11px', color: '#94a3b8' }}>{order.customerPhone}</div>
                            </td>
                            <td style={{ color: '#cbd5e1' }}>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                <span>{order.items?.length || 1} item(s)</span>
                                {order.items?.some((i) => i.customUpload) && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const customItem = order.items.find((i) => i.customUpload)!;
                                      setSelectedCustomArtwork({
                                        orderNumber: order.orderNumber,
                                        customerName: order.customerName,
                                        customerPhone: order.customerPhone,
                                        shippingAddress: order.shippingAddress,
                                        itemTitle: customItem.productTitle || customItem.title || 'Custom Print',
                                        size: customItem.size,
                                        customUpload: customItem.customUpload,
                                      });
                                    }}
                                    style={{
                                      background: 'rgba(56, 189, 248, 0.15)',
                                      border: '1px solid rgba(56, 189, 248, 0.4)',
                                      color: '#38bdf8',
                                      fontSize: '9px',
                                      fontWeight: 800,
                                      padding: '2px 6px',
                                      borderRadius: '4px',
                                      cursor: 'pointer',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '4px',
                                      width: 'fit-content',
                                    }}
                                  >
                                    <ImageIcon size={10} />
                                    <span>Custom Art</span>
                                  </button>
                                )}
                              </div>
                            </td>
                            <td style={{ fontWeight: 800, color: '#ffffff' }}>
                              {formatPrice(order.total)}
                            </td>
                            <td>
                              <span className={`admin-status-pill ${
                                order.fulfillmentStatus === 'DELIVERED' ? 'success' : order.fulfillmentStatus === 'SHIPPED' ? 'blue' : 'pending'
                              }`}>
                                {order.fulfillmentStatus}
                              </span>
                            </td>
                            <td>
                              <span className={`admin-status-pill ${order.paymentStatus === 'PAID' ? 'success' : 'pending'}`}>
                                {order.paymentStatus}
                              </span>
                            </td>
                            <td style={{ textAlign: 'right' }}>
                              <button
                                type="button"
                                onClick={() => setSelectedInvoiceOrder(order)}
                                className="admin-btn-secondary"
                                style={{ display: 'inline-flex' }}
                              >
                                Invoice
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}

            {/* ===================================================== */}
            {/* TAB 2: ORDERS MANAGEMENT */}
            {/* ===================================================== */}
            {activeTab === 'orders' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <AdminGstReportCard authFetch={authFetch} showToast={showToast} />
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
                    <div style={{ position: 'relative', width: '280px' }}>
                      <Search size={15} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
                      <input
                        type="text"
                        placeholder="Search Order #, Customer, Phone..."
                        value={orderSearch}
                        onChange={(e) => setOrderSearch(e.target.value)}
                        className="admin-input-field"
                        style={{ paddingLeft: '36px', height: '40px', fontSize: '12px' }}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setOrderFormData(defaultOrderFormData);
                        setIsCreateOrderModalOpen(true);
                      }}
                      className="admin-btn-accent"
                      style={{ height: '40px', display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '0 14px', fontSize: '12px' }}
                    >
                      <Plus size={14} />
                      <span>Create Order</span>
                    </button>
                  </div>

                  <div style={{ display: 'flex', gap: '6px', overflowX: 'auto', paddingBottom: '4px' }}>
                    {['all', 'pending', 'processing', 'shipped', 'delivered', 'cancelled'].map((status) => (
                      <button
                        key={status}
                        type="button"
                        onClick={() => setOrderStatusFilter(status)}
                        style={{
                          padding: '6px 12px',
                          borderRadius: '8px',
                          fontSize: '11px',
                          fontWeight: 700,
                          textTransform: 'uppercase',
                          border: orderStatusFilter === status ? 'none' : '1px solid #1e2638',
                          background: orderStatusFilter === status ? '#38bdf8' : '#0e1424',
                          color: orderStatusFilter === status ? '#000000' : '#94a3b8',
                          cursor: 'pointer',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {status}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="admin-table-box">
                  <div className="admin-table-scroll">
                    <table className="admin-data-table">
                      <thead>
                        <tr>
                          <th>Order</th>
                          <th>Customer & Destination</th>
                          <th>Items</th>
                          <th>Total</th>
                          <th>Payment Status</th>
                          <th>Fulfillment Status</th>
                          <th>Tracking #</th>
                          <th style={{ textAlign: 'right' }}>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredOrders.length === 0 ? (
                          <tr>
                            <td colSpan={8} style={{ textAlign: 'center', padding: '48px 16px', color: '#94a3b8' }}>
                              <Package size={36} style={{ margin: '0 auto 12px auto', opacity: 0.4, color: '#38bdf8' }} />
                              <div style={{ fontSize: '14px', fontWeight: 700, color: '#ffffff' }}>No Orders Found</div>
                              <p style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>
                                All demo/past orders have been cleared or none match your search filter.
                              </p>
                              <button
                                type="button"
                                onClick={() => {
                                  setOrderFormData(defaultOrderFormData);
                                  setIsCreateOrderModalOpen(true);
                                }}
                                className="admin-btn-accent"
                                style={{ marginTop: '12px', display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12px' }}
                              >
                                <Plus size={14} />
                                <span>Create Manual Order</span>
                              </button>
                            </td>
                          </tr>
                        ) : (
                          filteredOrders.map((order) => (
                          <tr key={order.id}>
                            <td>
                              <span style={{ fontFamily: 'monospace', fontWeight: 700, color: '#38bdf8', display: 'block' }}>
                                #{order.orderNumber}
                              </span>
                              <span style={{ fontSize: '10px', color: '#64748b' }}>
                                {new Date(order.createdAt).toLocaleDateString('en-IN', {
                                  month: 'short',
                                  day: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                            </td>

                            <td style={{ minWidth: '220px', maxWidth: '280px', verticalAlign: 'top' }}>
                              <div style={{ fontWeight: 800, color: '#ffffff', fontSize: '13px' }}>{order.customerName}</div>
                              <div style={{ fontSize: '11px', color: '#38bdf8', fontWeight: 700, marginTop: '2px' }}>
                                📞 {order.customerPhone}
                              </div>
                              <div style={{ fontSize: '11px', color: '#cbd5e1', marginTop: '6px', lineHeight: 1.4, background: '#080d1a', padding: '8px', borderRadius: '8px', border: '1px solid #1e2638' }}>
                                <div style={{ color: '#94a3b8', fontSize: '10px', fontWeight: 800, textTransform: 'uppercase', marginBottom: '2px' }}>
                                  📦 Parcel Address:
                                </div>
                                {order.shippingAddress?.flat && <div>{order.shippingAddress.flat}</div>}
                                {order.shippingAddress?.locality && <div>{order.shippingAddress.locality}</div>}
                                {order.shippingAddress?.landmark && <div style={{ color: '#94a3b8' }}>Near {order.shippingAddress.landmark}</div>}
                                <div style={{ fontWeight: 800, color: '#38bdf8', marginTop: '3px' }}>
                                  {order.shippingAddress?.city}, {order.shippingAddress?.state} - {order.shippingAddress?.pincode}
                                </div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const fullAddr = `${order.customerName}\nPhone: ${order.customerPhone}\n${order.shippingAddress?.flat || ''}, ${order.shippingAddress?.locality || ''}\n${order.shippingAddress?.landmark ? 'Landmark: ' + order.shippingAddress.landmark + '\n' : ''}${order.shippingAddress?.city || ''}, ${order.shippingAddress?.state || ''} - ${order.shippingAddress?.pincode || ''}`;
                                    navigator.clipboard.writeText(fullAddr);
                                    showToast('Full parcel address copied to clipboard!');
                                  }}
                                  style={{
                                    marginTop: '6px',
                                    background: '#161f33',
                                    border: '1px solid #2a3754',
                                    color: '#94a3b8',
                                    fontSize: '10px',
                                    fontWeight: 700,
                                    padding: '3px 8px',
                                    borderRadius: '4px',
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '4px',
                                  }}
                                >
                                  📋 Copy Parcel Address
                                </button>
                              </div>
                            </td>

                            <td style={{ minWidth: '240px', maxWidth: '300px', verticalAlign: 'top' }}>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                {order.items && order.items.length > 0 ? (
                                  order.items.map((item, idx) => {
                                    const imgSrc = item.customUpload?.preview || item.productImage || 'https://res.cloudinary.com/pyjyrmry/image/upload/v1793349698/dungeons_store_assets/poster-01_24409e.jpg';
                                    return (
                                      <div
                                        key={idx}
                                        style={{
                                          display: 'flex',
                                          alignItems: 'center',
                                          gap: '10px',
                                          background: '#090e1b',
                                          padding: '6px 8px',
                                          borderRadius: '8px',
                                          border: '1px solid #1e2638',
                                        }}
                                      >
                                        <img
                                          src={imgSrc}
                                          alt={item.productTitle || item.title || 'Poster'}
                                          style={{
                                            width: '38px',
                                            height: '52px',
                                            objectFit: 'cover',
                                            borderRadius: '6px',
                                            border: '1px solid #334155',
                                            flexShrink: 0,
                                            cursor: 'pointer',
                                          }}
                                          onClick={() => {
                                            if (item.customUpload) {
                                              setSelectedCustomArtwork({
                                                orderNumber: order.orderNumber,
                                                customerName: order.customerName,
                                                customerPhone: order.customerPhone,
                                                shippingAddress: order.shippingAddress,
                                                itemTitle: item.productTitle || item.title || 'Custom Print',
                                                size: item.size,
                                                customUpload: item.customUpload,
                                              });
                                            } else if (imgSrc) {
                                              window.open(imgSrc, '_blank');
                                            }
                                          }}
                                          title={item.customUpload ? 'Click to inspect custom artwork' : 'Click to view poster image'}
                                        />
                                        <div style={{ minWidth: 0, flex: 1 }}>
                                          <div style={{ fontSize: '11px', fontWeight: 700, color: '#f1f5f9', lineHeight: 1.3, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                                            {item.productTitle || item.title || 'Poster'}
                                          </div>
                                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '4px', flexWrap: 'wrap' }}>
                                            <span style={{ background: '#0284c7', color: '#ffffff', fontSize: '10px', fontWeight: 900, padding: '1px 6px', borderRadius: '4px' }}>
                                              {item.size || 'A4'}
                                            </span>
                                            <span style={{ fontSize: '11px', color: '#94a3b8', fontWeight: 700 }}>
                                              × {item.quantity} pc{item.quantity > 1 ? 's' : ''}
                                            </span>
                                            {(() => {
                                              const frame =
                                                (item as any).customUpload?.frameColor ||
                                                String(item.productTitle || (item as any).title || '').match(/\b(Black|Brown|White) Frame\b/)?.[1];
                                              if (!frame) return null;
                                              const swatch = frame === 'Black' ? '#111111' : frame === 'Brown' ? '#7b4a2a' : '#ffffff';
                                              return (
                                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', background: 'rgba(250, 204, 21, 0.12)', border: '1px solid rgba(250, 204, 21, 0.4)', color: '#facc15', fontSize: '9.5px', fontWeight: 800, padding: '1px 6px', borderRadius: '4px' }}>
                                                  <span style={{ width: '9px', height: '9px', borderRadius: '2px', background: swatch, border: '1px solid #94a3b8' }} />
                                                  {frame} frame
                                                </span>
                                              );
                                            })()}
                                            {item.customUpload && (
                                              <span style={{ background: 'rgba(236, 72, 153, 0.2)', border: '1px solid rgba(236, 72, 153, 0.4)', color: '#f472b6', fontSize: '9px', fontWeight: 800, padding: '1px 4px', borderRadius: '4px' }}>
                                                Custom
                                              </span>
                                            )}
                                          </div>
                                        </div>
                                      </div>
                                    );
                                  })
                                ) : (
                                  <span style={{ color: '#64748b', fontSize: '11px' }}>1 item</span>
                                )}
                              </div>
                            </td>

                            <td style={{ fontWeight: 800, color: '#ffffff' }}>
                              {formatPrice(order.total)}
                            </td>

                            <td>
                              <select
                                value={order.paymentStatus}
                                onChange={(e) => handleUpdateOrderStatus(order.id, { paymentStatus: e.target.value })}
                                className="admin-status-select"
                              >
                                <option value="PENDING">PENDING</option>
                                <option value="PAID">PAID</option>
                                <option value="FAILED">FAILED</option>
                                <option value="REFUNDED">REFUNDED</option>
                              </select>
                            </td>

                            <td>
                              <select
                                value={order.fulfillmentStatus}
                                onChange={(e) => handleUpdateOrderStatus(order.id, { fulfillmentStatus: e.target.value })}
                                className="admin-status-select"
                              >
                                <option value="PENDING">PENDING</option>
                                <option value="PROCESSING">PROCESSING</option>
                                <option value="SHIPPED">SHIPPED</option>
                                <option value="DELIVERED">DELIVERED</option>
                                <option value="CANCELLED">CANCELLED</option>
                              </select>
                            </td>

                            <td>
                              <input
                                type="text"
                                defaultValue={order.trackingNumber || ''}
                                placeholder="AWB / Tracking #"
                                onBlur={(e) => {
                                  if (e.target.value !== (order.trackingNumber || '')) {
                                    handleUpdateOrderStatus(order.id, { trackingNumber: e.target.value });
                                  }
                                }}
                                className="admin-input-field"
                                style={{ height: '32px', width: '130px', fontSize: '11px', padding: '0 8px' }}
                              />
                            </td>

                            <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                              {order.items?.some((i) => i.customUpload) && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const customItem = order.items.find((i) => i.customUpload)!;
                                    setSelectedCustomArtwork({
                                      orderNumber: order.orderNumber,
                                      customerName: order.customerName,
                                      customerPhone: order.customerPhone,
                                      shippingAddress: order.shippingAddress,
                                      itemTitle: customItem.productTitle || customItem.title || 'Custom Print',
                                      size: customItem.size,
                                      customUpload: customItem.customUpload,
                                    });
                                  }}
                                  className="admin-btn-accent"
                                  style={{ display: 'inline-flex', padding: '6px 10px', marginRight: '6px', fontSize: '11px' }}
                                  title="Inspect and Download Customer Artwork"
                                >
                                  <ImageIcon size={13} style={{ marginRight: '4px' }} />
                                  Artwork
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => setEditingOrder(order)}
                                className="admin-btn-secondary"
                                style={{ display: 'inline-flex', padding: '6px 10px', marginRight: '6px', fontSize: '11px' }}
                                title="Edit Order Details"
                              >
                                <Edit3 size={13} style={{ marginRight: '4px' }} />
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => setSelectedInvoiceOrder(order)}
                                className="admin-btn-secondary"
                                style={{ display: 'inline-flex', padding: '6px 10px', marginRight: '6px' }}
                              >
                                Invoice
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteOrder(order.id)}
                                style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', padding: '6px' }}
                                title="Delete Order"
                              >
                                <Trash2 size={14} />
                              </button>
                            </td>
                          </tr>
                        ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* ===================================================== */}
            {/* TAB 3: POSTERS CATALOG */}
            {/* ===================================================== */}
            {(activeTab === 'products' || activeTab === 'wallart' || activeTab === 'decor') && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div className="admin-catalog-toolbar">
                  <div className="admin-catalog-search">
                    <Search size={15} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
                    <input
                      type="text"
                      placeholder={activeTab === 'decor' ? 'Search products...' : activeTab === 'wallart' ? 'Search wall art...' : 'Search posters...'}
                      value={productSearch}
                      onChange={(e) => setProductSearch(e.target.value)}
                      className="admin-input-field"
                      style={{ paddingLeft: '36px', height: '40px', fontSize: '12px' }}
                    />
                  </div>

                  <div className="admin-catalog-pills">
                    {catalogCategoryFilters.map((cat) => {
                      const isDynamic = dynamicCats.some((d) => d.slug === cat.slug);
                      const isSelected = productCategoryFilter === cat.slug;
                      return (
                        <div
                          key={cat.slug}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            padding: '4px 8px 4px 12px',
                            borderRadius: '8px',
                            fontSize: '11px',
                            fontWeight: 700,
                            border: isSelected ? 'none' : '1px solid #1e2638',
                            background: isSelected ? '#38bdf8' : '#0e1424',
                            color: isSelected ? '#000000' : '#94a3b8',
                            cursor: 'pointer',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          <span onClick={() => setProductCategoryFilter(cat.slug)}>{cat.label}</span>
                          {isDynamic && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteCategory(cat.slug, cat.label);
                              }}
                              title="Delete Category"
                              style={{
                                background: 'transparent',
                                border: 'none',
                                color: isSelected ? '#000000' : '#ef4444',
                                cursor: 'pointer',
                                padding: '0 2px',
                                fontSize: '13px',
                                fontWeight: 'bold',
                                lineHeight: 1,
                                display: 'flex',
                                alignItems: 'center',
                              }}
                            >
                              <X size={12} />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '12px', color: '#64748b' }}>
                    Showing {filteredProducts.length} of {(activeTab === 'decor' ? decorProducts : activeTab === 'wallart' ? wallArtProducts : posterProducts).length} {activeTab === 'decor' ? 'products' : activeTab === 'wallart' ? 'wall art items' : 'posters'}
                  </span>
                </div>

                {filteredProducts.length === 0 && (
                  <div className="admin-panel-card" style={{ textAlign: 'center', padding: '40px 20px' }}>
                    <div style={{ fontSize: '32px', marginBottom: '8px' }}>{activeTab === 'decor' ? '🪞' : activeTab === 'wallart' ? '🖼️' : '🎨'}</div>
                    <div style={{ color: '#ffffff', fontWeight: 800, fontSize: '14px' }}>
                      {activeTab === 'decor' ? 'No home & decor products yet' : activeTab === 'wallart' ? 'No wall art yet' : 'No posters match this view'}
                    </div>
                    <p style={{ color: '#94a3b8', fontSize: '12px', margin: '6px 0 14px' }}>
                      {activeTab === 'decor'
                        ? 'Add mirrors, bean bags, rugs and more. They appear in the store under their category circle.'
                        : activeTab === 'wallart'
                        ? 'Add canvas wall art with its sizes, prices and frame colours. It appears in the store under the Wall Art circle and in the homepage wall art sections.'
                        : 'Try another category or search term, or add a new poster.'}
                    </p>
                    <button type="button" className="admin-btn-accent" onClick={() => openAddForm(activeTab === 'decor' ? 'product' : activeTab === 'wallart' ? 'wallart' : 'poster')}>
                      <Plus size={14} /> {activeTab === 'decor' ? 'Add Product' : activeTab === 'wallart' ? 'Add Wall Art' : 'Add Poster'}
                    </button>
                  </div>
                )}

                <div className="admin-catalog-grid">
                  {filteredProducts.map((prod) => (
                    <div key={prod.id} className="admin-poster-card">
                      <div className="admin-poster-thumb">
                        <img
                          src={prod.images[0] || 'https://res.cloudinary.com/pyjyrmry/image/upload/v1793349698/dungeons_store_assets/poster-01_24409e.jpg'}
                          alt={prod.title}
                        />
                        <span style={{ position: 'absolute', top: '8px', left: '8px', background: 'rgba(0,0,0,0.8)', color: '#ffffff', padding: '2px 6px', borderRadius: '4px', fontSize: '9px', fontWeight: 800, textTransform: 'uppercase' }}>
                          {isWallArtCategory(prod.category) ? getWallArtCategoryName(getWallArtCategory(prod), wallArtCategoryList) || 'Wall Art' : prod.category}
                        </span>
                        {prod.isBestSeller && (
                          <span style={{ position: 'absolute', top: '8px', right: '8px', background: '#f59e0b', color: '#000000', padding: '2px 6px', borderRadius: '4px', fontSize: '9px', fontWeight: 900, textTransform: 'uppercase' }}>
                            Bestseller
                          </span>
                        )}
                        {prod.isTrending && !prod.isBestSeller && (
                          <span style={{ position: 'absolute', top: '8px', right: '8px', background: '#fb923c', color: '#000000', padding: '2px 6px', borderRadius: '4px', fontSize: '9px', fontWeight: 900, textTransform: 'uppercase' }}>
                            Trending
                          </span>
                        )}
                      </div>

                      <div style={{ padding: '14px', display: 'flex', flexDirection: 'column', flex: 1, justifyContent: 'space-between' }}>
                        <div>
                          <h4 style={{ fontSize: '12px', fontWeight: 700, color: '#ffffff', margin: 0, lineHeight: 1.4, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                            {prod.title}
                          </h4>
                          <p style={{ fontSize: '10px', color: '#64748b', fontFamily: 'monospace', margin: '4px 0 0 0' }}>
                            /{prod.slug}
                          </p>
                        </div>

                        <div style={{ marginTop: '14px', paddingTop: '10px', borderTop: '1px solid #1e2638', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <div>
                            <span style={{ fontSize: '14px', fontWeight: 900, color: '#38bdf8' }}>
                              {formatPrice(prod.price)}
                            </span>
                            {prod.compareAtPrice && (
                              <span style={{ fontSize: '10px', color: '#64748b', textDecoration: 'line-through', marginLeft: '6px' }}>
                                {formatPrice(prod.compareAtPrice)}
                              </span>
                            )}
                          </div>

                          <div style={{ display: 'flex', gap: '4px' }}>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingProduct(prod);
                                setProductModalError(null);
                                const isProdPoster = isPosterCategory(prod.category);
                                const isProdWallArt = isWallArtCategory(prod.category);
                                setProductType(isProdPoster ? 'poster' : isProdWallArt ? 'wallart' : 'product');
                                loadProductDetails(prod.id, isProdPoster);

                                const prodSizePrices = (prod as any).sizePrices || {};
                                const prodSizeCompare = (prod as any).sizeComparePrices || {};
                                const baseSellingPrice = prod.price || (isProdPoster ? 79 : 999);
                                const baseComparePrice = prod.compareAtPrice || Math.round(baseSellingPrice * 2);
                                const a5p = prodSizePrices.A5 || baseSellingPrice;
                                const a5c = prodSizeCompare.A5 || baseComparePrice;

                                let prodRating = (prod as any).rating || 4.9;
                                let prodReviews = (prod as any).reviewsCount !== undefined ? (prod as any).reviewsCount : (isProdPoster ? 148 : 48);
                                if (Array.isArray(prod.tags)) {
                                  for (const t of prod.tags) {
                                    if (typeof t === 'string') {
                                      if (t.startsWith('rating:')) {
                                        const r = parseFloat(t.split(':')[1]);
                                        if (!isNaN(r)) prodRating = r;
                                      }
                                      if (t.startsWith('reviews:')) {
                                        const rc = parseInt(t.split(':')[1], 10);
                                        if (!isNaN(rc)) prodReviews = rc;
                                      }
                                    }
                                  }
                                }

                                setProductFormData({
                                  title: prod.title,
                                  slug: prod.slug,
                                  description: prod.description || '',
                                  category: prod.category,
                                  orientation: prod.orientation || 'portrait',
                                  price: isProdPoster ? a5p : isProdWallArt ? wallArtSalePrice(prodSizePrices, baseSellingPrice) : baseSellingPrice,
                                  compareAtPrice: isProdPoster ? a5c : isProdWallArt ? wallArtSalePrice(prodSizeCompare, baseComparePrice) : baseComparePrice,
                                  availableSizes: getAvailableSizes(prod as any),
                                  frameColors: isProdWallArt ? getFrameColors(prod as any) : ['Black'],
                                  frameImages: isProdWallArt ? (getFrameImages(prod as any) as Record<string, string>) : {},
                                  wallArtCategory: isProdWallArt ? getWallArtCategory(prod as any) || WALL_ART_CATEGORIES[0].slug : '',
                                  sizePrices: isProdWallArt ? Object.fromEntries(
                                    WALL_ART_DISPLAY_SIZES.map((sz) => [sz, prodSizePrices[sz] || wallArtSalePrice(prodSizePrices, baseSellingPrice)]),
                                  ) : isProdPoster ? {
                                    A5: a5p,
                                    A4: prodSizePrices.A4 || Math.round(a5p * 1.5),
                                    A3: prodSizePrices.A3 || Math.round(a5p * 2.2),
                                  } : { Standard: baseSellingPrice },
                                  sizeComparePrices: isProdWallArt ? Object.fromEntries(
                                    WALL_ART_DISPLAY_SIZES.map((sz) => [sz, prodSizeCompare[sz] || wallArtSalePrice(prodSizeCompare, baseComparePrice)]),
                                  ) : isProdPoster ? {
                                    A5: a5c,
                                    A4: prodSizeCompare.A4 || Math.round(a5c * 1.5),
                                    A3: prodSizeCompare.A3 || Math.round(a5c * 2.2),
                                  } : { Standard: baseComparePrice },
                                  images: prod.images,
                                  tags: Array.isArray(prod.tags)
                                    ? prod.tags.filter((t: string) => !t.startsWith(AVAILABLE_SIZE_TAG) && !t.startsWith(FRAME_COLOR_TAG) && !t.startsWith(WALL_ART_CATEGORY_TAG) && !t.startsWith(WALL_ART_CATEGORY_NAME_TAG) && !t.startsWith(FRAME_IMAGE_TAG)).join(', ')
                                    : '',
                                  stock: prod.stock,
                                  isBestSeller: prod.isBestSeller,
                                  isNewRelease: prod.isNewRelease,
                                  isTrending: Boolean(prod.isTrending || (Array.isArray(prod.tags) && prod.tags.some((t: any) => typeof t === 'string' && t.toLowerCase() === 'trending'))),
                                  rating: prodRating,
                                  reviewsCount: prodReviews,
                                });
                                setIsProductModalOpen(true);
                              }}
                              className="admin-btn-secondary"
                              style={{ padding: '6px' }}
                              title="Edit Poster"
                            >
                              <Edit3 size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteProduct(prod.id)}
                              style={{ background: '#161f33', border: '1px solid #1e2638', color: '#ef4444', padding: '6px', borderRadius: '10px', cursor: 'pointer', display: 'flex' }}
                              title="Delete Poster"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ===================================================== */}
            {/* TAB 4: COUPONS & OFFERS */}
            {/* ===================================================== */}
            {activeTab === 'coupons' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <h3 className="admin-panel-title">Active Promotional Vouchers</h3>
                    <p className="admin-panel-desc">Manage store coupons and discounts</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCoupon(null);
                      setCouponFormData({
                        code: '',
                        description: '',
                        discountType: 'percentage',
                        discountValue: 10,
                        minSpend: 0,
                        minQty: 1,
                      });
                      setIsCouponModalOpen(true);
                    }}
                    className="admin-btn-accent"
                  >
                    <Plus size={14} />
                    <span>Create Coupon</span>
                  </button>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '16px' }}>
                  {coupons.map((coupon) => (
                    <div key={coupon.id} className="admin-panel-card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontFamily: 'monospace', fontSize: '15px', fontWeight: 900, color: '#38bdf8', background: 'rgba(56, 189, 248, 0.1)', border: '1px solid rgba(56, 189, 248, 0.25)', padding: '4px 10px', borderRadius: '8px' }}>
                            {coupon.code}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleToggleCoupon(coupon.id)}
                            className={`admin-status-pill ${coupon.isActive ? 'success' : 'pending'}`}
                            style={{ cursor: 'pointer', border: 'none' }}
                          >
                            {coupon.isActive ? 'Active' : 'Inactive'}
                          </button>
                        </div>
                        <p style={{ fontSize: '12px', color: '#cbd5e1', fontWeight: 600, marginTop: '12px' }}>
                          {coupon.description || `${coupon.discountValue}% Discount`}
                        </p>
                        <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '8px', lineHeight: 1.6 }}>
                          <div>Min Spend: {formatPrice(coupon.minSpend)}</div>
                          <div>Min Quantity: {coupon.minQty} items</div>
                        </div>
                      </div>

                      <div style={{ marginTop: '16px', paddingTop: '12px', borderTop: '1px solid #1e2638', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: '12px', fontWeight: 800, color: '#34d399' }}>
                          {coupon.discountValue}% OFF
                        </span>
                        <div style={{ display: 'flex', gap: '8px' }}>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCoupon(coupon);
                              setCouponFormData({
                                code: coupon.code,
                                description: coupon.description || '',
                                discountType: coupon.discountType,
                                discountValue: coupon.discountValue,
                                minSpend: coupon.minSpend,
                                minQty: coupon.minQty,
                              });
                              setIsCouponModalOpen(true);
                            }}
                            style={{ background: 'none', border: 'none', color: '#38bdf8', fontSize: '12px', cursor: 'pointer', fontWeight: 600 }}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteCoupon(coupon.id)}
                            style={{ background: 'none', border: 'none', color: '#ef4444', fontSize: '12px', cursor: 'pointer' }}
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ===================================================== */}
            {/* TAB 5: CUSTOMERS & NEWSLETTER */}
            {/* ===================================================== */}
            {activeTab === 'customers' && (
              <div className="admin-table-box">
                <div style={{ padding: '16px 20px', borderBottom: '1px solid #1e2638', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <h3 className="admin-panel-title">Newsletter Subscribers</h3>
                    <p className="admin-panel-desc">Emails captured through store subscribe box ({subscribers.length} total)</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setNewSubscriberEmail('');
                      setIsSubscriberModalOpen(true);
                    }}
                    className="admin-primary-btn"
                    style={{ padding: '8px 14px', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}
                  >
                    <Plus size={14} />
                    <span>Add Subscriber</span>
                  </button>
                </div>

                <div className="admin-table-scroll">
                  <table className="admin-data-table">
                    <thead>
                      <tr>
                        <th>Subscriber Email</th>
                        <th>Subscription Date</th>
                        <th>Status</th>
                        <th style={{ textAlign: 'right' }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {subscribers.map((sub) => (
                        <tr key={sub.id}>
                          <td style={{ fontWeight: 700, color: '#ffffff' }}>{sub.email}</td>
                          <td style={{ color: '#94a3b8' }}>
                            {new Date(sub.createdAt).toLocaleDateString('en-IN', {
                              month: 'short',
                              day: 'numeric',
                              year: 'numeric',
                            })}
                          </td>
                          <td>
                            <span className="admin-status-pill success">Verified</span>
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <button
                              type="button"
                              onClick={() => handleDeleteSubscriber(sub.id, sub.email)}
                              style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', padding: '4px' }}
                              title="Delete Subscriber"
                            >
                              <Trash2 size={15} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {activeTab === 'heroslider' && (
              <AdminHeroSlidesPanel authFetch={authFetch} showToast={showToast} />
            )}

            {activeTab === 'sellers' && (
              <AdminSellersPanel authFetch={authFetch} showToast={showToast} onChanged={() => loadAdminData()} />
            )}

            {/* ===================================================== */}
            {/* TAB 6: SECURITY & DIAGNOSTICS */}
            {/* ===================================================== */}
            {activeTab === 'security' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                <div className="admin-panel-card" style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                  <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: 'rgba(16, 185, 129, 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#34d399', flexShrink: 0 }}>
                    <ShieldCheck size={28} />
                  </div>
                  <div>
                    <h3 className="admin-panel-title" style={{ fontSize: '15px' }}>Security Gateway Status: Protected</h3>
                    <p className="admin-panel-desc">Encrypted SSL Active • 256-bit Token Verification</p>
                  </div>
                </div>

                <div className="admin-panel-card">
                  <h3 className="admin-panel-title">Update Master Admin Password</h3>
                  <p className="admin-panel-desc" style={{ marginBottom: '16px' }}>Change your administrative access password</p>

                  <form onSubmit={handleChangePassword} style={{ maxWidth: '400px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <div>
                      <label className="admin-input-label">Current Password</label>
                      <input
                        type="password"
                        required
                        value={currentPw}
                        onChange={(e) => setCurrentPw(e.target.value)}
                        className="admin-input-field"
                        style={{ height: '42px' }}
                      />
                    </div>

                    <div>
                      <label className="admin-input-label">New Password (Min 8 Characters)</label>
                      <input
                        type="password"
                        required
                        minLength={8}
                        value={newPw}
                        onChange={(e) => setNewPw(e.target.value)}
                        className="admin-input-field"
                        style={{ height: '42px' }}
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={pwChangeLoading}
                      className="admin-btn-accent"
                      style={{ height: '42px', marginTop: '6px', justifyContent: 'center' }}
                    >
                      {pwChangeLoading ? 'Updating Password...' : 'Save New Password'}
                    </button>
                  </form>
                </div>
              </div>
            )}
          </main>
        </div>
      </div>

      {/* ========================================================= */}
      {/* 3. MODALS */}
      {/* ========================================================= */}

      {/* Product Add/Edit Modal */}
      {isProductModalOpen && (
        <div className="admin-product-modal-backdrop">
          <div className="admin-product-modal" role="dialog" aria-modal="true" aria-label={productType === 'product' ? 'Product form' : productType === 'wallart' ? 'Wall art form' : 'Poster form'}>
            <div className="admin-product-modal-head">
              <div>
                <h3 style={{ fontSize: '16px', fontWeight: 800, color: '#ffffff', margin: 0, display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span className="admin-product-modal-icon">{productType === 'product' ? '🪞' : productType === 'wallart' ? '🖼️' : '🎨'}</span>
                  <span>
                    {productType === 'wallart'
                      ? (editingProduct ? 'Edit Wall Art' : 'Add New Wall Art')
                      : editingProduct ? (productType === 'product' ? 'Edit Product' : 'Edit Poster') : (productType === 'product' ? 'Add New Product' : 'Add New Poster')}
                  </span>
                </h3>
                <p style={{ fontSize: '11px', color: '#94a3b8', margin: '2px 0 0 0' }}>
                  {productType === 'product'
                    ? 'Home & decor product: mirrors, bean bags, flags, couches, rugs and more'
                    : productType === 'wallart'
                    ? 'Canvas wall art: choose the sizes and frame colours customers can buy'
                    : 'Art poster with separate A5, A4 and A3 pricing'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsProductModalOpen(false);
                  setProductModalError(null);
                }}
                aria-label="Close"
                className="admin-product-modal-close"
              >
                <X size={18} />
              </button>
            </div>

            {/* Error Banner with HTTP status code */}
            {productModalError && (
              <div
                style={{
                  background: 'rgba(239, 68, 68, 0.12)',
                  border: '1px solid rgba(239, 68, 68, 0.4)',
                  borderRadius: '12px',
                  padding: '12px 14px',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '10px',
                }}
              >
                <AlertTriangle size={18} style={{ color: '#ef4444', flexShrink: 0, marginTop: '2px' }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ color: '#f87171', fontWeight: 800, fontSize: '13px' }}>
                    {productModalError.title}
                  </div>
                  <div style={{ color: '#fca5a5', fontSize: '12px', marginTop: '2px', lineHeight: 1.4 }}>
                    {productModalError.message}
                  </div>
                </div>
              </div>
            )}

            <form onSubmit={handleSaveProduct} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {/* Product Mode: Quick Visual Story Circle Categories */}
              {productType === 'product' ? (
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                    <label className="admin-input-label" style={{ margin: 0 }}>Category (Story Circle)</label>
                    <button
                      type="button"
                      onClick={() => setIsCustomCategoryMode(!isCustomCategoryMode)}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: '#38bdf8',
                        fontSize: '11px',
                        fontWeight: 700,
                        cursor: 'pointer',
                        padding: 0,
                      }}
                    >
                      {isCustomCategoryMode ? '← Choose Circles' : '+ Custom Category'}
                    </button>
                  </div>

                  {isCustomCategoryMode ? (
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <input
                        type="text"
                        value={customCategoryInput}
                        onChange={(e) => setCustomCategoryInput(e.target.value)}
                        placeholder="e.g. Sculptures or Neon Signs"
                        className="admin-input-field"
                        style={{ height: '40px', flex: 1 }}
                        autoFocus
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (customCategoryInput.trim()) {
                            const added = addDynamicPosterCategory(customCategoryInput.trim());
                            setProductFormData({ ...productFormData, category: added.slug });
                            setDynamicCats(getDynamicPosterCategories());
                            setIsCustomCategoryMode(false);
                            setCustomCategoryInput('');
                          }
                        }}
                        style={{
                          padding: '0 12px',
                          height: '40px',
                          background: '#38bdf8',
                          color: '#000000',
                          fontWeight: 800,
                          fontSize: '11px',
                          borderRadius: '8px',
                          border: 'none',
                          cursor: 'pointer',
                          flexShrink: 0,
                        }}
                      >
                        Add
                      </button>
                    </div>
                  ) : (
                    <div className="admin-category-chip-grid">
                      {CIRCLE_PRODUCT_CATEGORIES.filter((cat) => cat.slug !== 'wall-art').map((cat) => {
                        const isSelected = productFormData.category === cat.slug;
                        return (
                          <button
                            key={cat.slug}
                            type="button"
                            onClick={() => {
                              setProductFormData((prev) => {
                                const isDefaultTitle = !prev.title || CIRCLE_PRODUCT_CATEGORIES.some((c) => c.placeholderTitle === prev.title);
                                const isDefaultPrice = prev.price === 79 || prev.price === 1499 || CIRCLE_PRODUCT_CATEGORIES.some((c) => c.defaultPrice === prev.price);
                                const isDefaultCompare = prev.compareAtPrice === 159 || prev.compareAtPrice === 2999 || CIRCLE_PRODUCT_CATEGORIES.some((c) => c.defaultCompare === prev.compareAtPrice);
                                const isDefaultDesc = !prev.description || prev.description.includes('300 GSM') || CIRCLE_PRODUCT_CATEGORIES.some((c) => c.defaultDescription === prev.description);
                                return {
                                  ...prev,
                                  category: cat.slug,
                                  title: isDefaultTitle ? cat.placeholderTitle : prev.title,
                                  price: isDefaultPrice ? cat.defaultPrice : prev.price,
                                  compareAtPrice: isDefaultCompare ? cat.defaultCompare : prev.compareAtPrice,
                                  description: isDefaultDesc ? cat.defaultDescription : prev.description,
                                };
                              });
                            }}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '6px',
                              padding: '9px 10px',
                              borderRadius: '10px',
                              fontSize: '12px',
                              fontWeight: 700,
                              whiteSpace: 'nowrap',
                              cursor: 'pointer',
                              border: isSelected ? '1px solid #38bdf8' : '1px solid #1e2638',
                              background: isSelected ? 'rgba(56, 189, 248, 0.15)' : '#0f172a',
                              color: isSelected ? '#38bdf8' : '#cbd5e1',
                              boxShadow: isSelected ? '0 0 0 3px rgba(56, 189, 248, 0.12)' : 'none',
                            }}
                          >
                            <span>{cat.icon}</span>
                            <span>{cat.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              ) : null}

              <div>
                <label className="admin-input-label">
                  {productType === 'product' ? 'Product Name / Title' : productType === 'wallart' ? 'Wall Art Title' : 'Poster Title'}
                </label>
                <input
                  type="text"
                  required
                  value={productFormData.title}
                  onChange={(e) => {
                    const newTitle = e.target.value;
                    setProductFormData((prev) => {
                      const autoSlug = newTitle
                        .toLowerCase()
                        .trim()
                        .replace(/[^a-z0-9]+/g, '-')
                        .replace(/(^-|-$)+/g, '');
                      const isInitialSlug = !prev.slug || prev.slug === prev.title.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
                      return {
                        ...prev,
                        title: newTitle,
                        slug: isInitialSlug ? autoSlug : prev.slug,
                      };
                    });
                    if (productModalError) setProductModalError(null);
                  }}
                  placeholder={
                    productType === 'product'
                      ? (CIRCLE_PRODUCT_CATEGORIES.find((c) => c.slug === productFormData.category)?.placeholderTitle || 'Aesthetic Full Length Vanity Mirror')
                      : productType === 'wallart'
                      ? 'Golden Horizon | Canvas Wall Art'
                      : 'ASTA POSTER | BLACK CLOVER'
                  }
                  className="admin-input-field"
                  style={{ height: '40px' }}
                />
              </div>

              <div>
                <label className="admin-input-label">URL Slug (Web-safe unique identifier)</label>
                <input
                  type="text"
                  required
                  value={productFormData.slug}
                  onChange={(e) => {
                    setProductFormData({
                      ...productFormData,
                      slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'),
                    });
                    if (productModalError) setProductModalError(null);
                  }}
                  placeholder={
                    productType === 'product'
                      ? 'aesthetic-full-length-vanity-mirror'
                      : productType === 'wallart'
                      ? 'golden-horizon-canvas-wall-art'
                      : 'asta-black-clover-anime-poster'
                  }
                  className="admin-input-field"
                  style={{ height: '40px', fontFamily: 'monospace' }}
                />
              </div>

              {/* Poster Mode: Category & Orientation row */}
              {productType === 'poster' && (
                <div className="admin-form-grid-2">
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2px' }}>
                      <label className="admin-input-label" style={{ margin: 0 }}>Category / Theme</label>
                      <button
                        type="button"
                        onClick={() => setIsCustomCategoryMode(!isCustomCategoryMode)}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: '#38bdf8',
                          fontSize: '11px',
                          fontWeight: 700,
                          cursor: 'pointer',
                          padding: 0,
                        }}
                      >
                        {isCustomCategoryMode ? '← Choose Existing' : '+ Add New'}
                      </button>
                    </div>

                    {isCustomCategoryMode ? (
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <input
                          type="text"
                          value={customCategoryInput}
                          onChange={(e) => setCustomCategoryInput(e.target.value)}
                          placeholder="e.g. Movies & Web Series"
                          className="admin-input-field"
                          style={{ height: '40px', flex: 1 }}
                          autoFocus
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (customCategoryInput.trim()) {
                              const added = addDynamicPosterCategory(customCategoryInput.trim());
                              setProductFormData({ ...productFormData, category: added.slug });
                              setDynamicCats(getDynamicPosterCategories());
                              setIsCustomCategoryMode(false);
                              setCustomCategoryInput('');
                            }
                          }}
                          style={{
                            padding: '0 12px',
                            height: '40px',
                            background: '#38bdf8',
                            color: '#000000',
                            fontWeight: 800,
                            fontSize: '11px',
                            borderRadius: '8px',
                            border: 'none',
                            cursor: 'pointer',
                            flexShrink: 0,
                          }}
                        >
                          Add
                        </button>
                      </div>
                    ) : (
                      <select
                        value={productFormData.category}
                        onChange={(e) => {
                          if (e.target.value === '__add_new__') {
                            setIsCustomCategoryMode(true);
                          } else {
                            setProductFormData({ ...productFormData, category: e.target.value });
                          }
                        }}
                        className="admin-input-field"
                        style={{ height: '40px' }}
                      >
                        <optgroup label="🎨 Poster Themes & Genres">
                          {dynamicCats.map((cat) => (
                            <option key={cat.slug} value={cat.slug}>
                              {cat.name || cat.title}
                            </option>
                          ))}
                        </optgroup>
                        <option value="__add_new__">+ Add New Category...</option>
                      </select>
                    )}
                  </div>

                  <div>
                    <label className="admin-input-label">Orientation</label>
                    <select
                      value={productFormData.orientation}
                      onChange={(e) => setProductFormData({ ...productFormData, orientation: e.target.value })}
                      className="admin-input-field"
                      style={{ height: '40px' }}
                    >
                      <option value="portrait">Portrait</option>
                      <option value="landscape">Landscape</option>
                      <option value="square">Square</option>
                    </select>
                  </div>
                </div>
              )}

              {productType === 'wallart' && (
                <div className="admin-form-grid-2">
                  <div>
                    <label className="admin-input-label">Wall Art Category</label>
                    <select
                      value={productFormData.wallArtCategory || ''}
                      onChange={(e) => {
                        if (e.target.value === '__add_new__') { setShowNewWallArtCategory(true); return; }
                        setProductFormData({ ...productFormData, wallArtCategory: e.target.value });
                      }}
                      className="admin-input-field"
                      style={{ height: '40px' }}
                      required
                    >
                      <option value="" disabled>Choose a category</option>
                      {wallArtCategoryList.map((c) => (
                        <option key={c.slug} value={c.slug}>{c.name}</option>
                      ))}
                      <option value="__add_new__">+ Add New Category</option>
                    </select>
                    {showNewWallArtCategory && (
                      <div className="flex gap-2 mt-2">
                        <input
                          type="text"
                          value={newWallArtCategoryName}
                          onChange={(e) => setNewWallArtCategoryName(e.target.value)}
                          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addNewWallArtCategory(); } }}
                          placeholder="New category name, e.g. Movies"
                          className="admin-input-field"
                          style={{ height: '40px', flex: 1, minWidth: 0 }}
                          maxLength={40}
                          autoFocus
                        />
                        <button
                          type="button"
                          onClick={addNewWallArtCategory}
                          disabled={!cleanWallArtCategoryName(newWallArtCategoryName)}
                          className="px-3 rounded-lg bg-neutral-900 text-white text-xs font-bold disabled:opacity-40"
                          style={{ height: '40px' }}
                        >
                          Add
                        </button>
                        <button
                          type="button"
                          onClick={() => { setShowNewWallArtCategory(false); setNewWallArtCategoryName(''); }}
                          className="px-3 rounded-lg border border-neutral-300 text-xs font-bold"
                          style={{ height: '40px' }}
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                  <div>
                    <label className="admin-input-label">Orientation</label>
                    <select
                      value={productFormData.orientation}
                      onChange={(e) => setProductFormData({ ...productFormData, orientation: e.target.value })}
                      className="admin-input-field"
                      style={{ height: '40px' }}
                    >
                      <option value="portrait">Portrait</option>
                      <option value="landscape">Landscape</option>
                      <option value="square">Square</option>
                    </select>
                  </div>
                </div>
              )}

              {(productType === 'poster' || productType === 'wallart') && (
                <div style={{ background: '#0b1120', border: '1px solid #1e293b', borderRadius: '12px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div>
                    <label className="admin-input-label" style={{ marginBottom: '6px', display: 'block' }}>
                      Sizes customers can buy
                    </label>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      {(productType === 'wallart' ? WALL_ART_DISPLAY_SIZES : (['A3', 'A4', 'A5'] as const)).map((sz) => {
                        const on = (productFormData.availableSizes || []).includes(sz);
                        return (
                          <button
                            key={sz}
                            type="button"
                            aria-pressed={on}
                            onClick={() =>
                              setProductFormData((prev) => {
                                const current = prev.availableSizes || [];
                                return { ...prev, availableSizes: current.includes(sz) ? current.filter((x) => x !== sz) : [...current, sz] };
                              })
                            }
                            style={{
                              minWidth: '72px',
                              height: '38px',
                              borderRadius: '10px',
                              fontWeight: 800,
                              fontSize: '13px',
                              cursor: 'pointer',
                              border: on ? '1px solid #38bdf8' : '1px solid #1e2638',
                              background: on ? 'rgba(56, 189, 248, 0.15)' : '#0f172a',
                              color: on ? '#38bdf8' : '#64748b',
                            }}
                          >
                            {on ? '✓ ' : ''}{sz}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  {productType === 'wallart' && (
                    <div>
                      <label className="admin-input-label" style={{ marginBottom: '6px', display: 'block' }}>
                        Frame colours customers can choose
                      </label>
                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                        {WALL_ART_FRAME_COLORS.map((color) => {
                          const on = (productFormData.frameColors || []).includes(color);
                          const swatch = color === 'Black' ? '#111111' : color === 'Brown' ? '#7b4a2a' : '#ffffff';
                          return (
                            <button
                              key={color}
                              type="button"
                              aria-pressed={on}
                              onClick={() =>
                                setProductFormData((prev) => {
                                  const current = prev.frameColors || [];
                                  return { ...prev, frameColors: current.includes(color) ? current.filter((x) => x !== color) : [...current, color] };
                                })
                              }
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '8px',
                                minWidth: '96px',
                                height: '38px',
                                padding: '0 12px',
                                borderRadius: '10px',
                                fontWeight: 800,
                                fontSize: '13px',
                                cursor: 'pointer',
                                border: on ? '1px solid #38bdf8' : '1px solid #1e2638',
                                background: on ? 'rgba(56, 189, 248, 0.15)' : '#0f172a',
                                color: on ? '#38bdf8' : '#64748b',
                              }}
                            >
                              <span style={{ width: '16px', height: '16px', borderRadius: '4px', background: swatch, border: '1px solid #475569' }} />
                              {on ? '✓ ' : ''}{color}
                            </button>
                          );
                        })}
                      </div>

                      {/* One photo per frame colour: customers see it when they pick that colour */}
                      <label className="admin-input-label" style={{ margin: '14px 0 6px', display: 'block' }}>
                        Photo for each frame colour
                      </label>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '10px' }}>
                        {WALL_ART_FRAME_COLORS.map((color) => {
                          const img = ((productFormData as any).frameImages || {})[color] as string | undefined;
                          const on = (productFormData.frameColors || []).includes(color);
                          const inputId = `admin-frame-image-${color.toLowerCase()}`;
                          return (
                            <div key={color} style={{ background: '#0e1628', border: `1px solid ${on ? '#1e3a5f' : '#1e2638'}`, borderRadius: '12px', padding: '10px', display: 'flex', flexDirection: 'column', gap: '8px', opacity: on ? 1 : 0.75 }}>
                              <div style={{ fontSize: '12px', fontWeight: 800, color: '#e2e8f0', display: 'flex', justifyContent: 'space-between', gap: '6px' }}>
                                <span>{color} frame</span>
                                {!on && <span style={{ fontSize: '10px', color: '#64748b', fontWeight: 600 }}>not offered</span>}
                              </div>
                              <label
                                htmlFor={inputId}
                                style={{ aspectRatio: '4 / 5', borderRadius: '8px', border: '1px dashed #334155', background: '#0f172a', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: frameImageBusy ? 'wait' : 'pointer', textAlign: 'center', padding: img ? 0 : '8px' }}
                              >
                                {img ? (
                                  <img src={img} alt={`${color} frame preview`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                ) : (
                                  <span style={{ fontSize: '11px', color: '#64748b' }}>
                                    {frameImageBusy === color ? 'Compressing…' : <><Upload size={16} style={{ color: '#38bdf8', display: 'block', margin: '0 auto 4px' }} />Upload {color} frame photo</>}
                                  </span>
                                )}
                              </label>
                              <input
                                id={inputId}
                                type="file"
                                accept="image/png, image/jpeg, image/jpg, image/webp"
                                style={{ display: 'none' }}
                                disabled={frameImageBusy !== null}
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  if (file) handleFrameImageUpload(color, file);
                                  e.target.value = '';
                                }}
                              />
                              <div style={{ display: 'flex', gap: '6px' }}>
                                <label htmlFor={inputId} className="admin-btn-secondary" style={{ flex: 1, textAlign: 'center', fontSize: '11px', padding: '6px 8px', cursor: 'pointer' }}>
                                  {img ? 'Replace' : 'Upload'}
                                </label>
                                {img && (
                                  <button
                                    type="button"
                                    onClick={() => setFrameImage(color, '')}
                                    title={`Remove ${color} frame photo`}
                                    style={{ background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.35)', color: '#fca5a5', borderRadius: '8px', padding: '0 8px', cursor: 'pointer' }}
                                  >
                                    <X size={13} />
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                      <span style={{ fontSize: '10.5px', color: '#64748b', display: 'block', marginTop: '6px' }}>
                        Optional. A colour without its own photo shows the main wall art image. Replacing one colour does not change the others.
                      </span>
                    </div>
                  )}
                  <span style={{ fontSize: '10.5px', color: '#64748b' }}>
                    Customers can only pick what is ticked. Everything else shows greyed out on the product page.
                  </span>
                </div>
              )}

              {/* Pricing section: adapts between Product Pricing (Selling & MRP) and Poster Pricing (A5, A4, A3) */}
              {productType === 'product' ? (
                <div style={{ background: '#0b1120', border: '1px solid #1e293b', borderRadius: '12px', padding: '14px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                    <label className="admin-input-label" style={{ margin: 0, color: '#38bdf8', fontWeight: 800 }}>
                      🏷️ Product Pricing &amp; MRP (₹)
                    </label>
                    {productFormData.compareAtPrice > productFormData.price && (
                      <span style={{ fontSize: '10.5px', color: '#10b981', fontWeight: 800, background: 'rgba(16, 185, 129, 0.12)', border: '1px solid rgba(16, 185, 129, 0.3)', padding: '2px 8px', borderRadius: '6px' }}>
                        {Math.round(((productFormData.compareAtPrice - productFormData.price) / productFormData.compareAtPrice) * 100)}% OFF DISCOUNT
                      </span>
                    )}
                  </div>

                  <div className="admin-form-grid-2">
                    <div>
                      <label style={{ fontSize: '10px', color: '#94a3b8', display: 'block', marginBottom: '3px', fontWeight: 700 }}>
                        Selling Price (₹) <span style={{ color: '#ef4444' }}>*</span>
                      </label>
                      <input
                        type="number"
                        required
                        min={1}
                        value={productFormData.price}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          setProductFormData({
                            ...productFormData,
                            price: val,
                            sizePrices: { ...productFormData.sizePrices, Standard: val },
                          });
                        }}
                        placeholder="1499"
                        className="admin-input-field"
                        style={{ height: '40px', fontSize: '14px', fontWeight: 800, color: '#38bdf8' }}
                      />
                      <span style={{ fontSize: '9.5px', color: '#64748b' }}>Customer pays this price at checkout</span>
                    </div>

                    <div>
                      <label style={{ fontSize: '10px', color: '#94a3b8', display: 'block', marginBottom: '3px', fontWeight: 700 }}>
                        MRP / Strike Price (₹)
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={productFormData.compareAtPrice}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          setProductFormData({
                            ...productFormData,
                            compareAtPrice: val,
                            sizeComparePrices: { ...productFormData.sizeComparePrices, Standard: val },
                          });
                        }}
                        placeholder="2999"
                        className="admin-input-field"
                        style={{ height: '40px', fontSize: '14px', fontWeight: 800 }}
                      />
                      <span style={{ fontSize: '9.5px', color: '#64748b' }}>Original strikethrough price shown crossed out</span>
                    </div>
                  </div>
                </div>
              ) : productType === 'wallart' ? (
                <div style={{ background: '#0b1120', border: '1px solid #1e293b', borderRadius: '12px', padding: '14px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '10px' }}>
                    <label className="admin-input-label" style={{ margin: 0, color: '#60a5fa', fontWeight: 800 }}>
                      📏 Wall Art Pricing by Size (₹)
                    </label>
                    <span style={{ fontSize: '10.5px', color: '#94a3b8' }}>
                      Only sizes ticked above are sold. Others show greyed out in the store.
                    </span>
                  </div>
                  <div className="admin-form-grid-3">
                    {([
                      ['A3', '29.7 × 42 cm'],
                      ['A4', '21 × 29.7 cm'],
                      ['A5', '14.8 × 21 cm'],
                    ] as const).map(([key, dims]) => {
                      const on = (productFormData.availableSizes || []).includes(key);
                      return (
                        <div key={key} style={{ background: '#0f172a', border: on ? '1px solid #38bdf8' : '1px dashed #1e2638', borderRadius: '8px', padding: '10px', opacity: on ? 1 : 0.5 }}>
                          <div style={{ fontSize: '12px', fontWeight: 700, color: '#f8fafc', marginBottom: '6px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                            <span>{key} ({dims})</span>
                            <span style={{ fontSize: '9px', background: on ? '#10b981' : '#334155', color: on ? '#000' : '#cbd5e1', padding: '1px 5px', borderRadius: '9999px', fontWeight: 800 }}>
                              {on ? 'ON SALE' : 'OFF'}
                            </span>
                          </div>
                          <label style={{ fontSize: '10px', color: '#64748b', display: 'block', marginBottom: '2px' }}>Selling Price (₹)</label>
                          <input
                            type="number"
                            required={on}
                            min={1}
                            value={productFormData.sizePrices?.[key] ?? ''}
                            onChange={(e) => {
                              const val = Number(e.target.value);
                              setProductFormData((prev) => ({ ...prev, sizePrices: { ...prev.sizePrices, [key]: val } }));
                            }}
                            className="admin-input-field"
                            style={{ height: '36px', marginBottom: '6px' }}
                          />
                          <label style={{ fontSize: '10px', color: '#64748b', display: 'block', marginBottom: '2px' }}>MRP / Strike (₹)</label>
                          <input
                            type="number"
                            min={1}
                            value={productFormData.sizeComparePrices?.[key] ?? ''}
                            onChange={(e) => {
                              const val = Number(e.target.value);
                              setProductFormData((prev) => ({ ...prev, sizeComparePrices: { ...prev.sizeComparePrices, [key]: val } }));
                            }}
                            className="admin-input-field"
                            style={{ height: '36px' }}
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div style={{ background: '#0b1120', border: '1px solid #1e293b', borderRadius: '12px', padding: '14px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '10px' }}>
                    <label className="admin-input-label" style={{ margin: 0, color: '#60a5fa', fontWeight: 800 }}>
                      📏 Poster Pricing by Size (₹)
                    </label>
                    <span style={{ fontSize: '10.5px', color: '#94a3b8' }}>
                      Front-end updates price automatically when customer picks size
                    </span>
                  </div>

                  <div className="admin-form-grid-3">
                    {/* A5 Size */}
                    <div style={{ background: '#0f172a', border: '1px solid #1e2638', borderRadius: '8px', padding: '10px' }}>
                      <div style={{ fontSize: '12px', fontWeight: 700, color: '#f8fafc', marginBottom: '6px' }}>
                        A5 (14.8 × 21 cm)
                      </div>
                      <label style={{ fontSize: '10px', color: '#64748b', display: 'block', marginBottom: '2px' }}>Selling Price (₹)</label>
                      <input
                        type="number"
                        required
                        min={1}
                        value={productFormData.sizePrices?.A5 ?? productFormData.price}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          setProductFormData({
                            ...productFormData,
                            price: val,
                            sizePrices: { ...productFormData.sizePrices, A5: val },
                          });
                        }}
                        className="admin-input-field"
                        style={{ height: '36px', marginBottom: '6px' }}
                      />
                      <label style={{ fontSize: '10px', color: '#64748b', display: 'block', marginBottom: '2px' }}>MRP / Strike (₹)</label>
                      <input
                        type="number"
                        min={1}
                        value={productFormData.sizeComparePrices?.A5 ?? productFormData.compareAtPrice}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          setProductFormData({
                            ...productFormData,
                            compareAtPrice: val,
                            sizeComparePrices: { ...productFormData.sizeComparePrices, A5: val },
                          });
                        }}
                        className="admin-input-field"
                        style={{ height: '36px' }}
                      />
                    </div>

                    {/* A4 Size */}
                    <div style={{ background: '#0f172a', border: '1px solid #1e2638', borderRadius: '8px', padding: '10px' }}>
                      <div style={{ fontSize: '12px', fontWeight: 700, color: '#f8fafc', marginBottom: '6px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <span>A4 (21 × 29.7 cm)</span>
                        <span style={{ fontSize: '9px', background: '#f59e0b', color: '#000', padding: '1px 5px', borderRadius: '9999px', fontWeight: 800 }}>POPULAR</span>
                      </div>
                      <label style={{ fontSize: '10px', color: '#64748b', display: 'block', marginBottom: '2px' }}>Selling Price (₹)</label>
                      <input
                        type="number"
                        required
                        min={1}
                        value={productFormData.sizePrices?.A4 ?? 119}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          setProductFormData({
                            ...productFormData,
                            sizePrices: { ...productFormData.sizePrices, A4: val },
                          });
                        }}
                        className="admin-input-field"
                        style={{ height: '36px', marginBottom: '6px' }}
                      />
                      <label style={{ fontSize: '10px', color: '#64748b', display: 'block', marginBottom: '2px' }}>MRP / Strike (₹)</label>
                      <input
                        type="number"
                        min={1}
                        value={productFormData.sizeComparePrices?.A4 ?? 239}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          setProductFormData({
                            ...productFormData,
                            sizeComparePrices: { ...productFormData.sizeComparePrices, A4: val },
                          });
                        }}
                        className="admin-input-field"
                        style={{ height: '36px' }}
                      />
                    </div>

                    {/* A3 Size */}
                    <div style={{ background: '#0f172a', border: '1px solid #1e2638', borderRadius: '8px', padding: '10px' }}>
                      <div style={{ fontSize: '12px', fontWeight: 700, color: '#f8fafc', marginBottom: '6px' }}>
                        A3 (29.7 × 42 cm)
                      </div>
                      <label style={{ fontSize: '10px', color: '#64748b', display: 'block', marginBottom: '2px' }}>Selling Price (₹)</label>
                      <input
                        type="number"
                        required
                        min={1}
                        value={productFormData.sizePrices?.A3 ?? 179}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          setProductFormData({
                            ...productFormData,
                            sizePrices: { ...productFormData.sizePrices, A3: val },
                          });
                        }}
                        className="admin-input-field"
                        style={{ height: '36px', marginBottom: '6px' }}
                      />
                      <label style={{ fontSize: '10px', color: '#64748b', display: 'block', marginBottom: '2px' }}>MRP / Strike (₹)</label>
                      <input
                        type="number"
                        min={1}
                        value={productFormData.sizeComparePrices?.A3 ?? 359}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          setProductFormData({
                            ...productFormData,
                            sizeComparePrices: { ...productFormData.sizeComparePrices, A3: val },
                          });
                        }}
                        className="admin-input-field"
                        style={{ height: '36px' }}
                      />
                    </div>
                  </div>
                </div>
              )}

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label className="admin-input-label">
                    {productType === 'product' ? 'Product Description & Specifications' : productType === 'wallart' ? 'Wall Art Description & Materials' : 'Poster Description (Optional)'}
                  </label>
                  <span style={{ fontSize: '11px', color: '#64748b' }}>Displayed on storefront page</span>
                </div>
                <textarea
                  rows={3}
                  value={productFormData.description}
                  onChange={(e) => setProductFormData({ ...productFormData, description: e.target.value })}
                  placeholder={
                    productType === 'product'
                      ? 'e.g. Dimensions: 160cm x 60cm. Solid wood curved wavy frame with high-definition float glass. Back hook included for easy mounting.'
                      : 'e.g. Printed on 300 GSM Archival Matte Paper with vivid fade-resistant inks. Perfect for anime fans, bedroom walls, and gaming setups.'
                  }
                  className="admin-input-field"
                  style={{ width: '100%', padding: '10px 12px', resize: 'vertical', minHeight: '65px', lineHeight: '1.4' }}
                />
              </div>

              {/* Stock and Tags */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '12px' }}>
                <div>
                  <label className="admin-input-label">Stock Quantity</label>
                  <input
                    type="number"
                    min={0}
                    value={productFormData.stock}
                    onChange={(e) => setProductFormData({ ...productFormData, stock: Number(e.target.value) })}
                    className="admin-input-field"
                    style={{ height: '40px' }}
                  />
                </div>
                <div>
                  <label className="admin-input-label">Search Tags (Comma separated)</label>
                  <input
                    type="text"
                    value={typeof productFormData.tags === 'string' ? productFormData.tags : Array.isArray(productFormData.tags) ? (productFormData.tags as string[]).join(', ') : ''}
                    onChange={(e) => setProductFormData({ ...productFormData, tags: e.target.value })}
                    placeholder="anime, attack on titan, eren"
                    className="admin-input-field"
                    style={{ height: '40px' }}
                  />
                </div>
              </div>

              <div>
                <label className="admin-input-label">
                  {productType === 'product' ? 'Product Photo / Image (JPG, PNG, WEBP)' : productType === 'wallart' ? 'Wall Art Image (JPG, PNG, WEBP)' : 'Poster Artwork Image (JPG, PNG, WEBP)'}
                </label>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {/* File upload picker / drag & drop zone */}
                  <label
                    htmlFor="admin-poster-file-input"
                    style={{
                      border: '2px dashed #2a3754',
                      borderRadius: '14px',
                      padding: '16px',
                      textAlign: 'center',
                      background: '#090d18',
                      cursor: imageCompressing ? 'wait' : 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '8px',
                      transition: 'border-color 0.2s',
                    }}
                    onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); }}
                    onDrop={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      const file = e.dataTransfer.files?.[0];
                      if (file) handleImageFileUpload(file);
                    }}
                  >
                    <input
                      id="admin-poster-file-input"
                      type="file"
                      disabled={imageCompressing}
                      accept="image/png, image/jpeg, image/jpg, image/webp"
                      style={{ display: 'none' }}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleImageFileUpload(file);
                      }}
                    />
                    <Upload size={22} style={{ color: '#38bdf8' }} />
                    <div style={{ fontSize: '13px', fontWeight: 700, color: '#f1f5f9' }}>
                      {imageCompressing ? '⚡ Compressing & Optimizing Image...' : (productType === 'product' ? 'Click to Choose Product Photo from Computer' : 'Click to Choose JPG / PNG from Computer')}
                    </div>
                    <div style={{ fontSize: '11px', color: '#64748b' }}>
                      {imageCompressing ? 'Resizing and preparing high-speed payload' : 'Supports High-Resolution JPG, PNG, WEBP (Auto-optimized on upload)'}
                    </div>
                  </label>

                  {/* Live Preview if image is loaded */}
                  {productFormData.images[0] && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', background: '#0e1628', border: '1px solid #1e293b', borderRadius: '12px', padding: '10px' }}>
                      <img
                        src={productFormData.images[0]}
                        alt={productType === 'product' ? 'Product Preview' : 'Poster Preview'}
                        style={{ width: '56px', height: '72px', objectFit: 'cover', borderRadius: '8px', border: '1px solid #334155' }}
                      />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: '12px', fontWeight: 700, color: '#e2e8f0', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {productFormData.images[0].startsWith('data:') ? 'Custom Uploaded Image (Attached & Compressed)' : productFormData.images[0]}
                        </div>
                        <div style={{ fontSize: '10px', color: '#10b981', fontWeight: 600, marginTop: '2px' }}>
                          ✓ Image ready to save
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setProductFormData({ ...productFormData, images: [''] })}
                        style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', padding: '6px' }}
                        title="Remove Image"
                      >
                        <X size={16} />
                      </button>
                    </div>
                  )}

                  {/* Fallback URL text input */}
                  <div>
                    <input
                      type="text"
                      value={productFormData.images[0] || ''}
                      onChange={(e) => {
                        setProductFormData({ ...productFormData, images: [e.target.value] });
                        if (productModalError) setProductModalError(null);
                      }}
                      placeholder={productType === 'product' ? "Or enter product image URL..." : "Or enter poster image URL (e.g. https://...)"}
                      className="admin-input-field"
                      style={{ height: '36px', fontSize: '11px', fontFamily: 'monospace' }}
                    />
                  </div>
                </div>
              </div>

              {/* Product page information written by the admin (products only; posters and wall art use the standard text) */}
              {productType === 'product' && (
                <AdminProductDetailsEditor
                  value={productDetails}
                  onChange={setProductDetails}
                  loading={productDetailsLoading}
                  featuresLabel="Product Features"
                  onResetToStandard={() => setProductDetails(getDefaultProductDetails(false))}
                />
              )}

              {/* Product Review Rating & Stars Option from Admin */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', background: '#0e1628', border: '1px solid #1e2638', borderRadius: '12px', padding: '12px 14px', marginTop: '10px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', marginBottom: '6px' }}>
                    Star Rating (1.0 to 5.0)
                  </label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <input
                      type="number"
                      step="0.1"
                      min="1.0"
                      max="5.0"
                      value={productFormData.rating}
                      onChange={(e) => setProductFormData({ ...productFormData, rating: parseFloat(e.target.value) || 5.0 })}
                      className="admin-input-field"
                      style={{ height: '38px', width: '90px', fontWeight: 800, textAlign: 'center' }}
                    />
                    <div style={{ display: 'flex', color: '#f59e0b', fontSize: '16px' }}>
                      {[1, 2, 3, 4, 5].map((star) => (
                        <span key={star}>
                          {productFormData.rating >= star ? '★' : productFormData.rating >= star - 0.5 ? '★' : '☆'}
                        </span>
                      ))}
                    </div>
                  </div>
                  <span style={{ fontSize: '10px', color: '#64748b', marginTop: '4px', display: 'block' }}>
                    Stars shown on product page
                  </span>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', marginBottom: '6px' }}>
                    Review Count
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={productFormData.reviewsCount}
                    onChange={(e) => setProductFormData({ ...productFormData, reviewsCount: parseInt(e.target.value, 10) || 0 })}
                    placeholder="e.g. 148"
                    className="admin-input-field"
                    style={{ height: '38px' }}
                  />
                  <span style={{ fontSize: '10px', color: '#64748b', marginTop: '4px', display: 'block' }}>
                    {Number(productFormData.reviewsCount) > 0
                      ? `Shows: (${productFormData.reviewsCount} verified ratings)`
                      : 'Leave 0 to hide stars and reviews on the product page'}
                  </span>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '20px', marginTop: '12px', flexWrap: 'wrap' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '12px' }}>
                  <input
                    type="checkbox"
                    checked={productFormData.isBestSeller}
                    onChange={(e) => setProductFormData({ ...productFormData, isBestSeller: e.target.checked })}
                  />
                  <span>Mark as Bestseller</span>
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '12px' }}>
                  <input
                    type="checkbox"
                    checked={productFormData.isNewRelease}
                    onChange={(e) => setProductFormData({ ...productFormData, isNewRelease: e.target.checked })}
                  />
                  <span>Mark as New Release</span>
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '12px' }}>
                  <input
                    type="checkbox"
                    checked={Boolean(productFormData.isTrending)}
                    onChange={(e) => setProductFormData({ ...productFormData, isTrending: e.target.checked })}
                  />
                  <span style={{ color: '#fb923c', fontWeight: 700 }}>🔥 Mark as Trending</span>
                </label>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '16px', paddingTop: '12px', borderTop: '1px solid #1e2638' }}>
                <button
                  type="button"
                  disabled={savingProduct}
                  onClick={() => {
                    setIsProductModalOpen(false);
                    setProductModalError(null);
                  }}
                  className="admin-btn-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingProduct || imageCompressing}
                  className="admin-btn-accent"
                  style={{ opacity: savingProduct || imageCompressing ? 0.7 : 1 }}
                >
                  {savingProduct
                    ? (productType === 'product' ? 'Saving Product to Server...' : productType === 'wallart' ? 'Saving Wall Art to Server...' : 'Saving Poster to Server...')
                    : (imageCompressing
                      ? 'Optimizing Image...'
                      : (productType === 'product' ? 'Save Product to Catalog' : productType === 'wallart' ? 'Save Wall Art to Catalog' : 'Save Poster to Catalog'))}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Coupon Modal */}
      {isCouponModalOpen && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 60, background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(6px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
          <div style={{ background: '#0e1424', border: '1px solid #1e2638', borderRadius: '20px', maxWidth: '420px', width: '100%', padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #1e2638', paddingBottom: '12px' }}>
              <h3 style={{ fontSize: '15px', fontWeight: 800, color: '#ffffff', margin: 0 }}>
                {editingCoupon ? 'Edit Promo Voucher' : 'Create New Promo Coupon'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setIsCouponModalOpen(false);
                  setEditingCoupon(null);
                }}
                style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveCoupon} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label className="admin-input-label">Coupon Code (e.g. FLASH20)</label>
                <input
                  type="text"
                  required
                  value={couponFormData.code}
                  onChange={(e) => setCouponFormData({ ...couponFormData, code: e.target.value.toUpperCase() })}
                  className="admin-input-field"
                  style={{ height: '40px', textTransform: 'uppercase', fontFamily: 'monospace' }}
                />
              </div>

              <div>
                <label className="admin-input-label">Description</label>
                <input
                  type="text"
                  value={couponFormData.description}
                  onChange={(e) => setCouponFormData({ ...couponFormData, description: e.target.value })}
                  placeholder="Special 20% discount"
                  className="admin-input-field"
                  style={{ height: '40px' }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label className="admin-input-label">Discount %</label>
                  <input
                    type="number"
                    required
                    value={couponFormData.discountValue}
                    onChange={(e) => setCouponFormData({ ...couponFormData, discountValue: Number(e.target.value) })}
                    className="admin-input-field"
                    style={{ height: '40px' }}
                  />
                </div>
                <div>
                  <label className="admin-input-label">Min Spend (₹)</label>
                  <input
                    type="number"
                    value={couponFormData.minSpend}
                    onChange={(e) => setCouponFormData({ ...couponFormData, minSpend: Number(e.target.value) })}
                    className="admin-input-field"
                    style={{ height: '40px' }}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '16px', paddingTop: '12px', borderTop: '1px solid #1e2638' }}>
                <button
                  type="button"
                  onClick={() => {
                    setIsCouponModalOpen(false);
                    setEditingCoupon(null);
                  }}
                  className="admin-btn-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="admin-btn-accent"
                >
                  {editingCoupon ? 'Save Changes' : 'Create Voucher'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create Manual Order Modal */}
      {isCreateOrderModalOpen && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 60, background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(6px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
          <div style={{ background: '#0e1424', border: '1px solid #1e2638', borderRadius: '20px', maxWidth: '580px', width: '100%', padding: '24px', maxHeight: '90vh', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #1e2638', paddingBottom: '12px' }}>
              <div>
                <h3 style={{ fontSize: '16px', fontWeight: 800, color: '#ffffff', margin: 0 }}>
                  Create Manual Order
                </h3>
                <p style={{ fontSize: '11px', color: '#94a3b8', margin: '2px 0 0 0' }}>
                  Add offline or custom order to store database
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsCreateOrderModalOpen(false)}
                style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateOrder} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label className="admin-input-label">Customer Name *</label>
                  <input
                    type="text"
                    required
                    value={orderFormData.customerName}
                    onChange={(e) => setOrderFormData({ ...orderFormData, customerName: e.target.value })}
                    placeholder="e.g. Rahul Sharma"
                    className="admin-input-field"
                    style={{ height: '40px' }}
                  />
                </div>
                <div>
                  <label className="admin-input-label">Phone Number *</label>
                  <input
                    type="tel"
                    required
                    value={orderFormData.customerPhone}
                    onChange={(e) => setOrderFormData({ ...orderFormData, customerPhone: e.target.value })}
                    placeholder="9876543210"
                    className="admin-input-field"
                    style={{ height: '40px' }}
                  />
                </div>
              </div>

              <div>
                <label className="admin-input-label">Email Address</label>
                <input
                  type="email"
                  value={orderFormData.customerEmail}
                  onChange={(e) => setOrderFormData({ ...orderFormData, customerEmail: e.target.value })}
                  placeholder="customer@example.com"
                  className="admin-input-field"
                  style={{ height: '40px' }}
                />
              </div>

              {/* Shipping Address */}
              <div style={{ border: '1px solid #1e2638', borderRadius: '12px', padding: '12px', background: '#090d18', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <span style={{ fontSize: '11px', fontWeight: 800, textTransform: 'uppercase', color: '#38bdf8' }}>Delivery Address</span>
                <div>
                  <input
                    type="text"
                    placeholder="Flat / House / Building"
                    value={orderFormData.flat}
                    onChange={(e) => setOrderFormData({ ...orderFormData, flat: e.target.value })}
                    className="admin-input-field"
                    style={{ height: '36px' }}
                  />
                </div>
                <div>
                  <input
                    type="text"
                    placeholder="Locality / Area / Street"
                    value={orderFormData.locality}
                    onChange={(e) => setOrderFormData({ ...orderFormData, locality: e.target.value })}
                    className="admin-input-field"
                    style={{ height: '36px' }}
                  />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px' }}>
                  <input
                    type="text"
                    placeholder="City"
                    value={orderFormData.city}
                    onChange={(e) => setOrderFormData({ ...orderFormData, city: e.target.value })}
                    className="admin-input-field"
                    style={{ height: '36px' }}
                  />
                  <input
                    type="text"
                    placeholder="State"
                    value={orderFormData.state}
                    onChange={(e) => setOrderFormData({ ...orderFormData, state: e.target.value })}
                    className="admin-input-field"
                    style={{ height: '36px' }}
                  />
                  <input
                    type="text"
                    placeholder="Pincode"
                    value={orderFormData.pincode}
                    onChange={(e) => setOrderFormData({ ...orderFormData, pincode: e.target.value })}
                    className="admin-input-field"
                    style={{ height: '36px' }}
                  />
                </div>
              </div>

              {/* Product Info */}
              <div style={{ border: '1px solid #1e2638', borderRadius: '12px', padding: '12px', background: '#090d18', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <span style={{ fontSize: '11px', fontWeight: 800, textTransform: 'uppercase', color: '#a78bfa' }}>Ordered Item</span>
                <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '10px' }}>
                  <input
                    type="text"
                    placeholder="Item / Poster Title"
                    value={orderFormData.itemTitle}
                    onChange={(e) => setOrderFormData({ ...orderFormData, itemTitle: e.target.value })}
                    className="admin-input-field"
                    style={{ height: '36px' }}
                  />
                  <select
                    value={orderFormData.size}
                    onChange={(e) => setOrderFormData({ ...orderFormData, size: e.target.value })}
                    className="admin-input-field"
                    style={{ height: '36px' }}
                  >
                    <option value="A5">A5 (Compact)</option>
                    <option value="A4">A4 (Standard)</option>
                    <option value="A3">A3 (Large)</option>
                    <option value="Standard">Standard</option>
                  </select>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div>
                    <label style={{ fontSize: '10px', color: '#94a3b8', display: 'block', marginBottom: '2px' }}>Quantity</label>
                    <input
                      type="number"
                      min={1}
                      value={orderFormData.quantity}
                      onChange={(e) => setOrderFormData({ ...orderFormData, quantity: Number(e.target.value) })}
                      className="admin-input-field"
                      style={{ height: '36px' }}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: '10px', color: '#94a3b8', display: 'block', marginBottom: '2px' }}>Unit Price (₹)</label>
                    <input
                      type="number"
                      min={1}
                      value={orderFormData.price}
                      onChange={(e) => setOrderFormData({ ...orderFormData, price: Number(e.target.value) })}
                      className="admin-input-field"
                      style={{ height: '36px' }}
                    />
                  </div>
                </div>
                <div style={{ textAlign: 'right', fontSize: '12px', fontWeight: 800, color: '#38bdf8' }}>
                  Order Total: ₹{(Number(orderFormData.price) || 0) * (Number(orderFormData.quantity) || 1)}
                </div>
              </div>

              {/* Status Controls */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label className="admin-input-label">Payment Status</label>
                  <select
                    value={orderFormData.paymentStatus}
                    onChange={(e) => setOrderFormData({ ...orderFormData, paymentStatus: e.target.value as any })}
                    className="admin-input-field"
                    style={{ height: '40px' }}
                  >
                    <option value="PAID">PAID</option>
                    <option value="PENDING">PENDING</option>
                    <option value="FAILED">FAILED</option>
                  </select>
                </div>
                <div>
                  <label className="admin-input-label">Fulfillment Status</label>
                  <select
                    value={orderFormData.fulfillmentStatus}
                    onChange={(e) => setOrderFormData({ ...orderFormData, fulfillmentStatus: e.target.value as any })}
                    className="admin-input-field"
                    style={{ height: '40px' }}
                  >
                    <option value="PENDING">PENDING</option>
                    <option value="PROCESSING">PROCESSING</option>
                    <option value="SHIPPED">SHIPPED</option>
                    <option value="DELIVERED">DELIVERED</option>
                  </select>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label className="admin-input-label">Tracking Number</label>
                  <input
                    type="text"
                    value={orderFormData.trackingNumber}
                    onChange={(e) => setOrderFormData({ ...orderFormData, trackingNumber: e.target.value })}
                    placeholder="e.g. DTDC-928471"
                    className="admin-input-field"
                    style={{ height: '40px' }}
                  />
                </div>
                <div>
                  <label className="admin-input-label">Payment Method</label>
                  <input
                    type="text"
                    value={orderFormData.paymentMethod}
                    onChange={(e) => setOrderFormData({ ...orderFormData, paymentMethod: e.target.value })}
                    placeholder="UPI / Razorpay / Cash"
                    className="admin-input-field"
                    style={{ height: '40px' }}
                  />
                </div>
              </div>

              <div>
                <label className="admin-input-label">Notes (Optional)</label>
                <input
                  type="text"
                  value={orderFormData.notes}
                  onChange={(e) => setOrderFormData({ ...orderFormData, notes: e.target.value })}
                  placeholder="Customer requested extra bubble wrap packaging"
                  className="admin-input-field"
                  style={{ height: '40px' }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '8px', paddingTop: '12px', borderTop: '1px solid #1e2638' }}>
                <button
                  type="button"
                  onClick={() => setIsCreateOrderModalOpen(false)}
                  className="admin-btn-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="admin-btn-accent"
                >
                  Create Order
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Order Modal */}
      {editingOrder && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 60, background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(6px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
          <div style={{ background: '#0e1424', border: '1px solid #1e2638', borderRadius: '20px', maxWidth: '560px', width: '100%', padding: '24px', maxHeight: '90vh', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #1e2638', paddingBottom: '12px' }}>
              <div>
                <h3 style={{ fontSize: '16px', fontWeight: 800, color: '#ffffff', margin: 0 }}>
                  Edit Order #{editingOrder.orderNumber}
                </h3>
                <p style={{ fontSize: '11px', color: '#94a3b8', margin: '2px 0 0 0' }}>
                  Update customer details, shipping address, and fulfillment
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingOrder(null)}
                style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleUpdateOrder} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label className="admin-input-label">Customer Name</label>
                  <input
                    type="text"
                    required
                    value={editingOrder.customerName}
                    onChange={(e) => setEditingOrder({ ...editingOrder, customerName: e.target.value })}
                    className="admin-input-field"
                    style={{ height: '40px' }}
                  />
                </div>
                <div>
                  <label className="admin-input-label">Phone Number</label>
                  <input
                    type="text"
                    required
                    value={editingOrder.customerPhone}
                    onChange={(e) => setEditingOrder({ ...editingOrder, customerPhone: e.target.value })}
                    className="admin-input-field"
                    style={{ height: '40px' }}
                  />
                </div>
              </div>

              <div>
                <label className="admin-input-label">Customer Email</label>
                <input
                  type="email"
                  value={editingOrder.customerEmail}
                  onChange={(e) => setEditingOrder({ ...editingOrder, customerEmail: e.target.value })}
                  className="admin-input-field"
                  style={{ height: '40px' }}
                />
              </div>

              {/* Shipping Address */}
              <div style={{ border: '1px solid #1e2638', borderRadius: '12px', padding: '12px', background: '#090d18', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <span style={{ fontSize: '11px', fontWeight: 800, textTransform: 'uppercase', color: '#38bdf8' }}>Delivery Address</span>
                <input
                  type="text"
                  placeholder="Flat / Building"
                  value={editingOrder.shippingAddress?.flat || ''}
                  onChange={(e) =>
                    setEditingOrder({
                      ...editingOrder,
                      shippingAddress: { ...editingOrder.shippingAddress, flat: e.target.value },
                    })
                  }
                  className="admin-input-field"
                  style={{ height: '36px' }}
                />
                <input
                  type="text"
                  placeholder="Locality / Area"
                  value={editingOrder.shippingAddress?.locality || ''}
                  onChange={(e) =>
                    setEditingOrder({
                      ...editingOrder,
                      shippingAddress: { ...editingOrder.shippingAddress, locality: e.target.value },
                    })
                  }
                  className="admin-input-field"
                  style={{ height: '36px' }}
                />
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px' }}>
                  <input
                    type="text"
                    placeholder="City"
                    value={editingOrder.shippingAddress?.city || ''}
                    onChange={(e) =>
                      setEditingOrder({
                        ...editingOrder,
                        shippingAddress: { ...editingOrder.shippingAddress, city: e.target.value },
                      })
                    }
                    className="admin-input-field"
                    style={{ height: '36px' }}
                  />
                  <input
                    type="text"
                    placeholder="State"
                    value={editingOrder.shippingAddress?.state || ''}
                    onChange={(e) =>
                      setEditingOrder({
                        ...editingOrder,
                        shippingAddress: { ...editingOrder.shippingAddress, state: e.target.value },
                      })
                    }
                    className="admin-input-field"
                    style={{ height: '36px' }}
                  />
                  <input
                    type="text"
                    placeholder="Pincode"
                    value={editingOrder.shippingAddress?.pincode || ''}
                    onChange={(e) =>
                      setEditingOrder({
                        ...editingOrder,
                        shippingAddress: { ...editingOrder.shippingAddress, pincode: e.target.value },
                      })
                    }
                    className="admin-input-field"
                    style={{ height: '36px' }}
                  />
                </div>
              </div>

              {/* Status and Total */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
                <div>
                  <label className="admin-input-label">Total (₹)</label>
                  <input
                    type="number"
                    value={editingOrder.total}
                    onChange={(e) => setEditingOrder({ ...editingOrder, total: Number(e.target.value) })}
                    className="admin-input-field"
                    style={{ height: '40px' }}
                  />
                </div>
                <div>
                  <label className="admin-input-label">Payment Status</label>
                  <select
                    value={editingOrder.paymentStatus}
                    onChange={(e) => setEditingOrder({ ...editingOrder, paymentStatus: e.target.value as any })}
                    className="admin-input-field"
                    style={{ height: '40px' }}
                  >
                    <option value="PAID">PAID</option>
                    <option value="PENDING">PENDING</option>
                    <option value="FAILED">FAILED</option>
                  </select>
                </div>
                <div>
                  <label className="admin-input-label">Fulfillment</label>
                  <select
                    value={editingOrder.fulfillmentStatus}
                    onChange={(e) => setEditingOrder({ ...editingOrder, fulfillmentStatus: e.target.value as any })}
                    className="admin-input-field"
                    style={{ height: '40px' }}
                  >
                    <option value="PENDING">PENDING</option>
                    <option value="PROCESSING">PROCESSING</option>
                    <option value="SHIPPED">SHIPPED</option>
                    <option value="DELIVERED">DELIVERED</option>
                  </select>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label className="admin-input-label">Tracking Number</label>
                  <input
                    type="text"
                    value={editingOrder.trackingNumber || ''}
                    onChange={(e) => setEditingOrder({ ...editingOrder, trackingNumber: e.target.value })}
                    placeholder="e.g. DTDC-12345"
                    className="admin-input-field"
                    style={{ height: '40px' }}
                  />
                </div>
                <div>
                  <label className="admin-input-label">Order Notes</label>
                  <input
                    type="text"
                    value={editingOrder.notes || ''}
                    onChange={(e) => setEditingOrder({ ...editingOrder, notes: e.target.value })}
                    placeholder="Special instructions"
                    className="admin-input-field"
                    style={{ height: '40px' }}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '8px', paddingTop: '12px', borderTop: '1px solid #1e2638' }}>
                <button
                  type="button"
                  onClick={() => setEditingOrder(null)}
                  className="admin-btn-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="admin-btn-accent"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Subscriber Modal */}
      {isSubscriberModalOpen && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 60, background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(6px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
          <div style={{ background: '#0e1424', border: '1px solid #1e2638', borderRadius: '20px', maxWidth: '420px', width: '100%', padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #1e2638', paddingBottom: '12px' }}>
              <h3 style={{ fontSize: '15px', fontWeight: 800, color: '#ffffff', margin: 0 }}>
                Add Newsletter Subscriber
              </h3>
              <button
                type="button"
                onClick={() => setIsSubscriberModalOpen(false)}
                style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateSubscriber} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label className="admin-input-label">Email Address *</label>
                <input
                  type="email"
                  required
                  autoFocus
                  value={newSubscriberEmail}
                  onChange={(e) => setNewSubscriberEmail(e.target.value)}
                  placeholder="artlover@example.com"
                  className="admin-input-field"
                  style={{ height: '40px' }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '12px', paddingTop: '12px', borderTop: '1px solid #1e2638' }}>
                <button
                  type="button"
                  onClick={() => setIsSubscriberModalOpen(false)}
                  className="admin-btn-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="admin-btn-accent"
                >
                  Add Subscriber
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Tax Invoice Modal */}
      {selectedInvoiceOrder && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 70, background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(6px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
          <div id="admin-tax-invoice-printable" style={{ background: '#ffffff', color: '#111827', borderRadius: '20px', maxWidth: '640px', width: '100%', padding: '32px', maxHeight: '90vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #e5e7eb', paddingBottom: '20px' }}>
              <div>
                <img src="https://res.cloudinary.com/pyjyrmry/image/upload/v1793349678/dungeons_store_assets/dungeons-logo_a828e3.png" alt="DUNGEONS" style={{ height: '32px', width: 'auto', marginBottom: '4px' }} />
                <p style={{ fontSize: '13px', fontWeight: 800, color: '#111827', margin: '4px 0 2px' }}>Dungeons PVT LTD</p>
                <p style={{ fontSize: '12px', color: '#6b7280', margin: 0 }}>Premium Archival Poster Prints</p>
                <p style={{ fontSize: '11px', color: '#9ca3af', margin: '4px 0 0 0' }}>support@dungeons.com</p>
              </div>
              <div style={{ textAlign: 'right' }}>
                <span style={{ fontSize: '11px', fontWeight: 900, textTransform: 'uppercase', background: '#f3f4f6', padding: '4px 8px', borderRadius: '4px' }}>
                  TAX INVOICE
                </span>
                <p style={{ fontSize: '14px', fontWeight: 700, margin: '8px 0 0 0' }}>#{selectedInvoiceOrder.orderNumber}</p>
                <p style={{ fontSize: '11px', color: '#6b7280', margin: '2px 0 0 0' }}>
                  {new Date(selectedInvoiceOrder.createdAt).toLocaleDateString('en-IN', {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric',
                  })}
                </p>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px', margin: '20px 0', fontSize: '12px' }}>
              <div>
                <p style={{ fontSize: '10px', fontWeight: 800, textTransform: 'uppercase', color: '#9ca3af', margin: 0 }}>BILLED TO</p>
                <p style={{ fontSize: '14px', fontWeight: 700, margin: '4px 0 0 0' }}>{selectedInvoiceOrder.customerName}</p>
                <p style={{ color: '#4b5563', margin: '2px 0 0 0' }}>{selectedInvoiceOrder.customerPhone}</p>
                <p style={{ color: '#4b5563', margin: '2px 0 0 0' }}>{selectedInvoiceOrder.customerEmail}</p>
              </div>
              <div>
                <p style={{ fontSize: '10px', fontWeight: 800, textTransform: 'uppercase', color: '#9ca3af', margin: 0 }}>SHIPPING DESTINATION</p>
                <p style={{ color: '#374151', margin: '4px 0 0 0' }}>{selectedInvoiceOrder.shippingAddress?.flat}</p>
                <p style={{ color: '#374151', margin: '2px 0 0 0' }}>{selectedInvoiceOrder.shippingAddress?.locality}</p>
                <p style={{ fontWeight: 700, color: '#111827', margin: '2px 0 0 0' }}>
                  {selectedInvoiceOrder.shippingAddress?.city}, {selectedInvoiceOrder.shippingAddress?.state} - {selectedInvoiceOrder.shippingAddress?.pincode}
                </p>
              </div>
            </div>

            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px', margin: '20px 0', textAlign: 'left' }}>
              <thead>
                <tr style={{ background: '#f9fafb', textTransform: 'uppercase', fontSize: '10px', color: '#4b5563', fontWeight: 800 }}>
                  <th style={{ padding: '10px 12px' }}>Description</th>
                  <th style={{ padding: '10px 12px' }}>Size</th>
                  <th style={{ padding: '10px 12px', textAlign: 'center' }}>Qty</th>
                  <th style={{ padding: '10px 12px', textAlign: 'right' }}>Price</th>
                  <th style={{ padding: '10px 12px', textAlign: 'right' }}>Total</th>
                </tr>
              </thead>
              <tbody>
                {(selectedInvoiceOrder.items || []).map((item, idx) => (
                  <tr key={idx} style={{ borderBottom: '1px solid #f3f4f6' }}>
                    <td style={{ padding: '10px 12px', fontWeight: 600 }}>{item.productTitle}</td>
                    <td style={{ padding: '10px 12px', color: '#6b7280' }}>{item.size}</td>
                    <td style={{ padding: '10px 12px', textAlign: 'center' }}>{item.quantity}</td>
                    <td style={{ padding: '10px 12px', textAlign: 'right' }}>{formatPrice(item.price)}</td>
                    <td style={{ padding: '10px 12px', textAlign: 'right', fontWeight: 700 }}>{formatPrice(item.price * item.quantity)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div style={{ display: 'flex', justifyContent: 'flex-end', borderTop: '1px solid #e5e7eb', paddingTop: '16px', fontSize: '12px' }}>
              <div style={{ width: '240px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', color: '#6b7280' }}>
                  <span>Subtotal</span>
                  <span>{formatPrice(selectedInvoiceOrder.subtotal)}</span>
                </div>
                {selectedInvoiceOrder.discount > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: '#10b981', fontWeight: 600 }}>
                    <span>Discount</span>
                    <span>-{formatPrice(selectedInvoiceOrder.discount)}</span>
                  </div>
                )}
                <div style={{ display: 'flex', justifyContent: 'space-between', color: '#6b7280' }}>
                  <span>Standard Shipping</span>
                  <span>Free</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 900, fontSize: '14px', borderTop: '1px solid #e5e7eb', paddingTop: '8px' }}>
                  <span>Total Amount Paid</span>
                  <span>{formatPrice(selectedInvoiceOrder.total)}</span>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', borderTop: '1px solid #e5e7eb', marginTop: '20px', paddingTop: '16px' }}>
              <div style={{ fontSize: '10px', color: '#6b7280', maxWidth: '320px', lineHeight: 1.4 }}>
                1. Computer-generated tax invoice issued by <strong>Dungeons PVT LTD</strong>.<br />
                2. Goods covered under the 100% Quality &amp; Transit Defect Guarantee.
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: '11px', color: '#374151' }}>For <strong>Dungeons PVT LTD</strong></div>
                <div style={{ fontFamily: "'Dancing Script', cursive, serif", fontSize: '18px', fontWeight: 700, color: '#1e293b', margin: '4px 0' }}>
                  Dungeons PVT LTD
                </div>
                <div style={{ fontSize: '9px', fontWeight: 700, textTransform: 'uppercase', color: '#6b7280' }}>
                  Authorized Signatory
                </div>
              </div>
            </div>

            <div style={{ marginTop: '24px', paddingTop: '16px', borderTop: '1px solid #e5e7eb', display: 'flex', justifyContent: 'flex-end', gap: '10px' }} className="no-print">
              <button
                type="button"
                onClick={() => setSelectedInvoiceOrder(null)}
                style={{ padding: '8px 16px', border: '1px solid #d1d5db', borderRadius: '10px', fontSize: '12px', fontWeight: 700, cursor: 'pointer', background: '#ffffff', color: '#374151' }}
              >
                Close
              </button>
              <button
                type="button"
                onClick={handlePrintInvoice}
                style={{ padding: '8px 16px', background: '#090d16', color: '#ffffff', borderRadius: '10px', fontSize: '12px', fontWeight: 700, border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
              >
                <Printer size={14} />
                <span>Print Tax Invoice</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Custom Artwork Inspection & Download Modal */}
      {selectedCustomArtwork && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 70, background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
          <div style={{ background: '#0e1424', border: '1px solid #1e2638', borderRadius: '24px', maxWidth: '640px', width: '100%', padding: '28px', maxHeight: '92vh', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '20px', boxShadow: '0 25px 60px rgba(0,0,0,0.8)' }}>
            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '1px solid #1e2638', paddingBottom: '16px' }}>
              <div>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', background: 'rgba(56, 189, 248, 0.1)', border: '1px solid rgba(56, 189, 248, 0.3)', color: '#38bdf8', padding: '3px 10px', borderRadius: '9999px', fontSize: '11px', fontWeight: 800, textTransform: 'uppercase', marginBottom: '8px' }}>
                  <span>🎨 Customer Uploaded Artwork</span>
                </div>
                <h3 style={{ fontSize: '18px', fontWeight: 900, color: '#ffffff', margin: 0 }}>
                  Order #{selectedCustomArtwork.orderNumber}
                </h3>
                <p style={{ fontSize: '12px', color: '#94a3b8', margin: '4px 0 0 0' }}>
                  Customer: <strong style={{ color: '#ffffff' }}>{selectedCustomArtwork.customerName}</strong> • {selectedCustomArtwork.customerPhone}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCustomArtwork(null)}
                style={{ background: '#161f33', border: '1px solid #1e2638', color: '#94a3b8', borderRadius: '10px', width: '32px', height: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Artwork Preview Display */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ textAlign: 'center', background: '#070a12', borderRadius: '16px', border: '1px solid #1e2638', padding: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '280px', maxHeight: '420px', overflow: 'hidden' }}>
                <img
                  src={selectedCustomArtwork.customUpload?.preview || '/assets/custom-wall-poster.jpg'}
                  alt="Customer Print Artwork"
                  style={{ maxWidth: '100%', maxHeight: '380px', objectFit: 'contain', borderRadius: '8px', boxShadow: '0 10px 30px rgba(0,0,0,0.7)' }}
                />
              </div>

              {/* If multiple photos exist (e.g. Photobooth / Pocket prints) */}
              {Array.isArray(selectedCustomArtwork.customUpload?.photos) && selectedCustomArtwork.customUpload.photos.length > 1 && (
                <div>
                  <div style={{ fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '8px' }}>
                    All Uploaded Photos ({selectedCustomArtwork.customUpload.photos.length}):
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(70px, 1fr))', gap: '8px' }}>
                    {selectedCustomArtwork.customUpload.photos.map((photoUrl: string, idx: number) => (
                      <a
                        key={idx}
                        href={photoUrl}
                        target="_blank"
                        rel="noreferrer"
                        style={{ display: 'block', borderRadius: '8px', overflow: 'hidden', border: '1px solid #334155' }}
                        title="Click to open full photo"
                      >
                        <img src={photoUrl} alt={`Photo ${idx + 1}`} style={{ width: '100%', height: '70px', objectFit: 'cover' }} />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Print Specifications */}
            <div style={{ background: '#080c16', border: '1px solid #1e2638', borderRadius: '14px', padding: '14px', display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px', fontSize: '12px' }}>
              <div>
                <span style={{ color: '#64748b' }}>Item:</span>
                <div style={{ color: '#ffffff', fontWeight: 700 }}>{selectedCustomArtwork.itemTitle}</div>
              </div>
              <div>
                <span style={{ color: '#64748b' }}>Print Size:</span>
                <div style={{ color: '#38bdf8', fontWeight: 800 }}>{selectedCustomArtwork.size} (Archival Matte)</div>
              </div>
              <div>
                <span style={{ color: '#64748b' }}>Custom Type:</span>
                <div style={{ color: '#ffffff', fontWeight: 600 }}>{selectedCustomArtwork.customUpload?.customType || 'Custom Poster'}</div>
              </div>
              <div>
                <span style={{ color: '#64748b' }}>Border Style:</span>
                <div style={{ color: '#ffffff', fontWeight: 600 }}>{selectedCustomArtwork.customUpload?.borderStyle || 'Standard'}</div>
              </div>
            </div>

            {/* Action Buttons */}
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', borderTop: '1px solid #1e2638', paddingTop: '16px' }}>
              <button
                type="button"
                onClick={() => setSelectedCustomArtwork(null)}
                className="admin-btn-secondary"
                style={{ height: '44px', padding: '0 16px' }}
              >
                Close
              </button>
              <a
                href={selectedCustomArtwork.customUpload?.preview}
                download={`Order-${selectedCustomArtwork.orderNumber}-Artwork.jpg`}
                className="admin-btn-primary"
                style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '8px', padding: '0 20px', height: '44px' }}
              >
                <Download size={16} />
                <span>Download High-Res Original</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminDashboardPage;
