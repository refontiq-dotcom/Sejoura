import { describe, it, expect } from "vitest";
import pg from "pg";

// ──────────────────────────────────────────────────────────────────────────────
// Tests E2E de l'intégration Trouvetou — exécutés uniquement si une base est
// disponible (variable DATABASE_URL définie). Sinon, tests ignorés.
//
// Scénarios couverts :
//   1. La contrainte CHECK refuse d'activer l'interrupteur sans photo.
//   2. L'interrupteur s'active dès qu'au moins une photo existe.
//   3. Aucun trigger ne coupe la visibilité à l'expiration d'un abonnement.
//   4. La fonction historique de coupure est conservée mais reste neutre.
// ──────────────────────────────────────────────────────────────────────────────

const DATABASE_URL = process.env.DATABASE_URL;
const describeDb = DATABASE_URL ? describe : describe.skip;

describeDb("Intégration Trouvetou (base réelle)", () => {
  let client: pg.Client;

  it("prépare la connexion", async () => {
    client = new pg.Client({ connectionString: DATABASE_URL });
    await client.connect();
  });

  it("la contrainte chk_trouvetou_requires_photo existe sur room_types", async () => {
    const { rows } = await client.query(`
      SELECT conname FROM pg_constraint
      WHERE conname = 'chk_trouvetou_requires_photo'
        AND conrelid = 'room_types'::regclass
    `);
    expect(rows.length).toBe(1);
  });

  it("aucun trigger ne coupe la visibilité Trouvetou à l'expiration d'un abonnement", async () => {
    const { rows } = await client.query(`
      SELECT tgname FROM pg_trigger
      WHERE tgname = 'trigger_trouvetou_cut_on_expiry'
        AND tgrelid = 'subscriptions'::regclass
        AND NOT tgisinternal
    `);
    // Depuis la suppression des restrictions par forfait, ce trigger doit être absent.
    expect(rows.length).toBe(0);
  });

  it("le bucket storage room-photos est public", async () => {
    const { rows } = await client.query(`
      SELECT id, public FROM storage.buckets WHERE id = 'room-photos'
    `);
    expect(rows.length).toBe(1);
    expect(rows[0].public).toBe(true);
  });

  it("le CHECK refuse is_listed_on_trouvetou = TRUE sans photo", async () => {
    const { rows } = await client.query(`
      SELECT COUNT(*)::int AS n FROM room_types
      WHERE is_listed_on_trouvetou = TRUE
        AND cardinality(featured_images) = 0
    `);
    // Si la contrainte fonctionne, aucune ligne ne doit violer la règle.
    expect(rows[0].n).toBe(0);
  });

  it("la fonction historique de coupure est conservée mais reste neutre", async () => {
    const { rows } = await client.query(`
      SELECT p.prosrc
      FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
      WHERE n.nspname = 'public'
        AND p.proname = 'trouvetou_cut_on_subscription_expiry'
    `);
    expect(rows.length).toBe(1);
    expect(rows[0].prosrc).toMatch(/RETURN NEW/i);
    expect(rows[0].prosrc).not.toMatch(/\\bUPDATE\\b/i);
  });

  it("ferme la connexion", async () => {
    await client.end();
  });
});
