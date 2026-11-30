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
    console.log('No existing Orders tab found — a fresh one will be created automatically with the correct headers next time an order is placed.');
    return;
  }
  await sheet.setHeaderRow(NEW_HEADERS);
  console.log('Done! The Orders tab header row now matches the new schema.');
  console.log('The 3 old test rows are still there under the old columns — delete those rows yourself in the Sheet for a clean start (right-click the row number -> Delete rows).');
})().catch((err) => {
  console.error('FAILED:', err.message);
  process.exit(1);
});
