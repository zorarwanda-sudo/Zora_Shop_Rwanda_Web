export type UserRole = 'user' | 'admin' | 'store_manager' | 'rider' | 'data_entry';

export interface User {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  phone?: string;
  role: UserRole;
  profile_picture?: string | null;
  created_at: string;
}

export interface Category {
  id: number;
  parent_id?: number | null;
  name: string;
  name_en?: string | null;
  name_rw?: string | null;
  icon: string;
  image?: string | null;
  slug?: string;
  description?: string;
}

export interface ProductColor {
  id: number;
  product_id: number;
  variant_name?: string | null;
  color_name: string;
  color_hex?: string;
  image_path: string;
  sizes?: string[];
  price?: number | null;
  stock?: number | null;
  is_gallery?: boolean;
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
  category_ids?: number[];
  cat_name?: string;
  cat_name_en?: string;
  cat_name_rw?: string;
  parent_cat_name?: string | null;
  parent_cat_name_en?: string | null;
  parent_cat_name_rw?: string | null;
  category_name?: string;
  name: string;
  brand?: string;
  sku?: string;
  short_description?: string;
  description: string;
  price: number;
  cost_price?: number | null;
  old_price?: number | null;
  discount_price?: number | null;
  discount_expiry?: string | null;
  image: string;
  gallery_images?: string[];
  stock: number;
  base_stock?: number | null;
  var_stock?: number;
  delivered_qty?: number;
  rating: number;
  review_count?: number;
  is_featured: boolean;
  is_new: boolean;
  status?: 'active' | 'draft';
  created_by?: number | null;
  creator_name?: string | null;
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
  | 'Cancelled'
  | 'Declined'
  | 'Failed';

export interface OrderItem {
  id: number;
  order_id: number;
  product_id: number;
  product_name: string;
  name?: string;
  image: string;
  color?: string;
  size?: string;
  variant_name?: string | null;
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
  delivery_method_id?: number;
  shipping_fee: number;
  payment_method: 'mtn_momo' | 'airtel_money' | 'cash_on_delivery' | string;
  payment_status: 'Paid' | 'Pending' | 'Failed';
  status: OrderStatus;
  rider_id?: number | null;
  rider_name?: string;
  rider_phone?: string;
  order_notes?: string;
  delivery_proof?: string | null;
  cancel_reason?: string | null;
  cancelled_at?: string | null;
  cancelled_by?: number | null;
  cancelled_by_name?: string | null;
  cancelled_by_role?: string | null;
  deleted_at?: string | null;
  created_at: string;
  items: OrderItem[];
}

export interface ActivityLog {
  id: number;
  actor_id?: number | null;
  actor_name?: string | null;
  actor_role: string;
  action_type: string;
  entity_type?: string | null;
  entity_id?: number | null;
  entity_ref?: string | null;
  description: string;
  metadata?: string | null;
  ip_address?: string | null;
  created_at: string;
}

export interface TrashItem {
  id: number;
  item_type: string;
  item_id: number;
  item_identifier?: string | null;
  item_title?: string | null;
  item_summary?: string | null;
  payload?: string | null;
  deleted_by?: number | null;
  deleted_by_name?: string | null;
  deleted_at: string;
}

export interface Coupon {
  id: number;
  product_id?: number | null;
  code: string;
  discount_type: 'percentage' | 'fixed';
  discount_value: number;
  min_spend: number;
  expiry_date?: string | null;
  usage_limit?: number | null;
  used_count: number;
  is_active: boolean;
  allowed_emails?: string[] | null;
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
  store_order_delay_hours?: string;
  store_order_problem_faced?: string;
  store_open?: boolean;
  announcement_banner?: string;
  support_phone: string;
  whatsapp_number?: string;
  support_email: string;
  support_email_sales?: string;
  support_working_hours?: string;
  store_address: string;
  currency: string;
  site_font_family?: string;
  site_background_image?: string;
  free_shipping_threshold: number;
  global_delivery_days?: string;
  auto_cancel_days?: string;
  auto_cancel_unit?: string;
  social_twitter?: string;
  social_facebook?: string;
  social_instagram?: string;
  social_tiktok?: string;
  promo_bar_enabled?: string;
  promo_bar_mode?: string;
  promo_bar_text?: string;
  promo_bar_text_rw?: string;
  promo_bar_btn_text?: string;
  promo_bar_link?: string;
  logo_christmas_hat?: string;
  logo_christmas_hat_expiry?: string;
  header_holiday_enabled?: string;
  hero_holiday_enabled?: string;
  footer_holiday_enabled?: string;
  footer_holiday_style?: string;
  perk_delivery_en?: string;
  perk_delivery_rw?: string;
  perk_quality_en?: string;
  perk_quality_rw?: string;
  perk_return_en?: string;
  perk_return_rw?: string;
  perk_payment_en?: string;
  perk_payment_rw?: string;
  [key: string]: any;
}
