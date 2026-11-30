const Razorpay = require('razorpay');
let client;
module.exports = {
  orders: {
    create(payload) {
      if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
        throw new Error('Razorpay is not configured');
      }
      client ||= new Razorpay({ key_id: process.env.RAZORPAY_KEY_ID, key_secret: process.env.RAZORPAY_KEY_SECRET });
      return client.orders.create(payload);
    }
  }
};
