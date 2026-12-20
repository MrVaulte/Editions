import Std

namespace Ledger

-- Integer hundredths of demo GRAM. This models one accepted resale.
def transfer (buyer seller price : Int) : Int × Int :=
  (buyer - price, seller + price)

theorem resale_safe (buyer seller price : Int)
    (positive : 0 < price) (funded : price ≤ buyer)
    (buyerCap : buyer ≤ 99999999) (sellerValid : 0 ≤ seller)
    (room : seller ≤ 99999999 - price) :
    let (b, s) := transfer buyer seller price
    0 ≤ b ∧ b ≤ 99999999 ∧ 0 ≤ s ∧ s ≤ 99999999 ∧
    b + s = buyer + seller := by
  simp only [transfer]
  omega

end Ledger
