"""Probe Mubasher to find where the live price is in the HTML."""
import httpx
import re
import json

UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120"

# Try a few symbols. Mubasher's URL pattern: /markets/EGX/stocks/{SYMBOL}
for sym in ["ABUK", "COMI", "ETEL"]:
    url = f"https://www.mubasher.info/markets/EGX/stocks/{sym}"
    print(f"\n=== {sym} ===")
    try:
        r = httpx.get(url, timeout=10, follow_redirects=True,
                      headers={"User-Agent": UA, "Accept": "text/html"})
        if r.status_code != 200:
            print(f"  HTTP {r.status_code}")
            continue
        html = r.text

        # Look for __NEXT_DATA__ JSON blob
        m = re.search(r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>', html, re.S)
        if m:
            try:
                data = json.loads(m.group(1))
                # Navigate to find stock data
                page_props = data.get("props", {}).get("pageProps", {})
                stock = page_props.get("stock") or page_props.get("data") or {}
                print(f"  __NEXT_DATA__ keys: {list(page_props.keys())[:8]}")
                # Print whole stock dict if not huge
                txt = json.dumps(stock, ensure_ascii=False)[:600]
                print(f"  stock sample: {txt}")
            except Exception as e:
                print(f"  json parse error: {e}")

        # Direct price patterns (look for known numbers in JSON-LD or meta)
        for pattern_name, pattern in [
            ("ld+json price", r'"price"\s*:\s*"?([\d.]+)"?'),
            ("meta price",    r'<meta property="product:price:amount"\s+content="([\d.]+)"'),
            ("change",        r'"change"\s*:\s*"?([-\d.]+)"?'),
            ("changePct",     r'"changePercent"\s*:\s*"?([-\d.]+)"?'),
            ("lastPrice",     r'"lastPrice"\s*:\s*"?([\d.]+)"?'),
            ("Latest Price",  r'Latest Price[^>]*>([\d.,]+)'),
        ]:
            matches = re.findall(pattern, html)
            if matches:
                print(f"  {pattern_name}: {matches[:3]}")
    except Exception as e:
        print(f"  ERR {type(e).__name__}: {e}")
