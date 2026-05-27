import httpx
import re

UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120"
url = "https://www.mubasher.info/markets/EGX/stocks/ABUK"
r = httpx.get(url, timeout=15, follow_redirects=True,
              headers={"User-Agent": UA, "Accept": "text/html,application/xhtml+xml",
                       "Accept-Language": "en-US,en;q=0.9"})
print(f"status={r.status_code} url={r.url} bytes={len(r.text)}")
print(f"final URL: {r.url}")

# Save for inspection
with open("mubasher_abuk.html", "w", encoding="utf-8") as f:
    f.write(r.text)

# Search for any numeric prices that could match real-world ABUK (~87)
candidates = re.findall(r'\b(8[0-9]\.\d{1,3})\b', r.text)
print(f"\nNumeric candidates matching 8x.xxx pattern: {set(candidates[:20])}")

# Look for known data field patterns
for pattern in [
    r'"price"[^,]*',
    r'"lastPrice"[^,]*',
    r'"close"[^,]*',
    r'data-price="[^"]*"',
    r'class="price[^"]*"[^>]*>[^<]+',
    r'class="last-price[^"]*"[^>]*>[^<]+',
    r'<script[^>]*>[^<]{50,200}price[^<]+',
]:
    matches = re.findall(pattern, r.text)
    if matches:
        print(f"\n{pattern!r}: {len(matches)} matches")
        for m in matches[:3]:
            print(f"  · {m[:140]}")
