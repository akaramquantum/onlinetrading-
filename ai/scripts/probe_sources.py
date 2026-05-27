"""Probe alternative EGX data sources to find one that's reachable + free."""
import httpx

UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120"

def probe(name, url, **kw):
    try:
        r = httpx.get(url, timeout=8, follow_redirects=True,
                      headers={"User-Agent": UA, "Accept": "*/*"}, **kw)
        sample = ""
        if r.text and r.status_code == 200 and len(r.text) < 5000:
            sample = " | " + r.text[:120].replace("\n", " ")
        return f"{name}: HTTP {r.status_code} | {len(r.text)} bytes{sample}"
    except Exception as e:
        return f"{name}: ERR {type(e).__name__}: {str(e)[:100]}"

URLS = [
    ("egx-home",            "https://www.egx.com.eg/"),
    ("egx-equities-en",     "https://www.egx.com.eg/en/equities.aspx"),
    ("egx-data-listed",     "https://www.egx.com.eg/en/securitiesdata.aspx?type=Listed"),
    ("egx-marketwatch",     "https://www.egx.com.eg/en/marketwatch.aspx"),
    ("egx-indices-api",     "https://www.egx.com.eg/getindexchartdata.aspx?index=EGX30"),
    ("mubasher-stock-page", "https://www.mubasher.info/markets/EGX/stocks/ABUK"),
    ("mubasher-api-quote",  "https://www.mubasher.info/api/1/stocks/EGX-ABUK-CHEM/quote"),
    ("mubasher-api-chart",  "https://www.mubasher.info/api/1/stocks/EGX-ABUK-CHEM/intraday-chart"),
    ("investing-abu-kir",   "https://www.investing.com/equities/abu-kir-fertilizers"),
    ("thndr-symbol",        "https://api.thndr.app/markets/v2/symbols/ABUK"),
    ("borsaegypt-api",      "https://www.borsaegypt.com/api/quote/ABUK"),
    ("alborsa-news",        "https://www.alborsaanews.com/"),
]

for name, url in URLS:
    print(probe(name, url))
