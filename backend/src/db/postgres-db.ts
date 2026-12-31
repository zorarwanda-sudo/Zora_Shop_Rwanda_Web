import type { PoolClient } from 'pg';
import { query, getClient } from './postgres';
import { hashPassword } from '../utils/auth';
import { deleteUnreferencedUploads, extractImagesFromObject } from '../utils/uploads';
import {
  Product,
  Category,
  Order,
  OrderItem,
  Coupon,
  DeliveryMethod,
  User,
  Rider,
  StoreSettings,
  OrderStatus
} from '../types';

let expiredOrderSweepAt = 0;
let expiredOrderSweepPromise: Promise<number> | null = null;

function parseJsonField<T>(field: any, fallback: T): T {
  if (!field) return fallback;
  if (typeof field === 'object') return field;
  try {
    return JSON.parse(field);
  } catch {
    return fallback;
  }
}

function parseTags(tagField: any): string[] {
  if (!tagField) return [];
  if (Array.isArray(tagField)) return tagField;
  if (typeof tagField === 'string') {
    try {
      const parsed = JSON.parse(tagField);
      if (Array.isArray(parsed)) {
        return parsed.map((item: any) => (typeof item === 'object' && item.value ? item.value : String(item)));
      }
    } catch {
      return tagField.split(',').map(s => s.trim()).filter(Boolean);
    }
  }
  return [];
}

/* ==================== PRODUCTS ==================== */
export async function pgGetProducts(options?: {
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
  const conditions: string[] = [];
  const params: any[] = [];
  let paramIdx = 1;

  if (options?.categoryId) {
    conditions.push(`(
      p.category_id = $${paramIdx}
      OR EXISTS (SELECT 1 FROM categories cat_sub WHERE cat_sub.id = p.category_id AND cat_sub.parent_id = $${paramIdx})
      OR EXISTS (
        SELECT 1 FROM product_categories pc_f
        JOIN categories pc_c ON pc_f.category_id = pc_c.id
        WHERE pc_f.product_id = p.id AND (pc_c.id = $${paramIdx} OR pc_c.parent_id = $${paramIdx})
      )
    )`);
    params.push(options.categoryId);
    paramIdx++;
  }

  if (options?.categoryIds?.length) {
    conditions.push(`(p.category_id = ANY($${paramIdx}) OR EXISTS (SELECT 1 FROM product_categories pc WHERE pc.product_id = p.id AND pc.category_id = ANY($${paramIdx})))`);
    params.push(options.categoryIds);
    paramIdx++;
  }

  if (options?.search) {
    const cleanSearch = options.search.trim();
    const tokens = cleanSearch.split(/\s+/).filter(Boolean).slice(0, 8);
    for (const token of tokens) {
      conditions.push(`(
        p.name ILIKE $${paramIdx}
        OR COALESCE(p.description, '') ILIKE $${paramIdx}
        OR COALESCE(p.brand, '') ILIKE $${paramIdx}
        OR COALESCE(p.sku, '') ILIKE $${paramIdx}
        OR COALESCE(p.tags, '') ILIKE $${paramIdx}
        OR EXISTS (
          SELECT 1 FROM categories c_m
          LEFT JOIN categories pc_m ON c_m.parent_id = pc_m.id
          WHERE c_m.id = p.category_id AND (
            c_m.name ILIKE $${paramIdx}
            OR COALESCE(c_m.name_en, '') ILIKE $${paramIdx}
            OR COALESCE(c_m.name_rw, '') ILIKE $${paramIdx}
            OR COALESCE(pc_m.name, '') ILIKE $${paramIdx}
            OR COALESCE(pc_m.name_en, '') ILIKE $${paramIdx}
            OR COALESCE(pc_m.name_rw, '') ILIKE $${paramIdx}
          )
        )
      )`);
      params.push(`%${token}%`);
      paramIdx++;
    }
  }

  if (options?.addedBy && Number.isSafeInteger(options.addedBy) && options.addedBy > 0) {
    conditions.push(`p.created_by = $${paramIdx++}`);
    params.push(options.addedBy);
  }

  if (options?.isFeatured !== undefined) {
    conditions.push(`p.is_featured = $${paramIdx++}`);
    params.push(options.isFeatured);
  }

  if (options?.isNew !== undefined) {
    conditions.push(`p.is_new = $${paramIdx++}`);
    params.push(options.isNew);
  }

  if (options?.status !== 'all') {
    conditions.push(`p.status = $${paramIdx++}`);
    params.push(options?.status ?? 'active');
  }

  if (options?.availableOnly) {
    conditions.push(`(
      COALESCE(p.stock, 0) > 0
      OR EXISTS (SELECT 1 FROM product_images pi WHERE pi.product_id = p.id AND COALESCE(pi.stock, 0) > 0)
      OR EXISTS (SELECT 1 FROM product_inventory inv WHERE inv.product_id = p.id AND COALESCE(inv.stock, 0) > 0)
    )`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  let orderBy = 'p.created_at DESC, p.id DESC';
  if (options?.sort === 'price_asc') {
    orderBy = 'COALESCE(p.discount_price, p.price) ASC';
  } else if (options?.sort === 'price_desc') {
    orderBy = 'COALESCE(p.discount_price, p.price) DESC';
  } else if (options?.sort === 'newest') {
    orderBy = 'p.created_at DESC, p.id DESC';
  } else if (options?.sort === 'id_asc') {
    orderBy = 'p.id ASC';
  } else if (options?.sort === 'admin_default') {
    orderBy = `CASE WHEN p.status = 'active' THEN 0 ELSE 1 END, p.id DESC`;
  }

  const countSql = `SELECT COUNT(*) as count FROM products p ${whereClause}`;
  const countRes = await query(countSql, params);
  const total = parseInt(countRes.rows[0]?.count || '0', 10);

  let pagination = '';
  if (options?.limit) {
    pagination += ` LIMIT $${paramIdx++}`;
    params.push(options.limit);
  }
  if (options?.offset) {
    pagination += ` OFFSET $${paramIdx++}`;
    params.push(options.offset);
  }

  const dataSql = `
    SELECT 
      p.id,
      p.category_id,
      c.name AS cat_name,
      c.name_en AS cat_name_en,
      c.name_rw AS cat_name_rw,
      parent_c.name AS parent_cat_name,
      parent_c.name_en AS parent_cat_name_en,
      parent_c.name_rw AS parent_cat_name_rw,
      TRIM(CONCAT(COALESCE(creator.first_name, ''), ' ', COALESCE(creator.last_name, ''))) AS creator_name,
      (SELECT COALESCE(SUM(COALESCE(pi.stock, 0)), 0)::int FROM product_images pi WHERE pi.product_id = p.id AND COALESCE(pi.is_gallery, FALSE) = FALSE) AS var_stock,
      (SELECT COALESCE(SUM(oi.quantity), 0)::int FROM order_items oi JOIN orders o ON oi.order_id = o.id WHERE oi.product_id = p.id AND LOWER(o.status) = 'delivered') AS delivered_qty,
      p.name,
      COALESCE(p.brand, '') AS brand,
      COALESCE(p.sku, '') AS sku,
      COALESCE(p.short_description, '') AS short_description,
      p.description,
      p.price::float,
      p.cost_price::float,
      p.discount_price::float,
      p.discount_expiry,
      p.image,
      p.stock,
      p.base_stock,
      p.rating::float,
      p.is_featured,
      p.is_new,
      p.status,
      p.created_by,
      p.tags,
      p.sizes,
      p.colors,
      p.created_at,
      (SELECT COUNT(*) FROM product_reviews pr WHERE pr.product_id = p.id)::int AS review_count
    FROM products p
    LEFT JOIN categories c ON p.category_id = c.id
    LEFT JOIN categories parent_c ON c.parent_id = parent_c.id
    LEFT JOIN users creator ON p.created_by = creator.id
    ${whereClause}
    ORDER BY ${orderBy}
    ${pagination}
  `;

  const dataRes = await query(dataSql, params);

  const products: Product[] = dataRes.rows.map(row => ({
    id: row.id,
    category_id: row.category_id,
    cat_name: row.cat_name || 'Uncategorized',
    cat_name_en: row.cat_name_en || row.cat_name || null,
    cat_name_rw: row.cat_name_rw || row.cat_name || null,
    parent_cat_name: row.parent_cat_name || null,
    parent_cat_name_en: row.parent_cat_name_en || row.parent_cat_name || null,
    parent_cat_name_rw: row.parent_cat_name_rw || row.parent_cat_name || null,
    name: row.name,
    brand: row.brand || '',
    sku: row.sku || '',
    short_description: row.short_description || '',
    description: row.description || '',
    price: row.price,
    cost_price: row.cost_price ?? null,
    discount_price: row.discount_price,
    discount_expiry: row.discount_expiry ? new Date(row.discount_expiry).toISOString() : null,
    image: row.image || 'default_product.jpg',
    gallery_images: [row.image || 'default_product.jpg'],
    stock: row.stock || 0,
    base_stock: row.base_stock ?? null,
    var_stock: Number(row.var_stock || 0),
    delivered_qty: Number(row.delivered_qty || 0),
    rating: row.rating || 5.0,
    review_count: row.review_count || 0,
    is_featured: !!row.is_featured,
    is_new: !!row.is_new,
    status: row.status === 'draft' ? 'draft' : 'active',
    created_by: row.created_by ?? null,
    creator_name: row.creator_name || null,
    tags: parseTags(row.tags),
    sizes: parseJsonField<string[]>(row.sizes, []),
    colors: parseJsonField<any[]>(row.colors, []),
    created_at: new Date(row.created_at).toISOString()
  }));

  return { products, total };
}

export async function pgGetProductById(id: number): Promise<Product | null> {
  const sql = `
    SELECT 
      p.id,
      p.category_id,
      c.name AS cat_name,
      p.name,
      COALESCE(p.brand, '') AS brand,
      COALESCE(p.sku, '') AS sku,
      COALESCE(p.short_description, '') AS short_description,
      p.description,
      p.price::float,
      p.cost_price::float,
      p.discount_price::float,
      p.discount_expiry,
      p.image,
      p.stock,
      p.base_stock,
      p.rating::float,
      p.is_featured,
      p.is_new,
      p.status,
      p.created_by,
      p.tags,
      p.sizes,
      p.colors,
      p.created_at,
      (SELECT COUNT(*) FROM product_reviews pr WHERE pr.product_id = p.id)::int AS review_count
    FROM products p
    LEFT JOIN categories c ON p.category_id = c.id
    WHERE p.id = $1
  `;
  const res = await query(sql, [id]);
  if (res.rows.length === 0) return null;

  const row = res.rows[0];

  const [imgRes, catRes] = await Promise.all([
    query(
      'SELECT id, product_id, variant_name, color_name, sizes, image_path, price::float, stock, is_gallery FROM product_images WHERE product_id = $1 ORDER BY id ASC',
      [id]
    ),
    query(
      'SELECT category_id FROM product_categories WHERE product_id = $1',
      [id]
    )
  ]);

  const gallery = imgRes.rows.map(r => r.image_path).filter(Boolean);
  if (gallery.length === 0 && row.image) {
    gallery.push(row.image);
  }
  const categoryIds = catRes.rows.map(r => Number(r.category_id));
  if (row.category_id && !categoryIds.includes(Number(row.category_id))) {
    categoryIds.unshift(Number(row.category_id));
  }

  return {
    id: row.id,
    category_id: row.category_id,
    category_ids: categoryIds,
    cat_name: row.cat_name || 'Uncategorized',
    cat_name_en: row.cat_name_en || row.cat_name || 'Uncategorized',
    cat_name_rw: row.cat_name_rw || row.cat_name || 'Uncategorized',
    name: row.name,
    brand: row.brand || '',
    sku: row.sku || '',
    short_description: row.short_description || '',
    description: row.description || '',
    price: row.price,
    cost_price: row.cost_price ?? null,
    discount_price: row.discount_price,
    discount_expiry: row.discount_expiry ? new Date(row.discount_expiry).toISOString() : null,
    image: row.image || 'default_product.jpg',
    gallery_images: gallery,
    stock: row.stock || 0,
    base_stock: row.base_stock ?? null,
    var_stock: Number(row.var_stock || 0),
    delivered_qty: Number(row.delivered_qty || 0),
    rating: row.rating || 5.0,
    review_count: row.review_count || 0,
    is_featured: !!row.is_featured,
    is_new: !!row.is_new,
    status: row.status === 'draft' ? 'draft' : 'active',
    created_by: row.created_by ?? null,
    creator_name: row.creator_name || null,
    tags: parseTags(row.tags),
    sizes: parseJsonField<string[]>(row.sizes, []),
    colors: imgRes.rows.filter(r => !r.is_gallery && r.color_name !== 'Gallery').length > 0
      ? imgRes.rows
          .filter(r => !r.is_gallery && r.color_name !== 'Gallery')
          .map(r => ({
            id: r.id,
            product_id: r.product_id,
            variant_name: r.variant_name || null,
            color_name: r.color_name,
            image_path: r.image_path,
            sizes: r.sizes ? String(r.sizes).split(',').map((s: string) => s.trim()).filter(Boolean) : [],
            price: r.price ?? null,
            stock: r.stock ?? null,
            is_gallery: !!r.is_gallery,
          }))
      : parseJsonField<any[]>(row.colors, []),
    created_at: new Date(row.created_at).toISOString()
  };
}

export async function pgSaveProduct(product: Partial<Product> & { name: string; price: number }): Promise<Product> {
  if (product.id) {
    const prevRes = await query('SELECT image FROM products WHERE id = $1', [product.id]);
    const oldImage = prevRes.rows[0]?.image as string | null | undefined;
    const sql = `
      UPDATE products SET
        category_id = $1,
        name = $2,
        brand = COALESCE($3, brand),
        sku = COALESCE($4, sku),
        short_description = COALESCE($5, short_description),
        description = $6,
        price = $7,
        cost_price = $8,
        discount_price = $9,
        discount_expiry = $10,
        image = COALESCE($11, image),
        stock = $12,
        base_stock = COALESCE($13, base_stock),
        is_featured = $14,
        is_new = $15,
        tags = $16,
        sizes = $17,
        colors = $18,
        status = COALESCE($19, status)
      WHERE id = $20
      RETURNING *
    `;
    const effectiveStock = Number(product.stock ?? 0);
    const effectiveStatus = effectiveStock <= 0 ? 'draft' : (product.status ?? null);
    const res = await query(sql, [
      product.category_id ?? null,
      product.name,
      product.brand ?? null,
      product.sku ?? null,
      product.short_description ?? null,
      product.description ?? '',
      product.price,
      product.cost_price !== undefined ? (product.cost_price === null || (product.cost_price as any) === '' ? null : Number(product.cost_price)) : null,
      product.discount_price !== undefined && product.discount_price !== null && (product.discount_price as any) !== '' ? Number(product.discount_price) : null,
      product.discount_expiry && !Number.isNaN(new Date(product.discount_expiry).getTime()) ? new Date(product.discount_expiry) : null,
      product.image ?? null,
      effectiveStock,
      product.base_stock !== undefined ? (product.base_stock === null ? null : Number(product.base_stock)) : null,
      !!product.is_featured,
      product.is_new ?? false,
      JSON.stringify(product.tags ?? []),
      JSON.stringify(product.sizes ?? []),
      JSON.stringify(product.colors ?? []),
      effectiveStatus,
      product.id
    ]);

    if (Array.isArray(product.category_ids)) {
      await query('DELETE FROM product_categories WHERE product_id = $1', [product.id]);
      for (const cid of product.category_ids) {
        if (Number.isInteger(Number(cid)) && Number(cid) > 0) {
          await query(
            'INSERT INTO product_categories (product_id, category_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
            [product.id, Number(cid)]
          );
        }
      }
    }

    if (oldImage && product.image && oldImage !== product.image) {
      void deleteUnreferencedUploads([oldImage]).catch(err =>
        console.error('Old product image cleanup failed:', err)
      );
    }

    return (await pgGetProductById(res.rows[0].id))!;
  }

  const sql = `
    INSERT INTO products (
      category_id, name, brand, sku, short_description, description, price, cost_price, discount_price, discount_expiry,
      image, stock, base_stock, rating, is_featured, is_new, tags, sizes, colors, status, created_by
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21)
    RETURNING id
  `;
  const newEffectiveStock = Number(product.stock ?? 0);
  const newEffectiveStatus = newEffectiveStock <= 0 ? 'draft' : (product.status ?? 'active');
  const res = await query(sql, [
    product.category_id ?? null,
    product.name,
    product.brand ?? '',
    product.sku ?? '',
    product.short_description ?? '',
    product.description ?? '',
    product.price,
    product.cost_price !== undefined && product.cost_price !== null && (product.cost_price as any) !== '' ? Number(product.cost_price) : null,
    product.discount_price !== undefined && product.discount_price !== null && (product.discount_price as any) !== '' ? Number(product.discount_price) : null,
    product.discount_expiry && !Number.isNaN(new Date(product.discount_expiry).getTime()) ? new Date(product.discount_expiry) : null,
    product.image ?? 'default_product.jpg',
    newEffectiveStock,
    product.base_stock !== undefined && product.base_stock !== null ? Number(product.base_stock) : newEffectiveStock,
    5.0,
    !!product.is_featured,
    product.is_new ?? true,
    JSON.stringify(product.tags ?? []),
    JSON.stringify(product.sizes ?? []),
    JSON.stringify(product.colors ?? []),
    newEffectiveStatus,
    product.created_by ?? null
  ]);

  const newId = res.rows[0].id;

  const catIds = Array.isArray(product.category_ids) && product.category_ids.length > 0
    ? product.category_ids
    : (product.category_id ? [product.category_id] : []);
  for (const cid of catIds) {
    if (Number.isInteger(Number(cid)) && Number(cid) > 0) {
      await query(
        'INSERT INTO product_categories (product_id, category_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
        [newId, Number(cid)]
      );
    }
  }

  // Insert gallery images into product_images
  if (product.gallery_images && Array.isArray(product.gallery_images)) {
    for (const gImg of product.gallery_images) {
      if (gImg && gImg !== product.image) {
        await query(
          `INSERT INTO product_images (product_id, color_name, image_path, is_gallery, created_at)
           VALUES ($1, 'Gallery', $2, TRUE, NOW())`,
          [newId, gImg]
        );
      }
    }
  }

  // Insert color variants into product_images (one row per color + size row with stock & price)
  if (product.colors && Array.isArray(product.colors)) {
    for (const col of product.colors) {
      if (col && col.color_name) {
        const colImg = col.image_path || product.image || 'default_product.jpg';
        const colSizesStr = Array.isArray(col.sizes) ? col.sizes.join(', ') : (col.sizes || '');
        await query(
          `INSERT INTO product_images (product_id, color_name, image_path, sizes, price, stock, is_gallery, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, FALSE, NOW())`,
          [newId, col.color_name, colImg, colSizesStr, col.price ?? null, col.stock ?? null]
        );
      }
    }
  }

  // Insert variant inventory into product_inventory
  if ((product as any).inventory && Array.isArray((product as any).inventory)) {
    for (const inv of (product as any).inventory) {
      await query(
        `INSERT INTO product_inventory (product_id, color_name, size_name, price, stock, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, NOW(), NOW())`,
        [newId, inv.color_name || 'Standard', inv.size_name || 'Default', inv.price ?? null, inv.stock || 0]
      );
    }
  }

  return (await pgGetProductById(newId))!;
}

export async function pgDeleteProduct(id: number): Promise<boolean> {
  await query('DELETE FROM product_images WHERE product_id = $1', [id]);
  await query('DELETE FROM product_inventory WHERE product_id = $1', [id]);
  const res = await query('DELETE FROM products WHERE id = $1', [id]);
  return (res.rowCount ?? 0) > 0;
}

export async function pgGetProductColors(productId: number) {
  const res = await query(
    'SELECT id, product_id, variant_name, color_name, image_path, sizes, price::float, stock, is_gallery, created_at FROM product_images WHERE product_id = $1 ORDER BY is_gallery ASC, id DESC',
    [productId]
  );
  return res.rows;
}

export async function pgAddProductColor(
  productId: number,
  colorName: string,
  imagePath: string,
  price?: number,
  extra?: { variant_name?: string; sizes?: string; stock?: number | null; is_gallery?: boolean }
) {
  const res = await query(
    `INSERT INTO product_images (product_id, variant_name, color_name, image_path, sizes, price, stock, is_gallery, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW()) RETURNING *`,
    [
      productId,
      extra?.variant_name ?? null,
      colorName,
      imagePath,
      extra?.sizes ?? null,
      price ?? null,
      extra?.stock ?? null,
      !!extra?.is_gallery,
    ]
  );
  return res.rows[0];
}

export async function pgUpdateProductColor(
  imageId: number,
  updates: { variant_name?: string | null; color_name?: string; sizes?: string | null; price?: number | null; stock?: number | null; image_path?: string }
) {
  const prevRes = await query('SELECT image_path FROM product_images WHERE id = $1', [imageId]);
  const oldImagePath = prevRes.rows[0]?.image_path as string | null | undefined;
  const res = await query(
    `UPDATE product_images SET
      variant_name = COALESCE($1, variant_name),
      color_name = COALESCE($2, color_name),
      sizes = COALESCE($3, sizes),
      price = COALESCE($4, price),
      stock = COALESCE($5, stock),
      image_path = COALESCE($6, image_path)
     WHERE id = $7
     RETURNING *`,
    [
      updates.variant_name ?? null,
      updates.color_name ?? null,
      updates.sizes ?? null,
      updates.price ?? null,
      updates.stock ?? null,
      updates.image_path ?? null,
      imageId,
    ]
  );
  if (res.rows[0] && oldImagePath && updates.image_path && oldImagePath !== updates.image_path) {
    void deleteUnreferencedUploads([oldImagePath]).catch(err =>
      console.error('Old variant image cleanup failed:', err)
    );
  }
  return res.rows[0] || null;
}

export async function pgSyncOutOfStockProductStatuses(): Promise<number> {
  const res = await query(`
    UPDATE products p
    SET status = 'draft'
    WHERE p.status = 'active'
      AND COALESCE(p.stock, 0) <= 0
      AND NOT EXISTS (
        SELECT 1 FROM product_images pi
        WHERE pi.product_id = p.id
          AND COALESCE(pi.is_gallery, FALSE) = FALSE
          AND COALESCE(pi.stock, 0) > 0
      )
      AND NOT EXISTS (
        SELECT 1 FROM product_inventory inv
        WHERE inv.product_id = p.id
          AND COALESCE(inv.stock, 0) > 0
      )
  `);
  return res.rowCount ?? 0;
}

export async function pgSetPrimaryProductImage(productId: number, imagePath: string) {
  const prevRes = await query('SELECT image FROM products WHERE id = $1', [productId]);
  const oldImage = prevRes.rows[0]?.image as string | null | undefined;
  const res = await query(
    'UPDATE products SET image = $1 WHERE id = $2 RETURNING id, image',
    [imagePath, productId]
  );
  if (res.rows[0] && oldImage && oldImage !== imagePath) {
    void deleteUnreferencedUploads([oldImage]).catch(err =>
      console.error('Old primary product image cleanup failed:', err)
    );
  }
  return res.rows[0] || null;
}

export interface SyncVariationRow {
  id?: number;
  size?: string;
  stock?: number | string | null;
  price?: number | string | null;
}

export interface SyncVariationGroup {
  color: string;
  main_image?: string;
  extra_images?: string[];
  rows: SyncVariationRow[];
}

export async function pgSyncProductVariations(
  productId: number,
  groups: SyncVariationGroup[],
  deletedIds: number[] = []
) {
  const oldImagePaths: string[] = [];
  const validDeleted = deletedIds.map(Number).filter(n => Number.isSafeInteger(n) && n > 0);
  if (validDeleted.length > 0) {
    const oldDelRes = await query(
      'SELECT image_path FROM product_images WHERE product_id = $1 AND id = ANY($2::int[])',
      [productId, validDeleted]
    );
    oldDelRes.rows.forEach((r: any) => { if (r.image_path) oldImagePaths.push(r.image_path); });
    await query('DELETE FROM product_images WHERE product_id = $1 AND id = ANY($2::int[])', [productId, validDeleted]);
  }

  for (const g of groups) {
    const colorName = String(g.color || '').trim();
    if (!colorName) continue;
    const mainImage = String(g.main_image || 'default_product.jpg').trim() || 'default_product.jpg';
    const rows = Array.isArray(g.rows) && g.rows.length > 0 ? g.rows : [{ size: '', stock: 0, price: null }];

    for (const r of rows) {
      const sizeStr = String(r.size || '').trim();
      const stockNum = Math.max(0, Math.floor(Number(r.stock) || 0));
      const priceNum =
        r.price !== undefined && r.price !== null && String(r.price).trim() !== ''
          ? Number(r.price)
          : null;
      const rowId = Number(r.id || 0);

      if (Number.isSafeInteger(rowId) && rowId > 0) {
        const prevRow = await query(
          'SELECT image_path FROM product_images WHERE id = $1 AND product_id = $2',
          [rowId, productId]
        );
        if (prevRow.rows[0]?.image_path && prevRow.rows[0].image_path !== mainImage) {
          oldImagePaths.push(prevRow.rows[0].image_path);
        }
        await query(
          `UPDATE product_images
           SET color_name = $1, sizes = $2, stock = $3, price = $4, image_path = $5, is_gallery = FALSE
           WHERE id = $6 AND product_id = $7`,
          [colorName, sizeStr, stockNum, priceNum, mainImage, rowId, productId]
        );
      } else {
        await query(
          `INSERT INTO product_images (product_id, color_name, image_path, sizes, price, stock, is_gallery, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, FALSE, NOW())`,
          [productId, colorName, mainImage, sizeStr, priceNum, stockNum]
        );
      }
    }

    if (Array.isArray(g.extra_images)) {
      for (const extraImg of g.extra_images) {
        const cleanExtra = String(extraImg || '').trim();
        if (!cleanExtra) continue;
        await query(
          `INSERT INTO product_images (product_id, color_name, image_path, is_gallery, created_at)
           VALUES ($1, $2, $3, TRUE, NOW())`,
          [productId, colorName, cleanExtra]
        );
      }
    }
  }

  if (oldImagePaths.length > 0) {
    void deleteUnreferencedUploads(oldImagePaths).catch(err =>
      console.error('Old variation image cleanup failed:', err)
    );
  }
}

export async function pgSearchSuggestions(q: string, includeDrafts = false) {
  const clean = q.trim();
  if (!clean) return [];
  const tokens = clean.split(/\s+/).filter(Boolean).slice(0, 8);
  const statusFilter = includeDrafts ? '' : "AND p.status = 'active'";
  const whereClauses: string[] = [];
  const params: any[] = [];
  let paramIdx = 1;

  for (const token of tokens) {
    whereClauses.push(`(
      p.name ILIKE $${paramIdx}
      OR COALESCE(p.brand, '') ILIKE $${paramIdx}
      OR COALESCE(p.sku, '') ILIKE $${paramIdx}
      OR COALESCE(p.tags, '') ILIKE $${paramIdx}
      OR COALESCE(p.description, '') ILIKE $${paramIdx}
      OR EXISTS (
        SELECT 1 FROM categories c_s
        LEFT JOIN categories pc_s ON c_s.parent_id = pc_s.id
        WHERE c_s.id = p.category_id AND (
          c_s.name ILIKE $${paramIdx}
          OR COALESCE(c_s.name_en, '') ILIKE $${paramIdx}
          OR COALESCE(c_s.name_rw, '') ILIKE $${paramIdx}
          OR COALESCE(pc_s.name, '') ILIKE $${paramIdx}
          OR COALESCE(pc_s.name_en, '') ILIKE $${paramIdx}
          OR COALESCE(pc_s.name_rw, '') ILIKE $${paramIdx}
        )
      )
    )`);
    params.push(`%${token}%`);
    paramIdx++;
  }

  const fullPatternIdx = paramIdx++;
  params.push(`%${clean}%`);
  const exactIdx = paramIdx++;
  params.push(clean);

  const res = await query(
    `SELECT p.id, p.name, p.brand, p.sku, p.tags, p.price::float, p.discount_price::float,
            p.discount_expiry, p.image, c.name AS cat_name, p.status,
            CASE
              WHEN LOWER(p.name) = LOWER($${exactIdx}) THEN 0
              WHEN p.name ILIKE $${fullPatternIdx} THEN 1
              WHEN COALESCE(p.tags, '') ILIKE $${fullPatternIdx} THEN 2
              WHEN COALESCE(p.brand, '') ILIKE $${fullPatternIdx} THEN 3
              ELSE 4
            END AS match_rank
     FROM products p
     LEFT JOIN categories c ON p.category_id = c.id
     WHERE (${whereClauses.join(' AND ')})
     ${statusFilter}
     ORDER BY match_rank ASC, p.is_featured DESC, p.created_at DESC
     LIMIT 10`,
    params
  );

  const lowerClean = clean.toLowerCase();
  return res.rows.map(row => {
    const parsedTags = parseTags(row.tags);
    const matchedTag = !String(row.name || '').toLowerCase().includes(lowerClean)
      ? parsedTags.find(tag =>
          tag.toLowerCase().includes(lowerClean) ||
          tokens.every(tk => tag.toLowerCase().includes(tk.toLowerCase()))
        ) || null
      : null;
    return {
      id: row.id,
      name: row.name,
      brand: row.brand,
      sku: row.sku,
      price: row.price,
      discount_price: row.discount_price,
      discount_expiry: row.discount_expiry ? new Date(row.discount_expiry).toISOString() : null,
      image: row.image,
      cat_name: row.cat_name,
      status: row.status,
      matched_tag: matchedTag,
    };
  });
}

export async function pgCheckDuplicateProduct(name: string, sku?: string, excludeId?: number) {
  const conditions: string[] = [];
  const params: any[] = [];
  let idx = 1;
  if (name.trim()) {
    conditions.push(`LOWER(TRIM(name)) = LOWER(TRIM($${idx++}))`);
    params.push(name.trim());
  }
  if (sku && sku.trim()) {
    conditions.push(`LOWER(TRIM(COALESCE(sku, ''))) = LOWER(TRIM($${idx++}))`);
    params.push(sku.trim());
  }
  if (conditions.length === 0) return { duplicate: false, matches: [] };
  let sql = `SELECT id, name, sku, image, status FROM products WHERE (${conditions.join(' OR ')})`;
  if (excludeId && excludeId > 0) {
    sql += ` AND id != $${idx++}`;
    params.push(excludeId);
  }
  sql += ' LIMIT 5';
  const res = await query(sql, params);
  return { duplicate: res.rows.length > 0, matches: res.rows };
}

export async function pgDeleteProductColor(imageId: number): Promise<boolean> {
  const prevRes = await query('SELECT image_path FROM product_images WHERE id = $1', [imageId]);
  const oldImagePath = prevRes.rows[0]?.image_path as string | null | undefined;
  const res = await query('DELETE FROM product_images WHERE id = $1', [imageId]);
  const deleted = (res.rowCount ?? 0) > 0;
  if (deleted && oldImagePath) {
    void deleteUnreferencedUploads([oldImagePath]).catch(err =>
      console.error('Deleted variant image cleanup failed:', err)
    );
  }
  return deleted;
}

/* ==================== CATEGORIES ==================== */
export async function pgGetCategories(): Promise<Category[]> {
  const res = await query(`
    SELECT c.id, c.parent_id, c.name, c.name_en, c.name_rw, c.icon,
           COALESCE(NULLIF(BTRIM(c.image), ''), own_product.image, NULLIF(BTRIM(parent.image), ''), parent_product.image) AS image
    FROM categories c
    LEFT JOIN categories parent ON parent.id = c.parent_id
    LEFT JOIN LATERAL (
      SELECT p.image
      FROM products p
      WHERE p.status = 'active'
        AND NULLIF(BTRIM(p.image), '') IS NOT NULL
        AND (
          p.category_id = c.id
          OR EXISTS (
            SELECT 1 FROM product_categories pc
            WHERE pc.product_id = p.id AND pc.category_id = c.id
          )
        )
      ORDER BY p.created_at DESC, p.id DESC
      LIMIT 1
    ) own_product ON true
    LEFT JOIN LATERAL (
      SELECT p.image
      FROM products p
      WHERE parent.id IS NOT NULL
        AND p.status = 'active'
        AND NULLIF(BTRIM(p.image), '') IS NOT NULL
        AND (
          p.category_id = parent.id
          OR EXISTS (
            SELECT 1 FROM product_categories pc
            WHERE pc.product_id = p.id AND pc.category_id = parent.id
          )
        )
      ORDER BY p.created_at DESC, p.id DESC
      LIMIT 1
    ) parent_product ON true
    ORDER BY c.name ASC
  `);
  return res.rows;
}

export async function pgSaveCategory(category: Partial<Category> & { name: string }): Promise<Category> {
  const cleanName = String(category.name || '').trim();
  const cleanNameEn = String(category.name_en ?? cleanName).trim() || cleanName;
  const cleanNameRw = String(category.name_rw ?? cleanName).trim() || cleanName;
  const parentId = category.parent_id !== undefined && category.parent_id !== null && Number(category.parent_id) > 0
    ? Number(category.parent_id)
    : null;

  if (!cleanName) {
    const err: any = new Error('Category name is required.');
    err.status = 400;
    throw err;
  }

  if (category.id && parentId && Number(category.id) === parentId) {
    const err: any = new Error('A category cannot be its own parent.');
    err.status = 400;
    throw err;
  }

  if (parentId) {
    const parentExists = await query('SELECT id FROM categories WHERE id = $1', [parentId]);
    if (!parentExists.rows[0]) {
      const err: any = new Error('Selected parent category does not exist.');
      err.status = 400;
      throw err;
    }
  }

  // Prevent duplicate category names under the same parent
  const dupRes = await query(
    `SELECT id FROM categories
     WHERE LOWER(TRIM(name)) = LOWER($1)
       AND COALESCE(parent_id, 0) = COALESCE($2::int, 0)
       AND ($3::int IS NULL OR id <> $3::int)
     LIMIT 1`,
    [cleanName, parentId, category.id ? Number(category.id) : null]
  );
  if (dupRes.rows[0]) {
    const err: any = new Error(`Category "${cleanName}" already exists here.`);
    err.status = 409;
    throw err;
  }

  if (category.id) {
    const prevRes = await query('SELECT image FROM categories WHERE id = $1', [category.id]);
    if (!prevRes.rows[0]) {
      const err: any = new Error('Category not found.');
      err.status = 404;
      throw err;
    }
    const oldImage = prevRes.rows[0]?.image as string | null | undefined;
    const sql = `
      UPDATE categories 
      SET name = $1, name_en = COALESCE($2, name_en), name_rw = COALESCE($3, name_rw),
          icon = COALESCE($4, icon), image = COALESCE($5, image), parent_id = $6
      WHERE id = $7
      RETURNING id, parent_id, name, name_en, name_rw, icon, image
    `;
    const res = await query(sql, [
      cleanName,
      category.name_en !== undefined ? cleanNameEn : null,
      category.name_rw !== undefined ? cleanNameRw : null,
      category.icon ?? null,
      category.image ?? null,
      parentId,
      category.id
    ]);
    if (oldImage && category.image && oldImage !== category.image) {
      void deleteUnreferencedUploads([oldImage]).catch(err =>
        console.error('Old category image cleanup failed:', err)
      );
    }
    return res.rows[0];
  }

  const sql = `
    INSERT INTO categories (name, name_en, name_rw, icon, image, parent_id)
    VALUES ($1, $2, $3, $4, $5, $6)
    RETURNING id, parent_id, name, name_en, name_rw, icon, image
  `;
  const res = await query(sql, [
    cleanName,
    cleanNameEn,
    cleanNameRw,
    category.icon ?? 'fas fa-box',
    category.image ?? null,
    parentId
  ]);
  return res.rows[0];
}

export async function pgDeleteCategory(id: number): Promise<boolean> {
  // Recursively collect the category and all of its descendant subcategories
  const treeRes = await query<{ id: number; image: string | null }>(
    `WITH RECURSIVE cat_tree AS (
       SELECT id, image FROM categories WHERE id = $1
       UNION ALL
       SELECT c.id, c.image FROM categories c
       INNER JOIN cat_tree ct ON c.parent_id = ct.id
     )
     SELECT id, image FROM cat_tree`,
    [id]
  );

  if (treeRes.rows.length === 0) return false;

  const allIds = treeRes.rows.map(r => Number(r.id)).filter(n => Number.isInteger(n) && n > 0);
  const oldImages = treeRes.rows
    .map(r => r.image)
    .filter((img): img is string => typeof img === 'string' && img.trim().length > 0);

  // Detach product links cleanly before deleting parent & subcategories
  await query('DELETE FROM product_categories WHERE category_id = ANY($1::int[])', [allIds]);
  await query('UPDATE products SET category_id = NULL WHERE category_id = ANY($1::int[])', [allIds]);

  const res = await query('DELETE FROM categories WHERE id = ANY($1::int[])', [allIds]);
  const deleted = (res.rowCount ?? 0) > 0;
  if (deleted && oldImages.length > 0) {
    void deleteUnreferencedUploads(oldImages).catch(err =>
      console.error('Deleted category image cleanup failed:', err)
    );
  }
  return deleted;
}

/* ==================== ORDERS ==================== */
let userHiddenOrdersSetup: Promise<void> | null = null;
function ensureUserHiddenOrdersTable(): Promise<void> {
  if (!userHiddenOrdersSetup) {
    userHiddenOrdersSetup = query(`
      CREATE TABLE IF NOT EXISTS user_hidden_orders (
        user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        order_id integer NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
        hidden_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (user_id, order_id)
      )
    `).then(() => undefined).catch(err => {
      userHiddenOrdersSetup = null;
      throw err;
    });
  }
  return userHiddenOrdersSetup;
}

let orderBreakdownColsSetup: Promise<void> | null = null;
function ensureOrderBreakdownColumns(): Promise<void> {
  if (!orderBreakdownColsSetup) {
    orderBreakdownColsSetup = (async () => {
      await query(`ALTER TABLE orders ADD COLUMN IF NOT EXISTS subtotal NUMERIC(12,2)`);
      await query(`ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_fee NUMERIC(12,2)`);
      await query(`ALTER TABLE orders ADD COLUMN IF NOT EXISTS discount_amount NUMERIC(12,2)`);
      await query(`ALTER TABLE orders ADD COLUMN IF NOT EXISTS coupon_code VARCHAR(80)`);
    })().catch(err => {
      orderBreakdownColsSetup = null;
      throw err;
    });
  }
  return orderBreakdownColsSetup;
}

function resolveOrderFinancials(row: any, itemsSubtotal: number) {
  const totalAmount = Number(row.total_amount || 0);
  const locFee = Number(row.resolved_location_fee || 0);
  const dmFee = Number(row.resolved_method_fee || 0);
  const computedShippingFee = Math.max(0, locFee + dmFee);

  const hasStoredDeliveryFee = row.delivery_fee !== null && row.delivery_fee !== undefined && Number.isFinite(Number(row.delivery_fee));
  const deliveryFee = hasStoredDeliveryFee
    ? Math.max(0, Number(row.delivery_fee))
    : computedShippingFee > 0
      ? computedShippingFee
      : totalAmount > itemsSubtotal
        ? totalAmount - itemsSubtotal
        : 0;

  const hasStoredDiscount = row.discount_amount !== null && row.discount_amount !== undefined && Number.isFinite(Number(row.discount_amount));
  const discountAmount = hasStoredDiscount
    ? Math.max(0, Number(row.discount_amount))
    : Math.max(0, Math.round(itemsSubtotal + deliveryFee - totalAmount));

  const hasStoredSubtotal = row.subtotal !== null && row.subtotal !== undefined && Number(row.subtotal) > 0;
  const subtotal = hasStoredSubtotal ? Number(row.subtotal) : itemsSubtotal;

  return {
    totalAmount,
    subtotal,
    deliveryFee,
    discountAmount,
    couponCode: row.coupon_code ? String(row.coupon_code) : undefined,
  };
}

export async function pgGetOrders(options?: {
  status?: string;
  isTrash?: boolean;
  includeDeleted?: boolean;
  userId?: number;
  riderId?: number;
  search?: string;
}): Promise<Order[]> {
  await Promise.all([pgProcessExpiredOrders(), ensureOrderBreakdownColumns()]);
  const conditions: string[] = [];
  const params: any[] = [];
  let paramIdx = 1;

  if (options?.includeDeleted) {
    // Keep both
  } else if (options?.isTrash) {
    conditions.push('o.deleted_at IS NOT NULL');
  } else {
    conditions.push('o.deleted_at IS NULL');
  }

  if (options?.status && options.status !== 'All') {
    conditions.push(`LOWER(o.status) = LOWER($${paramIdx++})`);
    params.push(options.status);
  }

  if (options?.userId) {
    await ensureUserHiddenOrdersTable();
    conditions.push(`o.user_id = $${paramIdx}`);
    conditions.push(`NOT EXISTS (SELECT 1 FROM user_hidden_orders uho WHERE uho.order_id = o.id AND uho.user_id = $${paramIdx})`);
    params.push(options.userId);
    paramIdx++;
  }

  if (options?.riderId) {
    conditions.push(`o.rider_id = $${paramIdx++}`);
    params.push(options.riderId);
  }

  if (options?.search) {
    conditions.push(`(
      o.order_number ILIKE $${paramIdx} OR 
      o.shipping_name ILIKE $${paramIdx} OR 
      o.shipping_phone ILIKE $${paramIdx}
    )`);
    params.push(`%${options.search}%`);
    paramIdx++;
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const sql = `
    SELECT 
      o.*,
      o.total_amount::float AS total_amount,
      o.subtotal::float AS subtotal,
      o.delivery_fee::float AS delivery_fee,
      o.discount_amount::float AS discount_amount,
      r.first_name || ' ' || r.last_name AS rider_name,
      r.phone AS rider_phone,
      lp.name AS province_name,
      ld.name AS district_name,
      ls.name AS sector_name,
      lc.name AS cell_name,
      lv.name AS village_name,
      dm.name AS delivery_method_name,
      COALESCE(NULLIF(lv.delivery_fee,0), NULLIF(lc.delivery_fee,0), NULLIF(ls.delivery_fee,0), NULLIF(ld.delivery_fee,0), NULLIF(lp.delivery_fee,0), 0)::float AS resolved_location_fee,
      COALESCE(dm.price, 0)::float AS resolved_method_fee,
      pay.status AS latest_payment_status
    FROM orders o
    LEFT JOIN users r ON o.rider_id = r.id
    LEFT JOIN rwanda_locations lp ON o.shipping_province = lp.id
    LEFT JOIN rwanda_locations ld ON o.shipping_district = ld.id
    LEFT JOIN rwanda_locations ls ON o.shipping_sector = ls.id
    LEFT JOIN rwanda_locations lc ON o.shipping_cell = lc.id
    LEFT JOIN rwanda_locations lv ON o.shipping_village = lv.id
    LEFT JOIN delivery_methods dm ON o.delivery_method_id = dm.id
    LEFT JOIN LATERAL (
      SELECT status FROM payments WHERE order_id = o.id ORDER BY id DESC LIMIT 1
    ) pay ON TRUE
    ${whereClause}
    ORDER BY o.created_at DESC
  `;

  const res = await query(sql, params);
  if (res.rows.length === 0) return [];

  const orderIds = res.rows.map(r => r.id);

  // Fetch items in bulk for these orders
  const itemsSql = `
    SELECT 
      oi.id,
      oi.order_id,
      oi.product_id,
      COALESCE(p.name, 'Product #' || oi.product_id) AS product_name,
      COALESCE(p.image, 'default_product.jpg') AS image,
      oi.size,
      oi.color,
      oi.quantity,
      oi.price::float AS price
    FROM order_items oi
    LEFT JOIN products p ON oi.product_id = p.id
    WHERE oi.order_id = ANY($1)
  `;
  const itemsRes = await query(itemsSql, [orderIds]);

  const itemsByOrder: Record<number, OrderItem[]> = {};
  itemsRes.rows.forEach(item => {
    if (!itemsByOrder[item.order_id]) itemsByOrder[item.order_id] = [];
    itemsByOrder[item.order_id].push({
      id: item.id,
      order_id: item.order_id,
      product_id: item.product_id,
      product_name: item.product_name,
      name: item.product_name,
      image: item.image,
      size: item.size,
      color: item.color,
      quantity: Number(item.quantity || 0),
      price: Number(item.price || 0)
    });
  });

  return res.rows.map(row => {
    const orderItems = itemsByOrder[row.id] || [];
    const itemsSubtotal = orderItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const fin = resolveOrderFinancials(row, itemsSubtotal);
    const fullLocationParts = [
      row.province_name,
      row.district_name,
      row.sector_name,
      row.cell_name,
      row.village_name,
    ].filter(Boolean);
    const formattedAddress = fullLocationParts.length > 0
      ? fullLocationParts.join(', ')
      : (row.shipping_address || '');

    return {
      id: row.id,
      order_number: row.order_number || `ORD-${row.id}`,
      user_id: row.user_id,
      customer_name: row.shipping_name || 'Customer',
      customer_email: row.guest_email || '',
      customer_phone: row.shipping_phone || '',
      total_amount: fin.totalAmount,
      subtotal: fin.subtotal,
      discount_amount: fin.discountAmount,
      coupon_code: fin.couponCode,
      shipping_address: formattedAddress,
      shipping_province: String(row.province_name || row.shipping_state || ''),
      shipping_district: String(row.district_name || row.shipping_city || ''),
      shipping_sector: String(row.sector_name || ''),
      shipping_cell: String(row.cell_name || ''),
      shipping_village: String(row.village_name || ''),
      shipping_gate: row.shipping_gate || '',
      shipping_method: row.delivery_method_name || row.shipping_method || 'Standard Delivery',
      shipping_fee: fin.deliveryFee,
      delivery_fee: fin.deliveryFee,
      payment_method: row.payment_method || 'Cash on Delivery',
      payment_status: (row.latest_payment_status ? String(row.latest_payment_status) : 'Pending') as Order['payment_status'],
      status: row.status as OrderStatus,
      rider_id: row.rider_id,
      rider_name: row.rider_name,
      rider_phone: row.rider_phone,
      order_notes: row.order_notes || '',
      delivery_proof: row.delivery_proof,
      cancel_reason: row.cancel_reason || null,
      cancelled_at: row.cancelled_at ? new Date(row.cancelled_at).toISOString() : null,
      cancelled_by: row.cancelled_by ?? null,
      cancelled_by_name: row.cancelled_by_name || null,
      cancelled_by_role: row.cancelled_by_role || null,
      deleted_at: row.deleted_at ? new Date(row.deleted_at).toISOString() : null,
      created_at: new Date(row.created_at).toISOString(),
      items: orderItems
    };
  });
}

export async function pgGetOrderByNumber(orderNumber: string): Promise<Order | null> {
  await Promise.all([pgProcessExpiredOrders(), ensureOrderBreakdownColumns()]);
  const clean = orderNumber.trim();
  const sql = `
    SELECT 
      o.*,
      o.total_amount::float AS total_amount,
      o.subtotal::float AS subtotal,
      o.delivery_fee::float AS delivery_fee,
      o.discount_amount::float AS discount_amount,
      r.first_name || ' ' || r.last_name AS rider_name,
      r.phone AS rider_phone,
      lp.name AS province_name,
      ld.name AS district_name,
      ls.name AS sector_name,
      lc.name AS cell_name,
      lv.name AS village_name,
      dm.name AS delivery_method_name,
      COALESCE(NULLIF(lv.delivery_fee,0), NULLIF(lc.delivery_fee,0), NULLIF(ls.delivery_fee,0), NULLIF(ld.delivery_fee,0), NULLIF(lp.delivery_fee,0), 0)::float AS resolved_location_fee,
      COALESCE(dm.price, 0)::float AS resolved_method_fee,
      pay.status AS latest_payment_status
    FROM orders o
    LEFT JOIN users r ON o.rider_id = r.id
    LEFT JOIN rwanda_locations lp ON o.shipping_province = lp.id
    LEFT JOIN rwanda_locations ld ON o.shipping_district = ld.id
    LEFT JOIN rwanda_locations ls ON o.shipping_sector = ls.id
    LEFT JOIN rwanda_locations lc ON o.shipping_cell = lc.id
    LEFT JOIN rwanda_locations lv ON o.shipping_village = lv.id
    LEFT JOIN delivery_methods dm ON o.delivery_method_id = dm.id
    LEFT JOIN LATERAL (
      SELECT status FROM payments WHERE order_id = o.id ORDER BY id DESC LIMIT 1
    ) pay ON TRUE
    WHERE UPPER(o.order_number) = UPPER($1) 
       OR UPPER(REPLACE(o.order_number, 'ORD-', '')) = UPPER($1)
       OR o.shipping_phone LIKE '%' || $1 || '%'
    LIMIT 1
  `;
  const res = await query(sql, [clean]);
  if (res.rows.length === 0) return null;

  const row = res.rows[0];
  const itemsRes = await query(`
    SELECT 
      oi.id,
      oi.order_id,
      oi.product_id,
      COALESCE(p.name, 'Product #' || oi.product_id) AS product_name,
      COALESCE(p.image, 'default_product.jpg') AS image,
      oi.size,
      oi.color,
      oi.quantity,
      oi.price::float AS price
    FROM order_items oi
    LEFT JOIN products p ON oi.product_id = p.id
    WHERE oi.order_id = $1
  `, [row.id]);

  const items = itemsRes.rows.map(item => ({
    id: item.id,
    order_id: item.order_id,
    product_id: item.product_id,
    product_name: item.product_name,
    name: item.product_name,
    image: item.image,
    size: item.size,
    color: item.color,
    quantity: Number(item.quantity || 0),
    price: Number(item.price || 0)
  }));

  const itemsSubtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const fin = resolveOrderFinancials(row, itemsSubtotal);

  const fullLocationParts = [
    row.province_name,
    row.district_name,
    row.sector_name,
    row.cell_name,
    row.village_name,
  ].filter(Boolean);
  const formattedAddress = fullLocationParts.length > 0
    ? fullLocationParts.join(', ')
    : (row.shipping_address || '');

  const normalizedPayStatus = row.latest_payment_status
    ? String(row.latest_payment_status)
    : 'Pending';

  return {
    id: row.id,
    order_number: row.order_number,
    user_id: row.user_id,
    customer_name: row.shipping_name || 'Customer',
    customer_email: row.guest_email || '',
    customer_phone: row.shipping_phone || '',
    total_amount: fin.totalAmount,
    subtotal: fin.subtotal,
    discount_amount: fin.discountAmount,
    coupon_code: fin.couponCode,
    shipping_address: formattedAddress,
    shipping_province: String(row.province_name || row.shipping_state || ''),
    shipping_district: String(row.district_name || row.shipping_city || ''),
    shipping_sector: String(row.sector_name || ''),
    shipping_cell: String(row.cell_name || ''),
    shipping_village: String(row.village_name || ''),
    shipping_gate: row.shipping_gate || '',
    shipping_method: row.delivery_method_name || row.shipping_method || 'Standard Delivery',
    shipping_fee: fin.deliveryFee,
    delivery_fee: fin.deliveryFee,
    payment_method: row.payment_method || 'Cash on Delivery',
    payment_status: normalizedPayStatus as Order['payment_status'],
    status: row.status as OrderStatus,
    rider_id: row.rider_id,
    rider_name: row.rider_name,
    rider_phone: row.rider_phone,
    order_notes: row.order_notes || '',
    delivery_proof: row.delivery_proof,
    cancel_reason: row.cancel_reason || null,
    cancelled_at: row.cancelled_at ? new Date(row.cancelled_at).toISOString() : null,
    cancelled_by: row.cancelled_by ?? null,
    cancelled_by_name: row.cancelled_by_name || null,
    cancelled_by_role: row.cancelled_by_role || null,
    deleted_at: row.deleted_at ? new Date(row.deleted_at).toISOString() : null,
    created_at: new Date(row.created_at).toISOString(),
    items
  };
}

export class OrderValidationError extends Error {
  constructor(message: string, readonly statusCode = 400) {
    super(message);
    this.name = 'OrderValidationError';
  }
}

type CheckoutLocationType = 'province' | 'district' | 'sector' | 'cell' | 'village';
type OrderCreationData = Omit<Order, 'id' | 'order_number' | 'created_at' | 'status'> & {
  location_ids?: Partial<Record<CheckoutLocationType, number>>;
};

export async function pgCreateOrder(data: OrderCreationData): Promise<Order> {
  const client = await getClient();
  try {
    await client.query('BEGIN');

    const locationTypes: CheckoutLocationType[] = ['province', 'district', 'sector', 'cell', 'village'];
    const locationIds = locationTypes.map(type => Number(data.location_ids?.[type]));
    if (locationIds.some(id => !Number.isSafeInteger(id) || id <= 0)) {
      throw new OrderValidationError('Please select your complete delivery location.');
    }

    const locationResult = await client.query(
      'SELECT id, type, parent_id, name, delivery_fee::float FROM rwanda_locations WHERE id = ANY($1::int[])',
      [locationIds]
    );
    const locationsById = new Map(locationResult.rows.map(location => [Number(location.id), location]));
    const locations = locationTypes.map((type, index) => locationsById.get(locationIds[index]));
    if (locations.some((location, index) =>
      !location
      || location.type !== locationTypes[index]
      || (index === 0 ? location.parent_id !== null : Number(location.parent_id) !== locationIds[index - 1])
    )) {
      throw new OrderValidationError('The selected delivery location is invalid.');
    }

    const locationFee = [...locations]
      .reverse()
      .find(location => Number(location?.delivery_fee) > 0)?.delivery_fee ?? 0;
    let deliveryMethodName = 'Fee Delivery';
    let deliveryMethodFee = 0;
    if (data.delivery_method_id) {
      const methodResult = await client.query(
        'SELECT name, price::float FROM delivery_methods WHERE id = $1 AND is_active = TRUE',
        [data.delivery_method_id]
      );
      if (!methodResult.rows[0]) {
        throw new OrderValidationError('The selected delivery method is no longer available.');
      }
      deliveryMethodName = methodResult.rows[0].name;
      deliveryMethodFee = Number(methodResult.rows[0].price) || 0;
    }

    const settingsResult = await client.query(
      `SELECT setting_key, setting_value FROM settings
       WHERE setting_key IN ('global_delivery_days', 'auto_cancel_unit')`
    );
    const settings = new Map<string, string>(
      settingsResult.rows.map(setting => [setting.setting_key, String(setting.setting_value || '')])
    );
    const cancelDelay = Number.parseInt(settings.get('global_delivery_days') || '0', 10);
    const cancelUnit = settings.get('auto_cancel_unit') || 'days';
    const unitMilliseconds = cancelUnit === 'minutes' ? 60_000 : cancelUnit === 'hours' ? 3_600_000 : 86_400_000;
    const deliveryDeadline = Number.isFinite(cancelDelay) && cancelDelay > 0
      ? new Date(Date.now() + cancelDelay * unitMilliseconds)
      : null;

    const calculatedItems: OrderItem[] = [];
    let subtotal = 0;
    for (const item of data.items) {
      const quantity = Number(item.quantity);
      if (!Number.isSafeInteger(quantity) || quantity <= 0) {
        throw new OrderValidationError('Order quantities must be positive whole numbers.');
      }

      const productResult = await client.query(
        `SELECT id, name, image, price::float, discount_price::float, discount_expiry, stock, status
         FROM products WHERE id = $1 FOR UPDATE`,
        [item.product_id]
      );
      const product = productResult.rows[0];
      if (!product || product.status !== 'active') {
        throw new OrderValidationError('One or more products in your cart are no longer available.', 409);
      }

      const color = String(item.color || '').trim();
      const size = String(item.size || '').trim();
      const variantName = String(item.variant_name || '').trim();
      let variation: any = null;
      const variationQueries = [
        variantName && color
          ? ['SELECT id, price::float, stock, sizes FROM product_images WHERE product_id = $1 AND variant_name = $2 AND color_name = $3 AND is_gallery = FALSE ORDER BY id LIMIT 1 FOR UPDATE', [product.id, variantName, color]]
          : null,
        variantName
          ? ['SELECT id, price::float, stock, sizes FROM product_images WHERE product_id = $1 AND variant_name = $2 AND is_gallery = FALSE ORDER BY id LIMIT 1 FOR UPDATE', [product.id, variantName]]
          : null,
        color
          ? ['SELECT id, price::float, stock, sizes FROM product_images WHERE product_id = $1 AND color_name = $2 AND is_gallery = FALSE ORDER BY id LIMIT 1 FOR UPDATE', [product.id, color]]
          : null,
        item.image && item.image !== product.image
          ? ['SELECT id, price::float, stock, sizes FROM product_images WHERE product_id = $1 AND image_path = $2 AND is_gallery = FALSE ORDER BY id LIMIT 1 FOR UPDATE', [product.id, item.image]]
          : null,
      ].filter((entry): entry is [string, unknown[]] => entry !== null);

      for (const [sql, params] of variationQueries) {
        const result = await client.query(sql, params);
        if (result.rows[0]) {
          variation = result.rows[0];
          break;
        }
      }

      if (size && variation?.sizes) {
        const rawSizes = String(variation.sizes).trim();
        let sizes: string[] = [];
        try {
          const parsed = JSON.parse(rawSizes);
          sizes = Array.isArray(parsed) ? parsed.map(value =>
            typeof value === 'object' && value !== null ? String(value.size || '') : String(value)
          ) : [];
        } catch {
          sizes = rawSizes.split(',');
        }
        if (sizes.length && !sizes.some(value => value.trim().toLowerCase() === size.toLowerCase())) {
          throw new OrderValidationError('The selected product variation is no longer available.', 409);
        }
      }

      const inventoryColors = [...new Set([
        variantName && color ? `${variantName} - ${color}` : '',
        color,
        variantName,
      ].filter(Boolean))];
      let inventory: any = null;
      if (size && inventoryColors.length) {
        for (const inventoryColor of inventoryColors) {
          const result = await client.query(
            `SELECT id, price::float, stock FROM product_inventory
             WHERE product_id = $1 AND color_name = $2 AND size_name = $3
             FOR UPDATE`,
            [product.id, inventoryColor, size]
          );
          if (result.rows[0]) {
            inventory = result.rows[0];
            break;
          }
        }
      }

      const availableStock = inventory?.stock ?? variation?.stock ?? product.stock;
      if (Number(availableStock) < quantity) {
        throw new OrderValidationError(`Not enough stock is available for ${product.name}.`, 409);
      }

      const discountIsActive = Number(product.discount_price) > 0
        && (!product.discount_expiry || new Date(product.discount_expiry).getTime() > Date.now());
      const basePrice = discountIsActive ? Number(product.discount_price) : Number(product.price);
      const variationPrice = Number(inventory?.price) > 0
        ? Number(inventory.price)
        : Number(variation?.price) > 0 ? Number(variation.price) : basePrice;
      const calculatedItem = {
        ...item,
        product_name: product.name,
        image: item.image || product.image,
        color,
        size,
        quantity,
        price: variationPrice,
      };
      calculatedItems.push(calculatedItem);
      subtotal += quantity * variationPrice;

      if (inventory) {
        await client.query(
          'UPDATE product_inventory SET stock = GREATEST(0, stock - $1) WHERE id = $2',
          [quantity, inventory.id]
        );
      }
      if (variation && variation.stock !== null) {
        await client.query(
          'UPDATE product_images SET stock = GREATEST(0, stock - $1) WHERE id = $2',
          [quantity, variation.id]
        );
      }
      await client.query(
        `UPDATE products p
         SET stock = GREATEST(0, stock - $1),
             status = CASE
               WHEN GREATEST(0, stock - $1) <= 0
                 AND NOT EXISTS (
                   SELECT 1 FROM product_images pi
                   WHERE pi.product_id = p.id
                     AND COALESCE(pi.is_gallery, FALSE) = FALSE
                     AND COALESCE(pi.stock, 0) > 0
                 )
                 AND NOT EXISTS (
                   SELECT 1 FROM product_inventory inv
                   WHERE inv.product_id = p.id
                     AND COALESCE(inv.stock, 0) > 0
                 )
               THEN 'draft'
               ELSE p.status
             END
         WHERE p.id = $2`,
        [quantity, product.id]
      );
    }

    let discount = 0;
    const couponCode = String(data.coupon_code || '').trim();
    if (couponCode) {
      await client.query(`ALTER TABLE coupons ADD COLUMN IF NOT EXISTS allowed_emails TEXT[]`);
      const couponResult = await client.query(
        `SELECT product_id, discount_type, discount_value::float, allowed_emails
         FROM coupons
         WHERE UPPER(code) = UPPER($1) AND is_active = TRUE
           AND (expiry_date IS NULL OR expiry_date > CURRENT_TIMESTAMP)`,
        [couponCode]
      );
      const coupon = couponResult.rows[0];
      if (coupon) {
        const allowedEmails: string[] = Array.isArray(coupon.allowed_emails)
          ? coupon.allowed_emails.map((e: string) => String(e || '').trim().toLowerCase()).filter(Boolean)
          : [];
        const orderEmail = String(data.customer_email || '').trim().toLowerCase();
        if (allowedEmails.length > 0 && (!orderEmail || !allowedEmails.includes(orderEmail))) {
          throw new OrderValidationError(
            'This promotion coupon is locked to specific customer emails and cannot be used with this email address.',
            403
          );
        }
        const eligibleSubtotal = coupon.product_id
          ? calculatedItems.filter(item => Number(item.product_id) === Number(coupon.product_id))
              .reduce((sum, item) => sum + item.quantity * item.price, 0)
          : subtotal;
        if (eligibleSubtotal > 0) {
          discount = coupon.discount_type === 'percentage'
            ? Math.round(eligibleSubtotal * Number(coupon.discount_value) / 100)
            : Math.min(eligibleSubtotal, Number(coupon.discount_value));
        }
      }
    }
    const shippingFee = Number(locationFee) + deliveryMethodFee;
    const totalAmount = Math.max(0, subtotal + shippingFee - discount);

    const randNum = Math.floor(1000 + Math.random() * 9000);
    const orderNumber = `ORD-${randNum}`;

    const orderSql = `
      INSERT INTO orders (
        order_number, user_id, guest_email, total_amount, subtotal, delivery_fee,
        discount_amount, coupon_code, shipping_phone,
        shipping_name, shipping_address, shipping_city, shipping_state,
        shipping_country, shipping_method, delivery_method_id, payment_method,
        status, order_notes, shipping_gate, delivery_deadline, shipping_province,
        shipping_district, shipping_sector, shipping_cell, shipping_village,
        stock_deducted, created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, TRUE, NOW())
      RETURNING id, created_at
    `;
    await client.query(`ALTER TABLE orders ADD COLUMN IF NOT EXISTS subtotal NUMERIC(12,2)`);
    await client.query(`ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_fee NUMERIC(12,2)`);
    await client.query(`ALTER TABLE orders ADD COLUMN IF NOT EXISTS discount_amount NUMERIC(12,2)`);
    await client.query(`ALTER TABLE orders ADD COLUMN IF NOT EXISTS coupon_code VARCHAR(80)`);
    const orderRes = await client.query(orderSql, [
      orderNumber,
      data.user_id ?? null,
      data.customer_email ?? null,
      totalAmount,
      subtotal,
      shippingFee,
      discount,
      couponCode || null,
      data.customer_phone ?? null,
      data.customer_name,
      `${locations[4]!.name}, ${locations[3]!.name}`,
      `${locations[2]!.name}, ${locations[1]!.name}`,
      locations[0]!.name,
      'Rwanda',
      deliveryMethodName,
      data.delivery_method_id ?? null,
      data.payment_method || 'Cash on Delivery',
      'Pending',
      data.order_notes || null,
      data.shipping_gate || null,
      deliveryDeadline,
      locationIds[0],
      locationIds[1],
      locationIds[2],
      locationIds[3],
      locationIds[4],
    ]);

    const orderId = orderRes.rows[0].id;
    const createdAt = orderRes.rows[0].created_at;

    const insertedItems: OrderItem[] = [];
    for (const item of calculatedItems) {
      const itemSql = `
        INSERT INTO order_items (order_id, product_id, size, color, quantity, price)
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING id
      `;
      const itemRes = await client.query(itemSql, [
        orderId,
        item.product_id,
        item.size ?? '',
        item.color ?? '',
        item.quantity,
        item.price
      ]);

      insertedItems.push({
        ...item,
        id: itemRes.rows[0].id,
        order_id: orderId
      });
    }

    await client.query('COMMIT');

    return {
      ...data,
      subtotal,
      discount_amount: discount,
      coupon_code: couponCode || undefined,
      shipping_fee: shippingFee,
      delivery_fee: shippingFee,
      shipping_province: locations[0]!.name,
      shipping_district: locations[1]!.name,
      shipping_sector: locations[2]!.name,
      shipping_cell: locations[3]!.name,
      shipping_village: locations[4]!.name,
      shipping_address: locations.map(l => l!.name).join(', '),
      total_amount: totalAmount,
      shipping_method: deliveryMethodName,
      id: orderId,
      order_number: orderNumber,
      status: 'Pending',
      created_at: new Date(createdAt).toISOString(),
      items: insertedItems
    };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function restockOrderItems(client: PoolClient, orderId: number): Promise<boolean> {
  const orderResult = await client.query(
    'SELECT restocked FROM orders WHERE id = $1 FOR UPDATE',
    [orderId]
  );
  if (!orderResult.rows[0] || orderResult.rows[0].restocked) return false;

  const itemsResult = await client.query(
    'SELECT product_id, color, size, quantity FROM order_items WHERE order_id = $1',
    [orderId]
  );
  for (const item of itemsResult.rows) {
    const quantity = Number(item.quantity);
    if (!Number.isSafeInteger(quantity) || quantity <= 0) continue;
    const color = String(item.color || '').trim();
    const size = String(item.size || '').trim();

    await client.query('UPDATE products SET stock = stock + $1 WHERE id = $2', [quantity, item.product_id]);
    if (color && size) {
      await client.query(
        'UPDATE product_inventory SET stock = stock + $1 WHERE product_id = $2 AND color_name = $3 AND size_name = $4',
        [quantity, item.product_id, color, size]
      );
    } else if (color) {
      await client.query(
        'UPDATE product_inventory SET stock = stock + $1 WHERE product_id = $2 AND color_name = $3',
        [quantity, item.product_id, color]
      );
    } else if (size) {
      await client.query(
        'UPDATE product_inventory SET stock = stock + $1 WHERE product_id = $2 AND size_name = $3',
        [quantity, item.product_id, size]
      );
    }

    if (color) {
      await client.query(
        'UPDATE product_images SET stock = stock + $1 WHERE product_id = $2 AND color_name = $3 AND is_gallery = FALSE AND stock IS NOT NULL',
        [quantity, item.product_id, color]
      );
    } else if (size) {
      await client.query(
        `UPDATE product_images SET stock = COALESCE(stock, 0) + $1
         WHERE product_id = $2 AND position(LOWER($3) in LOWER(COALESCE(sizes, ''))) > 0
           AND is_gallery = FALSE AND stock IS NOT NULL`,
        [quantity, item.product_id, size]
      );
    }
  }

  await client.query('UPDATE orders SET restocked = TRUE WHERE id = $1', [orderId]);
  return true;
}

export async function pgProcessExpiredOrders(): Promise<number> {
  if (Date.now() - expiredOrderSweepAt < 60_000) return 0;
  if (expiredOrderSweepPromise) return expiredOrderSweepPromise;

  expiredOrderSweepPromise = (async () => {
    const client = await getClient();
    try {
      await client.query('BEGIN');
      const expired = await client.query(
        `SELECT id, order_number, user_id
         FROM orders
         WHERE status = 'Pending' AND delivery_deadline IS NOT NULL
           AND delivery_deadline <= CURRENT_TIMESTAMP
         ORDER BY id
         FOR UPDATE SKIP LOCKED`
      );

      for (const order of expired.rows) {
        const reason = 'Order was automatically cancelled because the confirmation/payment time limit expired.';
        const orderNumber = order.order_number || `ORD-${order.id}`;
        const updated = await client.query(
          `UPDATE orders
           SET status = 'Cancelled', cancel_reason = $1, cancelled_at = CURRENT_TIMESTAMP,
               cancelled_by = NULL, cancelled_by_name = 'System (Auto-Cancel)', cancelled_by_role = 'system'
           WHERE id = $2 AND status = 'Pending'`,
          [reason, order.id]
        );
        if (!updated.rowCount) continue;

        await restockOrderItems(client, Number(order.id));
        await client.query(
          `INSERT INTO activity_logs
           (actor_id, actor_name, actor_role, action_type, entity_type, entity_id, entity_ref, description, metadata, created_at)
           VALUES (NULL, 'System (Auto-Cancel)', 'system', 'order_auto_cancelled', 'order', $1, $2, $3, $4, CURRENT_TIMESTAMP)`,
          [
            order.id,
            String(orderNumber),
            `Order #${orderNumber} was automatically cancelled because the pending deadline expired.`,
            JSON.stringify({ reason }),
          ]
        );
        await client.query(
          `INSERT INTO admin_notifications (message, link)
           VALUES ($1, '/admin/orders')`,
          [`Order #${orderNumber} was automatically cancelled due to expiration time. Stock has been restored.`]
        );
        if (order.user_id) {
          await client.query(
            `INSERT INTO user_notifications (user_id, message, link)
             VALUES ($1, $2, $3)`,
            [
              order.user_id,
              `Your order #${orderNumber} was automatically cancelled because the allowed time expired. Ordered items were returned to stock.`,
              `/order-track?order_number=${encodeURIComponent(String(orderNumber))}`,
            ]
          );
        }
      }

      await client.query('COMMIT');
      return expired.rowCount ?? 0;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  })();

  try {
    const processed = await expiredOrderSweepPromise;
    expiredOrderSweepAt = Date.now();
    return processed;
  } finally {
    expiredOrderSweepPromise = null;
  }
}

export async function pgUpdateOrderStatus(
  orderId: number,
  status: OrderStatus,
  notes?: string,
  reasonMeta?: { reason: string; actor?: { id?: number | null; name: string; role: string } }
): Promise<Order | null> {
  const client = await getClient();
  try {
    await client.query('BEGIN');
    const prevRes = await client.query(
      'SELECT status, order_number, user_id, total_amount, payment_method FROM orders WHERE id = $1 FOR UPDATE',
      [orderId]
    );
    if (!prevRes.rows[0]) {
      await client.query('COMMIT');
      return null;
    }
    const prevRow = prevRes.rows[0];
    const prevStatus = String(prevRow.status || '');

    const res = reasonMeta
      ? await client.query(
          `UPDATE orders
           SET status = $1,
               order_notes = COALESCE($2, order_notes),
               cancel_reason = $3,
               cancelled_at = NOW(),
               cancelled_by = $4,
               cancelled_by_name = $5,
               cancelled_by_role = $6
           WHERE id = $7
           RETURNING order_number`,
          [
            status,
            notes ?? null,
            reasonMeta.reason,
            reasonMeta.actor?.id ?? null,
            reasonMeta.actor?.name ?? null,
            reasonMeta.actor?.role ?? null,
            orderId,
          ]
        )
      : await client.query(
          `UPDATE orders
           SET status = $1, order_notes = COALESCE($2, order_notes)
           WHERE id = $3
           RETURNING order_number`,
          [status, notes ?? null, orderId]
        );

    if (status === 'Cancelled' && prevStatus !== 'Cancelled') {
      await restockOrderItems(client, orderId);
    }

    if (status === 'Delivered') {
      const existingPay = await client.query(
        'SELECT id FROM payments WHERE order_id = $1 ORDER BY id DESC LIMIT 1',
        [orderId]
      );
      if (existingPay.rows[0]) {
        await client.query(
          `UPDATE payments
           SET status = 'Paid',
               amount = $2,
               payment_method = COALESCE(NULLIF($3, ''), payment_method),
               payment_date = COALESCE(payment_date, NOW())
           WHERE id = $1`,
          [
            existingPay.rows[0].id,
            Number(prevRow.total_amount || 0),
            String(prevRow.payment_method || ''),
          ]
        );
      } else {
        const orderNum = String(prevRow.order_number || res.rows[0].order_number || orderId);
        await client.query(
          `INSERT INTO payments (order_id, user_id, amount, payment_method, transaction_id, status, payment_date, created_at)
           VALUES ($1, $2, $3, $4, $5, 'Paid', NOW(), NOW())`,
          [
            orderId,
            prevRow.user_id ?? null,
            Number(prevRow.total_amount || 0),
            String(prevRow.payment_method || 'Cash on Delivery'),
            `TXN-${orderNum}`,
          ]
        );
      }
    }

    await client.query('COMMIT');
    return pgGetOrderByNumber(res.rows[0].order_number);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function pgSubmitOrderForDeliveryApproval(orderId: number, proofFilename?: string): Promise<Order | null> {
  const res = await query(
    `UPDATE orders
     SET status = 'Delivery Requested', delivery_proof = COALESCE($2, delivery_proof)
     WHERE id = $1 AND status = 'Shipped'
     RETURNING order_number`,
    [orderId, proofFilename ?? null]
  );
  if (res.rows.length === 0) return null;
  return pgGetOrderByNumber(res.rows[0].order_number);
}

export async function pgAssignOrderRider(orderId: number, riderId: number | null): Promise<Order | null> {
  const sql = `
    UPDATE orders 
    SET rider_id = $1, status = CASE WHEN status = 'Pending' THEN 'Processing' ELSE status END
    WHERE id = $2
    RETURNING id, order_number
  `;
  const res = await query(sql, [riderId, orderId]);
  if (res.rows.length === 0) return null;
  return pgGetOrderByNumber(res.rows[0].order_number);
}

export async function pgSoftDeleteOrder(orderId: number): Promise<boolean> {
  const res = await query('UPDATE orders SET deleted_at = NOW() WHERE id = $1', [orderId]);
  return (res.rowCount ?? 0) > 0;
}

export async function pgRemoveOrderFromUserHistory(orderId: number, userId: number): Promise<boolean> {
  await ensureUserHiddenOrdersTable();
  const res = await query(
    `INSERT INTO user_hidden_orders (user_id, order_id)
     SELECT $2, id FROM orders
     WHERE id = $1
       AND user_id = $2
       AND deleted_at IS NULL
       AND status IN ('Delivered', 'Cancelled', 'Declined', 'Failed')
     ON CONFLICT (user_id, order_id) DO NOTHING`,
    [orderId, userId]
  );
  return (res.rowCount ?? 0) > 0;
}

export async function pgClearUserOrderHistory(userId: number): Promise<number> {
  await ensureUserHiddenOrdersTable();
  const res = await query(
    `INSERT INTO user_hidden_orders (user_id, order_id)
     SELECT $1, id FROM orders
     WHERE user_id = $1
       AND deleted_at IS NULL
       AND status IN ('Delivered', 'Cancelled', 'Declined', 'Failed')
       AND NOT EXISTS (
         SELECT 1 FROM user_hidden_orders uho
         WHERE uho.user_id = $1 AND uho.order_id = orders.id
       )
     ON CONFLICT (user_id, order_id) DO NOTHING`,
    [userId]
  );
  return res.rowCount ?? 0;
}

export async function pgRestoreOrder(orderId: number): Promise<boolean> {
  const res = await query('UPDATE orders SET deleted_at = NULL WHERE id = $1', [orderId]);
  return (res.rowCount ?? 0) > 0;
}

export async function pgPermanentDeleteOrder(orderId: number): Promise<boolean> {
  await query('DELETE FROM order_items WHERE order_id = $1', [orderId]);
  const res = await query('DELETE FROM orders WHERE id = $1', [orderId]);
  return (res.rowCount ?? 0) > 0;
}

export async function pgEmptyTrash(): Promise<number> {
  await query('DELETE FROM order_items WHERE order_id IN (SELECT id FROM orders WHERE deleted_at IS NOT NULL)');
  const res = await query('DELETE FROM orders WHERE deleted_at IS NOT NULL');
  return res.rowCount ?? 0;
}

export async function pgRestoreAllOrders(): Promise<number> {
  const res = await query('UPDATE orders SET deleted_at = NULL WHERE deleted_at IS NOT NULL');
  return res.rowCount ?? 0;
}

export async function pgBulkRestoreOrders(orderIds: number[]): Promise<number> {
  if (!orderIds || orderIds.length === 0) return 0;
  const res = await query('UPDATE orders SET deleted_at = NULL WHERE id = ANY($1)', [orderIds]);
  return res.rowCount ?? 0;
}

export async function pgBulkPermanentDeleteOrders(orderIds: number[]): Promise<number> {
  if (!orderIds || orderIds.length === 0) return 0;
  await query('DELETE FROM order_items WHERE order_id = ANY($1)', [orderIds]);
  const res = await query('DELETE FROM orders WHERE id = ANY($1)', [orderIds]);
  return res.rowCount ?? 0;
}

export async function pgGetTrashStats(): Promise<{ total_trashed: number; total_trashed_amount: number; trashed_this_month: number }> {
  const res = await query(`
    SELECT 
      COUNT(*)::int AS total_trashed,
      COALESCE(SUM(total_amount), 0)::float AS total_trashed_amount,
      COUNT(CASE WHEN DATE_TRUNC('month', deleted_at) = DATE_TRUNC('month', CURRENT_DATE) THEN 1 END)::int AS trashed_this_month
    FROM orders 
    WHERE deleted_at IS NOT NULL
  `);
  return res.rows[0] || { total_trashed: 0, total_trashed_amount: 0, trashed_this_month: 0 };
}

/* ==================== COUPONS ==================== */
function normalizeCouponExpiry(value?: string | null): Date | null {
  if (!value) return null;
  const trimmed = String(value).trim();
  if (!trimmed) return null;
  // Date-only strings (YYYY-MM-DD) should remain valid through the end of that day (Africa/Kigali +02:00)
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const d = new Date(`${trimmed}T23:59:59+02:00`);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  // Local datetime without timezone (YYYY-MM-DDTHH:mm) treated as Africa/Kigali +02:00
  if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2})?$/.test(trimmed)) {
    const iso = trimmed.replace(' ', 'T');
    const withSec = iso.length === 16 ? `${iso}:00` : iso;
    const d = new Date(`${withSec}+02:00`);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const d = new Date(trimmed);
  return Number.isNaN(d.getTime()) ? null : d;
}

let couponAllowedEmailsReady: Promise<void> | null = null;
function ensureCouponAllowedEmailsColumn() {
  if (!couponAllowedEmailsReady) {
    couponAllowedEmailsReady = query(
      `ALTER TABLE coupons ADD COLUMN IF NOT EXISTS allowed_emails TEXT[]`
    ).then(() => undefined).catch(err => {
      couponAllowedEmailsReady = null;
      throw err;
    });
  }
  return couponAllowedEmailsReady;
}

export async function pgGetCoupons(): Promise<Coupon[]> {
  await ensureCouponAllowedEmailsColumn();
  const res = await query(
    `SELECT id, product_id, code, discount_type, discount_value::float, expiry_date, is_active, allowed_emails
     FROM coupons
     ORDER BY created_at DESC`
  );
  return res.rows.map(r => ({
    id: r.id,
    product_id: r.product_id ?? null,
    code: r.code,
    discount_type: r.discount_type === 'fixed' ? 'fixed' : 'percentage',
    discount_value: Number(r.discount_value || 0),
    min_spend: 0,
    expiry_date: r.expiry_date ? new Date(r.expiry_date).toISOString() : null,
    usage_limit: null,
    used_count: 0,
    is_active: !!r.is_active,
    allowed_emails: Array.isArray(r.allowed_emails) && r.allowed_emails.length > 0 ? r.allowed_emails : null,
  }));
}

export async function pgValidateCoupon(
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
  await ensureCouponAllowedEmailsColumn();
  const cleanCode = code.trim();
  if (!cleanCode) {
    return { valid: false, discount: 0, message: 'Please enter a promo code.' };
  }

  const res = await query(
    `SELECT id, product_id, code, discount_type, discount_value::float, expiry_date, is_active, allowed_emails
     FROM coupons
     WHERE UPPER(code) = UPPER($1)
     LIMIT 1`,
    [cleanCode]
  );
  if (res.rows.length === 0) {
    return { valid: false, discount: 0, message: 'Invalid promo code.' };
  }

  const coupon = res.rows[0];
  if (!coupon.is_active) {
    return { valid: false, discount: 0, message: 'This coupon code is currently inactive.' };
  }
  if (coupon.expiry_date) {
    const expTime = new Date(coupon.expiry_date).getTime();
    if (!Number.isNaN(expTime) && expTime <= Date.now()) {
      return { valid: false, discount: 0, message: 'This coupon code has expired.' };
    }
  }

  const allowedEmails: string[] = Array.isArray(coupon.allowed_emails)
    ? coupon.allowed_emails.map((e: string) => String(e || '').trim().toLowerCase()).filter(Boolean)
    : [];
  if (allowedEmails.length > 0) {
    const cleanEmail = String(customerEmail || '').trim().toLowerCase();
    if (!cleanEmail) {
      return {
        valid: false,
        discount: 0,
        message: 'This promotion coupon is restricted to specific invited emails. Please sign in or enter your email at checkout to verify eligibility.',
      };
    }
    if (!allowedEmails.includes(cleanEmail)) {
      return {
        valid: false,
        discount: 0,
        message: 'This coupon is only valid for the invited customer email address and cannot be used by other accounts.',
      };
    }
  }

  const eligibleSubtotal = coupon.product_id
    ? Number(productSubtotals[Number(coupon.product_id)] || 0)
    : Number(subtotal || 0);
  if (eligibleSubtotal <= 0) {
    return { valid: false, discount: 0, message: 'This coupon does not apply to products in your cart.' };
  }

  const dtype: 'percentage' | 'fixed' = coupon.discount_type === 'fixed' ? 'fixed' : 'percentage';
  const rawValue = Math.max(0, Number(coupon.discount_value || 0));
  let discount = 0;
  if (dtype === 'percentage') {
    const pct = Math.min(100, rawValue);
    discount = Math.round((eligibleSubtotal * pct) / 100);
  } else {
    discount = Math.min(eligibleSubtotal, Math.round(rawValue));
  }

  return {
    valid: true,
    discount,
    message: dtype === 'percentage'
      ? `Coupon applied! ${rawValue}% off (-${discount.toLocaleString()} RWF)`
      : `Coupon applied! -${discount.toLocaleString()} RWF off`,
    coupon: {
      id: coupon.id,
      code: coupon.code,
      discount_type: dtype,
      discount_value: rawValue,
      product_id: coupon.product_id ? Number(coupon.product_id) : null,
      expiry_date: coupon.expiry_date ? new Date(coupon.expiry_date).toISOString() : null,
      email_restricted: allowedEmails.length > 0,
    },
  };
}

export async function pgSaveCoupon(coupon: Partial<Coupon> & { code: string; discount_value: number }): Promise<Coupon> {
  const normalizedProductId = coupon.product_id && Number(coupon.product_id) > 0 ? Number(coupon.product_id) : null;
  const normalizedExpiry = normalizeCouponExpiry(coupon.expiry_date);
  const normalizedType = coupon.discount_type === 'fixed' ? 'fixed' : 'percentage';
  const normalizedValue = Math.max(0, Number(coupon.discount_value || 0));

  if (coupon.id) {
    const sql = `
      UPDATE coupons SET
        code = UPPER($1),
        product_id = $2,
        discount_type = $3,
        discount_value = $4,
        expiry_date = $5,
        is_active = $6
      WHERE id = $7
      RETURNING *
    `;
    const res = await query(sql, [
      coupon.code.trim(),
      normalizedProductId,
      normalizedType,
      normalizedValue,
      normalizedExpiry,
      coupon.is_active ?? true,
      coupon.id
    ]);
    const r = res.rows[0];
    return {
      id: r.id,
      product_id: r.product_id ?? null,
      code: r.code,
      discount_type: r.discount_type === 'fixed' ? 'fixed' : 'percentage',
      discount_value: parseFloat(r.discount_value),
      min_spend: 0,
      expiry_date: r.expiry_date ? new Date(r.expiry_date).toISOString() : null,
      is_active: !!r.is_active,
      used_count: 0
    };
  }

  const sql = `
    INSERT INTO coupons (code, product_id, discount_type, discount_value, expiry_date, is_active)
    VALUES (UPPER($1), $2, $3, $4, $5, $6)
    RETURNING *
  `;
  const res = await query(sql, [
    coupon.code.trim(),
    normalizedProductId,
    normalizedType,
    normalizedValue,
    normalizedExpiry,
    coupon.is_active ?? true
  ]);
  const r = res.rows[0];
  return {
    id: r.id,
    product_id: r.product_id ?? null,
    code: r.code,
    discount_type: r.discount_type === 'fixed' ? 'fixed' : 'percentage',
    discount_value: parseFloat(r.discount_value),
    min_spend: 0,
    expiry_date: r.expiry_date ? new Date(r.expiry_date).toISOString() : null,
    is_active: !!r.is_active,
    used_count: 0
  };
}

export async function pgDeleteCoupon(id: number): Promise<boolean> {
  const res = await query('DELETE FROM coupons WHERE id = $1', [id]);
  return (res.rowCount ?? 0) > 0;
}

/* ==================== RIDERS & USERS ==================== */
export async function pgGetRiders(): Promise<Rider[]> {
  const res = await query(`
    SELECT 
      u.id, u.first_name, u.last_name, u.email, u.phone, u.created_at,
      COUNT(o.id) FILTER (WHERE o.deleted_at IS NULL AND o.status NOT IN ('Delivered', 'Cancelled')) AS active_deliveries
    FROM users u
    LEFT JOIN orders o ON o.rider_id = u.id
    WHERE LOWER(TRIM(u.role)) = 'rider'
    GROUP BY u.id
    ORDER BY u.first_name ASC
  `);
  return res.rows.map(r => ({
    id: r.id,
    first_name: r.first_name,
    last_name: r.last_name,
    email: r.email,
    phone: r.phone || '',
    created_at: new Date(r.created_at).toISOString(),
    active_deliveries: parseInt(r.active_deliveries || '0', 10)
  }));
}

export async function pgSaveRider(rider: { id?: number; first_name: string; last_name: string; email: string; phone: string; password?: string }): Promise<Rider> {
  if (rider.id) {
    let res;
    if (rider.password && rider.password.trim()) {
      const passwordHash = await hashPassword(rider.password.trim());
      res = await query(
        `UPDATE users SET first_name = $1, last_name = $2, email = $3, phone = $4, password = $5 WHERE id = $6 AND role = 'rider' RETURNING id, first_name, last_name, email, phone, created_at`,
        [rider.first_name, rider.last_name, rider.email, rider.phone, passwordHash, rider.id]
      );
    } else {
      res = await query(
        `UPDATE users SET first_name = $1, last_name = $2, email = $3, phone = $4 WHERE id = $5 AND role = 'rider' RETURNING id, first_name, last_name, email, phone, created_at`,
        [rider.first_name, rider.last_name, rider.email, rider.phone, rider.id]
      );
    }
    const r = res.rows[0];
    return {
      id: r.id,
      first_name: r.first_name,
      last_name: r.last_name,
      email: r.email,
      phone: r.phone,
      created_at: new Date(r.created_at).toISOString(),
      active_deliveries: 0
    };
  }

  if (!rider.password?.trim()) {
    throw new Error('A password is required when creating a rider.');
  }

  const passwordHash = await hashPassword(rider.password.trim());
  const sql = `
    INSERT INTO users (first_name, last_name, email, password, phone, role)
    VALUES ($1, $2, $3, $4, $5, 'rider')
    RETURNING id, first_name, last_name, email, phone, created_at
  `;
  const res = await query(sql, [
    rider.first_name,
    rider.last_name,
    rider.email,
    passwordHash,
    rider.phone
  ]);
  const r = res.rows[0];
  return {
    id: r.id,
    first_name: r.first_name,
    last_name: r.last_name,
    email: r.email,
    phone: r.phone,
    created_at: new Date(r.created_at).toISOString(),
    active_deliveries: 0
  };
}

export async function pgDeleteRider(id: number): Promise<boolean> {
  const res = await query("DELETE FROM users WHERE id = $1 AND LOWER(TRIM(role)) = 'rider'", [id]);
  return (res.rowCount ?? 0) > 0;
}

export async function pgGetUsers(): Promise<User[]> {
  const res = await query('SELECT id, first_name, last_name, email, phone, role, created_at FROM users ORDER BY created_at DESC');
  return res.rows.map(r => ({
    id: r.id,
    first_name: r.first_name,
    last_name: r.last_name,
    email: r.email,
    phone: r.phone,
    role: r.role,
    created_at: new Date(r.created_at).toISOString()
  }));
}

/* ==================== SETTINGS & STATS ==================== */
const ALLOWED_SETTINGS_KEYS = new Set([
  'store_name', 'contact_email', 'support_phone', 'whatsapp_number', 'store_address',
  'support_email_sales', 'support_working_hours',
  'social_twitter', 'social_facebook', 'social_instagram', 'social_tiktok',
  'site_font_family', 'site_background_image',
  'store_order_status', 'store_order_delay_hours', 'store_order_message', 'store_order_problem_faced',
  'global_delivery_days', 'auto_cancel_days', 'auto_cancel_unit',
  'perk_delivery_en', 'perk_delivery_rw', 'perk_quality_en', 'perk_quality_rw',
  'perk_return_en', 'perk_return_rw', 'perk_payment_en', 'perk_payment_rw',
  'trust_badge_1_title', 'trust_badge_1_title_rw', 'trust_badge_1_subtitle', 'trust_badge_1_subtitle_rw', 'trust_badge_1_icon',
  'trust_badge_2_title', 'trust_badge_2_title_rw', 'trust_badge_2_subtitle', 'trust_badge_2_subtitle_rw', 'trust_badge_2_icon',
  'trust_badge_3_title', 'trust_badge_3_title_rw', 'trust_badge_3_subtitle', 'trust_badge_3_subtitle_rw', 'trust_badge_3_icon',
  'trust_badge_4_title', 'trust_badge_4_title_rw', 'trust_badge_4_subtitle', 'trust_badge_4_subtitle_rw', 'trust_badge_4_icon',
  'page_about_hero_title', 'page_about_hero_desc', 'page_about_vision', 'page_about_content',
  'page_contact_hero_title', 'page_contact_hero_desc', 'page_contact_content',
  'page_terms_title', 'page_terms_content',
  'page_how_to_order_title', 'page_how_to_order_desc', 'page_how_to_order_content',
  'page_returns_title', 'page_returns_content',
  'promo_bar_enabled', 'promo_bar_mode', 'promo_bar_text', 'promo_bar_text_rw',
  'promo_bar_btn_text', 'promo_bar_link',
  'logo_christmas_hat', 'logo_christmas_hat_expiry',
  'header_holiday_enabled', 'hero_holiday_enabled',
  'footer_holiday_enabled', 'footer_holiday_style'
]);

export async function pgGetStoreSettings(): Promise<StoreSettings> {
  const res = await query('SELECT setting_key, setting_value FROM settings');
  const map: Record<string, string> = {};
  res.rows.forEach(r => {
    map[r.setting_key] = r.setting_value;
  });

  return {
    ...map,
    store_name: map['store_name'] || 'ZORA',
    store_order_status: (map['store_order_status'] as any) || 'enable',
    store_order_message: map['store_order_message'] || '',
    store_open: map['store_order_status'] !== 'disable',
    announcement_banner: map['promo_bar_text'] || map['store_order_message'] || '',
    support_phone: map['support_phone'] || '+250 791 746 046',
    whatsapp_number: map['whatsapp_number'] || map['support_phone'] || '+250 791 746 046',
    support_email: map['contact_email'] || 'zora@gmail.com',
    store_address: map['store_address'] || 'Kigali, Rwanda',
    currency: 'RWF',
    site_font_family: map['site_font_family'] || "'DM Sans', sans-serif",
    free_shipping_threshold: 50000
  };
}

export async function pgUpdateStoreSettings(settings: Partial<StoreSettings>): Promise<StoreSettings> {
  const deduped = new Map<string, string>();
  for (const [rawKey, rawVal] of Object.entries(settings)) {
    if (rawVal === undefined || rawVal === null) continue;
    if (rawKey === 'support_email') {
      deduped.set('contact_email', String(rawVal));
    } else if (ALLOWED_SETTINGS_KEYS.has(rawKey)) {
      deduped.set(rawKey, String(rawVal));
    }
  }

  const entries = Array.from(deduped.entries());
  if (entries.length > 0) {
    const keys = entries.map(([k]) => k);
    const values = entries.map(([, v]) => v);
    await query(
      `INSERT INTO settings (setting_key, setting_value)
       SELECT k, v
       FROM unnest($1::text[], $2::text[]) AS t(k, v)
       ON CONFLICT (setting_key) DO UPDATE SET setting_value = EXCLUDED.setting_value`,
      [keys, values]
    );
  }

  return pgGetStoreSettings();
}

export async function pgGetAdminStats() {
  const [
    ordersRes,
    productsRes,
    usersRes,
    lowStockRes,
    pendingRes,
    trashRes,
    recentOrdersRes,
    topSellingRes,
    recentCustomersRes,
    notificationsRes,
    salesChartRes,
    inventoryKpiRes,
    stockOutRes,
    pendingOrdersRes,
    pendingCountRes
  ] = await Promise.all([
    query(`
      SELECT 
        COUNT(*) AS total_orders,
        COALESCE(SUM(total_amount), 0)::float AS total_revenue
      FROM orders 
      WHERE deleted_at IS NULL AND status != 'Cancelled'
    `),
    query('SELECT COUNT(*) AS total_products FROM products'),
    query("SELECT COUNT(*) AS total_customers FROM users WHERE role = 'user'"),
    query('SELECT id, name, price::float, stock, image FROM products WHERE stock < 10 ORDER BY stock ASC LIMIT 5'),
    query(`
      SELECT 
        o.id, o.order_number, o.shipping_name AS customer_name,
        o.total_amount::float, o.status, o.created_at
      FROM orders o
      WHERE o.deleted_at IS NULL AND o.status IN ('Pending', 'Processing')
      ORDER BY o.created_at DESC
      LIMIT 5
    `),
    query('SELECT COUNT(*) AS trash_count FROM orders WHERE deleted_at IS NOT NULL'),
    query(`
      SELECT 
        o.id, o.order_number, o.shipping_name AS customer_name,
        o.total_amount::float, o.status, o.created_at, o.payment_method
      FROM orders o
      WHERE o.deleted_at IS NULL
      ORDER BY o.created_at DESC
      LIMIT 5
    `),
    query(`
      SELECT p.id, p.name, p.image, COALESCE(SUM(oi.quantity), 0)::int AS sold
      FROM order_items oi
      JOIN products p ON oi.product_id = p.id
      GROUP BY p.id, p.name, p.image
      ORDER BY sold DESC
      LIMIT 5
    `),
    query(`
      SELECT id, first_name, last_name, email, created_at
      FROM users
      WHERE role = 'user'
      ORDER BY created_at DESC
      LIMIT 5
    `),
    query(`
      SELECT id, message, link, created_at
      FROM admin_notifications
      ORDER BY created_at DESC
      LIMIT 5
    `),
    query(`
      SELECT 
        TO_CHAR(created_at, 'Mon') AS month_name,
        EXTRACT(MONTH FROM created_at) AS month_num,
        COALESCE(SUM(total_amount), 0)::float AS revenue
      FROM orders
      WHERE deleted_at IS NULL AND status != 'Cancelled'
      GROUP BY month_name, month_num
      ORDER BY month_num ASC
      LIMIT 6
    `),
    query(`
      SELECT 
        COALESCE(SUM(stock), 0)::int AS total_in_stock,
        COUNT(*) FILTER (WHERE stock <= 0)::int AS out_of_stock_count
      FROM products
    `),
    query(`
      SELECT COALESCE(SUM(oi.quantity), 0)::int AS total_stock_out
      FROM order_items oi
      JOIN orders o ON oi.order_id = o.id
      WHERE o.deleted_at IS NULL AND (o.status ILIKE 'delivered')
    `),
    query(`
      SELECT o.id, o.order_number, o.total_amount::float, o.created_at
      FROM orders o
      WHERE o.deleted_at IS NULL AND (o.status ILIKE 'pending')
      ORDER BY o.created_at DESC
      LIMIT 8
    `),
    query(`
      SELECT COUNT(*)::int AS pending_count
      FROM orders
      WHERE deleted_at IS NULL AND (status ILIKE 'pending')
    `)
  ]);

  // If no monthly sales yet, provide fallback chart labels
  let chartLabels = salesChartRes.rows.map(r => r.month_name);
  let chartData = salesChartRes.rows.map(r => r.revenue);
  if (chartLabels.length === 0) {
    chartLabels = ['Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep'];
    chartData = [142000, 198000, 265000, 340000, 420000, parseFloat(ordersRes.rows[0]?.total_revenue || '512000')];
  }

  // Construct activity feed from notifications and recent orders
  const activityFeed: Array<{ type: string; icon: string; msg: string; time: string }> = [];
  notificationsRes.rows.forEach(n => {
    activityFeed.push({
      type: 'notification',
      icon: 'fas fa-bell text-warning',
      msg: n.message,
      time: new Date(n.created_at).toISOString()
    });
  });

  recentOrdersRes.rows.slice(0, 3).forEach(o => {
    activityFeed.push({
      type: 'order',
      icon: 'fas fa-shopping-cart text-primary',
      msg: `New order #${o.order_number || o.id} placed by ${o.customer_name || 'Customer'}.`,
      time: new Date(o.created_at).toISOString()
    });
  });

  activityFeed.sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime());

  return {
    totalOrders: parseInt(ordersRes.rows[0]?.total_orders || '0', 10),
    totalProducts: parseInt(productsRes.rows[0]?.total_products || '0', 10),
    totalCustomers: parseInt(usersRes.rows[0]?.total_customers || '0', 10),
    totalRevenue: ordersRes.rows[0]?.total_revenue || 0,
    totalInStock: parseInt(inventoryKpiRes.rows[0]?.total_in_stock || '0', 10),
    totalStockOut: parseInt(stockOutRes.rows[0]?.total_stock_out || '0', 10),
    outOfStockCount: parseInt(inventoryKpiRes.rows[0]?.out_of_stock_count || '0', 10),
    pendingOrdersCount: parseInt(pendingCountRes.rows[0]?.pending_count || '0', 10),
    pendingOrders: pendingOrdersRes.rows,
    lowStockProducts: lowStockRes.rows,
    pendingDeliveries: pendingRes.rows,
    trashCount: parseInt(trashRes.rows[0]?.trash_count || '0', 10),
    recentOrders: recentOrdersRes.rows,
    topSellingProducts: topSellingRes.rows,
    recentCustomers: recentCustomersRes.rows,
    activityFeed: activityFeed.slice(0, 5),
    salesChart: {
      labels: chartLabels,
      data: chartData
    }
  };
}

/* ==================== DELIVERY METHODS ==================== */
export async function pgGetDeliveryMethods(): Promise<DeliveryMethod[]> {
  const res = await query('SELECT id, name, price::float, is_active FROM delivery_methods ORDER BY id ASC');
  return res.rows.map(r => ({
    id: r.id,
    name: r.name,
    price: r.price,
    estimated_time: '24-48 Hours',
    is_active: !!r.is_active
  }));
}

export async function pgSaveDeliveryMethod(method: { id?: number; name: string; price: number; is_active?: boolean }): Promise<any> {
  if (method.id) {
    const res = await query(
      'UPDATE delivery_methods SET name = $1, price = $2, is_active = $3 WHERE id = $4 RETURNING id, name, price::float, is_active',
      [method.name, method.price, method.is_active ?? true, method.id]
    );
    return res.rows[0];
  }
  const res = await query(
    'INSERT INTO delivery_methods (name, price, is_active) VALUES ($1, $2, $3) RETURNING id, name, price::float, is_active',
    [method.name, method.price, method.is_active ?? true]
  );
  return res.rows[0];
}

export async function pgDeleteDeliveryMethod(id: number): Promise<boolean> {
  const res = await query('DELETE FROM delivery_methods WHERE id = $1', [id]);
  return (res.rowCount ?? 0) > 0;
}

/* ==================== PAYMENTS ==================== */
export async function pgGetPayments() {
  const res = await query(`
    SELECT 
      p.id, p.order_id, o.order_number, p.amount::float, p.payment_method,
      p.transaction_id, p.status, p.payment_date, p.created_at,
      COALESCE(NULLIF(TRIM(CONCAT(COALESCE(u.first_name, ''), ' ', COALESCE(u.last_name, ''))), ''), o.shipping_name, 'Customer') AS customer_name,
      COALESCE(u.email, o.guest_email, '') AS customer_email,
      COALESCE((
        SELECT json_agg(json_build_object(
          'name', COALESCE(pr.name, 'Item'),
          'quantity', oi.quantity,
          'color', COALESCE(oi.color, ''),
          'size', COALESCE(oi.size, '')
        ) ORDER BY oi.id ASC)
        FROM order_items oi
        LEFT JOIN products pr ON pr.id = oi.product_id
        WHERE oi.order_id = p.order_id
      ), '[]'::json) AS items
    FROM payments p
    LEFT JOIN orders o ON p.order_id = o.id
    LEFT JOIN users u ON p.user_id = u.id
    ORDER BY p.created_at DESC
  `);
  return res.rows;
}

/* ==================== SUPPORT TICKETS ==================== */
export async function pgGetSupportTickets() {
  const res = await query(`
    SELECT id, user_id, customer_name, customer_email, subject, message, status, created_at
    FROM support_tickets
    ORDER BY created_at DESC
  `);
  return res.rows;
}

/* ==================== NOTIFICATIONS ==================== */
export async function pgGetAdminNotifications() {
  const res = await query(`
    SELECT id, message, link, is_read, created_at
    FROM admin_notifications
    ORDER BY created_at DESC
  `);
  return res.rows;
}

export async function pgClearAdminNotifications() {
  const res = await query('DELETE FROM admin_notifications');
  return res.rowCount ?? 0;
}

/* ==================== ACTIVITY LOGS ==================== */
export async function pgLogActivity(entry: {
  actor_id?: number | null;
  actor_name?: string | null;
  actor_role?: string;
  action_type: string;
  entity_type?: string | null;
  entity_id?: number | null;
  entity_ref?: string | null;
  description: string;
  metadata?: Record<string, any> | string | null;
  ip_address?: string | null;
}) {
  try {
    const meta = entry.metadata
      ? (typeof entry.metadata === 'string' ? entry.metadata : JSON.stringify(entry.metadata))
      : null;
    await query(
      `INSERT INTO activity_logs
       (actor_id, actor_name, actor_role, action_type, entity_type, entity_id, entity_ref, description, metadata, ip_address, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW())`,
      [
        entry.actor_id ?? null,
        entry.actor_name ?? null,
        entry.actor_role || 'system',
        entry.action_type,
        entry.entity_type ?? null,
        entry.entity_id ?? null,
        entry.entity_ref ?? null,
        entry.description,
        meta,
        entry.ip_address ?? null,
      ]
    );
  } catch (err) {
    console.warn('Activity log write failed (non-fatal):', (err as Error).message);
  }
}

export async function pgGetActivityLogs(options?: {
  search?: string;
  action_type?: string;
  entity_type?: string;
  actor_role?: string;
  limit?: number;
  offset?: number;
}) {
  const conditions: string[] = [];
  const params: any[] = [];
  let idx = 1;

  if (options?.search) {
    conditions.push(`(description ILIKE $${idx} OR COALESCE(actor_name, '') ILIKE $${idx} OR COALESCE(entity_ref, '') ILIKE $${idx} OR action_type ILIKE $${idx})`);
    params.push(`%${options.search}%`);
    idx++;
  }
  if (options?.action_type && options.action_type !== 'all') {
    conditions.push(`action_type = $${idx++}`);
    params.push(options.action_type);
  }
  if (options?.entity_type && options.entity_type !== 'all') {
    conditions.push(`entity_type = $${idx++}`);
    params.push(options.entity_type);
  }
  if (options?.actor_role && options.actor_role !== 'all') {
    conditions.push(`actor_role = $${idx++}`);
    params.push(options.actor_role);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const limit = Math.min(options?.limit || 100, 500);
  const offset = options?.offset || 0;

  const [countRes, rowsRes] = await Promise.all([
    query(`SELECT COUNT(*)::int AS total FROM activity_logs ${where}`, params),
    query(
      `SELECT id, actor_id, actor_name, actor_role, action_type, entity_type, entity_id, entity_ref, description, metadata, ip_address, created_at
       FROM activity_logs ${where}
       ORDER BY created_at DESC
       LIMIT $${idx++} OFFSET $${idx++}`,
      [...params, limit, offset]
    )
  ]);

  return {
    total: countRes.rows[0]?.total || 0,
    logs: rowsRes.rows.map(r => ({
      ...r,
      created_at: new Date(r.created_at).toISOString(),
    }))
  };
}

export async function pgDeleteActivityLogs(ids: number[]) {
  if (!ids.length) return 0;
  const res = await query('DELETE FROM activity_logs WHERE id = ANY($1)', [ids]);
  return res.rowCount ?? 0;
}

/* ==================== UNIVERSAL TRASH ==================== */
export async function pgGetTrashTableItems(itemType?: string, search?: string) {
  const conditions: string[] = [];
  const params: any[] = [];
  let idx = 1;
  if (itemType && itemType !== 'all') {
    conditions.push(`item_type = $${idx++}`);
    params.push(itemType);
  }
  if (search) {
    conditions.push(`(COALESCE(item_identifier, '') ILIKE $${idx} OR COALESCE(item_title, '') ILIKE $${idx} OR COALESCE(item_summary, '') ILIKE $${idx})`);
    params.push(`%${search}%`);
    idx++;
  }
  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const res = await query(
    `SELECT id, item_type, item_id, item_identifier, item_title, item_summary, deleted_by, deleted_by_name, deleted_at
     FROM trash ${where}
     ORDER BY deleted_at DESC`,
    params
  );
  return res.rows.map(r => ({
    ...r,
    deleted_at: new Date(r.deleted_at).toISOString(),
  }));
}

export async function pgAddTrashItem(item: {
  item_type: string;
  item_id: number;
  item_identifier?: string | null;
  item_title?: string | null;
  item_summary?: string | null;
  payload?: any;
  deleted_by?: number | null;
  deleted_by_name?: string | null;
}) {
  const res = await query(
    `INSERT INTO trash (item_type, item_id, item_identifier, item_title, item_summary, payload, deleted_by, deleted_by_name, deleted_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())
     RETURNING *`,
    [
      item.item_type,
      item.item_id,
      item.item_identifier ?? null,
      item.item_title ?? null,
      item.item_summary ?? null,
      item.payload ? JSON.stringify(item.payload) : null,
      item.deleted_by ?? null,
      item.deleted_by_name ?? null,
    ]
  );
  return res.rows[0];
}

export async function pgRestoreTrashTableItem(trashId: number): Promise<boolean> {
  const res = await query('SELECT * FROM trash WHERE id = $1', [trashId]);
  if (!res.rows[0]) return false;
  const item = res.rows[0];

  if (item.item_type === 'order') {
    const restored = await query('UPDATE orders SET deleted_at = NULL WHERE id = $1', [item.item_id]);
    if (!restored.rowCount) return false;
  } else if (item.item_type === 'page' || item.item_type === 'customer' || item.item_type === 'ticket') {
    if (!item.payload) return false;
    const payload = typeof item.payload === 'string' ? JSON.parse(item.payload) : item.payload;
    let restored;
    if (item.item_type === 'page' && payload.page?.title && payload.page?.slug) {
      const page = payload.page;
      restored = await query(
        `INSERT INTO pages (id, title, subtitle, slug, content, banner_image, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8) ON CONFLICT (id) DO NOTHING
         RETURNING id`,
        [
          page.id ?? item.item_id,
          page.title,
          page.subtitle ?? null,
          page.slug,
          page.content ?? '',
          page.banner_image ?? null,
          page.created_at ?? new Date().toISOString(),
          page.updated_at ?? new Date().toISOString(),
        ]
      );
    } else if (item.item_type === 'customer' && payload.user?.email && payload.user?.password) {
      const user = payload.user;
      restored = await query(
        `INSERT INTO users (id, first_name, last_name, email, password, role, phone, created_at, profile_picture)
         VALUES ($1, $2, $3, $4, $5, 'user', $6, $7, $8)
         ON CONFLICT (id) DO NOTHING RETURNING id`,
        [
          user.id ?? item.item_id,
          user.first_name,
          user.last_name,
          user.email,
          user.password,
          user.phone ?? null,
          user.created_at ?? new Date().toISOString(),
          user.profile_picture ?? null,
        ]
      );
    } else if (item.item_type === 'ticket' && payload.ticket?.subject) {
      const ticket = payload.ticket;
      restored = await query(
        `INSERT INTO support_tickets (id, user_id, customer_name, customer_email, subject, message, status, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (id) DO NOTHING RETURNING id`,
        [
          ticket.id ?? item.item_id,
          ticket.user_id ?? null,
          ticket.customer_name,
          ticket.customer_email,
          ticket.subject,
          ticket.message,
          ticket.status ?? 'open',
          ticket.created_at ?? new Date().toISOString(),
        ]
      );
    } else {
      return false;
    }
    if (!restored.rowCount) return false;
  } else if (item.payload) {
    const p = typeof item.payload === 'string' ? JSON.parse(item.payload) : item.payload;
    let restored;
    if (item.item_type === 'category' && p.name) {
      restored = await query(
        `INSERT INTO categories (id, parent_id, name, name_en, name_rw, icon, image)
         VALUES ($1, $2, $3, $4, $5, $6, $7) ON CONFLICT (id) DO NOTHING RETURNING id`,
        [p.id ?? item.item_id, p.parent_id ?? null, p.name, p.name_en ?? p.name, p.name_rw ?? p.name, p.icon ?? 'fas fa-box', p.image ?? null]
      );
    } else if (item.item_type === 'product' && p.name) {
      restored = await query(
        `INSERT INTO products (id, category_id, name, brand, sku, short_description, description, price, discount_price, image, stock, status, is_featured, is_new)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14) ON CONFLICT (id) DO NOTHING RETURNING id`,
        [p.id ?? item.item_id, p.category_id ?? null, p.name, p.brand ?? '', p.sku ?? '', p.short_description ?? '', p.description ?? '', p.price ?? 0, p.discount_price ?? null, p.image ?? 'default_product.jpg', p.stock ?? 0, p.status ?? 'active', !!p.is_featured, !!p.is_new]
      );
    } else if (item.item_type === 'coupon' && p.code) {
      restored = await query(
        `INSERT INTO coupons (id, code, discount_type, discount_value, expiry_date, is_active)
         VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT (id) DO NOTHING RETURNING id`,
        [p.id ?? item.item_id, p.code, p.discount_type ?? 'percentage', p.discount_value ?? 0, p.expiry_date ?? null, p.is_active ?? true]
      );
    } else {
      return false;
    }
    if (!restored.rowCount) return false;
  } else {
    return false;
  }

  const deleted = await query('DELETE FROM trash WHERE id = $1', [trashId]);
  return (deleted.rowCount ?? 0) > 0;
}

export async function pgDeleteTrashTableItem(trashId: number): Promise<boolean> {
  const prevRes = await query('SELECT payload FROM trash WHERE id = $1', [trashId]);
  const images = extractImagesFromObject(prevRes.rows[0]?.payload);
  const res = await query('DELETE FROM trash WHERE id = $1', [trashId]);
  const deleted = (res.rowCount ?? 0) > 0;
  if (deleted && images.length > 0) {
    void deleteUnreferencedUploads(images).catch(err =>
      console.error('Permanent trash item image cleanup failed:', err)
    );
  }
  return deleted;
}

export async function pgEmptyTrashSection(itemType?: string): Promise<number> {
  const prevRes = itemType && itemType !== 'all'
    ? await query('SELECT payload FROM trash WHERE item_type = $1', [itemType])
    : await query('SELECT payload FROM trash');
  const images = prevRes.rows.flatMap((r: any) => extractImagesFromObject(r.payload));

  const res = itemType && itemType !== 'all'
    ? await query('DELETE FROM trash WHERE item_type = $1', [itemType])
    : await query('DELETE FROM trash');
  const count = res.rowCount ?? 0;

  if (count > 0 && images.length > 0) {
    void deleteUnreferencedUploads(images).catch(err =>
      console.error('Empty trash image cleanup failed:', err)
    );
  }
  return count;
}

/* ==================== ORDER CANCEL WITH ACTOR ==================== */
export async function pgCancelOrder(
  orderId: number,
  reason: string,
  actor: { id?: number | null; name: string; role: string }
): Promise<Order | null> {
  const client = await getClient();
  try {
    await client.query('BEGIN');
    const res = await client.query(
      `UPDATE orders
       SET status = 'Cancelled',
           cancel_reason = $1,
           cancelled_at = NOW(),
           cancelled_by = $2,
           cancelled_by_name = $3,
           cancelled_by_role = $4
       WHERE id = $5
       RETURNING order_number`,
      [reason || 'Cancelled', actor.id ?? null, actor.name, actor.role, orderId]
    );
    if (!res.rows[0]) {
      await client.query('COMMIT');
      return null;
    }
    await restockOrderItems(client, orderId);
    await client.query('COMMIT');
    return pgGetOrderByNumber(res.rows[0].order_number);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function pgUpdatePendingOrderLocation(
  orderId: number,
  userId: number,
  locationIds: number[]
): Promise<{ order: Order; old_fee: number; new_fee: number } | null> {
  if (locationIds.length !== 5 || locationIds.some(id => !Number.isSafeInteger(id) || id <= 0)) {
    throw new OrderValidationError('Please select the complete delivery location.');
  }
  const client = await getClient();
  try {
    await client.query('BEGIN');
    const orderResult = await client.query(
      `SELECT id, order_number, total_amount::float, shipping_province, shipping_district,
              shipping_sector, shipping_cell, shipping_village, shipping_method
       FROM orders
       WHERE id = $1 AND user_id = $2 AND status = 'Pending'
       FOR UPDATE`,
      [orderId, userId]
    );
    if (!orderResult.rows[0]) {
      await client.query('ROLLBACK');
      return null;
    }

    const orderRow = orderResult.rows[0];
    const oldIds = [
      Number(orderRow.shipping_village),
      Number(orderRow.shipping_cell),
      Number(orderRow.shipping_sector),
      Number(orderRow.shipping_district),
      Number(orderRow.shipping_province),
    ].filter(id => Number.isSafeInteger(id) && id > 0);
    const allIds = [...locationIds];
    const locationResult = await client.query(
      'SELECT id, type, parent_id, name, delivery_fee::float FROM rwanda_locations WHERE id = ANY($1::int[])',
      [allIds]
    );
    const locationsById = new Map(locationResult.rows.map(location => [Number(location.id), location]));
    const types: CheckoutLocationType[] = ['province', 'district', 'sector', 'cell', 'village'];
    for (let index = 0; index < types.length; index++) {
      const location = locationsById.get(locationIds[index]);
      if (!location || location.type !== types[index]) {
        throw new OrderValidationError('The selected delivery location is invalid.');
      }
      if (index > 0 && Number(location.parent_id) !== locationIds[index - 1]) {
        throw new OrderValidationError('The selected delivery location is invalid.');
      }
    }

    const oldLocationResult = oldIds.length
      ? await client.query(
          'SELECT id, delivery_fee::float FROM rwanda_locations WHERE id = ANY($1::int[])',
          [oldIds]
        )
      : { rows: [] };
    const oldFeeById = new Map(oldLocationResult.rows.map(location => [Number(location.id), Number(location.delivery_fee) || 0]));
    const oldFee = oldIds
      .map(id => oldFeeById.get(id) || 0)
      .find(fee => fee > 0) || 0;

    const newFee = [...locationIds]
      .reverse()
      .map(id => Number(locationsById.get(id)?.delivery_fee) || 0)
      .find(fee => fee > 0) || 0;

    const province = locationsById.get(locationIds[0])!;
    const district = locationsById.get(locationIds[1])!;
    const sector = locationsById.get(locationIds[2])!;
    const cell = locationsById.get(locationIds[3])!;
    const village = locationsById.get(locationIds[4])!;
    const newTotal = Math.max(0, Number(orderRow.total_amount) - oldFee + newFee);

    await client.query(`ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_fee NUMERIC(12,2)`);
    await client.query(
      `UPDATE orders
       SET total_amount = $1,
           delivery_fee = $11,
           shipping_address = $2,
           shipping_city = $3,
           shipping_state = $4,
           shipping_province = $5,
           shipping_district = $6,
           shipping_sector = $7,
           shipping_cell = $8,
           shipping_village = $9
       WHERE id = $10`,
      [
        newTotal,
        `${village.name}, ${cell.name}`,
        `${sector.name}, ${district.name}`,
        province.name,
        locationIds[0],
        locationIds[1],
        locationIds[2],
        locationIds[3],
        locationIds[4],
        orderId,
        newFee,
      ]
    );
    await client.query('COMMIT');
    const order = await pgGetOrderByNumber(orderRow.order_number);
    return order ? { order, old_fee: oldFee, new_fee: newFee } : null;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

/* ==================== STAFF / ROLES / SUPPORT / PAYMENTS ==================== */
export async function pgCreateStaff(data: {
  first_name: string;
  last_name: string;
  email: string;
  phone?: string;
  password: string;
  role: string;
}) {
  const hashed = await hashPassword(data.password);
  const res = await query(
    `INSERT INTO users (first_name, last_name, email, phone, password, role)
     VALUES ($1, $2, $3, NULLIF($4, ''), $5, $6)
     RETURNING id, first_name, last_name, email, phone, role, created_at`,
    [data.first_name.trim(), data.last_name.trim(), data.email.trim().toLowerCase(), (data.phone || '').trim(), hashed, data.role]
  );
  return res.rows[0];
}

export async function pgUpdateStaff(
  id: number,
  data: { role?: string; first_name?: string; last_name?: string; phone?: string; password?: string }
) {
  let hash: string | null = null;
  if (data.password && data.password.trim()) {
    hash = await hashPassword(data.password.trim());
  }
  const res = await query(
    `UPDATE users SET
      role = COALESCE($1, role),
      first_name = COALESCE($2, first_name),
      last_name = COALESCE($3, last_name),
      phone = COALESCE($4, phone),
      password = COALESCE($5, password)
     WHERE id = $6
     RETURNING id, first_name, last_name, email, phone, role, created_at`,
    [data.role ?? null, data.first_name ?? null, data.last_name ?? null, data.phone ?? null, hash, id]
  );
  return res.rows[0] || null;
}

export async function pgUpdateCustomerPassword(id: number, password: string): Promise<boolean> {
  const passwordHash = await hashPassword(password);
  const result = await query(
    "UPDATE users SET password = $1 WHERE id = $2 AND role = 'user' RETURNING id",
    [passwordHash, id]
  );
  return (result.rowCount ?? 0) > 0;
}

export async function pgDeleteUser(id: number): Promise<boolean> {
  const res = await query('DELETE FROM users WHERE id = $1', [id]);
  return (res.rowCount ?? 0) > 0;
}

export async function pgUpdateSupportTicket(id: number, status: string) {
  const res = await query(
    'UPDATE support_tickets SET status = $1 WHERE id = $2 RETURNING *',
    [status, id]
  );
  return res.rows[0] || null;
}

export async function pgDeleteSupportTicket(id: number): Promise<boolean> {
  const res = await query('DELETE FROM support_tickets WHERE id = $1', [id]);
  return (res.rowCount ?? 0) > 0;
}

export async function pgArchiveSupportTicket(
  id: number,
  actor?: { id?: number | null; name?: string | null }
): Promise<boolean> {
  const client = await getClient();
  try {
    await client.query('BEGIN');
    const result = await client.query('SELECT * FROM support_tickets WHERE id = $1 FOR UPDATE', [id]);
    const ticket = result.rows[0];
    if (!ticket) {
      await client.query('COMMIT');
      return false;
    }
    await client.query(
      `INSERT INTO trash (item_type, item_id, item_identifier, item_title, item_summary, payload, deleted_by, deleted_by_name, deleted_at)
       VALUES ('ticket', $1, $2, $3, $4, $5, $6, $7, NOW())`,
      [
        ticket.id,
        `TKT-${ticket.id}`,
        ticket.subject,
        `${ticket.customer_name} (${ticket.customer_email}) • ${ticket.status}`,
        JSON.stringify({ ticket }),
        actor?.id ?? null,
        actor?.name ?? null,
      ]
    );
    await client.query('DELETE FROM support_tickets WHERE id = $1', [id]);
    await client.query('COMMIT');
    return true;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function pgDeletePayment(id: number): Promise<boolean> {
  const res = await query('DELETE FROM payments WHERE id = $1', [id]);
  return (res.rowCount ?? 0) > 0;
}
