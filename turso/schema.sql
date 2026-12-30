-- MoveBy Turso/libSQL schema, consolidated from 15 PostgreSQL migrations.
-- Schema only: does NOT migrate users/data, auth, RLS, storage, realtime or push.
-- IDs are TEXT UUIDs. Application must generate UUIDs securely.
-- Timestamps are UTC ISO-8601 text. Monetary amounts are NUMERIC for compatibility;
-- server-side code must validate/round money consistently.
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS profiles (
 id TEXT PRIMARY KEY, full_name TEXT NOT NULL DEFAULT '', email TEXT,
 phone TEXT, whatsapp TEXT, avatar_url TEXT, phone_verified_at TEXT,
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

-- One pending WhatsApp verification code per user — see
-- contact-verification.functions.ts and routes/api/public/whatsapp/webhook.ts.
CREATE TABLE IF NOT EXISTS phone_otp_requests (
 user_id TEXT PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
 code TEXT NOT NULL,
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS user_roles (
 id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
 role TEXT NOT NULL CHECK (role IN ('shopkeeper','driver','admin')),
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 UNIQUE(user_id,role)
);

CREATE TABLE IF NOT EXISTS shopkeepers (
 id TEXT PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
 shop_name TEXT NOT NULL, shop_category TEXT NOT NULL, address TEXT NOT NULL,
 latitude REAL NOT NULL, longitude REAL NOT NULL,
 gov_id_url TEXT, shop_photo_url TEXT, trade_license_url TEXT, gst_number TEXT,
 -- Set automatically (never shopkeeper- or admin-set) the moment gst_number
 -- passes the GSTIN check-digit algorithm — see src/lib/gst.ts. NULL means
 -- either no GSTIN was given, or the one given didn't check out.
 gst_verified_at TEXT,
 cuisine TEXT,
 approval_status TEXT NOT NULL DEFAULT 'approved' CHECK (approval_status IN ('pending','approved','rejected','suspended','blocked')),
 rating_avg NUMERIC NOT NULL DEFAULT 0, rating_count INTEGER NOT NULL DEFAULT 0,
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 owner_name TEXT, shop_phone TEXT, pan_number TEXT, licence_number TEXT,
 verification_status TEXT NOT NULL DEFAULT 'verified' CHECK (verification_status IN ('pending','verified','active','rejected','resubmit'))
);

CREATE TABLE IF NOT EXISTS drivers (
 id TEXT PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
 date_of_birth TEXT, home_address TEXT, gov_id_url TEXT, selfie_url TEXT,
 emergency_contact TEXT,
 vehicle_type TEXT NOT NULL CHECK (vehicle_type IN ('walking','cycle','bike','car')),
 vehicle_number TEXT, available_cash NUMERIC NOT NULL DEFAULT 0,
 current_lat REAL, current_lng REAL, location_updated_at TEXT,
 approval_status TEXT NOT NULL DEFAULT 'approved' CHECK (approval_status IN ('pending','approved','rejected','suspended','blocked')),
 is_available INTEGER NOT NULL DEFAULT 1 CHECK(is_available IN (0,1)),
 rating_avg NUMERIC NOT NULL DEFAULT 0, rating_count INTEGER NOT NULL DEFAULT 0,
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 is_online INTEGER NOT NULL DEFAULT 0 CHECK(is_online IN (0,1)),
 is_busy INTEGER NOT NULL DEFAULT 0 CHECK(is_busy IN (0,1)),
 verification_status TEXT NOT NULL DEFAULT 'verified' CHECK (verification_status IN ('pending','verified','active','rejected','resubmit')),
 verification_notes TEXT, profile_photo_url TEXT, licence_url TEXT, rc_url TEXT,
 insurance_url TEXT, puc_url TEXT, gov_id_number TEXT, payout_upi TEXT,
 bank_details TEXT, search_radius_km NUMERIC NOT NULL DEFAULT 3
);

CREATE TABLE IF NOT EXISTS orders (
 id TEXT PRIMARY KEY,
 shop_id TEXT NOT NULL REFERENCES shopkeepers(id) ON DELETE CASCADE,
 driver_id TEXT REFERENCES drivers(id) ON DELETE SET NULL,
 customer_name TEXT NOT NULL, customer_phone TEXT NOT NULL,
 customer_address TEXT NOT NULL, order_description TEXT NOT NULL,
 order_amount NUMERIC NOT NULL, delivery_charge NUMERIC NOT NULL
   CHECK (delivery_charge > 10),
 total_amount NUMERIC GENERATED ALWAYS AS (order_amount + delivery_charge) STORED,
 pickup_notes TEXT, pickup_lat REAL NOT NULL, pickup_lng REAL NOT NULL,
 status TEXT NOT NULL DEFAULT 'searching' CHECK(status IN (
 'pending','accepted','reached_shop','payment_received','out_for_delivery',
 'delivered','cancelled','searching','going_to_shop','arrived_at_shop',
 'picked_up','going_to_customer','arrived_at_customer','expired','no_driver_found')),
 accepted_at TEXT, reached_shop_at TEXT, payment_received_at TEXT,
 out_for_delivery_at TEXT, delivered_at TEXT, cancelled_at TEXT,
 cancel_reason TEXT,
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 customer_lat REAL, customer_lng REAL, payment_method TEXT NOT NULL DEFAULT 'cash',
 delivery_otp TEXT, otp_verified INTEGER NOT NULL DEFAULT 0 CHECK(otp_verified IN (0,1)),
 expires_at TEXT, picked_up_at TEXT, radius_km NUMERIC NOT NULL DEFAULT 3
);

CREATE TABLE IF NOT EXISTS notifications (
 id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
 title TEXT NOT NULL, body TEXT NOT NULL,
 order_id TEXT REFERENCES orders(id) ON DELETE CASCADE,
 read INTEGER NOT NULL DEFAULT 0 CHECK(read IN (0,1)),
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS ratings (
 id TEXT PRIMARY KEY, order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
 rater_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
 ratee_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
 stars INTEGER NOT NULL CHECK(stars BETWEEN 1 AND 5), review TEXT,
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 UNIQUE(order_id,rater_id)
);

CREATE TABLE IF NOT EXISTS complaints (
 id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
 order_id TEXT REFERENCES orders(id) ON DELETE SET NULL,
 subject TEXT NOT NULL, body TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','resolved','closed')),
 admin_notes TEXT,
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS admin_logs (
 id TEXT PRIMARY KEY, admin_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
 action TEXT NOT NULL, target_type TEXT, target_id TEXT, metadata TEXT CHECK(metadata IS NULL OR json_valid(metadata)),
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS order_status_history (
 id TEXT PRIMARY KEY, order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
 status TEXT NOT NULL CHECK(status IN (
 'pending','accepted','reached_shop','payment_received','out_for_delivery',
 'delivered','cancelled','searching','going_to_shop','arrived_at_shop',
 'picked_up','going_to_customer','arrived_at_customer','expired','no_driver_found')),
 changed_by TEXT, note TEXT,
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS app_settings (
 id INTEGER PRIMARY KEY DEFAULT 1 CHECK(id=1),
 delivery_radius_km NUMERIC NOT NULL DEFAULT 3,
 request_expiry_minutes INTEGER NOT NULL DEFAULT 10,
 support_number TEXT,
 notifications_enabled INTEGER NOT NULL DEFAULT 1 CHECK(notifications_enabled IN (0,1)),
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
INSERT OR IGNORE INTO app_settings(id) VALUES (1);

CREATE TABLE IF NOT EXISTS device_tokens (
 id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
 token TEXT NOT NULL UNIQUE, platform TEXT NOT NULL DEFAULT 'android',
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

-- One row per (account, device) a login has ever been seen from — lets the
-- app flag "new device" logins as an extra fraud signal, separate from and
-- on top of phone verification. See devices.functions.ts.
CREATE TABLE IF NOT EXISTS known_devices (
 id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
 device_id TEXT NOT NULL, label TEXT,
 first_seen_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 last_seen_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 UNIQUE(user_id, device_id)
);
CREATE INDEX IF NOT EXISTS known_devices_user_idx ON known_devices(user_id);

CREATE TABLE IF NOT EXISTS account_preferences (
 user_id TEXT PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
 active_role TEXT NOT NULL CHECK(active_role IN ('shopkeeper','driver','admin')),
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

-- Moveby Market: local shops post up to 3 time-boxed offers; residents
-- browse nearby (haversine, same pattern as driver/order matching) or
-- search further out, and can follow a shop for new-offer notifications.
-- Posting an offer reuses the existing shopkeeper role/signup — no new
-- account type needed. Reading offers is public (no auth) so a resident
-- can browse before signing in; following a shop requires an account.
CREATE TABLE IF NOT EXISTS offers (
 id TEXT PRIMARY KEY,
 shop_id TEXT NOT NULL REFERENCES shopkeepers(id) ON DELETE CASCADE,
 item_name TEXT NOT NULL,
 price NUMERIC NOT NULL CHECK (price > 0),
 unit TEXT,
 duration TEXT NOT NULL CHECK (duration IN ('day','week','month')),
 posted_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 expires_at TEXT NOT NULL,
 -- Added directly against the live database (not via this file) at some point:
 category TEXT,
 photo_url TEXT,
 -- true = a combo/special offer, shown on the home page and market feed;
 -- false = a plain menu item (e.g. from a menu scan), shown only on the
 -- shop's own profile page. Existing rows default to true so nothing that
 -- was already visible disappears from the home page.
 is_combo INTEGER NOT NULL DEFAULT 1,
 -- Short, human-typeable code (e.g. "A3F9K2") generated once at creation —
 -- lets support/admin pull up one specific offer by code instead of hunting
 -- through a list. See admin-offers.functions.ts.
 support_code TEXT,
 -- Optional free-text deal lines ("Buy 2 Get 1 Free", "6 pieces per pack"),
 -- up to 3 newline-separated lines, mainly for branded/packaged items.
 promo_note TEXT,
 -- Added directly against the live database (not via this file): a longer
 -- (up to 500 words) free-text description, currently only offered to
 -- tuition shops — subjects covered, experience, teaching style, etc.
 description TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS offers_support_code_idx ON offers(support_code);

-- Admin-uploaded photos layered on top of the code-bundled stock photo sets
-- (stock-photos.ts for cuisines, product-photos.ts for fish/chicken shops) —
-- lets an admin add more photos to any cuisine/category "environment"
-- without a code deploy. See admin-media.functions.ts.
CREATE TABLE IF NOT EXISTS stock_photos (
 id TEXT PRIMARY KEY,
 kind TEXT NOT NULL CHECK (kind IN ('cuisine','category')),
 group_key TEXT NOT NULL,
 label TEXT NOT NULL,
 url TEXT NOT NULL,
 created_by TEXT,
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS stock_photos_group_idx ON stock_photos(kind, group_key);

CREATE TABLE IF NOT EXISTS shop_followers (
 id TEXT PRIMARY KEY,
 user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
 shop_id TEXT NOT NULL REFERENCES shopkeepers(id) ON DELETE CASCADE,
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 UNIQUE(user_id, shop_id)
);

CREATE INDEX IF NOT EXISTS offers_shop_idx ON offers(shop_id);
CREATE INDEX IF NOT EXISTS offers_expires_idx ON offers(expires_at);
CREATE INDEX IF NOT EXISTS shop_followers_user_idx ON shop_followers(user_id);
CREATE INDEX IF NOT EXISTS shop_followers_shop_idx ON shop_followers(shop_id);

-- A community blood-donor/blood-request board. Deliberately separate from
-- shopkeepers/offers: this isn't a venture, just any signed-in person
-- listing their own blood group to help, or posting a request with a
-- hospital name. One active listing per kind per person (app-enforced).
CREATE TABLE IF NOT EXISTS blood_entries (
 id TEXT PRIMARY KEY,
 user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
 kind TEXT NOT NULL CHECK (kind IN ('donor','request')),
 blood_group TEXT NOT NULL CHECK (blood_group IN ('A+','A-','B+','B-','AB+','AB-','O+','O-')),
 full_name TEXT NOT NULL, phone TEXT NOT NULL,
 hospital_name TEXT, notes TEXT,
 latitude REAL NOT NULL, longitude REAL NOT NULL,
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 expires_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS blood_entries_user_idx ON blood_entries(user_id);
CREATE INDEX IF NOT EXISTS blood_entries_kind_idx ON blood_entries(kind);
CREATE INDEX IF NOT EXISTS blood_entries_expires_idx ON blood_entries(expires_at);

-- A public rickshaw/taxi driver board, same shape as blood_entries above —
-- deliberately separate from `drivers` (MOVEBY's own verified, dispatched
-- delivery fleet). Anyone signed in can list their vehicle so riders
-- nearby can call them directly; one active listing per person
-- (app-enforced), since a driver only has one vehicle.
CREATE TABLE IF NOT EXISTS ride_drivers (
 id TEXT PRIMARY KEY,
 user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
 vehicle_type TEXT NOT NULL CHECK (vehicle_type IN ('rickshaw','taxi')),
 vehicle_subtype TEXT NOT NULL,
 vehicle_number TEXT NOT NULL,
 full_name TEXT NOT NULL, phone TEXT NOT NULL,
 working_hours TEXT,
 latitude REAL NOT NULL, longitude REAL NOT NULL,
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 expires_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS ride_drivers_user_idx ON ride_drivers(user_id);
CREATE INDEX IF NOT EXISTS ride_drivers_type_idx ON ride_drivers(vehicle_type);
CREATE INDEX IF NOT EXISTS ride_drivers_expires_idx ON ride_drivers(expires_at);

-- A public pharmacy/hospital board, same shape as ride_drivers above.
-- Anyone signed in can list their pharmacy or hospital so people nearby
-- can call them directly; one active listing per person (app-enforced).
CREATE TABLE IF NOT EXISTS medical_listings (
 id TEXT PRIMARY KEY,
 user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
 facility_type TEXT NOT NULL CHECK (facility_type IN ('pharmacy','hospital')),
 full_name TEXT NOT NULL, phone TEXT NOT NULL,
 working_hours TEXT,
 latitude REAL NOT NULL, longitude REAL NOT NULL,
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 expires_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS medical_listings_user_idx ON medical_listings(user_id);
CREATE INDEX IF NOT EXISTS medical_listings_type_idx ON medical_listings(facility_type);
CREATE INDEX IF NOT EXISTS medical_listings_expires_idx ON medical_listings(expires_at);

-- A public tuition-tutor board, same shape as ride_drivers/blood_entries/
-- medical_listings above. Replaces the old shop/offer-based tuition flow
-- (poster builder, per-item pricing) — tutoring is a direct person-to-person
-- service like a ride or a blood donor, not inventory with a price, so
-- signing up as a full "shop" was unnecessary friction. Anyone signed in
-- can list themselves so students/parents nearby can call them directly;
-- one active listing per person (app-enforced). social_link is an optional
-- Instagram/Facebook/website URL shown as a tap-through on the card.
CREATE TABLE IF NOT EXISTS tuition_tutors (
 id TEXT PRIMARY KEY,
 user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
 full_name TEXT NOT NULL, phone TEXT NOT NULL,
 subject TEXT NOT NULL,
 description TEXT,
 social_link TEXT,
 latitude REAL NOT NULL, longitude REAL NOT NULL,
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 expires_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS tuition_tutors_user_idx ON tuition_tutors(user_id);
CREATE INDEX IF NOT EXISTS tuition_tutors_expires_idx ON tuition_tutors(expires_at);

-- The same direct-listing model, generalized to every other gig-style
-- service category (plumber, electrician, cleaning, gardening, carpenter,
-- painter, mechanic, catering, babysitting, pet grooming, mason, welder,
-- fitness trainer, makeup artist, photographer, pest control, car wash)
-- — each gets its own dedicated table and page
-- (src/routes/services/<slug>.tsx), same shape as tuition_tutors above,
-- rather than routing through the generic shop/offer system. "Blood
-- donation" stays a shop-category value (a real business/institution, not
-- a solo gig worker) — "Clinic" was removed outright (no demand).
CREATE TABLE IF NOT EXISTS plumber_providers (
 id TEXT PRIMARY KEY,
 user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
 full_name TEXT NOT NULL, phone TEXT NOT NULL,
 subject TEXT NOT NULL,
 description TEXT,
 social_link TEXT,
 latitude REAL NOT NULL, longitude REAL NOT NULL,
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 expires_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS plumber_providers_user_idx ON plumber_providers(user_id);
CREATE INDEX IF NOT EXISTS plumber_providers_expires_idx ON plumber_providers(expires_at);
-- ...and the same table shape again, once per category, for:
-- electrician_providers, cleaning_providers, gardening_providers,
-- carpenter_providers, painter_providers, mechanic_providers,
-- catering_providers, babysitting_providers, pet_grooming_providers,
-- mason_providers, welder_providers, fitness_trainer_providers,
-- makeup_artist_providers, photographer_providers, pest_control_providers,
-- carwash_providers
-- (each with its own _user_idx/_expires_idx pair, omitted here for brevity).

-- Flags against a blood_entries/ride_drivers/medical_listings/tuition_tutors/
-- *_providers row, so a listing posted with someone else's phone number (to
-- harass them) can be taken down once a few distinct accounts report it,
-- without a moderator having to be watching at that moment. One report per
-- (listing, reporter).
-- NOTE: the live database's CHECK constraint on listing_type still only
-- allows ('blood','ride','medical') as of this comment — widening it to
-- include every type below needs a table recreate (SQLite can't ALTER a
-- CHECK), which is a destructive-looking operation pending explicit
-- approval. listing_reports_v2 already exists live with this widened CHECK
-- and the existing rows copied in; only the final swap is pending. The
-- definition below is the intended target once that's applied.
CREATE TABLE IF NOT EXISTS listing_reports (
 id TEXT PRIMARY KEY,
 listing_type TEXT NOT NULL CHECK (listing_type IN (
   'blood','ride','medical','tuition',
   'plumber','electrician','cleaning','gardening','carpenter','painter','mechanic',
   'catering','babysitting','pet-grooming','mason','welder','fitness-trainer',
   'makeup-artist','photographer','pest-control','carwash'
 )),
 listing_id TEXT NOT NULL,
 reporter_user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
 reason TEXT,
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 UNIQUE (listing_type, listing_id, reporter_user_id)
);
CREATE INDEX IF NOT EXISTS listing_reports_listing_idx ON listing_reports(listing_type, listing_id);

-- Free-text "what do you want to see" suggestions from any signed-in user —
-- distinct from complaints (which is order-specific and has a resolution
-- workflow). Shown to admins in its own read-only section. Added directly
-- against the live database (not via a migration run through this file).
CREATE TABLE IF NOT EXISTS feedback (
 id TEXT PRIMARY KEY,
 user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
 message TEXT NOT NULL,
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS feedback_created_idx ON feedback(created_at DESC);

-- A shop's own shortlist of items it actually carries, picked once from the
-- curated stock-photo library (see product-photos.ts/grocery-photos.ts) —
-- lets posting a new offer later be "tap the item" instead of re-browsing
-- the whole library and retyping the name every time. See shop-catalog.functions.ts.
CREATE TABLE IF NOT EXISTS shop_catalog_items (
 id TEXT PRIMARY KEY,
 shop_id TEXT NOT NULL REFERENCES shopkeepers(id) ON DELETE CASCADE,
 item_name TEXT NOT NULL,
 photo_url TEXT,
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 UNIQUE(shop_id, item_name)
);
CREATE INDEX IF NOT EXISTS shop_catalog_items_shop_idx ON shop_catalog_items(shop_id);

CREATE INDEX IF NOT EXISTS orders_status_idx ON orders(status);
CREATE INDEX IF NOT EXISTS orders_shop_idx ON orders(shop_id);
CREATE INDEX IF NOT EXISTS orders_driver_idx ON orders(driver_id);
CREATE INDEX IF NOT EXISTS notifications_user_idx ON notifications(user_id,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_drivers_online ON drivers(is_online,is_busy);
CREATE INDEX IF NOT EXISTS idx_order_status_history_order ON order_status_history(order_id,created_at);
CREATE INDEX IF NOT EXISTS idx_user_roles_user ON user_roles(user_id);

-- Deliberately NOT ported as database triggers/functions:
-- Supabase auth.users creation, RLS, role auto-assignment, order OTP/expiry,
-- status transition validation, notifications, rating aggregates, push delivery,
-- geospatial nearby lookup, atomic accept, and updated_at stamping.
-- Implement them with authenticated server-side endpoints and transactions.
-- Before importing existing data, insert profiles for the corresponding auth user IDs.
