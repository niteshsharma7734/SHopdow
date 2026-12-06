export interface CategoryItem {
  id: number;
  parentId: number | null;
  name: string;
  slug: string;
  description: string;
  imageUrl: string;
  sortOrder: number;
  isActive: boolean;
  productCount?: number;
}

export interface BrandItem {
  id: number;
  name: string;
  slug: string;
  country: string;
  description: string;
  logoUrl: string;
  isActive: boolean;
  productCount?: number;
}

export interface ProductImageItem {
  id: number;
  productId: number;
  url: string;
  altText: string;
  isPrimary: boolean;
  sortOrder: number;
}

export interface ProductVariantItem {
  id: number;
  productId: number;
  size: string;
  color: string;
  colorHex: string;
  sku: string;
  priceDeltaCents: number;
  stock: number;
}

export interface ProductReviewItem {
  id: number;
  productId: number;
  userId: number | null;
  authorName: string;
  rating: number;
  title: string;
  comment: string;
  isApproved: boolean;
  createdAt: string;
}

export interface ProductItem {
  id: number;
  categoryId: number | null;
  brandId: number | null;
  categoryName?: string;
  categorySlug?: string;
  brandName?: string;
  brandSlug?: string;
  name: string;
  slug: string;
  sku: string;
  shortDescription: string;
  description: string;
  regularPriceCents: number;
  salePriceCents: number | null;
  stock: number;
  ratingAvg: string;
  ratingCount: number;
  isFeatured: boolean;
  isNewArrival: boolean;
  isBestSeller: boolean;
  isTrending: boolean;
  isActive: boolean;
  createdAt: string;
  images: ProductImageItem[];
  variants: ProductVariantItem[];
  reviews?: ProductReviewItem[];
}

export interface BannerItem {
  id: number;
  title: string;
  subtitle: string;
  ctaLabel: string;
  ctaHref: string;
  imageUrl: string;
  placement: string;
  isActive: boolean;
  sortOrder: number;
}

export interface BlogPostItem {
  id: number;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  coverImageUrl: string;
  authorName: string;
  category: string;
  readTimeMinutes: number;
  isPublished: boolean;
  publishedAt: string;
}

export interface CartLineItem {
  id: number;
  productId: number;
  variantId: number | null;
  quantity: number;
  productName: string;
  productSlug: string;
  sku: string;
  variantLabel: string;
  unitPriceCents: number;
  regularPriceCents: number;
  lineTotalCents: number;
  stock: number;
  imageUrl: string;
}

export interface CartState {
  items: CartLineItem[];
  itemCount: number;
  subtotalCents: number;
  shippingCents: number;
  taxCents: number;
  discountCents: number;
  totalCents: number;
  freeShippingThresholdCents: number;
  coupon: {
    code: string;
    type: string;
    value: number;
  } | null;
}

export interface AddressItem {
  id: number;
  userId: number;
  label: string;
  fullName: string;
  email: string;
  phone: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  isDefault: boolean;
}

export interface OrderLineItem {
  id: number;
  productId: number | null;
  variantId: number | null;
  productName: string;
  variantLabel: string;
  unitPriceCents: number;
  quantity: number;
  lineTotalCents: number;
  imageUrl: string;
}

export interface OrderRecord {
  id: number;
  orderNumber: string;
  userId: number | null;
  status: string;
  paymentMethod: string;
  paymentStatus: string;
  subtotalCents: number;
  discountCents: number;
  shippingCents: number;
  taxCents: number;
  totalCents: number;
  couponCode: string | null;
  shippingName: string;
  shippingEmail: string;
  shippingPhone: string;
  shippingAddress: string;
  shippingCity: string;
  shippingState: string;
  shippingPostalCode: string;
  shippingCountry: string;
  trackingNumber: string;
  notes: string;
  createdAt: string;
  items: OrderLineItem[];
}

export interface UserProfile {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  phone: string;
  avatarUrl: string;
  role: 'customer' | 'admin' | string;
  isBlocked: boolean;
  createdAt?: string;
}

export interface CouponItem {
  id: number;
  code: string;
  type: string;
  value: number;
  minOrderCents: number;
  maxUses: number;
  usedCount: number;
  isActive: boolean;
  expiresAt: string | null;
}

export interface StoreSettingsMap {
  [key: string]: string;
}
