# Radian Designs

The homepage, project galleries and enquiry form share one portfolio. Visitors see Fashion and Architecture. Civil Works projects stay private in the dashboard. The slideshow and sample projects use illustrative AI-generated imagery. The Studio section uses an approved AI-enhanced portrait based on the supplied flyer.

## Studio guide

- Bookmark **/admin**. The public site has no login link. Choose **Set up with a code**, enter the username `owner`, paste your private setup code and set a password of at least 12 characters. Use **Sign in** on later visits. Sign out before leaving a shared device.
- Open **Editor access** to give one trusted person their own login. Enter their email, create a code and copy it before leaving the tab. Privately send them the dashboard address and their code. They have 48 hours to choose **Set up with a code** and enter their email and code. They can manage work, studio details and client enquiries. Replacing or removing access ends their current sessions. No email is sent automatically.
- Choose **Projects** and **Add project**. Select the business, enter a title and add up to twelve photos. The first photo appears on the portfolio grid. Use **Set cover** to change it. A draft is hidden from visitors. Publish when ready or move the work back to drafts to hide it.
- The first six published projects appear in the initial gallery. Reorder them with the up and down controls. Use **Remove sample projects** to remove illustrative examples. Sample labels are removed from edited projects once all example photos are replaced. Also update the accompanying descriptions.
- Open **Studio details** to replace the slideshow and studio photo, edit the studio name, tagline, business headings and introduction, and add contact channels. Enter each service on its own line to display the list of services. Use a country code for WhatsApp. Unfilled contact channels are hidden. Use a wide photograph with the subject on the right for the opening slide.
- **Inbox** shows the most recent 1,000 enquiries and fitting requests, with the referenced work. Check the inbox regularly and use the contact links to reply. Messages are stored in the database. The form does not send notifications or confirm appointments. Mark requests as read, archive them or delete them when no longer needed.

## Technical notes

The Vinext application runs as a Cloudflare Worker. The hosting manifest declares D1 (DB) and R2 (BUCKET).

Set the optional server secret `STUDIO_OWNER` to the owner's contact email. For initial setup or recovery, generate 24 cryptographically random bytes and encode them as unpadded base64url. Privately give this single-use code to the owner. Store only its SHA-256 hex digest followed by a colon and an expiry timestamp in Unix milliseconds in the `STUDIO_SETUP` server secret. Deploy the updated environment. A recovery code must be new and expire later than the previous one. Using it replaces the owner password and invalidates existing owner sessions. Keep credentials out of source control.

The dashboard uses salted scrypt password hashes and HTTPS-only session cookies that expire after 12 hours. The second migration adds new tables and leaves existing work, uploads, enquiries and the legacy editor record intact. Invite any previous editor again to set up a password.

Source migrations live under drizzle and are copied to dist/.openai/drizzle at build time. Browser uploads are resized and re-encoded to JPEG. Unreferenced files remain in private storage, and the photo route checks published references or editor access. Deleting a project removes its portfolio record. It does not purge objects from storage.

Install with npm run install:ci. Run node_modules/.bin/tsc --noEmit and npm run build. Run node --import ./scripts/sites-env.mjs tests/studio.mjs to exercise the request handlers with temporary local D1 and R2 and disposable accounts.

Apply the schema to a new, empty local database before running the dev server. On an existing database apply only pending migrations, in order.

```
node --import ./scripts/sites-env.mjs node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_studio.sql
node --import ./scripts/sites-env.mjs node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0001_studio_access.sql
npm run dev
```

Instrument Serif, DM Sans and Allura are self-hosted. Their licenses are included under public/fonts.

## Working from GitHub

This repository contains the application source and example media. The hosted database, uploaded client photos, inbox, editor accounts and deployment credentials are separate. The hosting configuration lists the storage bindings and omits the live project identifier. A GitHub push alone does not change the live website.

Use Node 22.13 or newer with npm. To check the setup from a fresh clone, run the commands below in this directory.

```sh
npm run install:ci
node node_modules/typescript/bin/tsc --noEmit
npm run build
node --import ./scripts/sites-env.mjs tests/studio.mjs
```

The mobile hero fits each slide to the phone width and keeps the title over the image. On desktop the photo fills the screen. Test both slides at narrow widths, the service links and the Studio portrait after changing the images.

Configure the two storage bindings, apply the pending migrations and follow the owner setup instructions above. Use an independent code for each environment.
