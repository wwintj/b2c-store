export function getMailConfig() {
  return {
    user: process.env.GMAIL_USER,
    password: process.env.GMAIL_APP_PASSWORD,
    from: process.env.MAIL_FROM
  };
}
