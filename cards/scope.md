# Shop scope | HOLD_SCOPE

Does an order number identify a parcel across stores? Only the ordered pair of trusted shop code and exact order text is a key in this contract. Use a tuple, never an unescaped concatenation. ("A-B","7") and ("A","B-7") can both print A-B-7. They are different keys.

Shop codes and order codes must come from the issuing system. For this exercise each is 1–64 ASCII letters, digits or hyphens, beginning with a letter or digit. Scientific notation in order codes is quarantined by policy, even if a store might legitimately use it. Keep case. Reject stray spaces and non-ASCII lookalikes. Never trim, fold case or coerce digits. An unknown shop could hide a duplicate in any shop, so hold the batch and request the original store column.
