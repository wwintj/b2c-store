export function getMailConfig() {
  return {
    user: process.env.GMAIL_USER,
    from: process.env.MAIL_FROM
  };
}

// TODO: Wire Nodemailer with Gmail App Password for transactional email.
