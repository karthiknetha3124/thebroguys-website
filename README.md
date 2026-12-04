# The Broguys website

The Broguys' first website draft, adapted from the 8B design studio HTML template.

## Stack
- Single-file static HTML/CSS/JavaScript
- No build step or JavaScript framework required
- Responsive layout and scroll-driven motion
- Brand accent: `#BF0811`

## Local preview
Open `index.html` in a browser.

## Deployment
Designed for a static host such as Netlify. Connect this repository to a Netlify site and use the repository root as the publish directory. A free tier may be sufficient for a small site, subject to the provider's current usage limits.

## Before launch
- Replace temporary stock imagery with The Broguys' own approved work and photography.
- Add the final logo without changing its proportions.
- Confirm the public contact email and social profiles.
- Replace illustrative portfolio entries with real projects and approved results.
- Connect the contact form to a form provider before relying on submissions.
- Review the site on mobile and desktop.

## Attribution
Adapted from [8bsite/design-studio-website-template](https://github.com/8bsite/design-studio-website-template), MIT License. See [LICENSE](LICENSE) and [CREDITS.md](CREDITS.md).


## Admin dashboard (Vercel)

The private admin dashboard lives at `/admin`. It uses Vercel Node.js Functions under `/api/admin/` and stores editable content and uploaded images in this GitHub repository.

Before signing in, add these environment variables to the Vercel project (Production, Preview and Development as appropriate):

- `ADMIN_PASSWORD`: a unique, strong password used only for the admin.
- `ADMIN_SESSION_SECRET`: a long random secret (at least 32 random bytes).
- `GITHUB_CONTENT_TOKEN`: a GitHub fine-grained personal access token limited to this repository, with **Contents: Read and write** permission.

Never put these values in HTML, JavaScript, or commit them to the repository. Redeploy after adding or changing environment variables.

The first admin version saves structured content to `data/site-content.json` and uploads image files to `assets/uploads/` (JPG, PNG, WebP or GIF, up to 3 MB each). Content is stored in GitHub, so each save creates a commit and can trigger a Vercel deployment when the project is connected to this repository.

**Current scope:** the dashboard and protected storage endpoints are in place. The public website's existing HTML sections are not yet wired to read every field from the content store; that integration is a separate next step. Do not assume a saved draft is visible on the public site until the relevant section has been connected.
