module Ledger

// Integer hundredths of demo GRAM. This models one accepted resale.
let transfer (buyer seller price:int) : Tot (int & int) =
  (buyer - price, seller + price)

let resale_safe (buyer seller price:int)
  : Lemma
    (requires (0 < price /\ price <= buyer /\ buyer <= 99999999 /\
               0 <= seller /\ seller <= 99999999 - price))
    (ensures (let (b, s) = transfer buyer seller price in
              0 <= b /\ b <= 99999999 /\ 0 <= s /\ s <= 99999999 /\
              b + s == buyer + seller))
  = ()
