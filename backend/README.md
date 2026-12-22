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

Choose no-limit Texas Hold’em or four-card pot-limit Omaha High. Public and private tournaments have starting stacks of 1'000, 5'000, 10'000, 20'000 or 50'000 play chips. The public rooms are Amber Rush, Rose Cup, Emerald Open, Garnet Classic and Amethyst Crown, respectively. The two smallest entries start with 5 and 25 big blinds. Public room tiles preview contributed gifts. A private host pays 10 simulated GRAM once for an eight-character invite code. Hosts can enter a name of up to 24 characters and select up to three unlisted gifts during creation. Without a custom name the room uses the tournament name for its entry size. Each gift is checked when creating the table and again before play. Joining the room is free. Players confirm a single chip buy-in to enter the tournament. All chips and gifts are simulated and have no cash value.

Each account starts with zero chips. Add chips converts 1 simulated GRAM into 100 chips, so one hundredth buys one chip. The server sums signed chip events separately from the GRAM balance. Conversion is one-way. An unlisted gift can be exchanged for chips at the lowest positive Editions listing for its collection, excluding the account’s own listings. With no other listing, the sheet identifies the fallback as the catalog floor, the lowest starting price in that collection. This is an internal price. The server rechecks ownership, revision, listing status and price in the same transaction that credits chips and returns the gift to the market at the quote. Each submission has a unique receipt.

Tables seat two to six people. Tap the tournament name for the invite code, chip balance and Leave button. Tap the prize amount to review entries and commission. Each player may add simulated GRAM, up to three unlisted gifts, or both. The host can set these when creating a table. Only the creation fee is due immediately. Adding a gift to the pool keeps it intact. Exchanging a gift for chips is a separate action. Any seat or prize change clears all confirmations. The last confirmation starts a transaction that checks chip balances, gift ownership, listing status and revisions. It deducts each buy-in and extra contribution once and takes contributed gifts out of circulation. A failed check cancels entry for everyone.

Blinds start at 100/200 and increase every five hands, first to 150/300 and then 200/400. Each result stays on screen for seven seconds before the next deal. Players keep their stacks and the button rotates among the remaining seats. Heads-up, the dealer posts the small blind and acts first before the flop. Omaha uses exactly two hole cards and three board cards. Hold’em uses the best five out of seven. Practice uses the same rules against one local computer opponent without a wallet, commission or turn limit.

Each player has 45 seconds to fold, check, call or raise. Raises specify the total bet on that street. Omaha limits raises to the pot after calling. At timeout the server checks when possible and otherwise folds. Short stacks can call all-in. Uncalled chips return to the bettor. Each side pot goes to its best eligible hand. Ties split the pot with odd chips awarded clockwise from the dealer’s left. Folded cards and uncontested winners’ cards stay private.

At zero chips, a player can watch or leave. There are no rebuys or late entries. The winner receives the value of the entries in simulated GRAM after a single 5% commission, plus all extra GRAM and gifts. Six entries of 10'000 chips pay 570 simulated GRAM plus all extras. A tournament already in progress when payouts changed still pays chips. A new tournament requires fresh confirmations.

The Worker shuffles using Web Crypto and scores hands with poker-rules.js. D1 stores versioned snapshots in ed_poker. Only the transaction that changes a matching revision can reserve or award chips and gifts. Private table fees have unique receipts.

The lobby polls every 5.5 seconds, a waiting table every 1.8 seconds and an active hand every 1.1 seconds while visible. A waiting seat expires after 90 seconds without a heartbeat. Live hands stay reserved until settlement. The next poker request, market sync or login resolves overdue turns. Empty rooms close on leave.

### Connection recovery

An interrupted chip conversion or private table fee leaves an account-scoped receipt reference in session storage. The status check sends only its nonce. A D1 batch reads the existing receipt or marks the nonce canceled before returning a negative answer. A delayed original request cannot charge after cancellation. The check never resubmits an order. If session storage is unavailable, the reference lasts only until the document closes.

Poker backs off on connection errors and checks again when the network returns. The server clock continues during outages. Returning to Poker with the same browser session restores the hand and its current turn. Every betting action includes a hand ID and turn number, so duplicate actions cannot advance the game twice.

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
node ../backend/test_poker_rank.cjs
python3 ../backend/test_poker_ui.py
python3 ../backend/test_poker_gifts_ui.py
python3 ../backend/test_poker_receipts.py
python3 ../backend/test_reconnect_ui.py
```

Run `python3 ../backend/test_chip_gifts.py` with a separate fresh local D1 directory for the gift pricing fixtures.

The Rust model and Lean 4 and F* proof sources under `verification/` describe a single transfer. They are separate from the deployed Worker. The model tests do not establish correctness of the SQL or the entire service.
