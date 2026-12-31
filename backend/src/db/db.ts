import fs from 'fs';
import path from 'path';
import {
  Product,
  Category,
  Order,
  Coupon,
  DeliveryMethod,
  User,
  Rider,
  StoreSettings,
  OrderStatus
} from '../types';
import {
  SEED_PRODUCTS,
  SEED_CATEGORIES,
  SEED_DELIVERY_METHODS,
  SEED_COUPONS,
  SEED_USERS,
  SEED_RIDERS,
  SEED_ORDERS,
  SEED_SETTINGS
} from '../data/seed';
import { isDatabaseConfigured } from './postgres';
import { withCache, cacheInvalidate } from './cache';
import {
  pgGetProducts,
  pgGetProductById,
  pgSaveProduct,
  pgDeleteProduct,
  pgGetCategories,
  pgSaveCategory,
  pgDeleteCategory,
  pgGetOrders,
  pgGetOrderByNumber,
  pgCreateOrder,
  pgUpdateOrderStatus,
  pgSubmitOrderForDeliveryApproval,
  pgAssignOrderRider,
  pgSoftDeleteOrder,
  pgRemoveOrderFromUserHistory,
  pgClearUserOrderHistory,
  pgRestoreOrder,
  pgPermanentDeleteOrder,
  pgEmptyTrash,
  pgRestoreAllOrders,
  pgBulkRestoreOrders,
  pgBulkPermanentDeleteOrders,
  pgGetTrashStats,
  pgGetCoupons,
  pgValidateCoupon,
  pgSaveCoupon,
  pgDeleteCoupon,
  pgGetRiders,
  pgSaveRider,
  pgDeleteRider,
  pgGetDeliveryMethods,
  pgSaveDeliveryMethod,
  pgGetUsers,
  pgGetStoreSettings,
  pgUpdateStoreSettings,
  pgGetAdminStats
} from './postgres-db';

interface DatabaseSchema {
  products: Product[];
  categories: Category[];
  orders: Order[];
  coupons: Coupon[];
  deliveryMethods: DeliveryMethod[];
  users: User[];
  riders: Rider[];
  settings: StoreSettings;
}

// JSON data is only a local fallback when DATABASE_URL is not configured.
// Keep it inside the backend so this service remains portable on its own.
const DATA_DIR = path.join(__dirname, '../../data');
const DB_FILE = path.join(DATA_DIR, 'store.json');

function ensureDb(): DatabaseSchema {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  if (!fs.existsSync(DB_FILE)) {
    const initialData: DatabaseSchema = {
      products: SEED_PRODUCTS,
      categories: SEED_CATEGORIES,
      orders: SEED_ORDERS,
      coupons: SEED_COUPONS,
      deliveryMethods: SEED_DELIVERY_METHODS,
      users: SEED_USERS,
      riders: SEED_RIDERS,
      settings: SEED_SETTINGS
    };
    fs.writeFileSync(DB_FILE, JSON.stringify(initialData, null, 2), 'utf-8');
    return initialData;
  }

  try {
    const content = fs.readFileSync(DB_FILE, 'utf-8');
    const parsed = JSON.parse(content);
    if (!parsed.categories || !Array.isArray(parsed.categories)) {
      parsed.categories = SEED_CATEGORIES;
    }
    return parsed;
  } catch {
    const fallback: DatabaseSchema = {
      products: SEED_PRODUCTS,
      categories: SEED_CATEGORIES,
      orders: SEED_ORDERS,
      coupons: SEED_COUPONS,
      deliveryMethods: SEED_DELIVERY_METHODS,
      users: SEED_USERS,
      riders: SEED_RIDERS,
      settings: SEED_SETTINGS
    };
    fs.writeFileSync(DB_FILE, JSON.stringify(fallback, null, 2), 'utf-8');
    return fallback;
  }
}

function saveDb(data: DatabaseSchema) {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf-8');
  } catch (err) {
    console.error('Error saving local JSON DB:', err);
  }
}

/* ==================== PRODUCTS ==================== */

export async function getProducts(options?: {
  categoryId?: number;
  categoryIds?: number[];
  search?: string;
  isFeatured?: boolean;
  isNew?: boolean;
  limit?: number;
  offset?: number;
  sort?: string;
  status?: 'active' | 'draft' | 'all';
  availableOnly?: boolean;
  addedBy?: number;
}): Promise<{ products: Product[]; total: number }> {
  const cacheKey = `products:${JSON.stringify(options || {})}`;
  return withCache(cacheKey, 60, async () => {
    if (isDatabaseConfigured()) {
      try {
        return await pgGetProducts(options);
      } catch (err) {
        throw err;
      }
    }

    const db = ensureDb();
    let list = [...db.products];

    if (options?.status !== 'all') {
      const status = options?.status ?? 'active';
      list = list.filter(product => (product.status ?? 'active') === status);
    }

    if (options?.availableOnly) {
      list = list.filter(product =>
        product.stock > 0 || product.colors?.some(color => Number(color.stock || 0) > 0)
      );
    }

    if (options?.categoryId) {
      list = list.filter(p => p.category_id === Number(options.categoryId));
    }

    if (options?.categoryIds?.length) {
      const ids = options.categoryIds.map(Number);
      list = list.filter(p => ids.includes(Number(p.category_id)) || p.category_ids?.some(id => ids.includes(Number(id))));
    }

    if (options?.search) {
      const tokens = options.search.toLowerCase().trim().split(/\s+/).filter(Boolean);
      list = list.filter(p => {
        const haystack = [
          p.name,
          p.description,
          p.brand,
          p.sku,
          ...(p.tags || []),
        ].filter(Boolean).join(' ').toLowerCase();
        return tokens.every(tk => haystack.includes(tk));
      });
    }

    if (options?.isFeatured !== undefined) {
      list = list.filter(p => p.is_featured === options.isFeatured);
    }

    if (options?.isNew !== undefined) {
      list = list.filter(p => p.is_new === options.isNew);
    }

    if (options?.sort === 'price_asc') {
      list.sort((a, b) => (a.discount_price ?? a.price) - (b.discount_price ?? b.price));
    } else if (options?.sort === 'price_desc') {
      list.sort((a, b) => (b.discount_price ?? b.price) - (a.discount_price ?? a.price));
    } else if (options?.sort === 'newest') {
      list.sort((a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime() || b.id - a.id
      );
    } else if (options?.sort === 'id_asc') {
      list.sort((a, b) => a.id - b.id);
    }

    const total = list.length;
    const offset = options?.offset ?? 0;
    const limit = options?.limit ? options.limit : total;
    const paginated = list.slice(offset, offset + limit);

    return { products: paginated, total };
  });
}

export async function getProductById(id: number): Promise<Product | null> {
  const cacheKey = `product:${id}`;
  return withCache(cacheKey, 120, async () => {
    if (isDatabaseConfigured()) {
      try {
        return await pgGetProductById(id);
      } catch (err) {
        throw err;
      }
    }

    const db = ensureDb();
    return db.products.find(p => p.id === Number(id)) ?? null;
  });
}

export async function saveProduct(product: Partial<Product> & { name: string; price: number }): Promise<Product> {
  if (isDatabaseConfigured()) {
    try {
      const res = await pgSaveProduct(product);
      cacheInvalidate('product');
      return res;
    } catch (err) {
      throw err;
    }
  }

  const db = ensureDb();
  if (product.id) {
    const idx = db.products.findIndex(p => p.id === Number(product.id));
    if (idx !== -1) {
      const updated: Product = {
        ...db.products[idx],
        ...product,
        id: db.products[idx].id
      };
      if (updated.category_id) {
        const cat = db.categories.find(c => c.id === updated.category_id);
        if (cat) updated.cat_name = cat.name;
      }
      db.products[idx] = updated;
      saveDb(db);
      cacheInvalidate('product');
      return updated;
    }
  }

  const newId = db.products.length > 0 ? Math.max(...db.products.map(p => p.id)) + 1 : 1;
  const cat = product.category_id ? db.categories.find(c => c.id === product.category_id) : null;
  const newProduct: Product = {
    id: newId,
    category_id: product.category_id ?? null,
    cat_name: cat?.name ?? 'Uncategorized',
    name: product.name,
    description: product.description ?? '',
    price: product.price,
    cost_price: product.cost_price ?? null,
    discount_price: product.discount_price ?? null,
    discount_expiry: product.discount_expiry ?? null,
    image: product.image ?? 'default_product.jpg',
    gallery_images: product.gallery_images ?? [product.image ?? 'default_product.jpg'],
    stock: product.stock ?? 0,
    base_stock: product.base_stock ?? null,
    rating: product.rating ?? 5.0,
    review_count: 0,
    is_featured: !!product.is_featured,
    is_new: product.is_new ?? true,
    status: product.status ?? 'active',
    tags: product.tags ?? [],
    sizes: product.sizes ?? [],
    colors: product.colors ?? [],
    created_at: new Date().toISOString()
  };

  db.products.unshift(newProduct);
  saveDb(db);
  cacheInvalidate('product');
  return newProduct;
}

export async function deleteProduct(id: number): Promise<boolean> {
  if (isDatabaseConfigured()) {
    try {
      const res = await pgDeleteProduct(id);
      cacheInvalidate('product');
      return res;
    } catch (err) {
      throw err;
    }
  }

  const db = ensureDb();
  const initialLen = db.products.length;
  db.products = db.products.filter(p => p.id !== Number(id));
  if (db.products.length !== initialLen) {
    saveDb(db);
    cacheInvalidate('product');
    return true;
  }
  return false;
}

/* ==================== CATEGORIES ==================== */

export async function getCategories(): Promise<Category[]> {
  return withCache('categories:all', 120, async () => {
    if (isDatabaseConfigured()) {
      try {
        return await pgGetCategories();
      } catch (err) {
        throw err;
      }
    }

    const db = ensureDb();
    const categoryImages = new Map(db.categories.map(category => {
      const productImage = db.products.find(product =>
        (product.category_id === category.id || product.category_id === category.parent_id)
        && (product.status ?? 'active') === 'active'
        && product.image?.trim()
        && product.image !== 'default_product.jpg'
      )?.image;
      return [category.id, category.image?.trim() || productImage || null];
    }));

    return db.categories.map(category => ({
      ...category,
      image: categoryImages.get(category.id)
        || (category.parent_id ? categoryImages.get(category.parent_id) : null)
        || null
    }));
  });
}

export async function saveCategory(category: Partial<Category> & { name: string }): Promise<Category> {
  if (isDatabaseConfigured()) {
    try {
      const res = await pgSaveCategory(category);
      cacheInvalidate('categories');
      cacheInvalidate('product');
      return res;
    } catch (err) {
      throw err;
    }
  }

  const db = ensureDb();
  if (category.id) {
    const idx = db.categories.findIndex(c => c.id === Number(category.id));
    if (idx !== -1) {
      db.categories[idx] = { ...db.categories[idx], ...category };
      saveDb(db);
      cacheInvalidate('categories');
      return db.categories[idx];
    }
  }

  const newId = db.categories.length > 0 ? Math.max(...db.categories.map(c => c.id)) + 1 : 1;
  const newCat: Category = {
    id: newId,
    name: category.name,
    icon: category.icon || 'fas fa-box',
    image: category.image ?? null,
    parent_id: category.parent_id ?? null
  };
  db.categories.push(newCat);
  saveDb(db);
  cacheInvalidate('categories');
  return newCat;
}

export async function deleteCategory(id: number): Promise<boolean> {
  if (isDatabaseConfigured()) {
    try {
      const res = await pgDeleteCategory(id);
      cacheInvalidate('categories');
      cacheInvalidate('product');
      return res;
    } catch (err) {
      throw err;
    }
  }

  const db = ensureDb();
  db.categories = db.categories.filter(c => c.id !== Number(id));
  saveDb(db);
  cacheInvalidate('categories');
  return true;
}

/* ==================== ORDERS ==================== */

export async function getOrders(options?: {
  status?: string;
  isTrash?: boolean;
  includeDeleted?: boolean;
  userId?: number;
  riderId?: number;
  search?: string;
}): Promise<Order[]> {
  if (isDatabaseConfigured()) {
    try {
      return await pgGetOrders(options);
    } catch (err) {
      throw err;
    }
  }

  const db = ensureDb();
  let list = [...db.orders];

  if (options?.includeDeleted) {
    // don't filter out deleted orders
  } else if (options?.isTrash) {
    list = list.filter(o => !!o.deleted_at);
  } else {
    list = list.filter(o => !o.deleted_at);
  }

  if (options?.status && options.status !== 'All') {
    list = list.filter(o => o.status.toLowerCase() === options.status?.toLowerCase());
  }

  if (options?.userId) {
    list = list.filter(o => o.user_id === Number(options.userId));
  }

  if (options?.riderId) {
    list = list.filter(o => o.rider_id === Number(options.riderId));
  }

  if (options?.search) {
    const s = options.search.toLowerCase().trim();
    list = list.filter(
      o =>
        o.order_number.toLowerCase().includes(s) ||
        o.customer_name.toLowerCase().includes(s) ||
        o.customer_phone.includes(s)
    );
  }

  list.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  return list;
}

export async function getOrderByNumber(orderNumber: string): Promise<Order | null> {
  if (isDatabaseConfigured()) {
    try {
      return await pgGetOrderByNumber(orderNumber);
    } catch (err) {
      throw err;
    }
  }

  const db = ensureDb();
  const clean = orderNumber.trim().toUpperCase();
  return (
    db.orders.find(
      o =>
        o.order_number.toUpperCase() === clean ||
        o.order_number.toUpperCase().replace('ORD-', '') === clean ||
        o.customer_phone.includes(clean)
    ) ?? null
  );
}

export async function createOrder(data: Omit<Order, 'id' | 'order_number' | 'created_at' | 'status'>): Promise<Order> {
  if (isDatabaseConfigured()) {
    try {
      return await pgCreateOrder(data);
    } catch (err) {
      throw err;
    }
  }

  const db = ensureDb();
  const randNum = Math.floor(1000 + Math.random() * 9000);
  const orderNumber = `ORD-${randNum}`;
  const newId = db.orders.length > 0 ? Math.max(...db.orders.map(o => o.id)) + 1 : 1001;

  const newOrder: Order = {
    ...data,
    id: newId,
    order_number: orderNumber,
    status: 'Pending',
    created_at: new Date().toISOString()
  };

  db.orders.unshift(newOrder);

  // Update stock counts
  data.items.forEach(item => {
    const p = db.products.find(prod => prod.id === item.product_id);
    if (p) {
      p.stock = Math.max(0, p.stock - item.quantity);
    }
  });

  saveDb(db);
  return newOrder;
}

export async function updateOrderStatus(
  orderId: number,
  status: OrderStatus,
  notes?: string,
  reasonMeta?: { reason: string; actor?: { id?: number | null; name: string; role: string } }
): Promise<Order | null> {
  if (isDatabaseConfigured()) {
    try {
      return await pgUpdateOrderStatus(orderId, status, notes, reasonMeta);
    } catch (err) {
      throw err;
    }
  }

  const db = ensureDb();
  const idx = db.orders.findIndex(o => o.id === Number(orderId));
  if (idx === -1) return null;

  db.orders[idx].status = status;
  if (notes !== undefined) {
    db.orders[idx].order_notes = notes;
  }
  if (reasonMeta) {
    db.orders[idx].cancel_reason = reasonMeta.reason;
    db.orders[idx].cancelled_at = new Date().toISOString();
    db.orders[idx].cancelled_by = reasonMeta.actor?.id ?? null;
    db.orders[idx].cancelled_by_name = reasonMeta.actor?.name ?? null;
    db.orders[idx].cancelled_by_role = reasonMeta.actor?.role ?? null;
  }
  saveDb(db);
  return db.orders[idx];
}

export async function submitOrderForDeliveryApproval(orderId: number, proofFilename?: string): Promise<Order | null> {
  if (isDatabaseConfigured()) {
    return await pgSubmitOrderForDeliveryApproval(orderId, proofFilename);
  }

  const db = ensureDb();
  const order = db.orders.find(item => item.id === Number(orderId) && item.status === 'Shipped');
  if (!order) return null;

  order.status = 'Delivery Requested';
  if (proofFilename) order.delivery_proof = proofFilename;
  saveDb(db);
  return order;
}

export async function assignOrderRider(orderId: number, riderId: number | null): Promise<Order | null> {
  if (isDatabaseConfigured()) {
    try {
      return await pgAssignOrderRider(orderId, riderId);
    } catch (err) {
      throw err;
    }
  }

  const db = ensureDb();
  const orderIdx = db.orders.findIndex(o => o.id === Number(orderId));
  if (orderIdx === -1) return null;

  const rider = riderId === null ? undefined : db.riders.find(r => r.id === riderId);
  db.orders[orderIdx].rider_id = rider ? rider.id : null;
  db.orders[orderIdx].rider_name = rider ? `${rider.first_name} ${rider.last_name}` : undefined;
  db.orders[orderIdx].rider_phone = rider?.phone;
  if (rider && db.orders[orderIdx].status === 'Pending') {
    db.orders[orderIdx].status = 'Processing';
  }

  saveDb(db);
  return db.orders[orderIdx];
}

export async function softDeleteOrder(orderId: number): Promise<boolean> {
  if (isDatabaseConfigured()) {
    try {
      return await pgSoftDeleteOrder(orderId);
    } catch (err) {
      throw err;
    }
  }

  const db = ensureDb();
  const idx = db.orders.findIndex(o => o.id === Number(orderId));
  if (idx !== -1) {
    db.orders[idx].deleted_at = new Date().toISOString();
    saveDb(db);
    return true;
  }
  return false;
}

export async function removeOrderFromUserHistory(orderId: number, userId: number): Promise<boolean> {
  if (isDatabaseConfigured()) {
    return await pgRemoveOrderFromUserHistory(orderId, userId);
  }

  const db = ensureDb();
  const order = db.orders.find(item =>
    item.id === Number(orderId) &&
    item.user_id === Number(userId) &&
    ['Delivered', 'Cancelled', 'Declined', 'Failed'].includes(item.status)
  );
  if (!order) return false;

  order.user_id = null;
  saveDb(db);
  return true;
}

export async function clearUserOrderHistory(userId: number): Promise<number> {
  if (isDatabaseConfigured()) {
    return await pgClearUserOrderHistory(userId);
  }

  const db = ensureDb();
  let count = 0;
  for (const order of db.orders) {
    if (
      order.user_id === Number(userId) &&
      !order.deleted_at &&
      ['Delivered', 'Cancelled', 'Declined', 'Failed'].includes(order.status)
    ) {
      order.user_id = null;
      count++;
    }
  }
  if (count > 0) saveDb(db);
  return count;
}

export async function restoreOrder(orderId: number): Promise<boolean> {
  if (isDatabaseConfigured()) {
    try {
      return await pgRestoreOrder(orderId);
    } catch (err) {
      throw err;
    }
  }

  const db = ensureDb();
  const idx = db.orders.findIndex(o => o.id === Number(orderId));
  if (idx !== -1) {
    db.orders[idx].deleted_at = null;
    saveDb(db);
    return true;
  }
  return false;
}

export async function permanentDeleteOrder(orderId: number): Promise<boolean> {
  if (isDatabaseConfigured()) {
    try {
      return await pgPermanentDeleteOrder(orderId);
    } catch (err) {
      throw err;
    }
  }

  const db = ensureDb();
  db.orders = db.orders.filter(o => o.id !== Number(orderId));
  saveDb(db);
  return true;
}

export async function emptyTrash(): Promise<number> {
  if (isDatabaseConfigured()) {
    try {
      return await pgEmptyTrash();
    } catch (err) {
      throw err;
    }
  }

  const db = ensureDb();
  const count = db.orders.filter(o => !!o.deleted_at).length;
  db.orders = db.orders.filter(o => !o.deleted_at);
  saveDb(db);
  return count;
}

export async function restoreAllOrders(): Promise<number> {
  if (isDatabaseConfigured()) {
    try {
      return await pgRestoreAllOrders();
    } catch (err) {
      throw err;
    }
  }

  const db = ensureDb();
  let count = 0;
  db.orders.forEach(o => {
    if (o.deleted_at) {
      o.deleted_at = null;
      count++;
    }
  });
  saveDb(db);
  return count;
}

export async function bulkRestoreOrders(orderIds: number[]): Promise<number> {
  if (isDatabaseConfigured()) {
    try {
      return await pgBulkRestoreOrders(orderIds);
    } catch (err) {
      throw err;
    }
  }

  const db = ensureDb();
  let count = 0;
  db.orders.forEach(o => {
    if (orderIds.includes(o.id) && o.deleted_at) {
      o.deleted_at = null;
      count++;
    }
  });
  saveDb(db);
  return count;
}

export async function bulkPermanentDeleteOrders(orderIds: number[]): Promise<number> {
  if (isDatabaseConfigured()) {
    try {
      return await pgBulkPermanentDeleteOrders(orderIds);
    } catch (err) {
      throw err;
    }
  }

  const db = ensureDb();
  const initial = db.orders.length;
  db.orders = db.orders.filter(o => !orderIds.includes(o.id));
  saveDb(db);
  return initial - db.orders.length;
}

export async function getTrashStats(): Promise<{ total_trashed: number; total_trashed_amount: number; trashed_this_month: number }> {
  if (isDatabaseConfigured()) {
    try {
      return await pgGetTrashStats();
    } catch (err) {
      throw err;
    }
  }

  const db = ensureDb();
  const trashed = db.orders.filter(o => !!o.deleted_at);
  const now = new Date();
  const thisMonth = trashed.filter(o => {
    if (!o.deleted_at) return false;
    const d = new Date(o.deleted_at);
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  });
  return {
    total_trashed: trashed.length,
    total_trashed_amount: trashed.reduce((sum, o) => sum + (o.total_amount || 0), 0),
    trashed_this_month: thisMonth.length,
  };
}

/* ==================== COUPONS ==================== */

export async function getCoupons(): Promise<Coupon[]> {
  if (isDatabaseConfigured()) {
    try {
      return await pgGetCoupons();
    } catch (err) {
      throw err;
    }
  }

  const db = ensureDb();
  return db.coupons;
}

export async function validateCoupon(
  code: string,
  subtotal: number,
  productSubtotals: Record<number, number> = {},
  customerEmail?: string | null
): Promise<{
  valid: boolean;
  discount: number;
  message: string;
  coupon?: {
    id: number;
    code: string;
    discount_type: 'percentage' | 'fixed';
    discount_value: number;
    product_id: number | null;
    expiry_date: string | null;
    email_restricted?: boolean;
  };
}> {
  if (isDatabaseConfigured()) {
    try {
      return await pgValidateCoupon(code, subtotal, productSubtotals, customerEmail);
    } catch (err) {
      throw err;
    }
  }

  const db = ensureDb();
  const coupon = db.coupons.find(c => c.code.toUpperCase() === code.trim().toUpperCase() && c.is_active);

  if (!coupon) {
    return { valid: false, discount: 0, message: 'Invalid or expired promo code.' };
  }

  if (subtotal < coupon.min_spend) {
    return {
      valid: false,
      discount: 0,
      message: `Minimum order of ${coupon.min_spend.toLocaleString()} RWF required for this code.`
    };
  }

  const eligibleSubtotal = coupon.product_id
    ? Number(productSubtotals[coupon.product_id] || 0)
    : subtotal;
  if (eligibleSubtotal <= 0) {
    return { valid: false, discount: 0, message: 'This coupon does not apply to products in your cart.' };
  }

  let discount = 0;
  if (coupon.discount_type === 'percentage') {
    discount = Math.round((eligibleSubtotal * coupon.discount_value) / 100);
  } else {
    discount = Math.min(eligibleSubtotal, coupon.discount_value);
  }

  return {
    valid: true,
    discount,
    message: coupon.discount_type === 'percentage'
      ? `Coupon applied! ${coupon.discount_value}% off (-${discount.toLocaleString()} RWF)`
      : `Coupon applied! -${discount.toLocaleString()} RWF off`,
    coupon: {
      id: coupon.id,
      code: coupon.code,
      discount_type: coupon.discount_type,
      discount_value: coupon.discount_value,
      product_id: coupon.product_id ?? null,
      expiry_date: coupon.expiry_date ?? null,
    },
  };
}

export async function saveCoupon(coupon: Partial<Coupon> & { code: string; discount_value: number }): Promise<Coupon> {
  if (isDatabaseConfigured()) {
    try {
      return await pgSaveCoupon(coupon);
    } catch (err) {
      throw err;
    }
  }

  const db = ensureDb();
  if (coupon.id) {
    const idx = db.coupons.findIndex(c => c.id === Number(coupon.id));
    if (idx !== -1) {
      db.coupons[idx] = { ...db.coupons[idx], ...coupon };
      saveDb(db);
      return db.coupons[idx];
    }
  }

  const newId = db.coupons.length > 0 ? Math.max(...db.coupons.map(c => c.id)) + 1 : 1;
  const newC: Coupon = {
    id: newId,
    code: coupon.code.toUpperCase().trim(),
    discount_type: coupon.discount_type ?? 'percentage',
    discount_value: coupon.discount_value,
    min_spend: coupon.min_spend ?? 0,
    expiry_date: coupon.expiry_date ?? null,
    usage_limit: coupon.usage_limit ?? null,
    used_count: 0,
    is_active: coupon.is_active ?? true
  };
  db.coupons.push(newC);
  saveDb(db);
  return newC;
}

export async function deleteCoupon(id: number): Promise<boolean> {
  if (isDatabaseConfigured()) {
    try {
      return await pgDeleteCoupon(id);
    } catch (err) {
      throw err;
    }
  }

  const db = ensureDb();
  db.coupons = db.coupons.filter(c => c.id !== Number(id));
  saveDb(db);
  return true;
}

/* ==================== RIDERS & USERS ==================== */

export async function getRiders(): Promise<Rider[]> {
  if (isDatabaseConfigured()) {
    try {
      return await pgGetRiders();
    } catch (err) {
      throw err;
    }
  }

  const db = ensureDb();
  return db.riders.map(r => {
    const active = db.orders.filter(o => o.rider_id === r.id && !o.deleted_at && o.status !== 'Delivered' && o.status !== 'Cancelled').length;
    return { ...r, active_deliveries: active };
  });
}

export async function saveRider(rider: {
  id?: number;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  password?: string;
}): Promise<Rider> {
  if (isDatabaseConfigured()) {
    try {
      return await pgSaveRider(rider);
    } catch (err) {
      throw err;
    }
  }

  const db = ensureDb();
  if (rider.id) {
    const existing = db.riders.find(item => item.id === Number(rider.id));
    if (!existing) {
      throw new Error(`Rider ${rider.id} was not found.`);
    }

    const updated: Rider = {
      ...existing,
      first_name: rider.first_name,
      last_name: rider.last_name,
      email: rider.email,
      phone: rider.phone
    };
    db.riders = db.riders.map(item => item.id === updated.id ? updated : item);
    db.users = db.users.map(item => item.id === updated.id ? { ...item, ...updated, role: 'rider' } : item);
    saveDb(db);
    return updated;
  }

  const newId = Math.max(...db.users.map(u => u.id), ...db.riders.map(r => r.id), 0) + 1;
  const newRider: Rider = {
    id: newId,
    first_name: rider.first_name,
    last_name: rider.last_name,
    email: rider.email,
    phone: rider.phone,
    created_at: new Date().toISOString(),
    active_deliveries: 0
  };
  db.riders.push(newRider);
  db.users.push({
    ...newRider,
    role: 'rider'
  });
  saveDb(db);
  return newRider;
}

export async function deleteRider(id: number): Promise<boolean> {
  if (isDatabaseConfigured()) {
    try {
      return await pgDeleteRider(id);
    } catch (err) {
      throw err;
    }
  }

  const db = ensureDb();
  db.riders = db.riders.filter(r => r.id !== Number(id));
  db.users = db.users.filter(u => !(u.id === Number(id) && u.role === 'rider'));
  saveDb(db);
  return true;
}

export async function getUsers(): Promise<User[]> {
  if (isDatabaseConfigured()) {
    try {
      return await pgGetUsers();
    } catch (err) {
      throw err;
    }
  }

  const db = ensureDb();
  return db.users;
}

/* ==================== SETTINGS & STATS ==================== */

export async function getStoreSettings(): Promise<StoreSettings> {
  return withCache('settings:store', 120, async () => {
    if (isDatabaseConfigured()) {
      try {
        return await pgGetStoreSettings();
      } catch (err) {
        throw err;
      }
    }

    const db = ensureDb();
    return db.settings;
  });
}

export async function updateStoreSettings(settings: Partial<StoreSettings>): Promise<StoreSettings> {
  if (isDatabaseConfigured()) {
    try {
      const res = await pgUpdateStoreSettings(settings);
      cacheInvalidate('settings');
      return res;
    } catch (err) {
      throw err;
    }
  }

  const db = ensureDb();
  db.settings = { ...db.settings, ...settings };
  saveDb(db);
  cacheInvalidate('settings');
  return db.settings;
}

export async function getAdminStats() {
  if (isDatabaseConfigured()) {
    try {
      return await pgGetAdminStats();
    } catch (err) {
      throw err;
    }
  }

  const db = ensureDb();
  const activeOrders = db.orders.filter(o => !o.deleted_at);
  const totalOrders = activeOrders.length;
  const totalProducts = db.products.length;
  const totalCustomers = db.users.filter(u => u.role === 'user').length + 15;
  const totalRevenue = activeOrders
    .filter(o => o.status !== 'Cancelled')
    .reduce((sum, o) => sum + o.total_amount, 0);

  const lowStockProducts = db.products.filter(p => p.stock < 10).slice(0, 5);
  const pendingDeliveries = activeOrders
    .filter(o => o.status === 'Pending' || o.status === 'Processing')
    .slice(0, 5);

  const trashCount = db.orders.filter(o => !!o.deleted_at).length;

  const totalInStock = db.products.reduce((acc, p) => acc + (p.stock || 0), 0);
  const outOfStockCount = db.products.filter(p => (p.stock || 0) <= 0).length;
  const totalStockOut = db.orders
    .filter(o => o.status === 'Delivered')
    .reduce((acc, o) => acc + (o.items?.reduce((s: number, it: any) => s + (it.quantity || 1), 0) || 1), 0);
  const pendingOrders = activeOrders
    .filter(o => o.status === 'Pending')
    .slice(0, 10);
  const pendingOrdersCount = activeOrders.filter(o => o.status === 'Pending').length;

  return {
    totalOrders,
    totalProducts,
    totalCustomers,
    totalRevenue,
    totalInStock,
    totalStockOut,
    outOfStockCount,
    pendingOrdersCount,
    pendingOrders,
    lowStockProducts,
    pendingDeliveries,
    trashCount,
    recentOrders: activeOrders.slice(0, 5),
    topSellingProducts: db.products.slice(0, 5).map(p => ({ id: p.id, name: p.name, image: p.image, sold: 12 })),
    recentCustomers: db.users.filter(u => u.role === 'user').slice(0, 5),
    activityFeed: [
      { type: 'order', icon: 'fas fa-shopping-cart text-primary', msg: 'New order placed.', time: new Date().toISOString() },
      { type: 'user', icon: 'fas fa-user-plus text-success', msg: 'New customer registered.', time: new Date().toISOString() }
    ],
    salesChart: {
      labels: ['Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep'],
      data: [142000, 198000, 265000, 340000, 420000, totalRevenue || 512000]
    }
  };
}
