-- Clear all existing Nandara POS business records for a new client handover.
-- This removes catalog items, customers, sales, and invoice line items.
-- Run against the intended Neon database from its SQL editor.

BEGIN;

TRUNCATE TABLE order_items, orders, customers, products;

COMMIT;
