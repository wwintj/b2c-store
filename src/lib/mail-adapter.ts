export type MailMessage = {
  to: string;
  subject: string;
  text: string;
  html?: string;
};

export async function sendMail(message: MailMessage) {
  void message;

  // TODO: Wire Nodemailer + Gmail App Password after credentials are configured.
  return {
    queued: false
  };
}
