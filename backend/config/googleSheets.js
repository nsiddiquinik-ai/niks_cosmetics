// Google Sheets acts as our database.
// Sheet must have two tabs: "Products" and "Orders" (headers created automatically on first run).
const { GoogleSpreadsheet } = require('google-spreadsheet');
const { JWT } = require('google-auth-library');

const PRODUCTS_HEADERS = [
  'slug', 'type', 'name', 'size', 'price', 'description', 'page',
  'taxNote', 'shippingNote', 'howToUse', 'cautions',
  'slidesJson', 'benefitsJson', 'alsoViewedJson',
  'inStock', 'createdAt', 'updatedAt'
];
const ORDERS_HEADERS = [
  'orderId', 'phone', 'itemsJson', 'total', 'status', 'paymentId', 'createdAt',
  'name', 'pincode', 'house', 'street', 'town', 'city', 'state',
  'mrpTotal', 'discountPercent', 'discount', 'shipping', 'paymentMethod',
  'requestItems', 'quoteJson', 'razorpayOrderId', 'razorpaySignature'
];
const SETTINGS_HEADERS = ['key', 'value', 'updatedAt'];
const CUSTOMERS_HEADERS = ['email', 'name', 'password', 'createdAt', 'lastLoginAt'];
const REVIEWS_HEADERS = ['product', 'name', 'email', 'rating', 'text', 'createdAt'];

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
    return sheet;
  }

  // Same self-healing check as Customers/Reviews: a column added to
  // PRODUCTS_HEADERS later (like inStock) needs to appear on a sheet
  // that already existed before that column was introduced.
  await sheet.loadHeaderRow();
  const missing = PRODUCTS_HEADERS.filter((h) => !sheet.headerValues.includes(h));
  if (missing.length) {
    await sheet.setHeaderRow([...sheet.headerValues, ...missing]);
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
    return sheet;
  }

  // The header row can be edited by hand in the sheet (e.g. adding a new
  // column) while the server keeps running. Always re-read the actual
  // header row and add any column CUSTOMERS_HEADERS expects but the sheet
  // is missing, so a manually-added column is never silently ignored and
  // a write never gets dropped because of a stale cached header list.
  await sheet.loadHeaderRow();
  const missing = CUSTOMERS_HEADERS.filter((h) => !sheet.headerValues.includes(h));
  if (missing.length) {
    await sheet.setHeaderRow([...sheet.headerValues, ...missing]);
  }
  return sheet;
}

async function getReviewsSheet() {
  const doc = await getDoc();
  let sheet = doc.sheetsByTitle['Reviews'];
  if (!sheet) {
    sheet = await doc.addSheet({ title: 'Reviews', headerValues: REVIEWS_HEADERS });
    return sheet;
  }

  await sheet.loadHeaderRow();
  const missing = REVIEWS_HEADERS.filter((h) => !sheet.headerValues.includes(h));
  if (missing.length) {
    await sheet.setHeaderRow([...sheet.headerValues, ...missing]);
  }
  return sheet;
}

module.exports = {
  getDoc, getProductsSheet, getOrdersSheet, getSettingsSheet, getCustomersSheet, getReviewsSheet,
};
