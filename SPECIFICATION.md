# Aurum 1.0 master specification

## Product and design

A mobile-first precious-metal valuation and purchase tracker. Use the Aurum name, a charcoal and gold palette, Markets as the opening screen and a Quick valuation layout. The primary navigation is Markets, Valuation, Compare, Portfolio, Saved and Settings. NZD is the base currency.

## Requirements

- Markets shows gold, silver and platinum spot per gram and troy ounce, FX rates, source and update times. Cache the last good rates and label offline, example and manual data. Quotes support NZD, USD, AUD, QAR, AED, GBP, EUR, EGP and JOD.
- Quick valuation collects metal, jewellery or bullion, purity, net metal weight and unit, asking price and currency. Item details capture title, dealer, retailer category, brand or mint, item type, colour, construction and quote date. Exclude stones and other non-metal parts from weight.
- Gold supports 9–24 karats, silver 800–1000 fineness and platinum 850–1000 fineness. One troy ounce is 31.1034768 grams. Fine weight is net grams times purity. Melt value is fine weight times NZD spot per gram. Quote in NZD is asking price times NZD per currency unit. Premium is (NZD cost / melt value − 1) × 100. Negotiation target is melt value times (1 + target premium). Resale equals melt value times buyer payout. Break-even spot equals NZD purchase cost divided by fine weight times payout fraction.
- Save and reopen quotes, select items for side-by-side comparison ranked by premium, and record purchased items. Compare against the same current market data. Freeze NZD cost on purchase. Portfolio shows cost, melt value, gain/loss, metal allocation, price-change scenarios and dated value snapshots with a history chart.
- Record a full sale against a holding with a sale price in NZD and a sale date. Remove sold items from current holdings and show their realised gain or loss in sales history. Preserve sale details in exports and backups.
- Persist records and settings locally. Provide CSV and Excel export and validated JSON backup/restore. Make the app installable with a home-screen icon and usable offline after a successful initial load.
- Production target is GitHub Pages. Source review precedes production publication. Production remains pending explicit owner approval.

## Review notes

This specification is reconstructed from the V4 handoff and feature descriptions. Exact source-level parity and the legacy preview storage schema still require comparison with the original V4 HTML. For review, Gold API supplies USD spot and ExchangeRate-API supplies daily FX. Personal data stays in the browser.
