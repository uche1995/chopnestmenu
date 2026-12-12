import { boolean, customType, integer, jsonb, pgTable, primaryKey, text, time, timestamp, unique, uuid, type AnyPgColumn } from "drizzle-orm/pg-core";

const bytea = customType<{ data: Buffer; driverData: Buffer }>({ dataType: () => "bytea" });

const timestamps = { createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(), updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow() };

export const users = pgTable("users", {
  id: uuid().defaultRandom().primaryKey(), name: text().notNull(), email: text().notNull().unique(), passwordHash: text("password_hash").notNull(),
  role: text().notNull().default("admin"), isActive: boolean("is_active").notNull().default(true), ...timestamps,
});
export const mediaAssets = pgTable("media_assets", {
  id: uuid().defaultRandom().primaryKey(), fileName: text("file_name").notNull(), mimeType: text("mime_type").notNull(), imageData: bytea("image_data").notNull(),
  fileSize: integer("file_size").notNull(), width: integer().notNull(), height: integer().notNull(), altText: text("alt_text"), visibility: text().notNull().default("public"), ...timestamps,
});
export const menuSections = pgTable("menu_sections", {
  id: uuid().defaultRandom().primaryKey(), seedKey: text("seed_key").unique(), name: text().notNull(), slug: text().notNull().unique(), description: text(),
  imageId: uuid("image_id").references(() => mediaAssets.id, { onDelete: "set null" }), displayOrder: integer("display_order").notNull().default(0),
  isActive: boolean("is_active").notNull().default(false), isArchived: boolean("is_archived").notNull().default(false), ...timestamps,
});
export const categories = pgTable("categories", {
  id: uuid().defaultRandom().primaryKey(), seedKey: text("seed_key").unique(), menuSectionId: uuid("menu_section_id").notNull().references(() => menuSections.id),
  parentCategoryId: uuid("parent_category_id").references((): AnyPgColumn => categories.id, { onDelete: "restrict" }), name: text().notNull(), slug: text().notNull(), description: text(),
  imageId: uuid("image_id").references(() => mediaAssets.id, { onDelete: "set null" }), displayOrder: integer("display_order").notNull().default(0),
  isActive: boolean("is_active").notNull().default(false), isArchived: boolean("is_archived").notNull().default(false), ...timestamps,
}, (t) => [unique().on(t.menuSectionId, t.slug)]);
export const menuItems = pgTable("menu_items", {
  id: uuid().defaultRandom().primaryKey(), categoryId: uuid("category_id").notNull().references(() => categories.id), seedKey: text("seed_key").unique(),
  name: text().notNull(), slug: text().notNull(), description: text(), priceMinorUnits: integer("price_minor_units"), imageId: uuid("image_id").references(() => mediaAssets.id, { onDelete: "set null" }),
  imageAltText: text("image_alt_text"), isAvailable: boolean("is_available").notNull().default(false), isListed: boolean("is_listed").notNull().default(false),
  isArchived: boolean("is_archived").notNull().default(false), isPopular: boolean("is_popular").notNull().default(false), isNew: boolean("is_new").notNull().default(false),
  isRecommended: boolean("is_recommended").notNull().default(false), alcoholClassification: text("alcohol_classification").notNull().default("unconfirmed"),
  requiresAdminReview: boolean("requires_admin_review").notNull().default(false), internalNotes: text("internal_notes"), displayOrder: integer("display_order").notNull().default(0), ...timestamps,
});
export const addonGroups = pgTable("addon_groups", {
  id: uuid().defaultRandom().primaryKey(), seedKey: text("seed_key").unique(), name: text().notNull(), description: text(), selectionType: text("selection_type").notNull().default("multiple"),
  minimumSelections: integer("minimum_selections").notNull().default(0), maximumSelections: integer("maximum_selections"), isRequired: boolean("is_required").notNull().default(false),
  allowQuantity: boolean("allow_quantity").notNull().default(false), isActive: boolean("is_active").notNull().default(false), displayOrder: integer("display_order").notNull().default(0), ...timestamps,
});
export const addons = pgTable("addons", {
  id: uuid().defaultRandom().primaryKey(), seedKey: text("seed_key").unique(),
  linkedMenuItemId: uuid("linked_menu_item_id").references(() => menuItems.id), name: text().notNull(), description: text(), standalonePriceMinorUnits: integer("standalone_price_minor_units"),
  priceOverrideMinorUnits: integer("price_override_minor_units"), isAvailable: boolean("is_available").notNull().default(false), isActive: boolean("is_active").notNull().default(false),
  displayOrder: integer("display_order").notNull().default(0), ...timestamps,
});
export const addonGroupItems = pgTable("addon_group_items", {
  addonGroupId: uuid("addon_group_id").notNull().references(() => addonGroups.id, { onDelete: "cascade" }), addonId: uuid("addon_id").notNull().references(() => addons.id, { onDelete: "cascade" }),
  displayOrder: integer("display_order").notNull().default(0),
}, (t) => [unique().on(t.addonGroupId, t.addonId)]);
export const packagingItems = pgTable("packaging_items", {
  id: uuid().defaultRandom().primaryKey(), seedKey: text("seed_key").unique(), name: text().notNull(), description: text(), priceMinorUnits: integer("price_minor_units").notNull(),
  isAvailable: boolean("is_available").notNull().default(false), isActive: boolean("is_active").notNull().default(false), requiresAdminReview: boolean("requires_admin_review").notNull().default(false), ...timestamps,
});
export const packagingRules = pgTable("packaging_rules", {
  id: uuid().defaultRandom().primaryKey(), packagingItemId: uuid("packaging_item_id").notNull().references(() => packagingItems.id, { onDelete: "cascade" }),
  orderType: text("order_type").notNull(), calculationType: text("calculation_type").notNull(), isRequired: boolean("is_required").notNull().default(false), isActive: boolean("is_active").notNull().default(false),
}, (t) => [unique().on(t.packagingItemId, t.orderType)]);
export const restaurantSettings = pgTable("restaurant_settings", {
  id: integer().primaryKey().default(1), restaurantName: text("restaurant_name").notNull(), logoImageId: uuid("logo_image_id").references(() => mediaAssets.id), address: text(), whatsappNumber: text("whatsapp_number"),
  phoneNumber: text("phone_number"), email: text(), acceptingOrders: boolean("accepting_orders").notNull().default(false), dineInEnabled: boolean("dine_in_enabled").notNull().default(false),
  takeawayEnabled: boolean("takeaway_enabled").notNull().default(false), deliveryEnabled: boolean("delivery_enabled").notNull().default(false), deliveryFeeMinorUnits: integer("delivery_fee_minor_units"),
  deliveryInformation: text("delivery_information"), deliveryFeeUnknown: boolean("delivery_fee_unknown").notNull().default(true), tableNumberRequired: boolean("table_number_required").notNull().default(false),
  announcement: text(), closureMessage: text("closure_message"), generalOrderInstructions: text("general_order_instructions"), primaryColour: text("primary_colour").notNull().default("#B8E334"),
  secondaryColour: text("secondary_colour").notNull().default("#103D24"), updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
export const operatingHours = pgTable("operating_hours", {
  id: uuid().defaultRandom().primaryKey(), dayOfWeek: integer("day_of_week").notNull(), openingTime: time("opening_time"), closingTime: time("closing_time"),
  isClosed: boolean("is_closed").notNull().default(true), displayOrder: integer("display_order").notNull().default(0),
});
export const orders = pgTable("orders", {
  id: uuid().defaultRandom().primaryKey(), orderReference: text("order_reference").notNull().unique(), customerName: text("customer_name").notNull(), phoneNumber: text("phone_number"),
  orderType: text("order_type").notNull(), deliveryAddress: text("delivery_address"), tableNumber: text("table_number"), preferredPickupTime: text("preferred_pickup_time"), generalInstructions: text("general_instructions"),
  foodSubtotalMinorUnits: integer("food_subtotal_minor_units").notNull(), addonsSubtotalMinorUnits: integer("addons_subtotal_minor_units").notNull(), packagingSubtotalMinorUnits: integer("packaging_subtotal_minor_units").notNull(),
  deliveryFeeMinorUnits: integer("delivery_fee_minor_units"), totalMinorUnits: integer("total_minor_units").notNull(), whatsappMessage: text("whatsapp_message").notNull(), status: text().notNull().default("whatsapp_initiated"),
  idempotencyKey: text("idempotency_key").notNull().unique(), requestDigest: text("request_digest").notNull(), ...timestamps,
});
export const orderItems = pgTable("order_items", {
  id: uuid().defaultRandom().primaryKey(), orderId: uuid("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }), menuItemId: uuid("menu_item_id").references(() => menuItems.id, { onDelete: "set null" }),
  productNameSnapshot: text("product_name_snapshot").notNull(), menuSectionSnapshot: text("menu_section_snapshot").notNull(), categoryNameSnapshot: text("category_name_snapshot").notNull(),
  unitPriceSnapshot: integer("unit_price_snapshot").notNull(), quantity: integer().notNull(), specialInstructions: text("special_instructions"), subtotalMinorUnits: integer("subtotal_minor_units").notNull(),
});
export const orderItemAddons = pgTable("order_item_addons", {
  id: uuid().defaultRandom().primaryKey(), orderItemId: uuid("order_item_id").notNull().references(() => orderItems.id, { onDelete: "cascade" }), addonId: uuid("addon_id").references(() => addons.id, { onDelete: "set null" }),
  addonNameSnapshot: text("addon_name_snapshot").notNull(), addonPriceSnapshot: integer("addon_price_snapshot").notNull(), quantityPerPortion: integer("quantity_per_portion").notNull(), subtotalMinorUnits: integer("subtotal_minor_units").notNull(),
});
export const orderPackaging = pgTable("order_packaging", {
  id: uuid().defaultRandom().primaryKey(), orderId: uuid("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }), packagingItemId: uuid("packaging_item_id").references(() => packagingItems.id, { onDelete: "set null" }),
  packagingNameSnapshot: text("packaging_name_snapshot").notNull(), unitPriceSnapshot: integer("unit_price_snapshot").notNull(), quantity: integer().notNull(), subtotalMinorUnits: integer("subtotal_minor_units").notNull(),
});
export const sectionAddonGroups = pgTable("section_addon_groups", {
  menuSectionId: uuid("menu_section_id").notNull().references(() => menuSections.id, { onDelete: "cascade" }), addonGroupId: uuid("addon_group_id").notNull().references(() => addonGroups.id, { onDelete: "cascade" }), isActive: boolean("is_active").notNull().default(true),
}, (t) => [primaryKey({ columns: [t.menuSectionId, t.addonGroupId] })]);
export const categoryAddonGroups = pgTable("category_addon_groups", {
  categoryId: uuid("category_id").notNull().references(() => categories.id, { onDelete: "cascade" }), addonGroupId: uuid("addon_group_id").notNull().references(() => addonGroups.id, { onDelete: "cascade" }), isActive: boolean("is_active").notNull().default(true),
}, (t) => [primaryKey({ columns: [t.categoryId, t.addonGroupId] })]);
export const menuItemAddonGroups = pgTable("menu_item_addon_groups", {
  menuItemId: uuid("menu_item_id").notNull().references(() => menuItems.id, { onDelete: "cascade" }), addonGroupId: uuid("addon_group_id").notNull().references(() => addonGroups.id, { onDelete: "cascade" }), isActive: boolean("is_active").notNull().default(true),
}, (t) => [primaryKey({ columns: [t.menuItemId, t.addonGroupId] })]);
export const menuItemAddonExclusions = pgTable("menu_item_addon_exclusions", {
  menuItemId: uuid("menu_item_id").notNull().references(() => menuItems.id, { onDelete: "cascade" }), addonId: uuid("addon_id").notNull().references(() => addons.id, { onDelete: "cascade" }),
}, (t) => [primaryKey({ columns: [t.menuItemId, t.addonId] })]);
export const auditLogs = pgTable("audit_logs", {
  id: uuid().defaultRandom().primaryKey(), administratorId: uuid("administrator_id").references(() => users.id, { onDelete: "set null" }), action: text().notNull(),
  entityType: text("entity_type").notNull(), entityId: text("entity_id"), previousValue: jsonb("previous_value"), newValue: jsonb("new_value"), createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
export const rateLimits = pgTable("rate_limits", {
  keyHash: text("key_hash").primaryKey(), windowStartedAt: timestamp("window_started_at", { withTimezone: true }).notNull(), requestCount: integer("request_count").notNull(), expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});
