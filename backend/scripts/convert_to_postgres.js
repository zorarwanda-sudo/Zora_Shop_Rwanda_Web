const fs = require('fs');
const path = require('path');

// Use the newest dump inside backend/ when available. The legacy dump
// remains supported as a fallback for older checkouts.
const newBackendDump = path.join(__dirname, '..', 'database-new.sql');
const repositoryRootDump = path.join(__dirname, '..', '..', 'database-new.sql');
const inputFile = fs.existsSync(newBackendDump)
  ? newBackendDump
  : fs.existsSync(repositoryRootDump)
  ? repositoryRootDump
  : path.join(__dirname, '..', 'zora_shop.sql');
const outputFile = path.join(__dirname, '..', 'data', 'postgres_setup.sql');

console.log('Reading MySQL dump:', inputFile);
const content = fs.readFileSync(inputFile, 'utf8');

const booleanColumns = {
  admin_notifications: ['is_read'],
  coupons: ['is_active'],
  delivery_methods: ['is_active'],
  orders: ['restocked', 'stock_deducted'],
  products: ['is_featured', 'is_new'],
  product_images: ['is_gallery'],
  user_notifications: ['is_read']
};

const tableColumns = {
  activity_logs: ['id', 'actor_id', 'actor_name', 'actor_role', 'action_type', 'entity_type', 'entity_id', 'entity_ref', 'description', 'metadata', 'ip_address', 'created_at'],
  admin_notifications: ['id', 'message', 'link', 'is_read', 'created_at'],
  categories: ['id', 'parent_id', 'name', 'name_en', 'name_rw', 'icon', 'image'],
  coupons: ['id', 'product_id', 'code', 'discount_type', 'discount_value', 'expiry_date', 'is_active', 'created_at'],
  delivery_methods: ['id', 'name', 'price', 'is_active', 'created_at'],
  kigali_streets: ['id', 'code', 'name', 'district', 'district_id', 'sector', 'sector_id', 'area', 'fee', 'created_at'],
  orders: [
    'id', 'order_number', 'user_id', 'rider_id', 'guest_email', 'total_amount',
    'shipping_phone', 'shipping_name', 'shipping_address', 'shipping_city', 'shipping_state',
    'shipping_zip', 'shipping_country', 'shipping_method', 'delivery_method_id', 'payment_method',
    'status', 'delivery_deadline', 'restocked', 'created_at', 'order_notes',
    'shipping_province', 'shipping_district', 'shipping_sector', 'shipping_cell', 'shipping_village',
    'shipping_gate', 'deleted_at', 'delivery_proof', 'stock_deducted', 'delivered_by',
    'cancel_reason', 'cancelled_at', 'cancelled_by', 'cancelled_by_name', 'cancelled_by_role'
  ],
  order_items: ['id', 'order_id', 'product_id', 'size', 'color', 'quantity', 'price'],
  pages: ['id', 'title', 'subtitle', 'slug', 'content', 'banner_image', 'created_at', 'updated_at'],
  payments: ['id', 'order_id', 'user_id', 'amount', 'payment_method', 'transaction_id', 'status', 'payment_date', 'created_at'],
  products: [
    'id', 'category_id', 'name', 'brand', 'sku', 'short_description', 'description', 'price',
    'discount_expiry', 'discount_price', 'image', 'stock', 'base_stock', 'rating', 'is_featured',
    'is_new', 'status', 'created_by', 'created_at', 'tags', 'sizes', 'colors'
  ],
  product_categories: ['product_id', 'category_id'],
  product_images: ['id', 'product_id', 'variant_name', 'color_name', 'sizes', 'image_path', 'created_at', 'price', 'stock', 'is_gallery'],
  product_inventory: ['id', 'product_id', 'color_name', 'size_name', 'price', 'stock', 'created_at', 'updated_at'],
  product_reviews: ['id', 'product_id', 'user_id', 'rating', 'comment', 'created_at'],
  rwanda_locations: ['id', 'type', 'parent_id', 'name', 'delivery_fee'],
  settings: ['id', 'setting_key', 'setting_value'],
  support_tickets: ['id', 'user_id', 'customer_name', 'customer_email', 'subject', 'message', 'status', 'created_at'],
  trash: ['id', 'item_type', 'item_id', 'item_identifier', 'item_title', 'item_summary', 'payload', 'deleted_by', 'deleted_by_name', 'deleted_at'],
  users: ['id', 'first_name', 'last_name', 'email', 'password', 'role', 'created_at', 'profile_picture', 'reset_token', 'reset_expires', 'phone'],
  user_notifications: ['id', 'user_id', 'message', 'link', 'expires_at', 'is_read', 'created_at'],
  wishlist: ['id', 'user_id', 'product_id', 'created_at']
};

const ddl = `
-- ========================================================
-- PostgreSQL Database Schema for Zora Shop
-- Compatible with Neon, Supabase, Railway, & Local Postgres
-- ========================================================

-- Drop tables if re-running
DROP TABLE IF EXISTS activity_logs CASCADE;
DROP TABLE IF EXISTS trash CASCADE;
DROP TABLE IF EXISTS wishlist CASCADE;
DROP TABLE IF EXISTS user_notifications CASCADE;
DROP TABLE IF EXISTS admin_notifications CASCADE;
DROP TABLE IF EXISTS support_tickets CASCADE;
DROP TABLE IF EXISTS payments CASCADE;
DROP TABLE IF EXISTS order_items CASCADE;
DROP TABLE IF EXISTS orders CASCADE;
DROP TABLE IF EXISTS product_inventory CASCADE;
DROP TABLE IF EXISTS product_images CASCADE;
DROP TABLE IF EXISTS product_categories CASCADE;
DROP TABLE IF EXISTS product_reviews CASCADE;
DROP TABLE IF EXISTS products CASCADE;
DROP TABLE IF EXISTS coupons CASCADE;
DROP TABLE IF EXISTS delivery_methods CASCADE;
DROP TABLE IF EXISTS categories CASCADE;
DROP TABLE IF EXISTS users CASCADE;
DROP TABLE IF EXISTS settings CASCADE;
DROP TABLE IF EXISTS pages CASCADE;
DROP TABLE IF EXISTS kigali_streets CASCADE;
DROP TABLE IF EXISTS rwanda_locations CASCADE;

-- 1. Users
CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  first_name VARCHAR(50) NOT NULL,
  last_name VARCHAR(50) NOT NULL,
  email VARCHAR(100) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  role VARCHAR(50) DEFAULT 'user',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  profile_picture VARCHAR(255),
  reset_token VARCHAR(100),
  reset_expires TIMESTAMP,
  phone VARCHAR(20)
);

-- 2. Categories
CREATE TABLE categories (
  id SERIAL PRIMARY KEY,
  parent_id INT,
  name VARCHAR(100) NOT NULL,
  name_en VARCHAR(100),
  name_rw VARCHAR(100),
  icon VARCHAR(50) DEFAULT 'fas fa-box',
  image VARCHAR(255)
);

-- 3. Delivery Methods
CREATE TABLE delivery_methods (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  price DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 4. Coupons
CREATE TABLE coupons (
  id SERIAL PRIMARY KEY,
  product_id INT,
  code VARCHAR(50) NOT NULL UNIQUE,
  discount_type VARCHAR(20) DEFAULT 'percentage',
  discount_value DECIMAL(10,2) NOT NULL,
  expiry_date TIMESTAMP,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 5. Products
CREATE TABLE products (
  id SERIAL PRIMARY KEY,
  category_id INT,
  name VARCHAR(255) NOT NULL,
  brand VARCHAR(255) DEFAULT '',
  sku VARCHAR(255) DEFAULT '',
  short_description TEXT DEFAULT '',
  description TEXT,
  price DECIMAL(10,2) NOT NULL,
  discount_expiry TIMESTAMP,
  discount_price DECIMAL(10,2),
  image VARCHAR(255) DEFAULT 'default_product.jpg',
  stock INT DEFAULT 0,
  base_stock INT,
  rating DECIMAL(3,1) DEFAULT 0.0,
  is_featured BOOLEAN DEFAULT FALSE,
  is_new BOOLEAN DEFAULT FALSE,
  status VARCHAR(50) NOT NULL DEFAULT 'active',
  created_by INT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  tags TEXT DEFAULT '',
  sizes TEXT,
  colors TEXT
);

CREATE TABLE product_categories (
  product_id INT NOT NULL,
  category_id INT NOT NULL,
  PRIMARY KEY (product_id, category_id)
);

-- 6. Product Images
CREATE TABLE product_images (
  id SERIAL PRIMARY KEY,
  product_id INT,
  variant_name VARCHAR(150),
  color_name VARCHAR(100) NOT NULL,
  sizes TEXT,
  image_path VARCHAR(255) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  price DECIMAL(10,2),
  stock INT,
  is_gallery BOOLEAN DEFAULT FALSE
);

-- 7. Product Inventory
CREATE TABLE product_inventory (
  id SERIAL PRIMARY KEY,
  product_id INT NOT NULL,
  color_name VARCHAR(100) NOT NULL,
  size_name VARCHAR(50) NOT NULL,
  price DECIMAL(10,2),
  stock INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 8. Product Reviews
CREATE TABLE product_reviews (
  id SERIAL PRIMARY KEY,
  product_id INT NOT NULL,
  user_id INT NOT NULL,
  rating INT NOT NULL,
  comment TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 9. Orders
CREATE TABLE orders (
  id SERIAL PRIMARY KEY,
  order_number VARCHAR(50),
  user_id INT,
  rider_id INT,
  guest_email VARCHAR(100),
  total_amount DECIMAL(10,2) NOT NULL,
  shipping_phone VARCHAR(20),
  shipping_name VARCHAR(100),
  shipping_address TEXT,
  shipping_city VARCHAR(100),
  shipping_state VARCHAR(100),
  shipping_zip VARCHAR(20),
  shipping_country VARCHAR(100),
  shipping_method VARCHAR(50),
  delivery_method_id INT,
  payment_method VARCHAR(50),
  status VARCHAR(50) DEFAULT 'Pending',
  delivery_deadline TIMESTAMP,
  restocked BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  order_notes TEXT,
  shipping_province INT,
  shipping_district INT,
  shipping_sector INT,
  shipping_cell INT,
  shipping_village INT,
  shipping_gate VARCHAR(255),
  deleted_at TIMESTAMP,
  delivery_proof VARCHAR(255),
  stock_deducted BOOLEAN DEFAULT FALSE,
  delivered_by INT,
  cancel_reason VARCHAR(255),
  cancelled_at TIMESTAMP,
  cancelled_by INT,
  cancelled_by_name VARCHAR(150),
  cancelled_by_role VARCHAR(50)
);

-- 10. Order Items
CREATE TABLE order_items (
  id SERIAL PRIMARY KEY,
  order_id INT,
  product_id INT,
  size VARCHAR(50),
  color VARCHAR(50),
  quantity INT NOT NULL,
  price DECIMAL(10,2) NOT NULL
);

-- 11. Payments
CREATE TABLE payments (
  id SERIAL PRIMARY KEY,
  order_id INT NOT NULL,
  user_id INT,
  amount DECIMAL(10,2) NOT NULL,
  payment_method VARCHAR(100) NOT NULL DEFAULT 'Cash on Delivery',
  transaction_id VARCHAR(100),
  status VARCHAR(50) NOT NULL DEFAULT 'Paid',
  payment_date TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 12. Settings
CREATE TABLE settings (
  id SERIAL PRIMARY KEY,
  setting_key VARCHAR(100) NOT NULL UNIQUE,
  setting_value TEXT
);

-- 13. Support Tickets
CREATE TABLE support_tickets (
  id SERIAL PRIMARY KEY,
  user_id INT,
  customer_name VARCHAR(100) NOT NULL,
  customer_email VARCHAR(100) NOT NULL,
  subject VARCHAR(255) NOT NULL,
  message TEXT NOT NULL,
  status VARCHAR(50) DEFAULT 'open',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 14. Wishlist
CREATE TABLE wishlist (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL,
  product_id INT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(user_id, product_id)
);

-- 15. Admin Notifications
CREATE TABLE admin_notifications (
  id SERIAL PRIMARY KEY,
  message VARCHAR(255) NOT NULL,
  link VARCHAR(255) DEFAULT '#',
  is_read BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 16. User Notifications
CREATE TABLE user_notifications (
  id SERIAL PRIMARY KEY,
  user_id INT,
  message VARCHAR(255) NOT NULL,
  link VARCHAR(255) DEFAULT '#',
  expires_at TIMESTAMP,
  is_read BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 17. Pages
CREATE TABLE pages (
  id SERIAL PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  subtitle TEXT,
  slug VARCHAR(255) NOT NULL UNIQUE,
  content TEXT,
  banner_image VARCHAR(255),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 18. Kigali Streets
CREATE TABLE kigali_streets (
  id SERIAL PRIMARY KEY,
  code VARCHAR(50) NOT NULL,
  name VARCHAR(255) NOT NULL,
  district VARCHAR(100) NOT NULL,
  district_id INT,
  sector VARCHAR(100) NOT NULL,
  sector_id INT,
  area VARCHAR(100),
  fee DECIMAL(10,2),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 19. Rwanda Locations
CREATE TABLE rwanda_locations (
  id INT PRIMARY KEY,
  type VARCHAR(20) NOT NULL,
  parent_id INT,
  name VARCHAR(100) NOT NULL,
  delivery_fee DECIMAL(10,2)
);

-- 20. Activity Logs
CREATE TABLE activity_logs (
  id SERIAL PRIMARY KEY,
  actor_id INT,
  actor_name VARCHAR(150),
  actor_role VARCHAR(50) NOT NULL DEFAULT 'guest',
  action_type VARCHAR(80) NOT NULL,
  entity_type VARCHAR(50),
  entity_id INT,
  entity_ref VARCHAR(120),
  description TEXT NOT NULL,
  metadata TEXT,
  ip_address VARCHAR(45),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 21. Trash
CREATE TABLE trash (
  id SERIAL PRIMARY KEY,
  item_type VARCHAR(50) NOT NULL,
  item_id INT NOT NULL,
  item_identifier VARCHAR(100),
  item_title VARCHAR(255),
  item_summary TEXT,
  payload TEXT,
  deleted_by INT,
  deleted_by_name VARCHAR(150),
  deleted_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Performance Indexes
CREATE INDEX idx_activity_logs_created ON activity_logs(created_at DESC);
CREATE INDEX idx_activity_logs_actor ON activity_logs(actor_id);
CREATE INDEX idx_trash_type ON trash(item_type);
CREATE INDEX idx_products_category ON products(category_id);
CREATE INDEX idx_orders_user ON orders(user_id);
CREATE INDEX idx_orders_status ON orders(status);
CREATE INDEX idx_orders_order_number ON orders(order_number);
CREATE INDEX idx_order_items_order ON order_items(order_id);
CREATE INDEX idx_order_items_product ON order_items(product_id);
CREATE INDEX idx_rwanda_locations_parent ON rwanda_locations(parent_id);
CREATE INDEX idx_rwanda_locations_type ON rwanda_locations(type);
CREATE INDEX idx_kigali_streets_code ON kigali_streets(code);
`;

function parseInsertValues(insertSql, tableName) {
  const valuesIdx = insertSql.indexOf('VALUES');
  if (valuesIdx === -1) return insertSql;
  const prefix = insertSql.substring(0, valuesIdx + 6);
  const valuesPart = insertSql.substring(valuesIdx + 6).trim().replace(/;$/, '');

  const cols = tableColumns[tableName] || [];
  const boolCols = booleanColumns[tableName] || [];
  const boolIndices = new Set();
  boolCols.forEach(bc => {
    const idx = cols.indexOf(bc);
    if (idx !== -1) boolIndices.add(idx);
  });

  let result = [];
  let inString = false;
  let escapeNext = false;
  let currentTuple = '';
  let inTuple = false;

  for (let i = 0; i < valuesPart.length; i++) {
    const ch = valuesPart[i];

    if (inString) {
      if (escapeNext) {
        if (ch === "'") {
          currentTuple += "''";
        } else if (ch === '"') {
          currentTuple += '"';
        } else if (ch === '\\') {
          currentTuple += '\\';
        } else {
          currentTuple += ch;
        }
        escapeNext = false;
      } else if (ch === '\\') {
        escapeNext = true;
      } else if (ch === "'") {
        inString = false;
        currentTuple += ch;
      } else {
        currentTuple += ch;
      }
      continue;
    }

    if (ch === "'") {
      inString = true;
      currentTuple += ch;
      continue;
    }

    if (ch === '(' && !inTuple) {
      inTuple = true;
      currentTuple = '(';
      continue;
    }

    if (ch === ')' && inTuple) {
      inTuple = false;
      currentTuple += ')';
      
      if (boolIndices.size > 0) {
        currentTuple = transformTupleBooleans(currentTuple, boolIndices);
      }

      result.push(currentTuple);
      currentTuple = '';
      continue;
    }

    if (inTuple) {
      currentTuple += ch;
    }
  }

  const cleanPrefix = prefix.replace(/`([^`]+)`/g, '$1');
  return cleanPrefix + '\n' + result.join(',\n') + ';';
}

function transformTupleBooleans(tupleStr, boolIndices) {
  const inner = tupleStr.substring(1, tupleStr.length - 1);
  const items = [];
  let curr = '';
  let inStr = false;

  for (let i = 0; i < inner.length; i++) {
    const c = inner[i];
    if (c === "'") {
      if (inStr && inner[i + 1] === "'") {
        curr += "''";
        i++;
        continue;
      }
      inStr = !inStr;
      curr += c;
      continue;
    }
    if (c === ',' && !inStr) {
      items.push(curr.trim());
      curr = '';
      continue;
    }
    curr += c;
  }
  if (curr.length > 0) items.push(curr.trim());

  for (const idx of boolIndices) {
    if (idx < items.length) {
      const val = items[idx];
      if (val === '1' || val === "'1'") {
        items[idx] = 'TRUE';
      } else if (val === '0' || val === "'0'") {
        items[idx] = 'FALSE';
      }
    }
  }

  return '(' + items.join(', ') + ')';
}

console.log('Extracting INSERT statements...');
const lines = content.split('\n');
const tableInserts = {};

let currentInsert = '';
let currentInsertTable = '';

for (let i = 0; i < lines.length; i++) {
  const line = lines[i];
  if (line.startsWith('INSERT INTO `')) {
    if (currentInsert && currentInsertTable) {
      if (!tableInserts[currentInsertTable]) tableInserts[currentInsertTable] = [];
      tableInserts[currentInsertTable].push(parseInsertValues(currentInsert, currentInsertTable));
    }
    const match = line.match(/INSERT INTO `([^`]+)`/);
    currentInsertTable = match ? match[1] : '';
    currentInsert = line;
  } else if (currentInsert) {
    currentInsert += '\n' + line;
    if (line.trim().endsWith(';')) {
      if (!tableInserts[currentInsertTable]) tableInserts[currentInsertTable] = [];
      tableInserts[currentInsertTable].push(parseInsertValues(currentInsert, currentInsertTable));
      currentInsert = '';
      currentInsertTable = '';
    }
  }
}
if (currentInsert && currentInsertTable) {
  if (!tableInserts[currentInsertTable]) tableInserts[currentInsertTable] = [];
  tableInserts[currentInsertTable].push(parseInsertValues(currentInsert, currentInsertTable));
}

// Order of insertions by dependency
const insertionOrder = [
  'users',
  'categories',
  'delivery_methods',
  'coupons',
  'products',
  'product_categories',
  'product_images',
  'product_inventory',
  'orders',
  'order_items',
  'payments',
  'settings',
  'pages',
  'kigali_streets',
  'rwanda_locations',
  'admin_notifications',
  'user_notifications',
  'wishlist',
  'product_reviews',
  'support_tickets',
  'activity_logs',
  'trash'
];

let orderedInserts = [];
for (const tbl of insertionOrder) {
  if (tableInserts[tbl]) {
    orderedInserts.push(`-- Table data: ${tbl}\n` + tableInserts[tbl].join('\n\n'));
  }
}

const sequences = [
  'users',
  'categories',
  'delivery_methods',
  'coupons',
  'products',
  'product_images',
  'product_inventory',
  'orders',
  'order_items',
  'payments',
  'settings',
  'support_tickets',
  'wishlist',
  'admin_notifications',
  'user_notifications',
  'pages',
  'kigali_streets',
  'activity_logs',
  'trash'
];

let seqSql = '\n-- Reset Sequences for SERIAL columns to match imported IDs\n';
for (const tbl of sequences) {
  seqSql += `SELECT setval(pg_get_serial_sequence('${tbl}', 'id'), COALESCE((SELECT MAX(id) FROM ${tbl}), 1));\n`;
}

// Add foreign key constraints after data insertion
const fkConstraints = `
-- ========================================================
-- Foreign Key Constraints
-- ========================================================
ALTER TABLE categories ADD CONSTRAINT fk_categories_parent FOREIGN KEY (parent_id) REFERENCES categories(id) ON DELETE SET NULL;
ALTER TABLE products ADD CONSTRAINT fk_products_category FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL;
ALTER TABLE product_categories ADD CONSTRAINT fk_product_categories_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE;
ALTER TABLE product_categories ADD CONSTRAINT fk_product_categories_category FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE;
ALTER TABLE product_images ADD CONSTRAINT fk_images_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE;
ALTER TABLE product_inventory ADD CONSTRAINT fk_inventory_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE;
ALTER TABLE orders ADD CONSTRAINT fk_orders_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE orders ADD CONSTRAINT fk_orders_rider FOREIGN KEY (rider_id) REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE order_items ADD CONSTRAINT fk_items_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE;
ALTER TABLE payments ADD CONSTRAINT fk_payments_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE;
ALTER TABLE wishlist ADD CONSTRAINT fk_wishlist_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE wishlist ADD CONSTRAINT fk_wishlist_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE;
ALTER TABLE user_notifications ADD CONSTRAINT fk_notifications_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
`;

console.log('Writing output to postgres_setup.sql...');
const finalOutput = ddl + '\n-- Data Inserts\n' + orderedInserts.join('\n\n') + '\n' + seqSql + '\n' + fkConstraints;
fs.writeFileSync(outputFile, finalOutput, 'utf8');

console.log('Done! Generated postgres_setup.sql successfully.');
const stats = fs.statSync(outputFile);
console.log('Size:', (stats.size / 1024).toFixed(2), 'KB');
