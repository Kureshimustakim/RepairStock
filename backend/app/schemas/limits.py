"""Upper limits for numbers sent to the server, so a typo or a made-up
request can't save an amount too big to store (MongoDB keeps 64-bit numbers)."""
MAX_AMOUNT = 100_000_000_000  # paise = Rs 100 crore
MAX_QTY = 100_000
