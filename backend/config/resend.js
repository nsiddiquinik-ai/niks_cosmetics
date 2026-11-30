const { Resend } = require('resend');

const resend = new Resend(process.env.RESEND_API_KEY);
const FROM = process.env.RESEND_FROM_EMAIL || 'orders@yourdomain.com';

async function sendOrderConfirmation(toEmail, order) {
  const itemsHtml = order.items
    .map((i) => `<li>${i.name} x${i.qty} - Rs.${i.price * i.qty}</li>`)
    .join('');

  const result = await resend.emails.send({
    from: FROM,
    to: toEmail,
    subject: `Order Confirmed - Niks Cosmetics #${order.orderId}`,
    html: `<h2>Thanks for your order!</h2>
      <p>Order ID: ${order.orderId}</p>
      <ul>${itemsHtml}</ul>
      <p><strong>Total: Rs.${order.totalAmount}</strong></p>
      <p>We'll notify you once it ships.</p>`,
  });
  if (result.error) throw new Error(result.error.message || JSON.stringify(result.error));
  return result;
}

async function sendOtpEmail(toEmail, otp) {
  const result = await resend.emails.send({
    from: FROM,
    to: toEmail,
    subject: 'Your Niks Cosmetics admin login code',
    html: `<p>Your one-time admin login code is:</p>
      <h2 style="letter-spacing:6px;">${otp}</h2>
      <p>This code expires in 5 minutes. If you did not request this, you can ignore this email.</p>`,
  });
  // Resend's SDK resolves normally even on API-level failures - it does NOT throw.
  // Without this check, a rejected send (bad key, unverified domain, restricted recipient, etc.)
  // would look identical to a successful one and we'd never know the email didn't go out.
  if (result.error) throw new Error(result.error.message || JSON.stringify(result.error));
  return result;
}

async function sendCustomerOtpEmail(toEmail, otp) {
  const result = await resend.emails.send({
    from: FROM,
    to: toEmail,
    subject: 'Your Niks Cosmetics verification code',
    html: `<p>Your one-time verification code is:</p>
      <h2 style="letter-spacing:6px;">${otp}</h2>
      <p>This code expires in 10 minutes. If you did not request this, you can ignore this email.</p>`,
  });
  if (result.error) throw new Error(result.error.message || JSON.stringify(result.error));
  return result;
}

module.exports = { resend, sendOrderConfirmation, sendOtpEmail, sendCustomerOtpEmail };
