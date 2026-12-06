import React, { useEffect, useRef, useState } from 'react';
import Chart from 'chart.js/auto';
import {
  BarChart3,
  BookOpen,
  FileText,
  FolderTree,
  Image as ImageIcon,
  Mail,
  MessageSquare,
  Package,
  Plus,
  Settings,
  ShoppingBag,
  Tag,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useStore } from '../context/StoreContext';
import { formatMoney, formatShortDate } from '../lib/format';
import type {
  BannerItem,
  BlogPostItem,
  BrandItem,
  CategoryItem,
  CouponItem,
  OrderRecord,
  ProductItem,
} from '../types/store';
import { SafeImage } from '../components/SafeImage';
import { InvoiceModal } from '../components/InvoiceModal';

interface AnalyticsPayload {
  kpis: {
    totalRevenueCents: number;
    paidRevenueCents: number;
    totalOrders: number;
    pendingOrders: number;
    completedOrders: number;
    totalProducts: number;
    totalCustomers: number;
  };
  monthlyRevenue: { monthKey: string; label: string; revenueCents: number; orderCount: number }[];
  recentOrders: OrderRecord[];
}

interface AdminCustomer {
  id: number;
  email: string;
  fullName: string;
  role: string;
  isBlocked: boolean;
  orderCount: number;
  totalSpentCents: number;
  createdAt: string;
}

interface AdminReview {
  id: number;
  productName: string | null;
  authorName: string;
  rating: number;
  title: string;
  comment: string;
  isApproved: boolean;
  createdAt: string;
}

type AdminSection =
  | 'overview'
  | 'products'
  | 'taxonomy'
  | 'orders'
  | 'customers'
  | 'coupons'
  | 'content'
  | 'communications'
  | 'settings';

export function AdminDashboardPage() {
  const { user, authLoading, signInWithGoogle, navigate, notify } = useStore();
  const [section, setSection] = useState<AdminSection>('overview');

  const [analytics, setAnalytics] = useState<AnalyticsPayload | null>(null);
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [brands, setBrands] = useState<BrandItem[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [customers, setCustomers] = useState<AdminCustomer[]>([]);
  const [coupons, setCoupons] = useState<CouponItem[]>([]);
  const [banners, setBanners] = useState<BannerItem[]>([]);
  const [blogs, setBlogs] = useState<BlogPostItem[]>([]);
  const [reviews, setReviews] = useState<AdminReview[]>([]);
  const [subscribers, setSubscribers] = useState<{ id: number; email: string; subscribedAt: string }[]>([]);
  const [messages, setMessages] = useState<
    { id: number; name: string; email: string; subject: string; message: string; status: string; createdAt: string }[]
  >([]);
  const [settingsForm, setSettingsForm] = useState<Record<string, string>>({});
  const [invoiceOrder, setInvoiceOrder] = useState<OrderRecord | null>(null);

  // Chart.js ref
  const chartCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartInstanceRef = useRef<Chart | null>(null);

  // Product editor state
  const [editingProductId, setEditingProductId] = useState<number | null>(null);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [prodForm, setProdForm] = useState({
    name: '',
    sku: '',
    categoryId: '',
    brandId: '',
    shortDescription: '',
    description: '',
    regularPriceDollars: '450',
    salePriceDollars: '',
    stock: '15',
    isFeatured: false,
    isNewArrival: true,
    isBestSeller: false,
    isTrending: false,
    imageUrls: [] as string[],
  });

  // Taxonomy & marketing forms
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newBrandName, setNewBrandName] = useState('');
  const [newBrandCountry, setNewBrandCountry] = useState('');
  const [couponForm, setCouponForm] = useState({ code: '', type: 'percent' as 'percent' | 'fixed', value: '10', minOrderDollars: '100' });
  const [blogForm, setBlogForm] = useState({
    title: '',
    category: 'Craftsmanship',
    excerpt: '',
    content: '',
    coverImageUrl: '/src/assets/images/hero_atelier_collection_1796547952392.jpg',
  });

  const loadAllAdminData = async () => {
    try {
      const [
        analyticsRes,
        prodsRes,
        catsRes,
        brandsRes,
        ordersRes,
        custRes,
        couponsRes,
        bannersRes,
        blogsRes,
        reviewsRes,
        commRes,
        settingsRes,
      ] = await Promise.all([
        apiRequest<AnalyticsPayload>('/api/admin/analytics'),
        apiRequest<{ products: ProductItem[] }>('/api/admin/products'),
        apiRequest<{ categories: CategoryItem[] }>('/api/admin/categories'),
        apiRequest<{ brands: BrandItem[] }>('/api/admin/brands'),
        apiRequest<{ orders: OrderRecord[] }>('/api/admin/orders'),
        apiRequest<{ customers: AdminCustomer[] }>('/api/admin/customers'),
        apiRequest<{ coupons: CouponItem[] }>('/api/admin/coupons'),
        apiRequest<{ banners: BannerItem[] }>('/api/admin/banners'),
        apiRequest<{ blogs: BlogPostItem[] }>('/api/admin/blogs'),
        apiRequest<{ reviews: AdminReview[] }>('/api/admin/reviews'),
        apiRequest<{
          subscribers: { id: number; email: string; subscribedAt: string }[];
          messages: { id: number; name: string; email: string; subject: string; message: string; status: string; createdAt: string }[];
        }>('/api/admin/communications'),
        apiRequest<{ settings: { key: string; value: string }[] }>('/api/admin/settings'),
      ]);
      setAnalytics(analyticsRes);
      setProducts(prodsRes.products);
      setCategories(catsRes.categories);
      setBrands(brandsRes.brands);
      setOrders(ordersRes.orders);
      setCustomers(custRes.customers);
      setCoupons(couponsRes.coupons);
      setBanners(bannersRes.banners);
      setBlogs(blogsRes.blogs);
      setReviews(reviewsRes.reviews);
      setSubscribers(commRes.subscribers);
      setMessages(commRes.messages);
      const map: Record<string, string> = {};
      for (const s of settingsRes.settings) map[s.key] = s.value;
      setSettingsForm(map);
    } catch (error: unknown) {
      notify(error instanceof Error ? error.message : 'Unable to load admin console.', 'error');
    }
  };

  useEffect(() => {
    if (user?.role === 'admin') {
      loadAllAdminData();
    }
  }, [user]);

  // Render Chart.js Monthly Revenue Chart
  useEffect(() => {
    if (section !== 'overview' || !analytics || !chartCanvasRef.current) return;
    if (chartInstanceRef.current) {
      chartInstanceRef.current.destroy();
    }
    const labels = analytics.monthlyRevenue.map((m) => m.label);
    const values = analytics.monthlyRevenue.map((m) => Number((m.revenueCents / 100).toFixed(2)));

    chartInstanceRef.current = new Chart(chartCanvasRef.current, {
      type: 'bar',
      data: {
        labels: labels.length ? labels : ['Current Month'],
        datasets: [
          {
            label: 'Monthly Revenue (USD)',
            data: values.length ? values : [0],
            backgroundColor: '#171717',
            hoverBackgroundColor: '#B58B52',
            borderRadius: 2,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
        },
        scales: {
          y: {
            beginAtZero: true,
            grid: { color: 'rgba(23,23,23,0.06)' },
            ticks: {
              callback: (v) => `$${v}`,
            },
          },
          x: {
            grid: { display: false },
          },
        },
      },
    });

    return () => {
      chartInstanceRef.current?.destroy();
    };
  }, [analytics, section]);

  if (authLoading) {
    return <div className="py-24 text-center text-sm text-[#252525]/60">Verifying administrator session...</div>;
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        <h1 className="font-serif text-3xl text-[#171717]">Administrator Access</h1>
        <p className="mt-2 text-sm text-[#252525]/65">
          Sign in with an authorized administrator Google account to manage the storefront.
        </p>
        <button
          type="button"
          onClick={signInWithGoogle}
          className="mt-6 w-full bg-[#171717] py-3.5 text-xs font-semibold text-white uppercase cursor-pointer"
        >
          Sign In with Google
        </button>
      </div>
    );
  }

  if (user.role !== 'admin') {
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        <h1 className="font-serif text-3xl text-[#171717]">Restricted Area</h1>
        <p className="mt-2 text-sm text-[#252525]/65">
          Signed in as {user.email}. Administrator privileges are required to view this dashboard.
        </p>
        <button
          type="button"
          onClick={() => navigate('/')}
          className="mt-6 bg-[#171717] px-6 py-3 text-xs font-medium text-white cursor-pointer"
        >
          Return to Storefront
        </button>
      </div>
    );
  }

  // --- HANDLERS ---
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setUploadingImg(true);
      const fd = new FormData();
      fd.append('image', file);
      const res = await apiRequest<{ url: string }>('/api/admin/upload', {
        method: 'POST',
        body: fd,
      });
      setProdForm((prev) => ({ ...prev, imageUrls: [...prev.imageUrls, res.url] }));
      notify('Image uploaded to public storage.');
    } catch (error: unknown) {
      notify(error instanceof Error ? error.message : 'Upload failed.', 'error');
    } finally {
      setUploadingImg(false);
      e.target.value = '';
    }
  };

  const resetProductForm = () => {
    setEditingProductId(null);
    setProdForm({
      name: '',
      sku: '',
      categoryId: '',
      brandId: '',
      shortDescription: '',
      description: '',
      regularPriceDollars: '450',
      salePriceDollars: '',
      stock: '15',
      isFeatured: false,
      isNewArrival: true,
      isBestSeller: false,
      isTrending: false,
      imageUrls: [],
    });
  };

  const startEditProduct = (p: ProductItem) => {
    setEditingProductId(p.id);
    setProdForm({
      name: p.name,
      sku: p.sku,
      categoryId: p.categoryId ? String(p.categoryId) : '',
      brandId: p.brandId ? String(p.brandId) : '',
      shortDescription: p.shortDescription,
      description: p.description,
      regularPriceDollars: String(p.regularPriceCents / 100),
      salePriceDollars: p.salePriceCents ? String(p.salePriceCents / 100) : '',
      stock: String(p.stock),
      isFeatured: p.isFeatured,
      isNewArrival: p.isNewArrival,
      isBestSeller: p.isBestSeller,
      isTrending: p.isTrending,
      imageUrls: p.images.map((i) => i.url),
    });
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        name: prodForm.name,
        sku: prodForm.sku,
        categoryId: prodForm.categoryId ? Number(prodForm.categoryId) : null,
        brandId: prodForm.brandId ? Number(prodForm.brandId) : null,
        shortDescription: prodForm.shortDescription,
        description: prodForm.description,
        regularPriceCents: Math.round(Number(prodForm.regularPriceDollars) * 100),
        salePriceCents: prodForm.salePriceDollars ? Math.round(Number(prodForm.salePriceDollars) * 100) : null,
        stock: Number(prodForm.stock),
        isFeatured: prodForm.isFeatured,
        isNewArrival: prodForm.isNewArrival,
        isBestSeller: prodForm.isBestSeller,
        isTrending: prodForm.isTrending,
        isActive: true,
        imageUrls:
          prodForm.imageUrls.length > 0
            ? prodForm.imageUrls
            : ['/src/assets/images/hero_atelier_collection_1796547952392.jpg'],
        variants: [],
      };
      if (editingProductId) {
        await apiRequest(`/api/admin/products/${editingProductId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        notify('Product updated.');
      } else {
        await apiRequest('/api/admin/products', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        notify('New product published to catalog.');
      }
      resetProductForm();
      await loadAllAdminData();
    } catch (error: unknown) {
      notify(error instanceof Error ? error.message : 'Unable to save product.', 'error');
    }
  };

  const handleDeleteProduct = async (id: number) => {
    try {
      await apiRequest(`/api/admin/products/${id}`, { method: 'DELETE' });
      notify('Product deleted.', 'info');
      await loadAllAdminData();
    } catch {
      notify('Unable to delete product.', 'error');
    }
  };

  const handleUpdateOrder = async (
    orderId: number,
    patch: { status?: string; paymentStatus?: string; trackingNumber?: string }
  ) => {
    try {
      await apiRequest(`/api/admin/orders/${orderId}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      notify('Order updated.');
      await loadAllAdminData();
    } catch {
      notify('Unable to update order.', 'error');
    }
  };

  const handleToggleBlockCustomer = async (c: AdminCustomer) => {
    try {
      await apiRequest(`/api/admin/customers/${c.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isBlocked: !c.isBlocked }),
      });
      notify(c.isBlocked ? 'Customer unblocked.' : 'Customer blocked.', 'info');
      await loadAllAdminData();
    } catch (error: unknown) {
      notify(error instanceof Error ? error.message : 'Action failed.', 'error');
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategoryName.trim()) return;
    await apiRequest('/api/admin/categories', {
      method: 'POST',
      body: JSON.stringify({ name: newCategoryName.trim() }),
    });
    setNewCategoryName('');
    notify('Category added.');
    await loadAllAdminData();
  };

  const handleCreateBrand = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBrandName.trim()) return;
    await apiRequest('/api/admin/brands', {
      method: 'POST',
      body: JSON.stringify({ name: newBrandName.trim(), country: newBrandCountry.trim() }),
    });
    setNewBrandName('');
    setNewBrandCountry('');
    notify('Brand added.');
    await loadAllAdminData();
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/admin/coupons', {
        method: 'POST',
        body: JSON.stringify({
          code: couponForm.code.toUpperCase(),
          type: couponForm.type,
          value:
            couponForm.type === 'percent'
              ? Number(couponForm.value)
              : Math.round(Number(couponForm.value) * 100),
          minOrderCents: Math.round(Number(couponForm.minOrderDollars) * 100),
        }),
      });
      setCouponForm({ code: '', type: 'percent', value: '10', minOrderDollars: '100' });
      notify('Coupon created.');
      await loadAllAdminData();
    } catch (error: unknown) {
      notify(error instanceof Error ? error.message : 'Unable to create coupon.', 'error');
    }
  };

  const handlePublishBlog = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/admin/blogs', {
        method: 'POST',
        body: JSON.stringify(blogForm),
      });
      setBlogForm({
        title: '',
        category: 'Craftsmanship',
        excerpt: '',
        content: '',
        coverImageUrl: '/src/assets/images/hero_atelier_collection_1796547952392.jpg',
      });
      notify('Journal article published.');
      await loadAllAdminData();
    } catch (error: unknown) {
      notify(error instanceof Error ? error.message : 'Unable to publish article.', 'error');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify(settingsForm),
      });
      notify('Storefront settings saved.');
    } catch {
      notify('Unable to save settings.', 'error');
    }
  };

  const sidebarNav: { id: AdminSection; label: string; icon: React.ElementType }[] = [
    { id: 'overview', label: 'Analytics & KPIs', icon: BarChart3 },
    { id: 'products', label: 'Products & Media', icon: ShoppingBag },
    { id: 'taxonomy', label: 'Categories & Brands', icon: FolderTree },
    { id: 'orders', label: 'Orders & Refunds', icon: Package },
    { id: 'customers', label: 'Customers', icon: Users },
    { id: 'coupons', label: 'Coupons', icon: Tag },
    { id: 'content', label: 'Banners & Journal', icon: BookOpen },
    { id: 'communications', label: 'Reviews & Inbox', icon: MessageSquare },
    { id: 'settings', label: 'Store & SEO Settings', icon: Settings },
  ];

  return (
    <div className="mx-auto max-w-[1380px] px-4 sm:px-6 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-[#171717]/10">
        <div>
          <p className="text-xs tracking-[0.18em] text-[#B58B52] uppercase">Administration</p>
          <h1 className="mt-1 font-serif text-3xl text-[#171717]">Maison Aurelia Console</h1>
        </div>
        <button
          type="button"
          onClick={() => navigate('/')}
          className="border border-[#171717]/20 px-4 py-2 text-xs font-medium text-[#171717] hover:border-[#171717] cursor-pointer"
        >
          View Live Storefront
        </button>
      </div>

      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Sidebar */}
        <aside className="lg:col-span-3 xl:col-span-2 space-y-1">
          {sidebarNav.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`flex w-full items-center gap-2.5 px-3.5 py-2.5 text-xs font-medium transition-colors cursor-pointer ${
                  section === item.id
                    ? 'bg-[#171717] text-white'
                    : 'text-[#252525]/75 hover:bg-[#F5F1EA] hover:text-[#171717]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </aside>

        {/* Main Workspace */}
        <div className="lg:col-span-9 xl:col-span-10 min-w-0">
          {/* 1. ANALYTICS OVERVIEW */}
          {section === 'overview' && analytics && (
            <div className="space-y-8">
              <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
                {[
                  { label: 'Total Revenue', val: formatMoney(analytics.kpis.totalRevenueCents) },
                  { label: 'Total Orders', val: String(analytics.kpis.totalOrders) },
                  { label: 'Pending Orders', val: String(analytics.kpis.pendingOrders) },
                  { label: 'Completed', val: String(analytics.kpis.completedOrders) },
                  { label: 'Products', val: String(analytics.kpis.totalProducts) },
                  { label: 'Customers', val: String(analytics.kpis.totalCustomers) },
                ].map((kpi) => (
                  <div key={kpi.label} className="border border-[#171717]/10 bg-white p-4">
                    <p className="text-[11px] text-[#252525]/60">{kpi.label}</p>
                    <p className="mt-2 font-mono text-xl font-semibold text-[#171717] tabular-nums">
                      {kpi.val}
                    </p>
                  </div>
                ))}
              </div>

              <div className="border border-[#171717]/10 bg-white p-6">
                <h2 className="font-serif text-xl text-[#171717] mb-4">Monthly Revenue Analytics</h2>
                <div className="h-72 w-full">
                  <canvas ref={chartCanvasRef} />
                </div>
              </div>

              <div className="border border-[#171717]/10 bg-white p-6">
                <h2 className="font-serif text-xl text-[#171717] mb-4">Recent Orders</h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#171717]/10 text-[#252525]/60">
                        <th className="py-2.5">Order</th>
                        <th className="py-2.5">Client</th>
                        <th className="py-2.5">Date</th>
                        <th className="py-2.5">Status</th>
                        <th className="py-2.5 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#171717]/8">
                      {analytics.recentOrders.map((o) => (
                        <tr key={o.id}>
                          <td className="py-3 font-mono font-medium">{o.orderNumber}</td>
                          <td className="py-3">{o.shippingName}</td>
                          <td className="py-3 text-[#252525]/65">{formatShortDate(o.createdAt)}</td>
                          <td className="py-3 capitalize text-[#B58B52] font-medium">{o.status}</td>
                          <td className="py-3 text-right font-mono tabular-nums">
                            {formatMoney(o.totalCents)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* 2. PRODUCT MANAGEMENT & IMAGE UPLOAD */}
          {section === 'products' && (
            <div className="space-y-8">
              <form onSubmit={handleSaveProduct} className="border border-[#171717]/10 bg-[#F5F1EA]/50 p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-serif text-xl text-[#171717]">
                    {editingProductId ? 'Edit Product' : 'Add New Product'}
                  </h2>
                  {editingProductId && (
                    <button
                      type="button"
                      onClick={resetProductForm}
                      className="text-xs underline text-[#252525]/65 cursor-pointer"
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <input
                    required
                    placeholder="Product Title"
                    value={prodForm.name}
                    onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })}
                    className="sm:col-span-2 border border-[#171717]/15 bg-white px-3 py-2.5"
                  />
                  <input
                    required
                    placeholder="SKU (e.g. MA-HOR-015)"
                    value={prodForm.sku}
                    onChange={(e) => setProdForm({ ...prodForm, sku: e.target.value })}
                    className="border border-[#171717]/15 bg-white px-3 py-2.5 font-mono"
                  />
                  <select
                    value={prodForm.categoryId}
                    onChange={(e) => setProdForm({ ...prodForm, categoryId: e.target.value })}
                    className="border border-[#171717]/15 bg-white px-3 py-2.5"
                  >
                    <option value="">Select Category</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                  <select
                    value={prodForm.brandId}
                    onChange={(e) => setProdForm({ ...prodForm, brandId: e.target.value })}
                    className="border border-[#171717]/15 bg-white px-3 py-2.5"
                  >
                    <option value="">Select Brand</option>
                    {brands.map((b) => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                  <input
                    type="number"
                    required
                    min="0"
                    placeholder="Stock Qty"
                    value={prodForm.stock}
                    onChange={(e) => setProdForm({ ...prodForm, stock: e.target.value })}
                    className="border border-[#171717]/15 bg-white px-3 py-2.5 tabular-nums"
                  />
                  <input
                    type="number"
                    step="0.01"
                    required
                    placeholder="Regular Price (USD)"
                    value={prodForm.regularPriceDollars}
                    onChange={(e) => setProdForm({ ...prodForm, regularPriceDollars: e.target.value })}
                    className="border border-[#171717]/15 bg-white px-3 py-2.5 tabular-nums"
                  />
                  <input
                    type="number"
                    step="0.01"
                    placeholder="Sale Price (Optional USD)"
                    value={prodForm.salePriceDollars}
                    onChange={(e) => setProdForm({ ...prodForm, salePriceDollars: e.target.value })}
                    className="border border-[#171717]/15 bg-white px-3 py-2.5 tabular-nums"
                  />
                </div>

                <input
                  placeholder="Short editorial summary"
                  value={prodForm.shortDescription}
                  onChange={(e) => setProdForm({ ...prodForm, shortDescription: e.target.value })}
                  className="w-full border border-[#171717]/15 bg-white px-3 py-2.5 text-xs"
                />
                <textarea
                  rows={3}
                  placeholder="Full craftsmanship description"
                  value={prodForm.description}
                  onChange={(e) => setProdForm({ ...prodForm, description: e.target.value })}
                  className="w-full border border-[#171717]/15 bg-white px-3 py-2.5 text-xs"
                />

                {/* Real Image Uploader */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="inline-flex items-center gap-2 border border-[#171717] bg-white px-4 py-2 text-xs font-medium text-[#171717] hover:bg-[#171717] hover:text-white transition-colors cursor-pointer">
                      <Upload className="h-3.5 w-3.5" />
                      {uploadingImg ? 'Uploading...' : 'Upload Product Image (JPEG/PNG/WebP)'}
                      <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleImageUpload} className="hidden" />
                    </label>
                    <span className="text-[11px] text-[#252525]/60">
                      Stored securely in public storage (`/uploads`).
                    </span>
                  </div>
                  {prodForm.imageUrls.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-2">
                      {prodForm.imageUrls.map((url, idx) => (
                        <div key={idx} className="relative h-16 w-20 bg-white border border-[#171717]/15">
                          <SafeImage src={url} alt="Uploaded" className="h-full w-full object-cover" />
                          <button
                            type="button"
                            onClick={() =>
                              setProdForm((prev) => ({
                                ...prev,
                                imageUrls: prev.imageUrls.filter((_, i) => i !== idx),
                              }))
                            }
                            className="absolute -top-1.5 -right-1.5 h-5 w-5 bg-[#171717] text-white text-[10px] cursor-pointer"
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap gap-5 text-xs">
                  {(
                    [
                      ['isFeatured', 'Featured'],
                      ['isNewArrival', 'New Arrival'],
                      ['isBestSeller', 'Best Seller'],
                      ['isTrending', 'Trending'],
                    ] as const
                  ).map(([field, label]) => (
                    <label key={field} className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={prodForm[field]}
                        onChange={(e) => setProdForm({ ...prodForm, [field]: e.target.checked })}
                        className="accent-[#171717]"
                      />
                      {label}
                    </label>
                  ))}
                </div>

                <button
                  type="submit"
                  className="inline-flex items-center gap-2 bg-[#171717] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#B58B52] transition-colors cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {editingProductId ? 'Save Changes' : 'Publish Product'}
                </button>
              </form>

              <div className="border border-[#171717]/10 bg-white overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#171717]/10 text-[#252525]/60">
                      <th className="p-3.5">Product</th>
                      <th className="p-3.5">SKU</th>
                      <th className="p-3.5">Price</th>
                      <th className="p-3.5">Stock</th>
                      <th className="p-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#171717]/8">
                    {products.map((p) => (
                      <tr key={p.id}>
                        <td className="p-3.5 flex items-center gap-3">
                          <div className="h-10 w-12 bg-[#F5F1EA] shrink-0 overflow-hidden">
                            <SafeImage src={p.images[0]?.url} alt={p.name} className="h-full w-full object-cover" />
                          </div>
                          <div>
                            <p className="font-medium text-[#171717]">{p.name}</p>
                            <p className="text-[11px] text-[#252525]/55">
                              {p.categoryName} · {p.brandName}
                            </p>
                          </div>
                        </td>
                        <td className="p-3.5 font-mono">{p.sku}</td>
                        <td className="p-3.5 font-mono tabular-nums">
                          {formatMoney(p.salePriceCents ?? p.regularPriceCents)}
                        </td>
                        <td className="p-3.5 font-mono tabular-nums">{p.stock}</td>
                        <td className="p-3.5 text-right space-x-3">
                          <button
                            type="button"
                            onClick={() => startEditProduct(p)}
                            className="text-[#B58B52] hover:underline cursor-pointer"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteProduct(p.id)}
                            className="text-[#252525]/55 hover:text-red-700 cursor-pointer"
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 3. CATEGORIES & BRANDS */}
          {section === 'taxonomy' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="border border-[#171717]/10 p-6 space-y-5">
                <h2 className="font-serif text-xl text-[#171717]">Categories</h2>
                <form onSubmit={handleCreateCategory} className="flex gap-2">
                  <input
                    required
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                    placeholder="New category name"
                    className="flex-1 border border-[#171717]/15 px-3 py-2 text-xs"
                  />
                  <button type="submit" className="bg-[#171717] px-4 py-2 text-xs text-white cursor-pointer">
                    Add
                  </button>
                </form>
                <ul className="divide-y divide-[#171717]/8 text-xs">
                  {categories.map((c) => (
                    <li key={c.id} className="py-2.5 flex items-center justify-between">
                      <span>{c.parentId ? `— ${c.name}` : c.name}</span>
                      <button
                        type="button"
                        onClick={async () => {
                          await apiRequest(`/api/admin/categories/${c.id}`, { method: 'DELETE' });
                          loadAllAdminData();
                        }}
                        className="text-[#252525]/50 hover:text-red-700 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="border border-[#171717]/10 p-6 space-y-5">
                <h2 className="font-serif text-xl text-[#171717]">Brand Houses</h2>
                <form onSubmit={handleCreateBrand} className="flex gap-2">
                  <input
                    required
                    value={newBrandName}
                    onChange={(e) => setNewBrandName(e.target.value)}
                    placeholder="Brand name"
                    className="flex-1 border border-[#171717]/15 px-3 py-2 text-xs"
                  />
                  <input
                    value={newBrandCountry}
                    onChange={(e) => setNewBrandCountry(e.target.value)}
                    placeholder="Origin"
                    className="w-28 border border-[#171717]/15 px-3 py-2 text-xs"
                  />
                  <button type="submit" className="bg-[#171717] px-4 py-2 text-xs text-white cursor-pointer">
                    Add
                  </button>
                </form>
                <ul className="divide-y divide-[#171717]/8 text-xs">
                  {brands.map((b) => (
                    <li key={b.id} className="py-2.5 flex items-center justify-between">
                      <span>
                        {b.name} {b.country ? `· ${b.country}` : ''}
                      </span>
                      <button
                        type="button"
                        onClick={async () => {
                          await apiRequest(`/api/admin/brands/${b.id}`, { method: 'DELETE' });
                          loadAllAdminData();
                        }}
                        className="text-[#252525]/50 hover:text-red-700 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {/* 4. ORDER MANAGEMENT & REFUNDS */}
          {section === 'orders' && (
            <div className="space-y-4">
              <h2 className="font-serif text-2xl text-[#171717]">Order & Refund Management</h2>
              {orders.map((ord) => (
                <div key={ord.id} className="border border-[#171717]/10 bg-white p-5 space-y-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <p className="font-mono text-sm font-semibold text-[#171717]">{ord.orderNumber}</p>
                      <p className="text-[#252525]/60">
                        {ord.shippingName} ({ord.shippingEmail}) · {formatShortDate(ord.createdAt)}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={ord.status}
                        onChange={(e) => handleUpdateOrder(ord.id, { status: e.target.value })}
                        className="border border-[#171717]/20 px-2.5 py-1.5 text-xs bg-white"
                      >
                        {['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded'].map(
                          (st) => (
                            <option key={st} value={st}>
                              Status: {st}
                            </option>
                          )
                        )}
                      </select>
                      <select
                        value={ord.paymentStatus}
                        onChange={(e) => handleUpdateOrder(ord.id, { paymentStatus: e.target.value })}
                        className="border border-[#171717]/20 px-2.5 py-1.5 text-xs bg-white"
                      >
                        {['pending', 'paid', 'failed', 'refunded'].map((pst) => (
                          <option key={pst} value={pst}>
                            Payment: {pst}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => handleUpdateOrder(ord.id, { status: 'refunded', paymentStatus: 'refunded' })}
                        className="border border-[#171717]/20 px-3 py-1.5 hover:border-red-700 hover:text-red-700 cursor-pointer"
                      >
                        Process Refund
                      </button>
                      <button
                        type="button"
                        onClick={() => setInvoiceOrder(ord)}
                        className="inline-flex items-center gap-1 bg-[#171717] px-3 py-1.5 text-white cursor-pointer"
                      >
                        <FileText className="h-3.5 w-3.5" />
                        Invoice
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-[#171717]/8">
                    <span className="text-[#252525]/70">
                      {ord.items.map((i) => `${i.productName} ×${i.quantity}`).join(', ')}
                    </span>
                    <span className="font-mono text-sm font-semibold tabular-nums">
                      {formatMoney(ord.totalCents)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* 5. CUSTOMERS */}
          {section === 'customers' && (
            <div className="border border-[#171717]/10 bg-white overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#171717]/10 text-[#252525]/60">
                    <th className="p-3.5">Client</th>
                    <th className="p-3.5">Role</th>
                    <th className="p-3.5 text-right">Orders</th>
                    <th className="p-3.5 text-right">Lifetime Spend</th>
                    <th className="p-3.5 text-right">Access</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#171717]/8">
                  {customers.map((c) => (
                    <tr key={c.id}>
                      <td className="p-3.5">
                        <p className="font-medium text-[#171717]">{c.fullName || 'Client'}</p>
                        <p className="text-[#252525]/55">{c.email}</p>
                      </td>
                      <td className="p-3.5 capitalize">{c.role}</td>
                      <td className="p-3.5 text-right font-mono tabular-nums">{c.orderCount}</td>
                      <td className="p-3.5 text-right font-mono tabular-nums">
                        {formatMoney(c.totalSpentCents)}
                      </td>
                      <td className="p-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => handleToggleBlockCustomer(c)}
                          className="border border-[#171717]/20 px-3 py-1 hover:border-[#171717] cursor-pointer"
                        >
                          {c.isBlocked ? 'Unblock' : 'Block'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* 6. COUPONS */}
          {section === 'coupons' && (
            <div className="space-y-6">
              <form onSubmit={handleCreateCoupon} className="bg-[#F5F1EA]/60 p-6 grid grid-cols-1 sm:grid-cols-5 gap-3 text-xs">
                <input
                  required
                  placeholder="Code (LUXURY20)"
                  value={couponForm.code}
                  onChange={(e) => setCouponForm({ ...couponForm, code: e.target.value })}
                  className="border border-[#171717]/15 bg-white px-3 py-2 font-mono uppercase"
                />
                <select
                  value={couponForm.type}
                  onChange={(e) => setCouponForm({ ...couponForm, type: e.target.value as 'percent' | 'fixed' })}
                  className="border border-[#171717]/15 bg-white px-3 py-2"
                >
                  <option value="percent">Percent (%)</option>
                  <option value="fixed">Fixed ($)</option>
                </select>
                <input
                  type="number"
                  required
                  placeholder="Value"
                  value={couponForm.value}
                  onChange={(e) => setCouponForm({ ...couponForm, value: e.target.value })}
                  className="border border-[#171717]/15 bg-white px-3 py-2"
                />
                <input
                  type="number"
                  required
                  placeholder="Min Order ($)"
                  value={couponForm.minOrderDollars}
                  onChange={(e) => setCouponForm({ ...couponForm, minOrderDollars: e.target.value })}
                  className="border border-[#171717]/15 bg-white px-3 py-2"
                />
                <button type="submit" className="bg-[#171717] text-white font-semibold py-2 cursor-pointer">
                  Create Coupon
                </button>
              </form>

              <div className="border border-[#171717]/10 bg-white divide-y divide-[#171717]/8 text-xs">
                {coupons.map((c) => (
                  <div key={c.id} className="p-4 flex items-center justify-between">
                    <div>
                      <p className="font-mono font-semibold text-[#171717]">{c.code}</p>
                      <p className="text-[#252525]/60">
                        {c.type === 'percent' ? `${c.value}% off` : `${formatMoney(c.value)} off`} · Min{' '}
                        {formatMoney(c.minOrderCents)} · Used {c.usedCount}/{c.maxUses}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={async () => {
                          await apiRequest(`/api/admin/coupons/${c.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ isActive: !c.isActive }),
                          });
                          loadAllAdminData();
                        }}
                        className="border border-[#171717]/20 px-3 py-1 cursor-pointer"
                      >
                        {c.isActive ? 'Disable' : 'Enable'}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await apiRequest(`/api/admin/coupons/${c.id}`, { method: 'DELETE' });
                          loadAllAdminData();
                        }}
                        className="text-[#252525]/50 hover:text-red-700 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 7. BANNERS & EDITORIAL JOURNAL */}
          {section === 'content' && (
            <div className="space-y-8">
              <div className="border border-[#171717]/10 p-6 space-y-4">
                <h2 className="font-serif text-xl text-[#171717] flex items-center gap-2">
                  <ImageIcon className="h-4 w-4 text-[#B58B52]" />
                  Active Campaign Banners
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {banners.map((b) => (
                    <div key={b.id} className="border border-[#171717]/10 p-3 text-xs space-y-2">
                      <div className="aspect-[16/9] bg-[#F5F1EA] overflow-hidden">
                        <SafeImage src={b.imageUrl} alt={b.title} className="h-full w-full object-cover" />
                      </div>
                      <p className="font-medium text-[#171717]">{b.title}</p>
                      <p className="text-[#252525]/60 uppercase text-[10px]">{b.placement}</p>
                    </div>
                  ))}
                </div>
              </div>

              <form onSubmit={handlePublishBlog} className="bg-[#F5F1EA]/60 p-6 space-y-3 text-xs">
                <h2 className="font-serif text-xl text-[#171717]">Publish Journal Essay</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    required
                    placeholder="Article Title"
                    value={blogForm.title}
                    onChange={(e) => setBlogForm({ ...blogForm, title: e.target.value })}
                    className="border border-[#171717]/15 bg-white px-3 py-2"
                  />
                  <input
                    required
                    placeholder="Category"
                    value={blogForm.category}
                    onChange={(e) => setBlogForm({ ...blogForm, category: e.target.value })}
                    className="border border-[#171717]/15 bg-white px-3 py-2"
                  />
                </div>
                <input
                  required
                  placeholder="Short excerpt"
                  value={blogForm.excerpt}
                  onChange={(e) => setBlogForm({ ...blogForm, excerpt: e.target.value })}
                  className="w-full border border-[#171717]/15 bg-white px-3 py-2"
                />
                <textarea
                  required
                  rows={4}
                  placeholder="Full editorial essay content..."
                  value={blogForm.content}
                  onChange={(e) => setBlogForm({ ...blogForm, content: e.target.value })}
                  className="w-full border border-[#171717]/15 bg-white px-3 py-2"
                />
                <button type="submit" className="bg-[#171717] px-6 py-2.5 text-white font-semibold cursor-pointer">
                  Publish Article
                </button>
              </form>

              <div className="border border-[#171717]/10 bg-white divide-y divide-[#171717]/8 text-xs">
                {blogs.map((b) => (
                  <div key={b.id} className="p-4 flex items-center justify-between">
                    <div>
                      <p className="font-medium text-[#171717]">{b.title}</p>
                      <p className="text-[#252525]/55">
                        {b.category} · {formatShortDate(b.publishedAt)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await apiRequest(`/api/admin/blogs/${b.id}`, { method: 'DELETE' });
                        loadAllAdminData();
                      }}
                      className="text-[#252525]/50 hover:text-red-700 cursor-pointer"
                    >
                      Delete
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 8. REVIEWS, CONTACT MESSAGES & NEWSLETTER */}
          {section === 'communications' && (
            <div className="space-y-8">
              <div className="border border-[#171717]/10 p-6 space-y-4">
                <h2 className="font-serif text-xl text-[#171717]">Client Reviews Moderation</h2>
                <div className="divide-y divide-[#171717]/8 text-xs">
                  {reviews.map((r) => (
                    <div key={r.id} className="py-3 flex items-start justify-between gap-4">
                      <div>
                        <p className="font-medium text-[#171717]">
                          {r.productName} · {r.rating}★ by {r.authorName}
                        </p>
                        <p className="text-[#252525]/75 mt-1">{r.comment}</p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await apiRequest(`/api/admin/reviews/${r.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ isApproved: !r.isApproved }),
                          });
                          loadAllAdminData();
                        }}
                        className="border border-[#171717]/20 px-3 py-1 shrink-0 cursor-pointer"
                      >
                        {r.isApproved ? 'Hide' : 'Approve'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="border border-[#171717]/10 p-6 space-y-3 text-xs">
                  <h3 className="font-serif text-lg text-[#171717] flex items-center gap-2">
                    <Mail className="h-4 w-4 text-[#B58B52]" />
                    Contact Inquiries ({messages.length})
                  </h3>
                  {messages.length === 0 ? (
                    <p className="text-[#252525]/55">No client inquiries yet.</p>
                  ) : (
                    messages.map((m) => (
                      <div key={m.id} className="border-t border-[#171717]/8 pt-3">
                        <p className="font-medium text-[#171717]">{m.subject}</p>
                        <p className="text-[#252525]/60">
                          {m.name} ({m.email}) · {m.status}
                        </p>
                        <p className="mt-1 text-[#252525]/80">{m.message}</p>
                      </div>
                    ))
                  )}
                </div>

                <div className="border border-[#171717]/10 p-6 space-y-3 text-xs">
                  <h3 className="font-serif text-lg text-[#171717]">
                    Newsletter Subscribers ({subscribers.length})
                  </h3>
                  {subscribers.length === 0 ? (
                    <p className="text-[#252525]/55">No subscribers yet.</p>
                  ) : (
                    <ul className="divide-y divide-[#171717]/8">
                      {subscribers.map((s) => (
                        <li key={s.id} className="py-2 flex justify-between">
                          <span>{s.email}</span>
                          <span className="text-[#252525]/50">{formatShortDate(s.subscribedAt)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 9. STORE, SEO, SHIPPING & TAX SETTINGS */}
          {section === 'settings' && (
            <form onSubmit={handleSaveSettings} className="max-w-2xl border border-[#171717]/10 p-6 space-y-5 text-xs">
              <h2 className="font-serif text-2xl text-[#171717]">Storefront, SEO, Shipping & Tax</h2>
              {[
                { key: 'store_name', label: 'Store Name' },
                { key: 'announcement_text', label: 'Top Announcement Bar Copy' },
                { key: 'seo_title', label: 'SEO Meta Title' },
                { key: 'seo_description', label: 'SEO Meta Description' },
                { key: 'shipping_flat_cents', label: 'Standard Shipping Fee (in cents, e.g. 2500 = $25)' },
                { key: 'shipping_free_threshold_cents', label: 'Complimentary Shipping Threshold (cents)' },
                { key: 'tax_rate_percent', label: 'Default Tax Rate (%)' },
              ].map((field) => (
                <div key={field.key}>
                  <label className="block font-medium text-[#171717] mb-1">{field.label}</label>
                  <input
                    value={settingsForm[field.key] || ''}
                    onChange={(e) => setSettingsForm({ ...settingsForm, [field.key]: e.target.value })}
                    className="w-full border border-[#171717]/15 px-3 py-2.5 text-sm"
                  />
                </div>
              ))}
              <button
                type="submit"
                className="bg-[#171717] px-7 py-3 text-xs font-semibold tracking-wider text-white uppercase hover:bg-[#B58B52] transition-colors cursor-pointer"
              >
                Save All Settings
              </button>
            </form>
          )}
        </div>
      </div>

      <InvoiceModal order={invoiceOrder} onClose={() => setInvoiceOrder(null)} />
    </div>
  );
}
