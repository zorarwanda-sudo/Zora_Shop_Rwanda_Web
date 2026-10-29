-- Upgrade an existing Zora Shop PostgreSQL database for the standalone API.
-- Safe to run more than once; it does not delete existing data.

BEGIN;

ALTER TABLE products
  ADD COLUMN IF NOT EXISTS status VARCHAR(50) NOT NULL DEFAULT 'active';

CREATE TABLE IF NOT EXISTS product_categories (
  product_id INT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  category_id INT NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  PRIMARY KEY (product_id, category_id)
);

-- Preserve the existing primary category assignment as a category mapping.
INSERT INTO product_categories (product_id, category_id)
SELECT id, category_id
FROM products
WHERE category_id IS NOT NULL
ON CONFLICT DO NOTHING;

CREATE INDEX IF NOT EXISTS idx_product_categories_category_id
  ON product_categories(category_id);

COMMIT;
