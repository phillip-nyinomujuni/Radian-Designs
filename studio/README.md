# Radian Designs

The homepage, project galleries and enquiry form share one portfolio. Visitors see Fashion and Architecture. Civil Works projects stay private in the dashboard. The slideshow and sample projects use illustrative AI-generated imagery. The Studio section uses an approved AI-enhanced portrait based on the supplied flyer.

## Studio guide

- Sign in to /admin using the owner’s ChatGPT account. Open **Editor access** to add or replace one trusted editor by their ChatGPT sign-in email. The dashboard allows that person to manage projects, contact details and client enquiries. For a private site, they will also need permission to view the site. Changing the dashboard editor does not change site sharing.
- Choose **Projects** and **Add project**. Select the business, enter a title and add up to twelve photos. The first photo appears on the portfolio grid. Use **Set cover** to change it. A draft is hidden from visitors. Publish when ready or move the work back to drafts to hide it.
- The first six published projects appear in the initial gallery. Reorder them with the up and down controls. Use **Remove sample projects** to remove illustrative examples. Sample labels are removed from edited projects once all example photos are replaced. Also update the accompanying descriptions.
- Open **Studio details** to replace the slideshow and studio photo, edit the studio name, tagline, business headings and introduction, and add contact channels. Enter each service on its own line to display the list of services. Use a country code for WhatsApp. Unfilled contact channels are hidden. Use a wide photograph with the subject on the right for the opening slide.
- **Inbox** shows the most recent 1,000 enquiries and fitting requests, with the referenced work. Check the inbox regularly and use the contact links to reply. Messages are stored in the database. The form does not send notifications or confirm appointments. Mark requests as read, archive them or delete them when no longer needed.

## Technical notes

The Vinext application runs as a Cloudflare Worker. The hosting manifest declares D1 (DB) and R2 (BUCKET). The hosted sign-in gateway supplies visitor identity. Set STUDIO_OWNER as a secret to the owner’s verified sign-in email. Only deploy behind a trusted gateway that strips untrusted identity headers. Do not expose the raw Worker without a trusted identity layer.

Source migrations live under drizzle and are copied to dist/.openai/drizzle at build time. Browser uploads are resized and re-encoded to JPEG. Unreferenced files remain in private storage, and the photo route checks published references or editor access. Deleting a project removes its portfolio record. It does not purge objects from storage.

Install with npm run install:ci. Run node_modules/.bin/tsc --noEmit and npm run build. Run node --import ./scripts/sites-env.mjs tests/studio.mjs to exercise the request handlers with temporary local D1 and R2 and simulated accounts.

Apply the schema to a new, empty local database before running the dev server. Do not reapply this migration to an existing database.

```
node --import ./scripts/sites-env.mjs node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_studio.sql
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

For production, configure a trusted sign-in gateway, set the STUDIO_OWNER server secret and provide the matching database and object storage bindings. Hosted sign-in is unavailable on an ordinary local clone. The test suite uses simulated accounts and disposable storage.
