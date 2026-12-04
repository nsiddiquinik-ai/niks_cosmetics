const express = require('express');
const crypto = require('crypto');
const { randomUUID } = require('crypto');
const razorpay = require('../config/razorpay');
const { getOrdersSheet, getSettingsSheet } = require('../config/googleSheets');
const catalogStore = require('../config/catalogStore');
const { getSection } = require('../config/sectionStore');
const requireAdmin = require('../middleware/adminAuth');

const router = express.Router();

// Fallbacks only - the real numbers always come from the Settings sheet
// (admin > Offer line / Shipping settings), the same ones /api/settings
// serves to the frontend, so an order can never be priced on different
// numbers than what the customer was shown on the cart/checkout page.
const DEFAULT_FIRST_ORDER_PERCENT = 10;
const DEFAULT_FREE_SHIPPING_AT = 999;
const DEFAULT_SHIPPING_FEE = 80;

async function readSiteSettings() {
  try {
    const sheet = await getSettingsSheet();
    const rows = await sheet.getRows();
    const settings = {};
    rows.forEach((r) => { settings[r.get('key')] = r.get('value'); });
    const firstOrderPercent = Number(settings.first_order_percent);
    const freeShippingAt = Number(settings.free_shipping_threshold);
    const shippingFee = Number(settings.shipping_fee);
    return {
      firstOrderPercent: Number.isFinite(firstOrderPercent) && firstOrderPercent >= 0 ? firstOrderPercent : DEFAULT_FIRST_ORDER_PERCENT,
      freeShippingAt: Number.isFinite(freeShippingAt) && freeShippingAt > 0 ? freeShippingAt : DEFAULT_FREE_SHIPPING_AT,
      shippingFee: Number.isFinite(shippingFee) && shippingFee >= 0 ? shippingFee : DEFAULT_SHIPPING_FEE,
    };
  } catch (err) {
    console.error('settings read failed, using defaults:', err.message);
    return { firstOrderPercent: DEFAULT_FIRST_ORDER_PERCENT, freeShippingAt: DEFAULT_FREE_SHIPPING_AT, shippingFee: DEFAULT_SHIPPING_FEE };
  }
}

// The real product catalog — now the same Google Sheets "Products" tab the
// admin dashboard edits (via catalogStore.js), not the local JSON file.
async function readCatalogProducts() {
  try {
    const data = await catalogStore.loadCatalog();
    return data.products || [];
  } catch (err) {
    console.error('catalog read failed:', err.message);
    return [];
  }
}

function normalizeMobile(mobile) {
  return String(mobile || '').replace(/\D/g, '');
}

// Indian Standard Time, 12-hour clock (e.g. "29 Nov 2026, 9:16 PM") — what
// goes into the Orders sheet's createdAt column, instead of a raw UTC ISO
// timestamp.
const IST_FORMATTER = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  day: '2-digit', month: 'short', year: 'numeric',
  hour: 'numeric', minute: '2-digit', hour12: true,
});
function formatIST(date) {
  return IST_FORMATTER.format(date).replace(/\b(am|pm)\b/i, (m) => m.toUpperCase());
}

// Mirrors the frontend's own date check (js/seasonal.js / js/cart.js) so the
// server and the page the customer sees always agree on whether a seasonal
// offer is currently running.
async function activeSeasonalOffer() {
  try {
    const data = await getSection('seasonal', 'seasonal.json', {});
    const percent = Number(String(data.percentage || '').replace(/[^0-9.]/g, '')) || 0;
    if (!(percent > 0)) return null;
    const today = new Date().toISOString().slice(0, 10);
    if (data.from && today < data.from) return null;
    if (data.to && today > data.to) return null;
    return { label: data.title || 'Seasonal offer', percent };
  } catch (err) {
    return null;
  }
}

// A customer counts as a first-time buyer until a PAID order with their
// phone number already exists in the sheet. Pending (unpaid/abandoned)
// orders don't count against them.
async function isFirstOrderMobile(mobile) {
  const target = normalizeMobile(mobile);
  if (!target) return true;
  const ordersSheet = await getOrdersSheet();
  const rows = await ordersSheet.getRows();
  return !rows.some((r) => r.get('status') === 'paid' && normalizeMobile(r.get('phone')) === target);
}

async function resolveDiscount(mobile, subtotal, settings) {
  const seasonal = await activeSeasonalOffer();
  if (seasonal) return { label: seasonal.label, percent: seasonal.percent };
  const firstOrder = await isFirstOrderMobile(mobile);
  if (firstOrder) return { label: 'First order', percent: settings.firstOrderPercent };
  return { label: '', percent: 0 };
}

// Fields collected by the real checkout.html form.
// body: { items: [{ id, qty }], name, mobile, house, street, locality, pin, city, state }
//
// The order is saved to the Orders sheet immediately, as status "pending" —
// before Razorpay is even involved. This means a lead is never lost even if
// the customer abandons payment, and the Sheets integration can be verified
// without Razorpay being configured yet. Once Razorpay IS configured, the
// same request also creates a Razorpay order so the frontend can open the
// payment popup; /verify below then flips this same row to "paid".
router.post('/create', async (req, res) => {
  try {
    const { items, name, mobile, house, street, locality, pin, city, state } = req.body;
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'items are required' });
    }

    const products = await readCatalogProducts();

    let subtotal = 0;
    const resolvedItems = [];
    for (const it of items) {
      const product = products.find((p) => p.slug === it.id);
      if (!product) return res.status(400).json({ error: `Product ${it.id} not found` });
      if (product.inStock === false) return res.status(400).json({ error: `${product.name} is currently out of stock` });
      const price = Number(product.price || 0);
      const qty = Number(it.qty) || 1;
      subtotal += price * qty;
      resolvedItems.push({ id: product.slug, name: product.name, price, qty });
    }

    const settings = await readSiteSettings();
    const discount = await resolveDiscount(mobile, subtotal, settings);
    const discountAmount = subtotal > 0 ? Math.round(subtotal * discount.percent / 100) : 0;
    const shipping = subtotal > 0 && subtotal < settings.freeShippingAt ? settings.shippingFee : 0;
    const total = Math.max(0, subtotal - discountAmount) + shipping;

    const orderId = randomUUID();
    const quote = { subtotal, discountLabel: discount.label, discountPercent: discount.percent, discountAmount, shipping, total };

    const ordersSheet = await getOrdersSheet();
    await ordersSheet.addRow({
      orderId,
      phone: mobile,
      itemsJson: JSON.stringify(resolvedItems),
      total,
      status: 'pending',
      paymentId: '',
      createdAt: "'" + formatIST(new Date()),
      name,
      pincode: pin,
      house,
      street,
      town: locality,
      city,
      state,
      mrpTotal: subtotal,
      discountPercent: discount.percent,
      discount: discountAmount,
      shipping,
      paymentMethod: 'Razorpay',
      requestItems: JSON.stringify(items),
      quoteJson: JSON.stringify(quote),
      razorpayOrderId: '',
      razorpaySignature: '',
    });

    const amountPaise = Math.round(total * 100);
    if (amountPaise < 100) {
      return res.status(400).json({ error: 'Order amount is too small to charge' });
    }

    let razorpayOrder = null;
    try {
      razorpayOrder = await razorpay.orders.create({
        amount: amountPaise, // paise
        currency: 'INR',
        receipt: orderId,
      });
    } catch (rpErr) {
      // Razorpay isn't configured yet (or the API call failed) — the order is
      // already safely saved above as "pending", so just tell the frontend
      // payment isn't available right now instead of failing the request.
      const reason = (rpErr && rpErr.error && rpErr.error.description) || rpErr.message || JSON.stringify(rpErr);
      console.error('Razorpay order creation skipped:', reason);
      return res.json({
        orderId,
        razorpayConfigured: false,
        subtotal, discountAmount, discountLabel: discount.label, discountPercent: discount.percent, shipping, totalAmount: total,
        items: resolvedItems,
        name, mobile, house, street, locality, pin, city, state,
      });
    }

    res.json({
      orderId,
      razorpayConfigured: true,
      razorpayOrderId: razorpayOrder.id,
      amount: razorpayOrder.amount,
      currency: razorpayOrder.currency,
      keyId: process.env.RAZORPAY_KEY_ID,
      subtotal, discountAmount, discountLabel: discount.label, discountPercent: discount.percent, shipping, totalAmount: total,
      items: resolvedItems,
      name, mobile, house, street, locality, pin, city, state,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create order' });
  }
});

// POST /api/orders/verify - public - called after Razorpay Checkout succeeds on the frontend
// Finds the pending order row (created in /create above) by orderId and flips it to "paid".
router.post('/verify', async (req, res) => {
  try {
    const { orderId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

    const expectedSignature = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');

    if (expectedSignature !== razorpay_signature) {
      return res.status(400).json({ error: 'Payment verification failed' });
    }

    const ordersSheet = await getOrdersSheet();
    const orderRows = await ordersSheet.getRows();
    const orderRow = orderRows.find((r) => r.get('orderId') === orderId);
    if (!orderRow) return res.status(404).json({ error: 'Order not found' });

    orderRow.set('razorpayOrderId', razorpay_order_id);
    orderRow.set('paymentId', razorpay_payment_id);
    orderRow.set('razorpaySignature', razorpay_signature);
    orderRow.set('status', 'paid');
    await orderRow.save();

    res.json({ success: true, orderId });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Order verification failed' });
  }
});

// GET /api/orders/discount?mobile=...&subtotal=... - public
// Lets the checkout page show the correct discount (first-order 10%, a live
// seasonal offer, or none) before the order is actually submitted.
router.get('/discount', async (req, res) => {
  try {
    const mobile = req.query.mobile || '';
    const subtotal = Number(req.query.subtotal) || 0;
    const settings = await readSiteSettings();
    const discount = await resolveDiscount(mobile, subtotal, settings);
    const discountAmount = subtotal > 0 ? Math.round(subtotal * discount.percent / 100) : 0;
    res.json({ label: discount.label, percent: discount.percent, discountAmount });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to check discount' });
  }
});

// GET /api/orders - admin only - list all orders, exactly as collected at checkout
router.get('/', requireAdmin, async (req, res) => {
  try {
    const sheet = await getOrdersSheet();
    const rows = await sheet.getRows();
    res.json(
      rows.map((r) => ({
        orderId: r.get('orderId'),
        name: r.get('name'),
        phone: r.get('phone'),
        house: r.get('house'),
        street: r.get('street'),
        town: r.get('town'),
        pincode: r.get('pincode'),
        city: r.get('city'),
        state: r.get('state'),
        items: JSON.parse(r.get('itemsJson') || '[]'),
        mrpTotal: r.get('mrpTotal'),
        discountPercent: r.get('discountPercent'),
        discount: r.get('discount'),
        shipping: r.get('shipping'),
        total: r.get('total'),
        paymentMethod: r.get('paymentMethod'),
        paymentId: r.get('paymentId'),
        status: r.get('status'),
        createdAt: r.get('createdAt'),
      }))
    );
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load orders' });
  }
});

module.exports = router;
