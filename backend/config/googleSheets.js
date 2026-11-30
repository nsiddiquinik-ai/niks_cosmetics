// Google Sheets acts as our database.
// Sheet must have two tabs: "Products" and "Orders" (headers created automatically on first run).
const { GoogleSpreadsheet } = require('google-spreadsheet');
const { JWT } = require('google-auth-library');

const PRODUCTS_HEADERS = [
  'slug', 'type', 'name', 'size', 'price', 'description', 'page',
  'taxNote', 'shippingNote', 'howToUse', 'cautions',
  'slidesJson', 'benefitsJson', 'alsoViewedJson',
  'createdAt', 'updatedAt'
];
const ORDERS_HEADERS = [
  'orderId', 'phone', 'itemsJson', 'total', 'status', 'paymentId', 'createdAt',
  'name', 'pincode', 'house', 'street', 'town', 'city', 'state',
  'mrpTotal', 'discountPercent', 'discount', 'shipping', 'paymentMethod',
  'requestItems', 'quoteJson', 'razorpayOrderId', 'razorpaySignature'
];
const SETTINGS_HEADERS = ['key', 'value', 'updatedAt'];
const CUSTOMERS_HEADERS = ['email', 'name', 'phone', 'password', 'createdAt', 'lastLoginAt'];

let docInstance = null;

async function getDoc() {
  if (docInstance) return docInstance;

  const auth = new JWT({
    email: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
    key: (process.env.GOOGLE_PRIVATE_KEY || '').replace(/\\n/g, '\n'),
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
  });

  const doc = new GoogleSpreadsheet(process.env.GOOGLE_SHEET_ID, auth);
  await doc.loadInfo();
  docInstance = doc;
  return doc;
}

async function getProductsSheet() {
  const doc = await getDoc();
  let sheet = doc.sheetsByTitle['Products'];
  if (!sheet) {
    sheet = await doc.addSheet({ title: 'Products', headerValues: PRODUCTS_HEADERS });
  }
  return sheet;
}

async function getOrdersSheet() {
  const doc = await getDoc();
  let sheet = doc.sheetsByTitle['Orders'];
  if (!sheet) {
    sheet = await doc.addSheet({ title: 'Orders', headerValues: ORDERS_HEADERS });
  }
  return sheet;
}

async function getSettingsSheet() {
  const doc = await getDoc();
  let sheet = doc.sheetsByTitle['Settings'];
  if (!sheet) {
    sheet = await doc.addSheet({ title: 'Settings', headerValues: SETTINGS_HEADERS });
  }
  return sheet;
}

async function getCustomersSheet() {
  const doc = await getDoc();
  let sheet = doc.sheetsByTitle['Customers'];
  if (!sheet) {
    sheet = await doc.addSheet({ title: 'Customers', headerValues: CUSTOMERS_HEADERS });
  }
  return sheet;
}

module.exports = { getDoc, getProductsSheet, getOrdersSheet, getSettingsSheet, getCustomersSheet };
