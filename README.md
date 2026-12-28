<div align="center">

# Yojana Setu · योजना सेतू

**One profile, three ways to apply**

[![Open Yojana Setu](https://img.shields.io/badge/Open_live_app-102F52?style=for-the-badge&logo=vercel&logoColor=white)](https://yojana-setu-nu.vercel.app/)
[![Watch the walkthrough](https://img.shields.io/badge/Watch_the_video-B82922?style=for-the-badge&logo=youtube&logoColor=white)](https://youtu.be/k1UTCElxYi0)

[Check eligibility](https://yojana-setu-nu.vercel.app/eligibility) · [Browse schemes](https://yojana-setu-nu.vercel.app/schemes) · [Run locally](#run-locally) · [Tech stack](#tech-stack) · [Security](SECURITY.md)

[![Watch the Yojana Setu walkthrough on YouTube. Follow one profile through three application routes.](assets/walkthrough.svg)](https://youtu.be/k1UTCElxYi0)

**Team Civic Forge** · WCE Hackathon 2027 · Social Welfare · English and मराठी

</div>

A student looking for help with college fees and a parent looking for housing support may need very different next steps. Yojana Setu explains which criteria they meet, what information is missing, and where each application goes.

## Try it in a minute

1. Open [Smart Eligibility Check](https://yojana-setu-nu.vercel.app/eligibility) without an account. Use fictional values. Change the income or age and compare the reasons shown for each match.
2. Find [PM-Vidyalaxmi](https://yojana-setu-nu.vercel.app/schemes/pm-vidyalaxmi) in the directory. Compare its document checklist with a direct application.
3. Ask Setu Assistant about a scheme, then ask **“Which documents do I need?”** Try the same follow-up in Marathi, **“कोणती कागदपत्रे लागतील?”**

Use fictional information and sample documents only. This independent prototype does not issue government benefits or verify identities. Confirm eligibility, application dates and decisions with the scheme provider.

## Where does an application go?

| Route | What the citizen does | What they can track |
| --- | --- | --- |
| **Yojana Setu** | Submit sample documents for a programme such as Setu Digital Learning Support. | A Yojana Setu reviewer’s decision and remarks. |
| **Official portal** | Check the requirements and continue on the provider’s website. | Personal updates recorded by the citizen. |
| **In person** | Find the office and prepare for a visit. | Notes and progress recorded after the visit. |

The project catalogue combines **16 government scheme entries** with **8 prototype programmes** for direct intake. Administrators can change the active catalogue. Some schemes support more than one route. External status updates are self-reported.

<details>
<summary><strong>How the eligibility check works</strong></summary>

The [rule evaluator](server/eligibility.js) compares the answers with the selected scheme’s criteria. It distinguishes a likely match from a missing answer or a failed requirement. A missing answer can be resolved by adding the relevant detail. Eligibility results are estimates. The provider makes the final decision.

</details>

<details>
<summary><strong>What happens after sign-in?</strong></summary>

Citizens can edit their profile, view matches, follow applications and report issues. Reviewers manage listings, verify submitted documents and respond to reports. The [workflow](server/workflow.js) defines how applications move through review.

Optional [document autofill](src/utils/aadhaarOcrEngine.js) reads supported images and PDFs in the browser. Review extracted fields before saving. Manually entered details remain available. This is OCR, without UIDAI authentication. Attachments submitted with an application are a separate upload.

</details>

## Tech stack

| Layer | How it is used |
| --- | --- |
| React 19, Vite, Tailwind CSS | Citizen views, review console and responsive English and Marathi screens. |
| Node.js, Express 5, Zod | API routes, input validation, sign-in and role checks. |
| PostgreSQL, Supabase, PGlite | Hosted data storage and a local embedded database for development. |
| Tesseract.js, PDF.js | Browser-based text extraction with self-hosted language and worker assets. |
| Setu Assistant | Scheme lookup and follow-up questions. Optional Gemini and Sarvam integrations are disabled by default. |
| Vercel | Web deployment and API entry point. |

## Run locally

Use Node.js 24 LTS and npm. Start in a clean terminal with no production database, Vercel or admin variables exported.

```bash
git clone https://github.com/adityadhope14/Yojana-Setu.git
cd Yojana-Setu
npm ci
npm run dev
```

Open [localhost:5173](http://localhost:5173). The API runs on port 3001. With no database URL, the server initializes a local PGlite store and seeds the government scheme catalogue. Development sessions expire when the API restarts unless you provide a private signing secret.

<details>
<summary><strong>Try the direct application and review flow locally</strong></summary>

After the first startup, stop the dev server with Ctrl+C. In a clean macOS terminal, run the following from the repository root. The administrator password is hidden while you type. Use a new, unique password of 12 to 128 characters.

```bash
(
  set -e
  unset DATABASE_URL VERCEL NODE_ENV
  export FORCE_PGLITE=1 YOJANA_IGNORE_DOTENV=1
  npm run demo:install
  printf 'Local reviewer username: '
  read -r LOCAL_ADMIN_USERNAME
  printf 'Local reviewer password: '
  read -rs LOCAL_ADMIN_PASSWORD
  printf '\n'
  export LOCAL_ADMIN_USERNAME LOCAL_ADMIN_PASSWORD
  node scripts/bootstrapLocalAdmin.js
)
npm run dev
```

Register a fictional citizen in one browser profile and open [local reviewer login](http://localhost:5173/admin/login) in a separate browser profile. The reviewer setup preserves an existing administrator. No shared admin credentials are provided.

</details>

<details>
<summary><strong>Tests, configuration and project structure</strong></summary>

```bash
npm run verify:local
```

This runs lint, eligibility rules, API tests, audit scenarios, acceptance tests, release compatibility checks and the production build. The test suites use isolated databases and simulate deployments. Build scripts copy OCR and PDF assets from npm packages.

- [src/](src/) contains pages, components and language support.
- [server/](server/) contains the API, authentication, rules, assistant and workflows.
- [db/](db/) contains the schema and catalogue definitions.
- [tests/](tests/) covers the core flows and release checks.
- [scripts/](scripts/) contains build, setup and owner maintenance tools.

See [.env.example](.env.example) for optional settings and [SECURITY.md](SECURITY.md) before connecting any external service. Publishing this repository does not deploy the app.

</details>

## Credits

Built by Team Civic Forge for WCE Hackathon 2027. [P.A.T.S by Team Qore](https://github.com/someear9h/P.A.T.S-Public-Access-To-Schemes) provided UI and workflow inspiration. Individual scheme entries link to their respective providers.
