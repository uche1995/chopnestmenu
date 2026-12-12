CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL, email text NOT NULL UNIQUE,
  password_hash text NOT NULL, role text NOT NULL DEFAULT 'admin' CHECK (role IN ('admin','manager')),
  is_active boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS media_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), file_name text NOT NULL, mime_type text NOT NULL CHECK (mime_type = 'image/webp'),
  image_data bytea NOT NULL, file_size integer NOT NULL CHECK (file_size BETWEEN 1 AND 204800), width integer NOT NULL CHECK (width > 0 AND width <= 800),
  height integer NOT NULL CHECK (height > 0 AND height <= 800), alt_text text, visibility text NOT NULL DEFAULT 'public' CHECK (visibility IN ('public','private')),
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS menu_sections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), seed_key text UNIQUE, name text NOT NULL, slug text NOT NULL UNIQUE,
  description text, image_id uuid REFERENCES media_assets(id) ON DELETE SET NULL, display_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT false, is_archived boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), seed_key text UNIQUE, menu_section_id uuid NOT NULL REFERENCES menu_sections(id),
  parent_category_id uuid REFERENCES categories(id) ON DELETE RESTRICT, name text NOT NULL, slug text NOT NULL,
  description text, image_id uuid REFERENCES media_assets(id) ON DELETE SET NULL, display_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT false, is_archived boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), UNIQUE(menu_section_id, slug), CHECK(parent_category_id IS NULL OR parent_category_id <> id)
);
CREATE INDEX IF NOT EXISTS categories_section_order_idx ON categories(menu_section_id, display_order);
CREATE OR REPLACE FUNCTION chopnest_validate_category_parent() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE parent_section uuid;
BEGIN
  IF NEW.parent_category_id IS NULL THEN RETURN NEW; END IF;
  IF NEW.parent_category_id = NEW.id THEN RAISE EXCEPTION 'A category cannot be its own parent'; END IF;
  SELECT menu_section_id INTO parent_section FROM categories WHERE id = NEW.parent_category_id;
  IF parent_section IS NULL OR parent_section <> NEW.menu_section_id THEN RAISE EXCEPTION 'Parent category must belong to the same menu section'; END IF;
  IF EXISTS (
    WITH RECURSIVE ancestors(id, parent_category_id) AS (
      SELECT id, parent_category_id FROM categories WHERE id = NEW.parent_category_id
      UNION ALL SELECT c.id, c.parent_category_id FROM categories c JOIN ancestors a ON c.id = a.parent_category_id
    ) SELECT 1 FROM ancestors WHERE id = NEW.id
  ) THEN RAISE EXCEPTION 'Category hierarchy cannot contain a cycle'; END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS categories_parent_integrity ON categories;
CREATE TRIGGER categories_parent_integrity BEFORE INSERT OR UPDATE OF parent_category_id, menu_section_id ON categories FOR EACH ROW EXECUTE FUNCTION chopnest_validate_category_parent();
CREATE TABLE IF NOT EXISTS menu_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), category_id uuid NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  seed_key text UNIQUE, name text NOT NULL, slug text NOT NULL, description text, price_minor_units integer CHECK(price_minor_units IS NULL OR price_minor_units BETWEEN 0 AND 100000000),
  image_id uuid REFERENCES media_assets(id) ON DELETE SET NULL, image_alt_text text, is_available boolean NOT NULL DEFAULT false,
  is_listed boolean NOT NULL DEFAULT false, is_archived boolean NOT NULL DEFAULT false, is_popular boolean NOT NULL DEFAULT false,
  is_new boolean NOT NULL DEFAULT false, is_recommended boolean NOT NULL DEFAULT false, alcohol_classification text NOT NULL DEFAULT 'unconfirmed' CHECK(alcohol_classification IN ('alcoholic','non_alcoholic','unconfirmed')),
  requires_admin_review boolean NOT NULL DEFAULT false, internal_notes text, display_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS menu_items_category_order_idx ON menu_items(category_id, display_order);
CREATE INDEX IF NOT EXISTS menu_items_listing_idx ON menu_items(is_listed, is_available, is_archived);
CREATE TABLE IF NOT EXISTS addon_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), seed_key text UNIQUE, name text NOT NULL, description text,
  selection_type text NOT NULL DEFAULT 'multiple' CHECK(selection_type IN ('single','multiple')),
  minimum_selections integer NOT NULL DEFAULT 0 CHECK(minimum_selections >= 0), maximum_selections integer CHECK(maximum_selections IS NULL OR maximum_selections >= minimum_selections),
  is_required boolean NOT NULL DEFAULT false, allow_quantity boolean NOT NULL DEFAULT false, is_active boolean NOT NULL DEFAULT false,
  display_order integer NOT NULL DEFAULT 0, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS addons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), seed_key text UNIQUE,
  linked_menu_item_id uuid REFERENCES menu_items(id) ON DELETE RESTRICT, name text NOT NULL, description text,
  standalone_price_minor_units integer CHECK(standalone_price_minor_units IS NULL OR standalone_price_minor_units >= 0),
  price_override_minor_units integer CHECK(price_override_minor_units IS NULL OR price_override_minor_units >= 0),
  is_available boolean NOT NULL DEFAULT false, is_active boolean NOT NULL DEFAULT false, display_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK((linked_menu_item_id IS NOT NULL AND standalone_price_minor_units IS NULL) OR (linked_menu_item_id IS NULL AND standalone_price_minor_units IS NOT NULL))
);
CREATE TABLE IF NOT EXISTS addon_group_items (
  addon_group_id uuid NOT NULL REFERENCES addon_groups(id) ON DELETE CASCADE, addon_id uuid NOT NULL REFERENCES addons(id) ON DELETE CASCADE,
  display_order integer NOT NULL DEFAULT 0, PRIMARY KEY(addon_group_id, addon_id)
);
CREATE TABLE IF NOT EXISTS section_addon_groups (menu_section_id uuid NOT NULL REFERENCES menu_sections(id) ON DELETE CASCADE, addon_group_id uuid NOT NULL REFERENCES addon_groups(id) ON DELETE CASCADE, is_active boolean NOT NULL DEFAULT true, PRIMARY KEY(menu_section_id, addon_group_id));
CREATE TABLE IF NOT EXISTS category_addon_groups (category_id uuid NOT NULL REFERENCES categories(id) ON DELETE CASCADE, addon_group_id uuid NOT NULL REFERENCES addon_groups(id) ON DELETE CASCADE, is_active boolean NOT NULL DEFAULT true, PRIMARY KEY(category_id, addon_group_id));
CREATE TABLE IF NOT EXISTS menu_item_addon_groups (menu_item_id uuid NOT NULL REFERENCES menu_items(id) ON DELETE CASCADE, addon_group_id uuid NOT NULL REFERENCES addon_groups(id) ON DELETE CASCADE, is_active boolean NOT NULL DEFAULT true, PRIMARY KEY(menu_item_id, addon_group_id));
CREATE TABLE IF NOT EXISTS menu_item_addon_exclusions (menu_item_id uuid NOT NULL REFERENCES menu_items(id) ON DELETE CASCADE, addon_id uuid NOT NULL REFERENCES addons(id) ON DELETE CASCADE, PRIMARY KEY(menu_item_id, addon_id));
CREATE TABLE IF NOT EXISTS packaging_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), seed_key text UNIQUE, name text NOT NULL, description text,
  price_minor_units integer NOT NULL CHECK(price_minor_units BETWEEN 0 AND 100000000), is_available boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT false, requires_admin_review boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS packaging_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), packaging_item_id uuid NOT NULL REFERENCES packaging_items(id) ON DELETE CASCADE,
  order_type text NOT NULL CHECK(order_type IN ('dine_in','takeaway','delivery')), calculation_type text NOT NULL CHECK(calculation_type IN ('per_order','per_portion')),
  is_required boolean NOT NULL DEFAULT false, is_active boolean NOT NULL DEFAULT false, UNIQUE(packaging_item_id, order_type)
);
CREATE TABLE IF NOT EXISTS restaurant_settings (
  id integer PRIMARY KEY DEFAULT 1 CHECK(id = 1), restaurant_name text NOT NULL DEFAULT 'Chopnest Restaurant & Bakery', logo_image_id uuid REFERENCES media_assets(id) ON DELETE SET NULL,
  address text, whatsapp_number text, phone_number text, email text, accepting_orders boolean NOT NULL DEFAULT false,
  dine_in_enabled boolean NOT NULL DEFAULT false, takeaway_enabled boolean NOT NULL DEFAULT false, delivery_enabled boolean NOT NULL DEFAULT false,
  delivery_fee_minor_units integer CHECK(delivery_fee_minor_units IS NULL OR delivery_fee_minor_units >= 0), delivery_information text,
  delivery_fee_unknown boolean NOT NULL DEFAULT true, table_number_required boolean NOT NULL DEFAULT false, announcement text, closure_message text,
  general_order_instructions text, primary_colour text NOT NULL DEFAULT '#B8E334', secondary_colour text NOT NULL DEFAULT '#103D24', updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS operating_hours (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), day_of_week smallint NOT NULL CHECK(day_of_week BETWEEN 0 AND 6),
  opening_time time, closing_time time, is_closed boolean NOT NULL DEFAULT true, display_order integer NOT NULL DEFAULT 0,
  CHECK(is_closed OR (opening_time IS NOT NULL AND closing_time IS NOT NULL))
);
CREATE TABLE IF NOT EXISTS orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_reference text NOT NULL UNIQUE, customer_name text NOT NULL, phone_number text,
  order_type text NOT NULL CHECK(order_type IN ('dine_in','takeaway','delivery')), delivery_address text, table_number text, preferred_pickup_time text,
  general_instructions text, food_subtotal_minor_units integer NOT NULL CHECK(food_subtotal_minor_units >= 0),
  addons_subtotal_minor_units integer NOT NULL CHECK(addons_subtotal_minor_units >= 0), packaging_subtotal_minor_units integer NOT NULL CHECK(packaging_subtotal_minor_units >= 0),
  delivery_fee_minor_units integer CHECK(delivery_fee_minor_units IS NULL OR delivery_fee_minor_units >= 0), total_minor_units integer NOT NULL CHECK(total_minor_units >= 0),
  whatsapp_message text NOT NULL, status text NOT NULL DEFAULT 'whatsapp_initiated' CHECK(status IN ('whatsapp_initiated','confirmed','preparing','ready','completed','cancelled')),
  idempotency_key text NOT NULL UNIQUE, request_digest text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_id uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE, menu_item_id uuid REFERENCES menu_items(id) ON DELETE SET NULL,
  product_name_snapshot text NOT NULL, menu_section_snapshot text NOT NULL, category_name_snapshot text NOT NULL,
  unit_price_snapshot integer NOT NULL CHECK(unit_price_snapshot >= 0), quantity integer NOT NULL CHECK(quantity BETWEEN 1 AND 99),
  special_instructions text, subtotal_minor_units integer NOT NULL CHECK(subtotal_minor_units >= 0)
);
CREATE TABLE IF NOT EXISTS order_item_addons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_item_id uuid NOT NULL REFERENCES order_items(id) ON DELETE CASCADE, addon_id uuid REFERENCES addons(id) ON DELETE SET NULL,
  addon_name_snapshot text NOT NULL, addon_price_snapshot integer NOT NULL CHECK(addon_price_snapshot >= 0), quantity_per_portion integer NOT NULL CHECK(quantity_per_portion BETWEEN 1 AND 99), subtotal_minor_units integer NOT NULL CHECK(subtotal_minor_units >= 0)
);
CREATE TABLE IF NOT EXISTS order_packaging (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_id uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE, packaging_item_id uuid REFERENCES packaging_items(id) ON DELETE SET NULL,
  packaging_name_snapshot text NOT NULL, unit_price_snapshot integer NOT NULL CHECK(unit_price_snapshot >= 0), quantity integer NOT NULL CHECK(quantity BETWEEN 1 AND 999), subtotal_minor_units integer NOT NULL CHECK(subtotal_minor_units >= 0)
);
CREATE TABLE IF NOT EXISTS audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), administrator_id uuid REFERENCES users(id) ON DELETE SET NULL,
  action text NOT NULL, entity_type text NOT NULL, entity_id text, previous_value jsonb, new_value jsonb, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS rate_limits (
  key_hash text PRIMARY KEY, window_started_at timestamptz NOT NULL, request_count integer NOT NULL CHECK(request_count >= 0), expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS rate_limits_expiry_idx ON rate_limits(expires_at);

INSERT INTO restaurant_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;
