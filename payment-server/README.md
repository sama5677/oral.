Payment Backend (Express + Stripe)
===================================

This is a minimal production-ready backend that creates Stripe PaymentIntents and returns a client secret for the frontend.

Features
- Endpoint: `POST /create-payment-intent`
- Accepts decimal amounts (e.g., 167.40), converts to cents
- Returns `clientSecret` and PaymentIntent metadata
- Uses dotenv, CORS, helmet, centralized error handler
- Does NOT accept or process raw card data (Stripe Elements handles card entry)

Quick start
-----------
1. Copy `.env.example` to `.env` and fill `STRIPE_SECRET_KEY` (use a test key during development).

2. Install dependencies (from project root or `payment-server` folder):

```powershell
npm install express stripe dotenv cors helmet
```

3. Run the server:

```powershell
# from workspace root
node payment-server/server.js
# or with nodemon
npx nodemon payment-server/server.js
```

API: /create-payment-intent
---------------------------
POST /create-payment-intent

Request body (JSON):

```json
{
  "amount": 167.40,
  "currency": "usd",        // optional, default: usd
  "metadata": { "orderId": "1234" } // optional
}
```

Response (201):

```json
{
  "clientSecret": "pi_..._secret_...",
  "paymentIntentId": "pi_...",
  "amount": 16740,
  "currency": "usd",
  "status": "requires_payment_method"
}
```

Frontend integration (Stripe Elements)
-------------------------------------
Use the published Stripe.js on the frontend. The frontend should never send raw card details to your server.

Example (browser):

1. Create PaymentIntent on your server

```javascript
// call your backend
const res = await fetch('http://localhost:4242/create-payment-intent', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ amount: 167.40, currency: 'usd', metadata: { orderId: '1234' } })
});
const data = await res.json();
const clientSecret = data.clientSecret;
```

2. Initialize Stripe.js and confirm payment with Elements

```html
<!-- Include Stripe.js -->
<script src="https://js.stripe.com/v3/"></script>
```

```javascript
// In your client-side code
const stripe = Stripe('pk_test_YOUR_PUBLISHABLE_KEY'); // publishable key only
const elements = stripe.elements();
const card = elements.create('card');
card.mount('#card-element');

// On submit
const { error, paymentIntent } = await stripe.confirmCardPayment(clientSecret, {
  payment_method: {
    card: card,
    billing_details: {
      name: 'Customer name',
      email: 'customer@example.com'
    }
  }
});

if (error) {
  // Show error to customer
  console.error(error.message);
} else if (paymentIntent && paymentIntent.status === 'succeeded') {
  // Payment succeeded — show a success message to the customer
  console.log('Payment succeeded');
}
```

Security notes
--------------
- Do NOT store raw card data on your server.
- Use server-side `STRIPE_SECRET_KEY` only for creating PaymentIntents.
- Use environment variables, never hardcode secret keys.

Troubleshooting
---------------
- If you get authentication errors from Stripe, ensure `STRIPE_SECRET_KEY` is correct and starts with `sk_test_` (for test) or `sk_live_` (for production).
- For local development, set `CORS_ORIGIN` to the origin of your frontend app.

License
-------
MIT (example)
