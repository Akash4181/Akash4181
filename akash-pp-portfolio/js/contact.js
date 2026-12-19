(() => {
  const CONTACT_EMAIL = 'parameswaranakash1007@gmail.com';
  const form = document.getElementById('contactForm');
  const feedback = document.getElementById('formFeedback');
  const submitButton = form && form.querySelector('button[type="submit"]');
  if (!form || !feedback || !submitButton) return;

  const config = window.PORTFOLIO_SUPABASE_CONFIG;
  const configured = config
    && typeof config.url === 'string'
    && config.url.startsWith('https://')
    && typeof config.publishableKey === 'string'
    && config.publishableKey.length > 20
    && !config.publishableKey.includes('YOUR_')
    && window.supabase
    && typeof window.supabase.createClient === 'function';
  const client = configured
    ? window.supabase.createClient(config.url, config.publishableKey)
    : null;

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    feedback.textContent = '';
    if (!form.reportValidity()) return;

    const data = new FormData(form);
    if (String(data.get('website') || '').trim()) {
      feedback.textContent = 'Unable to send this message. Please try again.';
      return;
    }

    const name = String(data.get('name') || '').trim();
    const email = String(data.get('email') || '').trim();
    const message = String(data.get('message') || '').trim();
    if (!client) {
      const gmailUrl = new URL('https://mail.google.com/mail/');
      gmailUrl.search = new URLSearchParams({
        view: 'cm',
        fs: '1',
        to: CONTACT_EMAIL,
        su: `Portfolio enquiry from ${name}`,
        body: `Name: ${name}\nEmail: ${email}\n\nMessage:\n${message}`
      }).toString();
      feedback.textContent = 'The private inbox is not connected yet. A Gmail draft is open; press Send in Gmail to reach me. This message is not saved in the website inbox.';
      const gmailLink = document.createElement('a');
      gmailLink.href = gmailUrl.toString();
      gmailLink.target = '_blank';
      gmailLink.rel = 'noopener noreferrer';
      gmailLink.textContent = 'Open Gmail draft';
      feedback.append(document.createTextNode(' '), gmailLink);
      const gmailWindow = window.open(gmailUrl.toString(), '_blank');
      if (gmailWindow) gmailWindow.opener = null;
      return;
    }

    submitButton.disabled = true;
    submitButton.textContent = 'Sending…';
    try {
      const { data: result, error } = await client.functions.invoke('notify-contact', {
        body: {
          name,
          email,
          message,
          website: String(data.get('website') || '').trim()
        }
      });
      if (error) throw error;
      if (!result || result.messageSaved !== true) {
        throw new Error('The contact service did not confirm that the message was saved.');
      }

      form.reset();
      feedback.textContent = result.emailNotificationSent
        ? 'Message saved to my private inbox and an email alert has been sent. Thank you!'
        : 'Message saved to my private inbox, but the email alert could not be sent. I’ll still see it in the inbox.';
    } catch (error) {
      console.error('Could not save contact submission:', error);
      feedback.textContent = error && error.context && error.context.status === 429
        ? 'Too many messages were sent recently. Please try again later or contact me directly.'
        : 'Your message could not be saved. Please email or call me directly using the details above.';
    } finally {
      submitButton.disabled = false;
      submitButton.innerHTML = 'Send message <span aria-hidden="true">↗</span>';
    }
  });
})();
