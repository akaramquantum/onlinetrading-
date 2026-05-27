from datetime import date, timedelta
from typing import List, Dict, Any
from backtesting.engine import Bar, Signal
from backtesting.strategies.base_strategy import BaseStrategy


class VolDisclosureStrategy(BaseStrategy):
    """
    Volume spike + official disclosure:
    BUY when volume is >= vol_spike_ratio x 20-day average AND there is an
    official disclosure within +-3 days.
    SELL after hold_days trading sessions.
    Default params: {vol_spike_ratio: 2.0, hold_days: 5, min_impact: 0.3}

    Disclosure data is passed via params["disclosures"] as a list of dicts:
    {published_at: "YYYY-MM-DD", impact_score: float, is_official: bool}
    """
    def generate_signals(self, bars: List[Bar]) -> List[Signal]:
        vol_ratio = float(self.params.get("vol_spike_ratio", 2.0))
        hold_days = int(self.params.get("hold_days", 5))
        min_impact = float(self.params.get("min_impact", 0.3))

        # Parse disclosure dates from params
        raw_disclosures = self.params.get("disclosures", [])
        disclosure_dates: Dict[date, float] = {}
        for d in raw_disclosures:
            if not d.get("is_official"):
                continue
            impact = float(d.get("impact_score") or 0.5)
            if impact < min_impact:
                continue
            try:
                dt = date.fromisoformat(str(d["published_at"])[:10])
                disclosure_dates[dt] = impact
            except Exception:
                pass

        signals: List[Signal] = []
        in_position = False
        entry_idx = None
        window = 20

        for i in range(window, len(bars)):
            bar = bars[i]

            # Check hold-based exit
            if in_position and entry_idx is not None and (i - entry_idx) >= hold_days:
                signals.append(Signal(
                    signal_date=bar.date,
                    signal_type="sell",
                    price=bar.close,
                    reason_code="hold_period_exit",
                    reason_text=f"Exiting after {hold_days} sessions",
                ))
                in_position = False
                entry_idx = None
                continue

            if in_position:
                continue

            # Volume spike check
            avg_vol = sum(b.volume for b in bars[i - window:i]) / window
            if avg_vol <= 0 or bar.volume < vol_ratio * avg_vol:
                continue

            # Check for nearby official disclosure
            nearby = any(
                abs((bar.date - d_date).days) <= 3
                for d_date in disclosure_dates
            )
            if not nearby:
                continue

            # Find best matching disclosure for text
            best_disc = min(
                disclosure_dates.items(),
                key=lambda x: abs((bar.date - x[0]).days),
                default=(bar.date, 0.5),
            )

            signals.append(Signal(
                signal_date=bar.date,
                signal_type="buy",
                price=bar.close,
                reason_code="vol_disclosure_spike",
                reason_text=(
                    f"Volume spike ({bar.volume/avg_vol:.1f}x) with official disclosure "
                    f"on {best_disc[0]} (impact={best_disc[1]:.1f})"
                ),
            ))
            in_position = True
            entry_idx = i

        return signals
