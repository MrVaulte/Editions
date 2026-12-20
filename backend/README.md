# Editions demo market

The production entry point is `preview/_worker.js` in Cloudflare Pages advanced mode. The Worker uses Web Crypto and a Cloudflare D1 transaction for the demo ledger. No wallet, Telegram gift transfer, real currency or blockchain signing is involved.

## Activate the shared demo

1. The production binding `DB` in the root `wrangler.toml` points to the existing `editions-demo` D1 database. Preview deployments have no production binding. To use a different dedicated database, change the name and ID under `env.production.d1_databases`.
2. Deploy the main branch with Deploy Editions in GitHub Actions. A change to the configuration file alone needs a manual workflow run.
3. Reopen the app so the beta login starts a shared session.
4. Open the beta in two independent browser profiles. Enter the beta code and open Activity by tapping the balance. Check for the browser account notice. On first use the Worker creates the tables and seeds 128 unique demo gifts.
5. In one profile, buy a gift and relist it from Profile → Portfolio → select the gift → List for sale. In the other profile, look for it at the top of Home, review the listing and tap Purchase. Check the seller’s Activity and the buyer’s portfolio.

Without a DB binding the existing device-only demo stays available. A bound database that fails initialization returns an error. Local activity stays separate and cannot grant ownership in the shared market. New shared accounts receive 12'500 demo GRAM. The demo top-up button creates simulated funds.

## Session and trade boundaries

The shared four-digit code is a light beta gate. Each browser profile gets an independent random 256-bit bearer cookie over HTTPS. The host-only cookie is Secure, HttpOnly and partitioned for embedded clients. The database uses a domain-separated SHA-256 digest of the token. Access expires after 90 days without a successful beta login. Clearing cookies loses access. There is no account recovery or verified Telegram identity. Anyone with the code can create demo profiles. Never use this for assets of value.

The API requires the session and a custom request header. Writes also require same-origin JSON. Every order has a random nonce. A replay with the same body returns the current state without charging twice. A different body with the same nonce conflicts. Transactions verify each unique gift, seller eligibility, price and revision. A failed check or balance constraint rolls back the full basket. A purchase debits the buyer, credits each tester seller, transfers ownership, clears listings, advances revisions and records events in a single D1 batch. Credit amounts, prices and balances use integer hundredths. The balance and single-price limit is 999'999.99 demo GRAM.

The browser polls for changes every eight seconds while active. Updates wait while a trade sheet is open so a changed price requires another review. The activity panel shows up to 100 recent events. The server keeps demo records in D1, including records from expired sessions. Retire the demo data according to your intended retention period.

## Profile

Turnover totals completed purchases and sales for the current market account over its entire history. Credits and listing changes do not count. The profile starts at Collector, reaches Curator at 1,000 GRAM and Patron at 10,000 GRAM. Legend starts at 100,000 GRAM. Each level adds an insight in the level panel, starting with the number of gifts held, then their combined purchase cost, total asking price of active listings, and the largest completed single-gift trade. Last month covers the previous calendar month in UTC. The Telegram photo is display-only and falls back to initials when unavailable.

## Multiplayer poker

The Poker tab offers three public tables and private tables with a random eight-character code. The host deals once two to four people are seated. Tap the cards to hold, then draw once. At 45 seconds a player who has not submitted a draw keeps their original cards. The highest hand wins, ties share the win, and a rematch begins once everyone is ready. If only one player remains during a hand it ends without scoring. Solo practice stays available.

The Pages Worker identifies seats with the existing browser cookie, independently of Telegram profile fields. One active seat is allowed per browser account. Cards are shuffled on the server with Web Crypto. Only seated players receive their own cards, then participants see all remaining hands at showdown. D1 stores a versioned snapshot in ed_poker. Concurrent actions use conditional writes and stale hand IDs are rejected. Only wins at the current table are counted. There are no wagers or writes to market balances, gifts or turnover.

The lobby polls every 5.5 seconds and an open table every 1.8 seconds while visible. Returning to Poker with the same browser session restores an active seat. A seat expires 90 seconds after its last server heartbeat, which updates about every 25 seconds while active. Empty rooms close on leave. Expired rooms are removed on later joins.

## Local verification

From the repository root, use a fresh, disposable local D1 directory. Stay in local mode. The tests create accounts and trades.

```sh
npx wrangler@4 pages dev preview --ip 127.0.0.1 --port 8863 --compatibility-date 2025-11-01 --d1 DB=editions-demo --persist-to .local-demo
```

In another shell, supply the existing beta code as DEMO_CODE, then run the following. The UI test requires Python Playwright and Chromium.

```sh
cd preview
python3 ../backend/test_ledger.py
python3 ../backend/test_ui.py
python3 ../backend/test_poker.py
node ../backend/test_poker_rank.cjs _worker.js
python3 ../backend/test_poker_ui.py
```

The Rust model and Lean 4 and F* proof sources under `verification/` describe a single transfer. They are separate from the deployed Worker. The model tests do not establish correctness of the SQL or the entire service.
