-- ============================================================
-- migration-add-pdf-data.sql
-- Migracja: dodanie kolumny pdf_data_b64 do tabeli contracts
--
-- Użycie: psql $DATABASE_URL -f migration-add-pdf-data.sql
--
-- Bezpieczne – można uruchomić wielokrotnie (IF NOT EXISTS).
-- Nie usuwa ani nie modyfikuje istniejących danych.
-- ============================================================

ALTER TABLE contracts ADD COLUMN IF NOT EXISTS pdf_data_b64 TEXT;

-- Potwierdzenie
DO $$
BEGIN
  RAISE NOTICE 'Migracja zakończona: kolumna pdf_data_b64 dodana do tabeli contracts.';
END $$;
