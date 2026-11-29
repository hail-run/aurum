# Aurum 1.0

Aurum tracks precious metal markets, values jewellery and bullion, compares offers and tracks purchases in NZD. See [the master specification](SPECIFICATION.md).

## Run and test

Run `node --test` with Node.js 22 or newer. To review the app, serve this directory with a static HTTP server, for example `python -m http.server 8000`, then open `http://localhost:8000/`. A secure origin or localhost is required for service worker installation. The app has no build dependencies.

The review branch is for source review. The intended production host is GitHub Pages. Publish only after the owner approves the reviewed version.

## Market data and storage

Gold API supplies USD spot prices per troy ounce. ExchangeRate-API supplies daily FX. Markets shows provider timestamps. Example rates cover the first use without a network connection, and the last successful refresh is retained in browser storage. Record a purchase to freeze its NZD cost. Manual rates remain in effect until you refresh Markets.

Browser storage is specific to the origin and browser profile. Use Settings to export a JSON backup before switching devices or origins. Excel export uses SpreadsheetML XML. The original V4 preview storage schema is pending verification.
