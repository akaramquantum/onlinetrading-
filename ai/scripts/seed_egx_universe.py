"""
Seeds the full EGX symbol universe into the `securities` table.
Idempotent — safe to re-run.

Usage:
    cd d:\\AIEGX\\ai
    .\\.venv\\Scripts\\python.exe scripts\\seed_egx_universe.py
"""
from __future__ import annotations
import os
import sys
import psycopg2

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from config import get_settings  # noqa: E402
from data.egx_universe import get_universe  # noqa: E402


def main() -> int:
    settings = get_settings()
    conn = psycopg2.connect(settings.database_url)
    universe = get_universe()
    print(f"Seeding {len(universe)} EGX symbols ...")

    with conn.cursor() as cur:
        cur.execute("SELECT code, id FROM sectors")
        sector_map = {row[0]: row[1] for row in cur.fetchall()}

        cur.execute("SELECT id FROM data_sources WHERE name LIKE %s LIMIT 1", ("EGX Website%",))
        row = cur.fetchone()
        source_id = row[0] if row else None

        inserted = 0
        updated = 0
        for r in universe:
            sector_id = sector_map.get(r["sector_code"]) if r["sector_code"] else None
            cur.execute(
                """
                INSERT INTO securities (
                    id, symbol, company_name_en, company_name_ar,
                    sector_id, market, currency, status, source_id,
                    is_egx30, is_egx70, is_egx100,
                    created_at, updated_at
                ) VALUES (
                    gen_random_uuid(), %s, %s, %s,
                    %s, 'EGX', 'EGP', 'active', %s,
                    %s, %s, %s,
                    NOW(), NOW()
                )
                ON CONFLICT (symbol) DO UPDATE SET
                    company_name_en = EXCLUDED.company_name_en,
                    company_name_ar = EXCLUDED.company_name_ar,
                    sector_id       = COALESCE(EXCLUDED.sector_id, securities.sector_id),
                    is_egx30        = EXCLUDED.is_egx30,
                    is_egx70        = EXCLUDED.is_egx70,
                    is_egx100       = EXCLUDED.is_egx100,
                    updated_at      = NOW()
                RETURNING (xmax = 0) AS inserted
                """,
                (
                    r["symbol"], r["company_name_en"], r["company_name_ar"],
                    sector_id, source_id,
                    r["is_egx30"], r["is_egx70"], r["is_egx100"],
                ),
            )
            was_inserted = cur.fetchone()[0]
            if was_inserted:
                inserted += 1
            else:
                updated += 1
    conn.commit()

    with conn.cursor() as cur:
        cur.execute("SELECT COUNT(*) FROM securities")
        total = cur.fetchone()[0]
        cur.execute("SELECT COUNT(*) FROM securities WHERE is_egx30")
        e30 = cur.fetchone()[0]
        cur.execute("SELECT COUNT(*) FROM securities WHERE is_egx70")
        e70 = cur.fetchone()[0]

    conn.close()
    print(f"Seed complete. inserted={inserted}, updated={updated}")
    print(f"DB now has {total} securities (EGX30={e30}, EGX70={e70})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
