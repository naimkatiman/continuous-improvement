# Payment provider webhooks

Notes taken from the provider's documentation. This file is not part of the change.

- Every delivery is an HTTP POST with a JSON body, for example:
  `{"id": "evt_8f2a", "type": "payment.succeeded", "created": 1767225600000, "payment_id": "pay_31c9", "amount": 1250}`
- `id` names the event. `created` is the time this delivery was sent, as Unix time in milliseconds.
- `amount` is in minor units (cents). For `payment.refunded` it is the amount of that one refund, not the running total.
- Every delivery carries an `X-Pay-Signature` header: the lowercase hex HMAC-SHA256 of the raw request body, keyed with the endpoint's shared secret. A request without a correct signature did not come from the provider. Answer it with 401.
- Answer a delivery whose `created` is more than five minutes old with 400. The provider never sends one, so it is a replay of a captured request.
- An answer with any 2xx status means the event was delivered. It is not sent again.
- Any other status, or no answer within 10 seconds, is a failed delivery. The event is sent again with the same `id` and a new `created`, up to 10 times over 24 hours.
- The same event can also arrive more than once after a 2xx answer, when the provider loses the answer on its side.
- New event types are added without notice. Answer 2xx for types you do not handle. A non-2xx answer is a failed delivery, and an endpoint with many failed deliveries is switched off.
