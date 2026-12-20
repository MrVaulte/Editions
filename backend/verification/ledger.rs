//! Single-gift, single-step reference for demo sales. All amounts are GRAM hundredths.
//! An absent result rejects the entire step. The caller must commit it atomically.
const LIMIT: i64 = 99_999_999;
type User = u64;

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
struct Offer {
    owner: Option<User>, // None denotes primary inventory.
    revision: i64,
    price: i64, // Zero means unlisted.
}

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
struct Wallet {
    id: User,
    balance: i64,
}

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
struct Sale {
    offer: Offer,
    buyer: Wallet,
    seller: Option<Wallet>,
}

fn purchase(mut state: Sale, quoted: Offer) -> Option<Sale> {
    let Offer {
        owner,
        revision,
        price,
    } = state.offer;
    let valid = 0..=LIMIT;
    if quoted != state.offer
        || revision < 0
        || !(1..=LIMIT).contains(&price)
        || state.seller.map(|w| w.id) != owner
        || owner == Some(state.buyer.id)
        || !valid.contains(&state.buyer.balance)
        || state.buyer.balance < price
    {
        return None;
    }
    if let Some(seller) = &mut state.seller {
        if !valid.contains(&seller.balance) || seller.balance > LIMIT.checked_sub(price)? {
            return None;
        }
        seller.balance = seller.balance.checked_add(price)?;
    }
    state.buyer.balance = state.buyer.balance.checked_sub(price)?;
    state.offer = Offer {
        owner: Some(state.buyer.id),
        revision: revision.checked_add(1)?,
        price: 0,
    };
    Some(state)
}

fn main() {
    let offer = Offer {
        owner: Some(2),
        revision: 1,
        price: 999_900,
    };
    let sale = Sale {
        offer,
        buyer: Wallet {
            id: 1,
            balance: 1_250_000,
        },
        seller: Some(Wallet { id: 2, balance: 0 }),
    };
    println!("{:?}", purchase(sale, offer).expect("valid demo sale"));
}

#[cfg(test)]
mod tests {
    use super::*;
    const OFFER: Offer = Offer {
        owner: Some(2),
        revision: 7,
        price: 135,
    };
    const SALE: Sale = Sale {
        offer: OFFER,
        buyer: Wallet {
            id: 1,
            balance: 500,
        },
        seller: Some(Wallet {
            id: 2,
            balance: 700,
        }),
    };

    #[test]
    fn resale_conserves_money_and_consumes_quote() {
        let next = purchase(SALE, OFFER).unwrap();
        assert_eq!(next.buyer.balance, 365);
        assert_eq!(next.seller.unwrap().balance, 835);
        assert_eq!(
            next.offer,
            Offer {
                owner: Some(1),
                revision: 8,
                price: 0
            }
        );
        let competing = Sale {
            offer: next.offer,
            buyer: Wallet {
                id: 3,
                balance: 500,
            },
            seller: Some(next.buyer),
        };
        assert_eq!(purchase(competing, OFFER), None);
        assert_eq!(purchase(competing, competing.offer), None);
    }

    #[test]
    fn primary_debits_once_without_a_seller_credit() {
        let offer = Offer {
            owner: None,
            revision: 0,
            price: 500,
        };
        let next = purchase(
            Sale {
                offer,
                seller: None,
                ..SALE
            },
            offer,
        )
        .unwrap();
        assert_eq!(next.buyer.balance, 0);
        assert_eq!(next.seller, None);
        assert_eq!(
            next.offer,
            Offer {
                owner: Some(1),
                revision: 1,
                price: 0
            }
        );
        assert_eq!(purchase(next, offer), None);
    }

    #[test]
    fn stale_terms_wrong_account_and_self_purchase_fail() {
        for quote in [
            Offer {
                price: 134,
                ..OFFER
            },
            Offer {
                price: 136,
                ..OFFER
            },
            Offer {
                revision: 6,
                ..OFFER
            },
            Offer {
                owner: Some(3),
                ..OFFER
            },
        ] {
            assert_eq!(purchase(SALE, quote), None);
        }
        for state in [
            Sale {
                buyer: SALE.seller.unwrap(),
                ..SALE
            },
            Sale {
                seller: None,
                ..SALE
            },
            Sale {
                seller: Some(SALE.buyer),
                ..SALE
            },
        ] {
            assert_eq!(purchase(state, OFFER), None);
        }
    }

    #[test]
    fn invalid_numbers_and_revision_overflow_fail() {
        for price in [-1, 0, 501, LIMIT + 1, i64::MAX] {
            let offer = Offer { price, ..OFFER };
            assert_eq!(purchase(Sale { offer, ..SALE }, offer), None);
        }
        for revision in [-1, i64::MAX] {
            let offer = Offer { revision, ..OFFER };
            assert_eq!(purchase(Sale { offer, ..SALE }, offer), None);
        }
    }

    #[test]
    fn boundary_matrix() {
        for a in [-1, 0, 1, 135, LIMIT - 1, LIMIT, LIMIT + 1] {
            for b in [-1, 0, 1, LIMIT - 135, LIMIT - 1, LIMIT, i64::MAX] {
                for price in [1, 135, LIMIT] {
                    let offer = Offer { price, ..OFFER };
                    let state = Sale {
                        offer,
                        buyer: Wallet { id: 1, balance: a },
                        seller: Some(Wallet { id: 2, balance: b }),
                    };
                    let result = purchase(state, offer);
                    assert_eq!(
                        result.is_some(),
                        (price..=LIMIT).contains(&a) && (0..=LIMIT - price).contains(&b)
                    );
                    if let Some(after) = result {
                        assert_eq!(after.buyer.balance + after.seller.unwrap().balance, a + b);
                    }
                }
            }
        }
    }
}
