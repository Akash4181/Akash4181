(() => {
  const config = window.PORTFOLIO_SUPABASE_CONFIG;
  const loginForm = document.getElementById('inboxLoginForm');
  const signOutButton = document.getElementById('inboxSignOut');
  const status = document.getElementById('inboxStatus');
  const inboxContent = document.getElementById('inboxContent');
  const submissionList = document.getElementById('submissionList');
  if (!loginForm || !signOutButton || !status || !inboxContent || !submissionList) return;

  const configured = config
    && typeof config.url === 'string'
    && config.url.startsWith('https://')
    && typeof config.publishableKey === 'string'
    && config.publishableKey.length > 20
    && !config.publishableKey.includes('YOUR_')
    && window.supabase
    && typeof window.supabase.createClient === 'function';
  if (!configured) {
    status.textContent = 'Set up the Supabase project and public configuration before using the inbox.';
    loginForm.hidden = true;
    return;
  }

  const client = window.supabase.createClient(config.url, config.publishableKey);
  const dateFormatter = new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short'
  });
  const gmailComposeUrl = (recipient, subject) => {
    const url = new URL('https://mail.google.com/mail/');
    url.search = new URLSearchParams({ view: 'cm', fs: '1', to: recipient, su: subject }).toString();
    return url.toString();
  };

  const setBusy = (busy) => {
    loginForm.querySelector('button[type="submit"]').disabled = busy;
    signOutButton.disabled = busy;
  };

  const renderMessages = (messages) => {
    submissionList.replaceChildren();
    if (messages.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'inbox-empty';
      empty.textContent = 'No messages yet. New contact form submissions will appear here.';
      submissionList.append(empty);
      return;
    }

    messages.forEach((message) => {
      const card = document.createElement('article');
      card.className = 'submission-card';

      const header = document.createElement('div');
      header.className = 'submission-head';
      const sender = document.createElement('div');
      const name = document.createElement('h3');
      name.textContent = message.name;
      const email = document.createElement('a');
      email.className = 'submission-email';
      email.href = gmailComposeUrl(message.email, 'Reply to your portfolio message - Akash PP');
      email.target = '_blank';
      email.rel = 'noopener noreferrer';
      email.textContent = message.email;
      const reply = document.createElement('a');
      reply.className = 'submission-reply';
      reply.href = gmailComposeUrl(message.email, 'Reply to your portfolio message - Akash PP');
      reply.target = '_blank';
      reply.rel = 'noopener noreferrer';
      reply.textContent = 'Reply by email ↗';
      sender.append(name, email, reply);

      const date = document.createElement('time');
      date.dateTime = message.created_at;
      date.textContent = dateFormatter.format(new Date(message.created_at));
      header.append(sender, date);

      const body = document.createElement('p');
      body.className = 'submission-message';
      body.textContent = message.message;
      card.append(header, body);
      submissionList.append(card);
    });
  };

  const loadInbox = async (session) => {
    if (!session) return;
    inboxContent.hidden = true;
    status.textContent = 'Checking inbox access…';
    const { data: membership, error: membershipError } = await client
      .from('contact_admins')
      .select('user_id')
      .eq('user_id', session.user.id)
      .maybeSingle();
    if (membershipError) throw membershipError;
    if (!membership) {
      await client.auth.signOut();
      loginForm.hidden = false;
      status.textContent = 'This account is not authorized to view the inbox.';
      return;
    }

    const { data: messages, error: messagesError } = await client
      .from('contact_submissions')
      .select('id, name, email, message, created_at')
      .order('created_at', { ascending: false })
      .limit(100);
    if (messagesError) throw messagesError;

    renderMessages(messages);
    loginForm.hidden = true;
    inboxContent.hidden = false;
    status.textContent = `Showing the latest ${messages.length} message${messages.length === 1 ? '' : 's'}.`;
  };

  loginForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!loginForm.reportValidity()) return;
    setBusy(true);
    status.textContent = 'Signing in…';
    const data = new FormData(loginForm);
    try {
      const { data: result, error } = await client.auth.signInWithPassword({
        email: String(data.get('email') || '').trim(),
        password: String(data.get('password') || '')
      });
      if (error) throw error;
      await loadInbox(result.session);
    } catch (error) {
      console.error('Could not open private inbox:', error);
      loginForm.hidden = false;
      inboxContent.hidden = true;
      status.textContent = error.message || 'Could not sign in or load messages. Please try again.';
    } finally {
      setBusy(false);
    }
  });

  signOutButton.addEventListener('click', async () => {
    setBusy(true);
    try {
      const { error } = await client.auth.signOut();
      if (error) throw error;
      inboxContent.hidden = true;
      loginForm.hidden = false;
      loginForm.reset();
      status.textContent = 'Signed out.';
    } catch (error) {
      console.error('Could not sign out from private inbox:', error);
      status.textContent = error.message || 'Could not sign out. Please try again.';
    } finally {
      setBusy(false);
    }
  });

  client.auth.getSession().then(({ data, error }) => {
    if (error) {
      console.error('Could not restore inbox session:', error);
      status.textContent = 'Could not check the saved sign-in. Please sign in again.';
      return;
    }
    if (data.session) {
      loadInbox(data.session).catch((loadError) => {
        console.error('Could not load private inbox:', loadError);
        status.textContent = loadError.message || 'Could not load messages. Please sign in again.';
      });
    }
  }).catch((error) => {
    console.error('Could not check inbox session:', error);
    status.textContent = 'Could not check the saved sign-in. Please sign in again.';
  });
})();
