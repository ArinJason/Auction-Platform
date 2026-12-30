const { BrevoClient } = require('@getbrevo/brevo');

let client;

const getEmailClient = () => {
  const apiKey = process.env.BREVO_API_KEY;
  const senderEmail = process.env.BREVO_SENDER_EMAIL;
  if (!apiKey || !senderEmail) return null;

  if (!client) {
    client = new BrevoClient({ apiKey });
  }
  return client;
};

const sendAuctionWonEmail = async ({ email, name, productTitle, bidAmount }) => {
  const emailClient = getEmailClient();
  if (!emailClient) {
    console.warn('Auction winner email not sent: configure BREVO_API_KEY and BREVO_SENDER_EMAIL.');
    return false;
  }

  const senderName = process.env.BREVO_SENDER_NAME || 'AuctionX';
  const amount = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(bidAmount);

  await emailClient.transactionalEmails.sendTransacEmail({
    subject: `You won ${productTitle}`,
    textContent: `Congratulations${name ? `, ${name}` : ''}! You won "${productTitle}" with a bid of ${amount}. Sign in to AuctionX to view your auction details.`,
    sender: { name: senderName, email: process.env.BREVO_SENDER_EMAIL },
    to: [{ email, ...(name ? { name } : {}) }],
  });
  return true;
};

module.exports = { sendAuctionWonEmail };
