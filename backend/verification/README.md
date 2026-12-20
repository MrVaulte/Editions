# Single-gift sale checks

Run in this directory with Rust 2021 support, Lean 4 with Std and F* with its supported Z3.

```sh
rustc --edition=2021 -D warnings ledger.rs -o /tmp/editions-sale
/tmp/editions-sale
rustc --edition=2021 -D warnings --test ledger.rs -o /tmp/editions-tests
/tmp/editions-tests
lean Ledger.lean
fstar.exe Ledger.fst
```

The Rust reference models one selected gift from a consistent database snapshot. The buyer and seller IDs stand for distinct accounts. Balances and prices use integer hundredths of demo GRAM. A successful sale changes owner, clears the listing and increments the revision. A rejected transition returns `None` with no writes. The quoted owner is the owner at the quoted revision. The database must advance that revision on every sale and listing change.

Lean and F* state the arithmetic claim for an accepted resale. If the buyer can pay a positive price and the seller has capacity, each resulting balance remains in range and their sum stays constant. A primary sale has no seller wallet and reduces the sum of user balances by its price.

These statements cover the arithmetic in isolation. Rust tests check additional guards. SQL atomicity, cart aggregation, request replay and correspondence between implementations require separate integration tests.
