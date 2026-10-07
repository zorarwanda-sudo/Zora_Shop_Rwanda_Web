export type UserRole = 'user' | 'admin' | 'store_manager' | 'rider';

export interface User {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  phone?: string;
  role: UserRole;
  created_at: string;
}

export interface Category {
  id: number;
  parent_id?: number | null;
  name: string;
  icon: string;
  image?: string | null;
  slug?: string;
  description?: string;
}

export interface ProductColor {
  id: number;
  product_id: number;
  color_name: string;
  color_hex?: string;
  image_path: string;
  sizes?: string[];
  price?: number | null;
}

export interface ProductReview {
  id: number;
  product_id: number;
  user_name: string;
  rating: number;
  comment: string;
  created_at: string;
}

export interface Product {
  id: number;
  category_id: number | null;
  cat_name?: string;
  category_name?: string;
  name: string;
  description: string;
  price: number;
  old_price?: number | null;
  discount_price?: number | null;
  discount_expiry?: string | null;
  image: string;
  gallery_images?: string[];
  stock: number;
  rating: number;
  review_count?: number;
  is_featured: boolean;
  is_new: boolean;
  status?: 'active' | 'draft';
  tags?: string[];
  sizes?: string[];
  colors?: ProductColor[];
  created_at: string;
}

export interface CartItem {
  cart_key: string;
  product_id: number;
  product: Product;
  quantity: number;
  color?: string;
  size?: string;
  price: number;
  image: string;
}

export type OrderStatus =
  | 'Pending'
  | 'Processing'
  | 'Shipped'
  | 'Delivery Requested'
  | 'Delivered'
  | 'Cancelled';

export interface OrderItem {
  id: number;
  order_id: number;
  product_id: number;
  product_name: string;
  name?: string;
  image: string;
  color?: string;
  size?: string;
  quantity: number;
  price: number;
}

export interface Order {
  id: number;
  order_number: string;
  user_id?: number | null;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  total_amount: number;
  subtotal?: number;
  delivery_fee?: number;
  discount_amount?: number;
  coupon_code?: string;
  shipping_province?: string;
  shipping_district?: string;
  shipping_sector?: string;
  shipping_cell?: string;
  shipping_village?: string;
  shipping_gate?: string;
  shipping_address: string;
  shipping_method: string;
  shipping_fee: number;
  payment_method: 'mtn_momo' | 'airtel_money' | 'cash_on_delivery' | string;
  payment_status: 'Paid' | 'Pending' | 'Failed';
  status: OrderStatus;
  rider_id?: number | null;
  rider_name?: string;
  rider_phone?: string;
  order_notes?: string;
  delivery_proof?: string | null;
  deleted_at?: string | null;
  created_at: string;
  items: OrderItem[];
}

export interface Coupon {
  id: number;
  code: string;
  discount_type: 'percentage' | 'fixed';
  discount_value: number;
  min_spend: number;
  expiry_date?: string | null;
  usage_limit?: number | null;
  used_count: number;
  is_active: boolean;
}

export interface DeliveryMethod {
  id: number;
  name: string;
  price: number;
  estimated_time: string;
  description?: string;
  is_active: boolean;
}

export interface Rider {
  id: number;
  first_name: string;
  last_name: string;
  name?: string;
  email: string;
  phone: string;
  vehicle_plate?: string;
  vehicle_type?: string;
  created_at: string;
  active_deliveries?: number;
}

export interface SupportTicket {
  id: number;
  name: string;
  email: string;
  phone?: string;
  subject: string;
  message: string;
  status: 'Open' | 'In Progress' | 'Resolved';
  created_at: string;
}

export interface StoreSettings {
  store_name: string;
  store_order_status?: 'enable' | 'disable';
  store_order_message?: string;
  store_open?: boolean;
  announcement_banner?: string;
  support_phone: string;
  support_email: string;
  store_address: string;
  currency: string;
  site_font_family?: string;
  free_shipping_threshold: number;
}
