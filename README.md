# The Broguys — Website & Studio Control Room

**Live website:** https://thebroguys.vercel.app  
**Repository:** https://github.com/karthiknetha3124/thebroguys-website

A responsive, multi-page website and lightweight internal management platform built for **The Broguys**, a creative and digital growth studio. The project brings the public-facing brand website together with serverless API routes and a private admin dashboard for managing studio information and operational records.

> This project was developed with AI-assisted tools. The repository is documented to make its structure, integrations and current capabilities clear.

---

## Project overview

The website was adapted from an open-source design-studio template and customised around The Broguys' visual identity, content and service positioning.

The project includes:

- A multi-page public website covering the studio, services, work, journal and contact information.
- Responsive layouts and interaction details for desktop and mobile.
- A private admin dashboard at `/admin`.
- Serverless API routes for public content, blog listings and enquiry submissions.
- Admin workflows for managing website content, blog posts, employee records, enquiries and quotations.
- A Neon PostgreSQL database for structured application data.
- Vercel deployment and GitHub-based source control.

## Features

### Public website

- Responsive multi-page experience.
- Brand-led presentation of creative, digital marketing, website and AI-related services.
- Journal/blog listing backed by a public API endpoint.
- Contact/enquiry form with server-side validation and database persistence.
- Shared visual identity, typography and red brand accent (`#BF0811`).

### Studio Control Room

The private admin interface is available at `/admin` and includes management areas for:

- Website content
- Blog posts
- Employee directory
- Incoming enquiries
- Quotations

Admin API routes use signed, time-limited sessions and same-origin checks. The session cookie is configured as HttpOnly, Secure and SameSite=Strict.

### Backend and data

- Vercel Node.js serverless functions handle application API requests.
- Neon serverless PostgreSQL stores structured data such as site content, blog posts and enquiries.
- Public API routes expose published content and blog listings.
- Enquiry submissions are validated server-side before being stored.
- GitHub is used for source control and version history.

## Architecture

```text
Visitor / Admin
      |
      v
Vercel-hosted website
      |
      +-----------------------+
      |                       |
      v                       v
Public API routes        Admin interface
      |                       |
      |                  Admin API routes
      |                       |
      +-----------+-----------+
                  |
                  v
          Neon PostgreSQL
```

## Technology stack

| Area | Technology |
|---|---|
| Frontend | HTML, CSS, JavaScript |
| Backend | Node.js serverless functions |
| Hosting | Vercel |
| Database | Neon PostgreSQL |
| Database driver | `@neondatabase/serverless` |
| Source control | GitHub |
| Admin security | Signed session cookies, origin checks |
| Design foundation | Adapted 8B design studio template |

## Repository structure

```text
.
├── admin/
│   └── index.html
├── api/
│   ├── _lib/
│   ├── admin/
│   ├── blogs.js
│   ├── content.js
│   └── enquiries.js
├── assets/
├── data/
├── journal/
├── services/
├── about.html
├── contact.html
├── index.html
├── work.html
└── README.md
```

## Local development

1. Clone the repository:

   ```bash
   git clone https://github.com/karthiknetha3124/thebroguys-website.git
   cd thebroguys-website
   ```

2. Use Node.js 20 or later.
3. Install dependencies:

   ```bash
   npm install
   ```

4. Configure the required environment variables in your local/Vercel environment.
5. Run the project using the Vercel development environment so that serverless API routes are available.

## Environment configuration

The application uses environment variables for database access and admin authentication. Configure these in Vercel Project Settings and keep them out of source control.

- `DATABASE_URL` — Neon PostgreSQL connection string.
- `ADMIN_PASSWORD` — admin sign-in password.
- `ADMIN_SESSION_SECRET` — secret used to sign admin sessions.

Use unique, strong secrets. Never commit credentials, database connection strings or private tokens to the repository.

## Deployment

The project is deployed on Vercel:

**https://thebroguys.vercel.app**

The GitHub repository is connected to the deployment workflow. Changes pushed to the configured production branch can trigger a new deployment.

## Current scope and notes

- This is an early-stage studio website and internal management application, not a commercial SaaS product.
- The admin dashboard supports internal content and operational workflows; access should remain restricted to authorised team members.
- Database-backed features depend on the configured Neon database and Vercel environment variables.
- AI-assisted development tools were used during implementation. The project is presented transparently as an AI-assisted build.
- The original design foundation is credited in [CREDITS.md](CREDITS.md), and image attributions are documented in [IMAGE-CREDITS.md](IMAGE-CREDITS.md).

---

**The Broguys**  
*A creative and digital growth studio.*
