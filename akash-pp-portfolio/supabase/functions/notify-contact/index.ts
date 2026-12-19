const jsonHeaders = { 'Content-Type': 'application/json; charset=utf-8' };

Deno.serve(async (request) => {
  const origin = request.headers.get('origin') || '';
  const allowedOrigins = (Deno.env.get('SITE_ORIGINS') || '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);
  const originAllowed = allowedOrigins.includes(origin);
  const corsHeaders = originAllowed
    ? {
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Max-Age': '86400',
        Vary: 'Origin',
      }
    : {};
  const respond = (status: number, body: Record<string, unknown>) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...jsonHeaders, ...corsHeaders },
    });

  if (!originAllowed) return respond(403, { error: 'Origin is not allowed.' });
  if (request.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (request.method !== 'POST') return respond(405, { error: 'Method not allowed.' });

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return respond(400, { error: 'Invalid request.' });
  }

  if (!payload || typeof payload !== 'object') {
    return respond(400, { error: 'Invalid request.' });
  }

  const values = payload as Record<string, unknown>;
  if (typeof values.website === 'string' && values.website.trim()) {
    return respond(400, { error: 'Unable to accept this message.' });
  }

  const name = typeof values.name === 'string' ? values.name.trim() : '';
  const email = typeof values.email === 'string' ? values.email.trim() : '';
  const message = typeof values.message === 'string' ? values.message.trim() : '';
  const emailPattern = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
  const invalidMessageControls = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/;

  if (
    name.length < 1 ||
    name.length > 80 ||
    /[\r\n\u0000-\u001f\u007f]/.test(name) ||
    email.length < 3 ||
    email.length > 120 ||
    !emailPattern.test(email) ||
    message.length < 1 ||
    message.length > 1500 ||
    invalidMessageControls.test(message)
  ) {
    return respond(400, { error: 'Check the name, email, and message fields.' });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')?.replace(/\/+$/, '');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const rateLimitSalt = Deno.env.get('RATE_LIMIT_SALT');
  if (!supabaseUrl || !serviceRoleKey || !rateLimitSalt) {
    console.error('Contact function is missing Supabase or rate-limit configuration.');
    return respond(503, { error: 'Contact service is not configured.' });
  }

  const clientIp =
    request.headers.get('cf-connecting-ip') ||
    request.headers.get('x-real-ip') ||
    request.headers.get('x-forwarded-for')?.split(',')[0].trim() ||
    'unknown';
  const hashBytes = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(`${rateLimitSalt}:${clientIp}`),
  );
  const visitorHash = Array.from(new Uint8Array(hashBytes))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
  const supabaseHeaders = {
    apikey: serviceRoleKey,
    Authorization: `Bearer ${serviceRoleKey}`,
    'Content-Type': 'application/json',
  };

  try {
    const limitResponse = await fetch(`${supabaseUrl}/rest/v1/rpc/consume_contact_rate_limit`, {
      method: 'POST',
      headers: supabaseHeaders,
      body: JSON.stringify({ p_visitor_hash: visitorHash }),
    });
    if (!limitResponse.ok) {
      console.error('Contact rate-limit check failed with status:', limitResponse.status);
      return respond(503, { error: 'Contact service is temporarily unavailable.' });
    }

    const permitted = await limitResponse.json();
    if (permitted !== true) return respond(429, { error: 'Please try again later.' });

    const insertResponse = await fetch(`${supabaseUrl}/rest/v1/contact_submissions`, {
      method: 'POST',
      headers: { ...supabaseHeaders, Prefer: 'return=minimal' },
      body: JSON.stringify({ name, email, message }),
    });
    if (!insertResponse.ok) {
      console.error('Contact submission insert failed with status:', insertResponse.status);
      return respond(503, { error: 'The message could not be saved.' });
    }
  } catch (error) {
    console.error('Contact submission could not be saved:', error);
    return respond(503, { error: 'Contact service is temporarily unavailable.' });
  }

  const resendApiKey = Deno.env.get('RESEND_API_KEY');
  const fromEmail = Deno.env.get('RESEND_FROM_EMAIL');
  const notificationEmail = Deno.env.get('CONTACT_NOTIFICATION_EMAIL');
  let emailNotificationSent = false;

  if (resendApiKey && fromEmail && notificationEmail) {
    try {
      const emailResponse = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [notificationEmail],
          reply_to: email,
          subject: `Portfolio message from ${name}`,
          text: `Name: ${name}\nEmail: ${email}\n\nMessage:\n${message}`,
        }),
      });
      emailNotificationSent = emailResponse.ok;
      if (!emailResponse.ok) {
        console.error('Resend notification failed with status:', emailResponse.status);
      }
    } catch (error) {
      console.error('Resend notification could not be sent:', error);
    }
  } else {
    console.error('Contact notification email settings are incomplete.');
  }

  return respond(200, { messageSaved: true, emailNotificationSent });
});
