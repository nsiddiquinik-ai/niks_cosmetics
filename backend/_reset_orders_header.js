require('dotenv').config();
const { getDoc } = require('./config/googleSheets');

const NEW_HEADERS = [
  'orderId', 'phone', 'itemsJson', 'total', 'status', 'paymentId', 'createdAt',
  'name', 'pincode', 'house', 'street', 'town', 'city', 'state',
  'mrpTotal', 'discountPercent', 'discount', 'shipping', 'paymentMethod',
  'requestItems', 'quoteJson', 'razorpayOrderId', 'razorpaySignature'
];

(async () => {
  const doc = await getDoc();
  const sheet = doc.sheetsByTitle['Orders'];
  if (!sheet) {
    console.log('No existing Orders tab found — a fresh one will be created automatically with correct headers next time an order is placed.');
    return;
  }
  await sheet.setHeaderRow(NEW_HEADERS);
  console.log('Updated Orders tab header row to the new schema.');
})().catch((err) => {
  console.error('FAILED:', err.message);
  process.exit(1);
});
