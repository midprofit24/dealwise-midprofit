-- ============================================================
-- complete-init.sql
-- Plik inicjalizacyjny bazy danych dla Contract Management PWA
-- 
-- Użycie: psql $DATABASE_URL -f complete-init.sql
--
-- Po imporcie zaloguj się przez UI aplikacji:
--   Email:  admin@system.pl
--   Hasło:  Admin123!
--
-- Następnie uzupełnij dane firmy w: Ustawienia → Firma
-- ============================================================

-- ============================================================
-- 1. TYPY ENUM
-- ============================================================

DO $$ BEGIN
  CREATE TYPE contract_status AS ENUM (
    'DRAFT',
    'PENDING_MANUAL_SIGNATURE',
    'PENDING_REMOTE_SIGNATURE',
    'SIGNED_DIGITAL',
    'SIGNED_MANUAL',
    'SIGNED_REMOTE'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE remote_verification_type AS ENUM (
    'NONE',
    'DATA_VERIFICATION',
    'CUSTOM_PASSWORD'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;


-- ============================================================
-- 2. TABELE
-- ============================================================

-- Role
CREATE TABLE IF NOT EXISTS roles (
  id            SERIAL PRIMARY KEY,
  name          TEXT NOT NULL UNIQUE,
  display_name  TEXT NOT NULL,
  is_active     BOOLEAN NOT NULL DEFAULT true,
  is_system     BOOLEAN NOT NULL DEFAULT false,
  created_at    TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Uprawnienia modułów (zależy od: roles)
CREATE TABLE IF NOT EXISTS module_permissions (
  id          SERIAL PRIMARY KEY,
  role_id     INTEGER NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  module      TEXT NOT NULL,
  view_own    BOOLEAN NOT NULL DEFAULT false,
  view_all    BOOLEAN NOT NULL DEFAULT false,
  "create"    BOOLEAN NOT NULL DEFAULT false,
  edit_own    BOOLEAN NOT NULL DEFAULT false,
  edit_all    BOOLEAN NOT NULL DEFAULT false,
  delete_own  BOOLEAN NOT NULL DEFAULT false,
  delete_all  BOOLEAN NOT NULL DEFAULT false
);

-- Użytkownicy (zależy od: roles)
CREATE TABLE IF NOT EXISTS users (
  id                  SERIAL PRIMARY KEY,
  email               TEXT NOT NULL UNIQUE,
  password_hash       TEXT NOT NULL,
  first_name          TEXT NOT NULL,
  last_name           TEXT NOT NULL,
  role_id             INTEGER NOT NULL REFERENCES roles(id),
  user_smtp_config    JSON,
  use_custom_smtp     BOOLEAN NOT NULL DEFAULT false,
  signature_data_url  TEXT,
  auto_sign_enabled   BOOLEAN NOT NULL DEFAULT false,
  is_active           BOOLEAN NOT NULL DEFAULT true,
  created_at          TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Podpisy użytkowników (zależy od: users)
CREATE TABLE IF NOT EXISTS user_signatures (
  id                  SERIAL PRIMARY KEY,
  user_id             INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  label               TEXT NOT NULL,
  signature_data_url  TEXT NOT NULL,
  stamp_data_url      TEXT,
  is_default          BOOLEAN NOT NULL DEFAULT false,
  created_at          TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Klienci
CREATE TABLE IF NOT EXISTS clients (
  id              SERIAL PRIMARY KEY,
  acronym         TEXT NOT NULL,
  full_name       TEXT NOT NULL,
  nip             TEXT NOT NULL,
  regon           TEXT,
  krs             TEXT,
  street          TEXT NOT NULL,
  zip_code        TEXT NOT NULL,
  city            TEXT NOT NULL,
  post_office     TEXT NOT NULL,
  email           TEXT NOT NULL,
  phone           TEXT NOT NULL,
  contact_person  TEXT,
  notes           TEXT,
  is_active       BOOLEAN NOT NULL DEFAULT true
);

-- Kategorie szablonów
CREATE TABLE IF NOT EXISTS template_categories (
  id          SERIAL PRIMARY KEY,
  name        TEXT NOT NULL,
  description TEXT,
  color       TEXT DEFAULT '#6366f1'
);

-- Szablony (zależy od: template_categories)
CREATE TABLE IF NOT EXISTS templates (
  id            SERIAL PRIMARY KEY,
  name          TEXT NOT NULL,
  display_name  TEXT,
  prefix        TEXT,
  category_id   INTEGER REFERENCES template_categories(id),
  content_html  TEXT NOT NULL
);

-- Serie numeracji umów
CREATE TABLE IF NOT EXISTS contract_series (
  id          SERIAL PRIMARY KEY,
  prefix      TEXT NOT NULL,
  year        INTEGER NOT NULL,
  last_number INTEGER NOT NULL DEFAULT 0
);

-- Umowy (zależy od: templates, clients, users)
CREATE TABLE IF NOT EXISTS contracts (
  id                        SERIAL PRIMARY KEY,
  contract_number           TEXT,
  template_id               INTEGER NOT NULL REFERENCES templates(id),
  client_id                 INTEGER NOT NULL REFERENCES clients(id),
  user_id                   INTEGER NOT NULL REFERENCES users(id),
  status                    contract_status NOT NULL DEFAULT 'DRAFT',
  custom_variables          JSON,
  signature_data_url        TEXT,
  seller_signature_data_url TEXT,
  seller_stamp_data_url     TEXT,
  buyer_signer_name         TEXT,
  seller_signer_name        TEXT,
  signature_timestamp       TEXT,
  seller_signature_timestamp TEXT,
  pdf_url                   TEXT,
  pdf_data_b64              TEXT,
  created_at                TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  remote_signature_token    TEXT,
  remote_verification_type  remote_verification_type,
  remote_password           TEXT,
  remote_signer_name        TEXT,
  remote_signer_email       TEXT,
  remote_signed_at          TEXT,
  remote_downloaded_at      TEXT,
  remote_token_expires_at   TEXT
);

-- Ustawienia firmy
CREATE TABLE IF NOT EXISTS company_settings (
  id                      SERIAL PRIMARY KEY,
  company_name            TEXT NOT NULL,
  company_nip             TEXT NOT NULL,
  company_regon           TEXT,
  company_krs             TEXT,
  company_zip             TEXT NOT NULL,
  company_city            TEXT NOT NULL,
  company_street          TEXT NOT NULL,
  company_bank_account    TEXT NOT NULL,
  company_phone           TEXT,
  company_email           TEXT,
  company_representative  TEXT,
  company_logo_url        TEXT,
  show_date_under_logo    BOOLEAN NOT NULL DEFAULT false,
  document_footer_html    TEXT,
  default_smtp_config     JSON,
  active_modules          JSON NOT NULL DEFAULT '{"team":true,"crm":true,"planner":true}',
  send_copy_to_sender     BOOLEAN NOT NULL DEFAULT false,
  company_bcc_email       TEXT,
  show_signature_timestamp BOOLEAN NOT NULL DEFAULT true
);


-- ============================================================
-- 3. DANE INICJALNE – ROLE SYSTEMOWE
-- ============================================================

INSERT INTO roles (name, display_name, is_active, is_system)
VALUES
  ('Admin',       'Admin',       true, true),
  ('Manager',     'Manager',     true, true),
  ('Handlowiec',  'Handlowiec',  true, true)
ON CONFLICT (name) DO NOTHING;


-- ============================================================
-- 4. DANE INICJALNE – UPRAWNIENIA MODUŁÓW
-- ============================================================
-- Admin: pełen dostęp do wszystkiego
-- Manager: pełen dostęp do umów i klientów; podgląd szablonów; ograniczone zarządzanie użytkownikami
-- Handlowiec: tylko własne umowy; podgląd klientów i szablonów; brak zarządzania użytkownikami

DO $$
DECLARE
  v_admin_id      INTEGER;
  v_manager_id    INTEGER;
  v_handlowiec_id INTEGER;
BEGIN
  SELECT id INTO v_admin_id      FROM roles WHERE name = 'Admin';
  SELECT id INTO v_manager_id    FROM roles WHERE name = 'Manager';
  SELECT id INTO v_handlowiec_id FROM roles WHERE name = 'Handlowiec';

  -- Sprawdź czy uprawnienia już istnieją (idempotentność)
  IF NOT EXISTS (SELECT 1 FROM module_permissions WHERE role_id = v_admin_id) THEN

    -- ADMIN – pełen dostęp
    INSERT INTO module_permissions (role_id, module, view_own, view_all, "create", edit_own, edit_all, delete_own, delete_all)
    VALUES
      (v_admin_id, 'contracts', true, true, true, true, true, true, true),
      (v_admin_id, 'clients',   true, true, true, true, true, true, true),
      (v_admin_id, 'templates', true, true, true, true, true, true, true),
      (v_admin_id, 'users',     true, true, true, true, true, true, true);

  END IF;

  IF NOT EXISTS (SELECT 1 FROM module_permissions WHERE role_id = v_manager_id) THEN

    -- MANAGER – pełen dostęp do umów i klientów; ograniczony do szablonów i użytkowników
    INSERT INTO module_permissions (role_id, module, view_own, view_all, "create", edit_own, edit_all, delete_own, delete_all)
    VALUES
      (v_manager_id, 'contracts', true, true, true, true, true, true, true),
      (v_manager_id, 'clients',   true, true, true, true, true, true, true),
      (v_manager_id, 'templates', true, true, false, false, false, false, false),
      (v_manager_id, 'users',     true, true, true,  true,  false, false, false);

  END IF;

  IF NOT EXISTS (SELECT 1 FROM module_permissions WHERE role_id = v_handlowiec_id) THEN

    -- HANDLOWIEC – tylko własne umowy; podgląd klientów i szablonów
    INSERT INTO module_permissions (role_id, module, view_own, view_all, "create", edit_own, edit_all, delete_own, delete_all)
    VALUES
      (v_handlowiec_id, 'contracts', true,  false, true,  true,  false, false, false),
      (v_handlowiec_id, 'clients',   true,  true,  true,  false, false, false, false),
      (v_handlowiec_id, 'templates', true,  true,  false, false, false, false, false),
      (v_handlowiec_id, 'users',     true,  false, false, false, false, false, false);

  END IF;
END $$;


-- ============================================================
-- 5. DANE INICJALNE – KONTO ADMINISTRATORA
-- ============================================================
-- Hasło: Admin123!
-- ZMIEŃ email i hasło po pierwszym logowaniu!

DO $$
DECLARE
  v_admin_role_id INTEGER;
BEGIN
  SELECT id INTO v_admin_role_id FROM roles WHERE name = 'Admin';

  INSERT INTO users (email, password_hash, first_name, last_name, role_id, is_active)
  VALUES (
    'admin@system.pl',
    '$2b$10$T1s/Vu2Ow64st3LyCvir/u6XU64Pr8MRh74S3gAFhdA1d72CtrxgO',
    'Administrator',
    'Systemu',
    v_admin_role_id,
    true
  )
  ON CONFLICT (email) DO NOTHING;
END $$;


-- ============================================================
-- 6. DANE INICJALNE – USTAWIENIA FIRMY
-- ============================================================
-- ZMIEŃ: uzupełnij dane swojej firmy przez UI (Ustawienia → Firma)
-- lub edytuj wartości poniżej przed importem

INSERT INTO company_settings (
  company_name,
  company_nip,
  company_regon,
  company_krs,
  company_zip,
  company_city,
  company_street,
  company_bank_account,
  company_phone,
  company_email,
  company_representative,
  company_logo_url,
  show_date_under_logo,
  document_footer_html,
  active_modules,
  send_copy_to_sender,
  show_signature_timestamp
)
SELECT
  'Nazwa Twojej Firmy Sp. z o.o.',  -- ZMIEŃ: nazwa firmy
  '0000000000',                      -- ZMIEŃ: NIP
  '000000000',                       -- ZMIEŃ: REGON (opcjonalnie)
  '0000000000',                      -- ZMIEŃ: KRS (opcjonalnie)
  '00-000',                          -- ZMIEŃ: kod pocztowy
  'Miasto',                          -- ZMIEŃ: miasto
  'ul. Przykładowa 1',               -- ZMIEŃ: ulica i numer
  '00 0000 0000 0000 0000 0000 0000', -- ZMIEŃ: numer konta bankowego
  '',                                -- ZMIEŃ: telefon (opcjonalnie)
  '',                                -- ZMIEŃ: email firmy (opcjonalnie)
  '',                                -- ZMIEŃ: imię i nazwisko reprezentanta (opcjonalnie)
  '',                                -- logo URL (uzupełniane przez UI)
  false,
  '',                                -- stopka dokumentu (uzupełniana przez UI)
  '{"team":true,"crm":true,"planner":true}',
  false,
  true
WHERE NOT EXISTS (SELECT 1 FROM company_settings);


-- ============================================================
-- GOTOWE!
-- 
-- Zaloguj się: admin@system.pl / Admin123!
-- Zmień hasło i uzupełnij dane firmy w ustawieniach.
-- ============================================================
