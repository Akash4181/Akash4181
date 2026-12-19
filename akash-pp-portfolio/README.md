# Akash PP — Personal Portfolio

A responsive, multi-page portfolio website built with plain HTML, CSS and JavaScript. Each section has its own HTML page. It is compatible with GitHub Pages and does not require a build tool, Node.js or a package manager.

## 1. Open the project in Visual Studio Code

1. Download and extract `akash-pp-portfolio.zip`.
2. Open Visual Studio Code.
3. Choose **File → Open Folder**.
4. Select the extracted `akash-pp-portfolio` folder.
5. Open `index.html`. Use the top navigation to open each portfolio page.

## 2. Preview the website

You can double-click `index.html` in File Explorer to open it in a browser.

For a smoother editing workflow, install the **Live Server** extension in VS Code:

1. Press `Ctrl + Shift + X`.
2. Search for **Live Server** by Ritwick Dey.
3. Install it.
4. Right-click `index.html` and choose **Open with Live Server**.
5. Save edits with `Ctrl + S`; the browser refreshes automatically.

## 3. Project structure

```text
akash-pp-portfolio/
├── index.html
├── about.html
├── experience.html
├── skills.html
├── projects.html
├── education.html
├── contact.html
├── inbox.html
├── README.md
├── css/
│   ├── style.css
│   └── responsive.css
├── js/
│   ├── navigation.js
│   ├── script.js
│   ├── contact.js
│   ├── inbox.js
│   └── supabase-config.js
├── supabase/
│   ├── schema.sql
│   └── functions/
│       └── notify-contact/
│           └── index.ts
└── assets/
    ├── favicon.svg
    ├── profile.jpg
    ├── payment-qr.png
    ├── fruit-project.svg
    ├── tts-project.svg
    └── java-programming-for-complete-beginners-certificate.pdf
```

## 4. Personalise the page

### Update your profile photograph and payment QR

The profile photo is saved as `assets/profile.jpg`. Replace that file with another image using the same name to change the photo. The Education page links to the attached Udemy Java certificate PDF and its online verification page.

The contact page displays your UPI QR code from `assets/payment-qr.png`, your UPI ID, and a **Pay via UPI** link for compatible phones. Replace `payment-qr.png` if you need to update the code, and update the UPI ID and `upi://` link in `contact.html` to match. Verify the QR and payment ID with your payment app before publishing.

On supported mobile browsers, tapping links and buttons gives a brief vibration. Devices and browsers without the Vibration API simply skip this effect.

### Set up private inbox storage and email alerts

GitHub Pages hosts the static pages. Supabase stores submissions and runs the server-side contact function, and Resend sends an email alert to `parameswaranakash1007@gmail.com`. These services are **not live until you configure your own accounts and deploy the function**.

1. Create a Supabase project. In its **SQL Editor**, run `supabase/schema.sql`. If you already ran an earlier version of this schema, run the updated file again: it removes direct public table inserts and adds server-side rate limiting.
2. In **Authentication → Users**, create your owner account. Keep public sign-ups disabled.
3. In the SQL Editor, allow-list that account for the private inbox:

   ```sql
   insert into public.contact_admins (user_id)
   select id from auth.users where email = 'parameswaranakash1007@gmail.com'
   on conflict do nothing;
   ```

4. In **Project Settings → API**, copy the Project URL and **publishable** key (or legacy anon public key) into `js/supabase-config.js`. This public key is designed for browser use; never put a service-role key or database password there.
5. Create a Resend account and verify a sender domain. Set up the Supabase CLI, link this project with `supabase link --project-ref YOUR_PROJECT_REF`, then set the Edge Function secrets (replace the example origin and salt):

   ```text
   supabase secrets set RESEND_API_KEY=re_your_key RESEND_FROM_EMAIL="Akash PP <portfolio@your-verified-domain.com>" CONTACT_NOTIFICATION_EMAIL=parameswaranakash1007@gmail.com SITE_ORIGINS=https://YOUR_GITHUB_USERNAME.github.io RATE_LIMIT_SALT=replace-with-a-long-random-value
   ```

   `SITE_ORIGINS` must be the exact website origin (scheme and hostname, no path). For a custom domain, use that origin instead; comma-separate multiple allowed origins. For local testing, add the exact Live Server origin, such as `http://127.0.0.1:5500`. Do not add a trailing slash. Use a unique random value for `RATE_LIMIT_SALT`. Supabase supplies `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` to Edge Functions; never expose or copy the service-role key into the website.
6. Deploy the contact function with JWT verification disabled, as it is called by public visitors and applies its own origin checks, honeypot, and rate limit:

   ```text
   supabase functions deploy notify-contact --no-verify-jwt
   ```

   The function permits up to five submissions per IP per hour, stores only a salted hash for that limit, and saves each valid message before trying to send the email. Verify the sender domain with Resend; the API key and sender must be valid for alerts to arrive.
7. Publish the site. Submit a test message, confirm it appears in `inbox.html` after owner sign-in, and check the notification email. Each inbox entry has a **Reply by email** link that opens a reply draft to the sender. If Resend fails, the form clearly says the message was saved but the alert failed; the saved message remains in the private inbox.

The contact form asks permission before storing a visitor's details. Until Supabase is configured, submitting opens a prefilled Gmail draft addressed to you; the visitor must press **Send**, and the message is not stored in the website inbox. Once configured, the form stores the message and emails you automatically without opening Outlook or another desktop mail app. Double-clicking the HTML file does not use the backend; preview it from an allowed web origin such as Live Server.

### Set your public contact email

The public email is currently `parameswaranakash1007@gmail.com`; it is shown in `contact.html` and is also the notification recipient in the Edge Function secrets. The phone link in `contact.html` uses `+91 93607 94778`.


### Update content

The content for each page is in its matching HTML file. For example, edit `experience.html` for work history or `contact.html` for contact details. Keep the HTML tags in place when editing text.

### Fonts and logo

The pages load Manrope, Outfit, DM Serif Display and DM Mono from Google Fonts. An internet connection is needed for those web fonts; otherwise, readable system-font fallbacks are used. Palette, logo mark and font styles are in `css/style.css`; the browser icon is `assets/favicon.svg`.

## 5. Publish on GitHub Pages

1. Create or open a **public** GitHub repository. A repository named `akash-pp.github.io` can publish at `https://akash-pp.github.io/` when the account username is `akash-pp`. Otherwise use your actual GitHub username in the repository name, or use a normal repository and its project Pages URL.
2. Upload the **contents** of this folder (not the ZIP file itself). `index.html` must be in the repository root.
3. Open **Settings → Pages**.
4. Under **Build and deployment**, choose **Deploy from a branch**.
5. Choose branch `main` and folder `/ (root)`, then Save.
6. After GitHub finishes publishing, it displays the public website URL in the Pages settings.

## Notes

- GitHub Pages hosts the static website; Supabase provides the external database and authentication for the private inbox.
- Never put database passwords, API secrets or service-role keys in frontend JavaScript.
- Contact messages are stored and emailed by the Supabase Edge Function; only the Supabase publishable key is configured in frontend JavaScript.
- The shared design reference link was not accessible during this update, so this is a fresh visual redesign rather than a pixel-perfect copy of that reference.
