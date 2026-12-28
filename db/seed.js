import 'dotenv/config';
import { getDb, applySchema } from '../server/db.js';
import { SCHEME_MR_TRANSLATIONS } from '../server/schemeTranslations.js';

const CHECKED_DATE = '2026-12-22';

function isProductionTarget() {
  return process.env.VERCEL === '1' || process.env.NODE_ENV === 'production';
}

export const PRACTICE_SCHEME = {
  id: 'sch-setu-practice',
  slug: 'setu-student-practice',
  title: 'Setu Student Support Award — Practice',
  short_title: 'Setu Practice',
  category: 'Education',
  topic_label: 'Practice Application Flow',
  ministry: 'Yojana Setu (Local Practice Only)',
  summary:
    'Fictional local-only internal practice scheme to walk through uploading sample documents, submitting a practice application, and seeing an administrator review decision. Not a government scheme.',
  benefits:
    'No real monetary benefit. This fictional programme exists solely to demonstrate end-to-end citizen-to-administrator application review and status tracking.',
  apply_steps:
    '1. Review eligibility and optional sample document checklist.\n2. Submit your practice application and save the YS reference number.\n3. Track status updates and reviewer remarks in My Applications.',
  source_url: 'https://scholarships.gov.in/',
  source_label: 'National Scholarship Portal (Reference)',
  application_method: 'INTERNAL',
  secondary_method: null,
  application_url: null,
  tracking_url: null,
  offline_office_type: null,
  offline_instructions: null,
  locator_url: null,
  responsible_org: 'Yojana Setu (Local Practice Only)',
  application_cycle: 'Local Practice Fixture',
  enrolment_status: 'OPEN',
  is_practice: true,
  verified_status: 'FICTIONAL_DEMO',
  last_checked_at: CHECKED_DATE,
  deadline: null,
  rules: [
    {
      id: 'rule-practice-age',
      field: 'age',
      operator: '>=',
      value_json: 16,
      label: 'Age must be at least 16 years (practice rule)',
      explanation: 'Fictional criterion for demonstrating the internal application review flow.',
      sort_order: 1,
    },
  ],
  documents: [
    {
      doc_key: 'sample_student_card',
      name: 'Sample Student ID (Placeholder Only)',
      how_to_obtain: 'Click "Supply sample" — never upload a real student or government ID.',
      is_required: true,
      sort_order: 1,
    },
    {
      doc_key: 'sample_fee_receipt',
      name: 'Sample Fee Estimate (Placeholder Only)',
      how_to_obtain: 'Click "Supply sample" to test document readiness tracking.',
      is_required: true,
      sort_order: 2,
    },
  ],
};

export const SEED_SCHEMES = [
  {
    id: 'sch-pmegp',
    slug: 'pmegp',
    title: "Prime Minister's Employment Generation Programme",
    short_title: 'PMEGP',
    category: 'Youth',
    topic_label: 'Self-Employment & Micro-Enterprise Subsidy',
    ministry: 'Ministry of Micro, Small and Medium Enterprises (KVIC)',
    summary:
      'Credit-linked subsidy programme supporting individuals, SHGs, and eligible institutions to start new micro-enterprises in manufacturing or services.',
    benefits:
      'Margin money subsidy on bank-financed new units (up to ₹50 lakh manufacturing, ₹20 lakh services): General 15% (Urban) / 25% (Rural); Special category 25% (Urban) / 35% (Rural).',
    apply_steps:
      '1. Prepare a concise business project report for a new manufacturing or service unit.\n2. Apply online on the official MSME/KVIC PMEGP portal.\n3. Complete bank appraisal and EDP training once shortlisted.',
    source_url: 'https://www.kviconline.gov.in/pmegpeportal/pmegphome/index.jsp',
    source_label: 'KVIC PMEGP Portal',
    application_method: 'EXTERNAL',
    secondary_method: null,
    application_url: 'https://pmegp.msme.gov.in/',
    tracking_url: 'https://www.kviconline.gov.in/',
    offline_office_type: null,
    offline_instructions: null,
    locator_url: null,
    responsible_org: 'Ministry of MSME / KVIC',
    application_cycle: 'Ongoing — verify on portal',
    enrolment_status: 'VERIFY_PORTAL',
    verified_status: 'VERIFIED',
    last_checked_at: CHECKED_DATE,
    deadline: null,
    rules: [
      {
        id: 'rule-pmegp-age',
        field: 'age',
        operator: '>=',
        value_json: 18,
        label: 'Age must be at least 18 years',
        explanation: 'Applicants must be 18 years or older. There is no upper age limit.',
        sort_order: 1,
      },
      {
        id: 'rule-pmegp-stage-v3',
        field: 'enterprise_stage',
        operator: '=',
        value_json: 'NEW',
        label: 'Must be a brand-new enterprise (existing units ineligible for fresh PMEGP subsidy)',
        explanation: 'PMEGP primary margin-money subsidy applies to new units only.',
        sort_order: 2,
      },
      {
        id: 'rule-pmegp-prior-v3',
        field: 'prior_gov_subsidy',
        operator: '=',
        value_json: false,
        label: 'No prior government enterprise subsidy availed (PMRY/REGP/PMEGP)',
        explanation: 'Units that already received subsidy under similar schemes are excluded.',
        sort_order: 3,
      },
    ],
    documents: [
      {
        doc_key: 'project_report',
        name: 'Project Report / Business Plan',
        how_to_obtain: 'Draft cost estimates, expected revenue, and equipment details (sample profiles on kviconline.gov.in).',
        is_required: true,
        sort_order: 1,
      },
      {
        doc_key: 'identity_proof',
        name: 'Identity & Address Proof (Sample Only)',
        how_to_obtain: 'Official applications verify identity via Aadhaar/PAN. Use placeholder files here only.',
        is_required: true,
        sort_order: 2,
      },
      {
        doc_key: 'education_certificate',
        name: 'Educational Qualification Certificate',
        how_to_obtain: 'Required (8th pass or higher) for manufacturing > ₹10 lakh or service > ₹5 lakh.',
        is_required: true,
        sort_order: 3,
      },
      {
        doc_key: 'special_category_cert',
        name: 'Category / Rural Area Certificate (if applicable)',
        how_to_obtain: 'Obtain from Tehsildar/SDM if claiming Special Category or Rural subsidy rate.',
        is_required: false,
        sort_order: 4,
      },
    ],
  },
  {
    id: 'sch-pmsby',
    slug: 'pmsby',
    title: 'Pradhan Mantri Suraksha Bima Yojana',
    short_title: 'PMSBY',
    category: 'Health',
    topic_label: 'Accidental Insurance',
    ministry: 'Ministry of Finance (Department of Financial Services)',
    summary:
      'One-year renewable accidental death and disability insurance scheme for citizens with an eligible savings bank or post office account.',
    benefits:
      'Annual premium of ₹20 per member via auto-debit. Cover of ₹2 lakh for accidental death or total permanent disability, and ₹1 lakh for partial permanent disability.',
    apply_steps:
      '1. Ensure you have an active savings bank or post office account.\n2. Enrol online via JanSuraksha / net banking or submit the consent form at your bank/post office branch.\n3. Nominate a beneficiary and authorise the ₹20 annual auto-debit.',
    source_url: 'https://jansuraksha.gov.in/',
    source_label: 'JanSuraksha Portal',
    application_method: 'EXTERNAL',
    secondary_method: 'OFFLINE',
    application_url: 'https://jansuraksha.gov.in/',
    tracking_url: null,
    offline_office_type: 'Participating Bank Branch or Post Office',
    offline_instructions: 'Visit your savings bank branch or post office, complete the PMSBY consent-cum-declaration form, provide nominee details, and enable the ₹20 annual auto-debit.',
    locator_url: null,
    responsible_org: 'Department of Financial Services / Banks & India Post',
    application_cycle: 'Annual (June 1 – May 31)',
    enrolment_status: 'OPEN',
    verified_status: 'VERIFIED',
    last_checked_at: CHECKED_DATE,
    deadline: null,
    rules: [
      {
        id: 'rule-pmsby-age-min',
        field: 'age',
        operator: '>=',
        value_json: 18,
        label: 'Age must be at least 18 years',
        explanation: 'Entry age starts at 18 completed years.',
        sort_order: 1,
      },
      {
        id: 'rule-pmsby-age-max',
        field: 'age',
        operator: '<=',
        value_json: 70,
        label: 'Age must be 70 years or below',
        explanation: 'Coverage is available up to 70 years of age.',
        sort_order: 2,
      },
      {
        id: 'rule-pmsby-bank',
        field: 'has_savings_account',
        operator: '=',
        value_json: true,
        label: 'Must have an active savings bank or post office account',
        explanation: 'Auto-debit premium requires an eligible savings account.',
        sort_order: 3,
      },
    ],
    documents: [
      {
        doc_key: 'bank_account_proof',
        name: 'Savings Bank / Post Office Account Details',
        how_to_obtain: 'Active passbook or statement from a participating bank or India Post.',
        is_required: true,
        sort_order: 1,
      },
      {
        doc_key: 'consent_form',
        name: 'Signed PMSBY Consent-cum-Declaration Form',
        how_to_obtain: 'Download from jansuraksha.gov.in or enrol through net/mobile banking.',
        is_required: true,
        sort_order: 2,
      },
      {
        doc_key: 'nominee_details',
        name: 'Nominee Name & Relationship Details',
        how_to_obtain: 'Provide nominee details in the bank enrolment form.',
        is_required: true,
        sort_order: 3,
      },
    ],
  },
  {
    id: 'sch-apy',
    slug: 'atal-pension-yojana',
    title: 'Atal Pension Yojana',
    short_title: 'APY',
    category: 'Welfare',
    topic_label: 'Retirement Planning',
    ministry: 'Ministry of Finance (PFRDA)',
    summary:
      'Retirement planning scheme offering a guaranteed minimum monthly pension for workers in the unorganized sector (enrolment age 18–40; pension starts at age 60).',
    benefits:
      'Guaranteed monthly pension of ₹1,000, ₹2,000, ₹3,000, ₹4,000, or ₹5,000 from age 60, with lifelong pension to spouse and corpus return to nominee.',
    apply_steps:
      '1. Confirm enrolment age is 18–40, you have a savings account, and you are not a current or previous income tax payer.\n2. Enrol online via eAPY (enps.nps-proteantech.in) or visit your bank/post office branch.\n3. Track your e-PRAN statement on Protean CRA.',
    source_url: 'https://www.npscra.nsdl.co.in/scheme-details.php',
    source_label: 'Protean (NSDL) CRA',
    application_method: 'EXTERNAL',
    secondary_method: 'OFFLINE',
    application_url: 'https://enps.nps-proteantech.in/',
    tracking_url: 'https://npscra.proteantech.in/',
    offline_office_type: 'Participating Bank Branch or Post Office (APY-SP)',
    offline_instructions: 'Obtain the APY registration form at your bank or post office, select your pension slab (₹1,000–₹5,000), add spouse/nominee details, and submit an auto-debit mandate.',
    locator_url: null,
    responsible_org: 'PFRDA / Protean CRA & APY-SP Banks/Post Offices',
    application_cycle: 'Ongoing — verify on portal',
    enrolment_status: 'OPEN',
    verified_status: 'VERIFIED',
    last_checked_at: CHECKED_DATE,
    deadline: null,
    rules: [
      {
        id: 'rule-apy-age-min',
        field: 'age',
        operator: '>=',
        value_json: 18,
        label: 'Enrolment age must be at least 18 years (pension starts at age 60)',
        explanation: 'Minimum entry age is 18 years.',
        sort_order: 1,
      },
      {
        id: 'rule-apy-age-max',
        field: 'age',
        operator: '<=',
        value_json: 40,
        label: 'Enrolment age must be 40 years or below',
        explanation: 'Entry closes at age 40 so subscribers contribute at least 20 years before age 60.',
        sort_order: 2,
      },
      {
        id: 'rule-apy-tax',
        field: 'apy_ever_taxpayer',
        operator: '=',
        value_json: false,
        label: 'Must not be a current or previous income tax payer',
        explanation: 'Effective 1 October 2022, citizens who are or have been income tax payers cannot join APY.',
        sort_order: 3,
      },
      {
        id: 'rule-apy-bank',
        field: 'has_savings_account',
        operator: '=',
        value_json: true,
        label: 'Must hold an active savings bank or post office account',
        explanation: 'Required for periodic auto-debit contributions.',
        sort_order: 4,
      },
    ],
    documents: [
      {
        doc_key: 'savings_account',
        name: 'Savings Bank / Post Office Account Details',
        how_to_obtain: 'Active bank or post office savings account linked for auto-debit.',
        is_required: true,
        sort_order: 1,
      },
      {
        doc_key: 'apy_form',
        name: 'APY Subscriber Registration Form',
        how_to_obtain: 'Available at banks/post offices or online via eAPY / net banking.',
        is_required: true,
        sort_order: 2,
      },
      {
        doc_key: 'kyc_sample',
        name: 'Identity Proof (Sample Only)',
        how_to_obtain: 'Official banks verify via KYC/Aadhaar; use sample placeholders only here.',
        is_required: true,
        sort_order: 3,
      },
    ],
  },
  {
    id: 'sch-pmmy',
    slug: 'pmmy-mudra',
    title: 'Pradhan Mantri Mudra Yojana (PMMY)',
    short_title: 'PMMY',
    category: 'Youth',
    topic_label: 'Micro-Enterprise Loan',
    ministry: 'Ministry of Finance',
    summary:
      'Collateral-free institutional micro-credit for non-corporate, non-farm small and micro-enterprises (repayable business loan).',
    benefits:
      'Loans across Shishu (up to ₹50,000), Kishor (₹50,001–₹5 lakh), Tarun (₹5–₹10 lakh), and Tarun Plus (₹10–₹20 lakh for eligible repeat borrowers).',
    apply_steps:
      '1. Prepare a business plan and choose the appropriate Mudra tier.\n2. Apply online via JanSamarth or visit a participating bank/NBFC/MFI branch.',
    source_url: 'https://www.jansamarth.in/',
    source_label: 'JanSamarth Official Portal',
    application_method: 'EXTERNAL',
    secondary_method: 'OFFLINE',
    application_url: 'https://www.jansamarth.in/',
    tracking_url: null,
    offline_office_type: 'Participating Bank, NBFC or MFI Branch',
    offline_instructions: 'Visit any commercial bank, RRB, cooperative bank, NBFC, or MFI branch with your non-farm business activity plan and KYC records.',
    locator_url: null,
    responsible_org: 'Ministry of Finance / Participating Lenders',
    application_cycle: 'Ongoing — verify with lender',
    enrolment_status: 'VERIFY_PORTAL',
    verified_status: 'VERIFIED',
    last_checked_at: CHECKED_DATE,
    deadline: null,
    rules: [
      {
        id: 'rule-pmmy-age',
        field: 'age',
        operator: '>=',
        value_json: 18,
        label: 'Age must be at least 18 years',
        explanation: 'Any adult citizen with a non-farm income-generating business plan may apply (non-defaulter check applies at lender).',
        sort_order: 1,
      },
      {
        id: 'rule-pmmy-activity-v3',
        field: 'enterprise_activity',
        operator: 'IN',
        value_json: ['MANUFACTURING', 'SERVICE', 'TRADING'],
        label: 'Must be a non-farm income-generating micro-enterprise activity',
        explanation: 'Specify Manufacturing, Service, or Trading activity. Tarun Plus (₹10–20L) additionally requires a repaid prior Tarun loan.',
        sort_order: 2,
      },
    ],
    documents: [
      {
        doc_key: 'business_plan',
        name: 'Business Activity Plan / Cost Estimate',
        how_to_obtain: 'Outline the non-farm enterprise activity and funding requirement.',
        is_required: true,
        sort_order: 1,
      },
      {
        doc_key: 'kyc_sample',
        name: 'Applicant KYC Document (Sample Only)',
        how_to_obtain: 'Use a placeholder file here; real loans verify identity at lender.',
        is_required: true,
        sort_order: 2,
      },
    ],
  },
  {
    id: 'sch-ignoaps',
    slug: 'ignoaps',
    title: 'Indira Gandhi National Old Age Pension Scheme (IGNOAPS)',
    short_title: 'IGNOAPS',
    category: 'Welfare',
    topic_label: 'Senior Citizen Pension',
    ministry: 'Ministry of Rural Development (NSAP)',
    summary:
      'Non-contributory monthly social assistance pension under NSAP for senior citizens aged 60 and above living below the poverty line.',
    benefits:
      'Central assistance of ₹200/month (ages 60–79) and ₹500/month (ages 80+). Many state governments provide additional top-ups.',
    apply_steps:
      '1. Verify inclusion in the state/local BPL household list.\n2. Submit the application through your Gram Panchayat, Block Development Office, or District Social Welfare Office.',
    source_url: 'https://nsap.nic.in/',
    source_label: 'NSAP Official Portal',
    application_method: 'OFFLINE',
    secondary_method: null,
    application_url: null,
    tracking_url: 'https://nsap.nic.in/',
    offline_office_type: 'Gram Panchayat / Block Development Office (BDO) / District Social Welfare Office',
    offline_instructions: 'Visit your local Gram Panchayat (rural) or District Social Welfare / Municipal office (urban) with your BPL proof, age proof, and savings bank passbook.',
    locator_url: 'https://nsap.nic.in/',
    responsible_org: 'Ministry of Rural Development (NSAP) & State Social Welfare Dept',
    application_cycle: 'Ongoing (via local body)',
    enrolment_status: 'OPEN',
    verified_status: 'VERIFIED',
    last_checked_at: CHECKED_DATE,
    deadline: null,
    rules: [
      {
        id: 'rule-ignoaps-age',
        field: 'age',
        operator: '>=',
        value_json: 60,
        label: 'Age must be 60 years or above',
        explanation: 'Current central NSAP guidelines set the minimum eligibility age at 60 years.',
        sort_order: 1,
      },
      {
        id: 'rule-ignoaps-bpl',
        field: 'is_bpl',
        operator: '=',
        value_json: true,
        label: 'Must belong to a BPL household',
        explanation: 'Applicant must be listed as Below Poverty Line (BPL).',
        sort_order: 2,
      },
    ],
    documents: [
      {
        doc_key: 'bpl_card',
        name: 'BPL Card / Household Inclusion Proof',
        how_to_obtain: 'Obtain from Food & Civil Supplies office or Gram Panchayat records.',
        is_required: true,
        sort_order: 1,
      },
      {
        doc_key: 'age_proof',
        name: 'Age Proof Document (Sample Only)',
        how_to_obtain: 'Birth certificate, voter ID, or Aadhaar used officially.',
        is_required: true,
        sort_order: 2,
      },
      {
        doc_key: 'bank_passbook',
        name: 'Bank / Post Office Account Passbook',
        how_to_obtain: 'Required for direct benefit transfer of the monthly pension.',
        is_required: true,
        sort_order: 3,
      },
    ],
  },
  {
    id: 'sch-pmayg',
    slug: 'pmay-g',
    title: 'Pradhan Mantri Awas Yojana – Gramin (PMAY-G)',
    short_title: 'PMAY-G',
    category: 'Housing',
    topic_label: 'Rural Housing',
    ministry: 'Ministry of Rural Development',
    summary:
      'Rural housing assistance supporting houseless households and families living in zero, one, or two-room kutcha houses identified via SECC / Awaas+ and Gram Sabha.',
    benefits:
      'Financial assistance toward constructing a pucca house with basic amenities. Exact unit assistance is published on pmayg.nic.in.',
    apply_steps:
      '1. Check household inclusion in the SECC 2011 Permanent Wait List or Awaas+ survey.\n2. Confirm verification with your Gram Panchayat / Gram Sabha (no open direct self-apply web form).',
    source_url: 'https://pmayg.nic.in/',
    source_label: 'PMAY-G Official Portal',
    application_method: 'OFFLINE',
    secondary_method: null,
    application_url: null,
    tracking_url: 'https://pmayg.nic.in/',
    offline_office_type: 'Gram Panchayat / Block Development Office (Gram Sabha Verification)',
    offline_instructions: 'Contact your Gram Panchayat or Block office to verify inclusion in the SECC 2011 Permanent Wait List or Awaas+ survey. Fresh entries are recorded during official village surveys via AwaasSoft.',
    locator_url: 'https://pmayg.nic.in/',
    responsible_org: 'Ministry of Rural Development & Gram Panchayat',
    application_cycle: 'Gram Sabha / Awaas+ verification',
    enrolment_status: 'VERIFY_PORTAL',
    verified_status: 'VERIFIED',
    last_checked_at: CHECKED_DATE,
    deadline: null,
    rules: [
      {
        id: 'rule-pmayg-area',
        field: 'residence_area',
        operator: '=',
        value_json: 'RURAL',
        label: 'Must reside in a rural area',
        explanation: 'PMAY-G serves rural households only.',
        sort_order: 1,
      },
      {
        id: 'rule-pmayg-monthly-v3',
        field: 'highest_monthly_earnings',
        operator: '<=',
        value_json: 15000,
        label: 'No individual household member earns more than ₹15,000/month',
        explanation: 'Per PIB PRID 2080091 (Dec 2024), the cap applies to each individual member — two members earning ₹10,000 each pass.',
        sort_order: 2,
      },
      {
        id: 'rule-pmayg-tax',
        field: 'is_tax_payer',
        operator: '=',
        value_json: false,
        label: 'Must not be an income tax payer',
        explanation: 'Tax-paying households are excluded from PMAY-G.',
        sort_order: 3,
      },
    ],
    documents: [
      {
        doc_key: 'rural_residence_proof',
        name: 'Rural Residence / Gram Panchayat Proof',
        how_to_obtain: 'Verify household entry with the Gram Panchayat or Awaas+ list.',
        is_required: true,
        sort_order: 1,
      },
      {
        doc_key: 'income_certificate',
        name: 'Household Income Certificate',
        how_to_obtain: 'Apply through the local Tehsildar/e-District portal.',
        is_required: true,
        sort_order: 2,
      },
      {
        doc_key: 'bank_consent',
        name: 'Bank Account & DBT Consent',
        how_to_obtain: 'Active bank/post office account linked for installment transfers.',
        is_required: true,
        sort_order: 3,
      },
    ],
  },
  {
    id: 'sch-pmkisan',
    slug: 'pm-kisan',
    title: 'Pradhan Mantri Kisan Samman Nidhi (PM-KISAN)',
    short_title: 'PM-KISAN',
    category: 'Agriculture',
    topic_label: 'Farmer Income Support',
    ministry: 'Ministry of Agriculture and Farmers Welfare',
    summary:
      'Income support scheme for eligible landholding farmer families across India, subject to notified institutional and higher-income exclusions.',
    benefits:
      '₹6,000 per year transferred directly to Aadhaar-seeded bank accounts in three equal installments of ₹2,000 every four months.',
    apply_steps:
      '1. Verify cultivable land records are mapped to your family.\n2. Register under Farmers Corner on pmkisan.gov.in or at a local CSC.\n3. Complete mandatory e-KYC.',
    source_url: 'https://pmkisan.gov.in/',
    source_label: 'PM-KISAN Official Portal',
    application_method: 'EXTERNAL',
    secondary_method: 'OFFLINE',
    application_url: 'https://pmkisan.gov.in/',
    tracking_url: 'https://pmkisan.gov.in/',
    offline_office_type: 'Common Service Centre (CSC) / Local Agriculture Office',
    offline_instructions: 'Visit your nearest CSC or Taluka Agriculture Office with your land record extract (7/12 or Khatauni) for assisted registration and biometric e-KYC.',
    locator_url: null,
    responsible_org: 'Ministry of Agriculture and Farmers Welfare',
    application_cycle: 'Ongoing — verify on portal',
    enrolment_status: 'OPEN',
    verified_status: 'VERIFIED',
    last_checked_at: CHECKED_DATE,
    deadline: null,
    rules: [
      {
        id: 'rule-pmkisan-farmer',
        field: 'is_farmer',
        operator: '=',
        value_json: true,
        label: 'Must be a farmer family member',
        explanation: 'Eligibility applies to eligible landholding farmer families.',
        sort_order: 1,
      },
      {
        id: 'rule-pmkisan-land',
        field: 'has_landholding',
        operator: '=',
        value_json: true,
        label: 'Family must hold cultivable agricultural land in official land records',
        explanation: 'PM-KISAN requires cultivable land mapped in state land records (e.g., 7/12 or Khatauni).',
        sort_order: 2,
      },
      {
        id: 'rule-pmkisan-tax',
        field: 'is_tax_payer',
        operator: '=',
        value_json: false,
        label: 'Must not be an income tax payer',
        explanation: 'Persons who paid income tax in the previous assessment year are excluded.',
        sort_order: 3,
      },
    ],
    documents: [
      {
        doc_key: 'land_record',
        name: 'Cultivable Land Record Extract (e.g., 7/12 or Khatauni)',
        how_to_obtain: 'Download from your state land records portal or local Patwari/Talathi office.',
        is_required: true,
        sort_order: 1,
      },
      {
        doc_key: 'ekyc_sample',
        name: 'Identity & Bank Seeding Proof (Sample Only)',
        how_to_obtain: 'Official e-KYC happens on pmkisan.gov.in or at a CSC.',
        is_required: true,
        sort_order: 2,
      },
    ],
  },

  // ---- EDUCATION (5) ----
  {
    id: 'sch-csss',
    slug: 'pm-usp-csss',
    title: 'Central Sector Scheme of Scholarship for College and University Students',
    short_title: 'PM-USP CSSS',
    category: 'Education',
    topic_label: 'Non-Repayable Scholarship',
    ministry: 'Ministry of Education (Department of Higher Education)',
    summary:
      'Merit-cum-means scholarship (non-repayable grant) for college and university students above the 80th percentile in Class XII pursuing regular degree courses.',
    benefits:
      'Non-repayable scholarship of ₹12,000 per annum for the first 3 years of UG study and ₹20,000 per annum at PG level (and 4th/5th year of professional/integrated courses).',
    apply_steps:
      '1. Confirm you scored above the 80th percentile in Class XII and joined a regular UG/PG degree.\n2. Apply online on the National Scholarship Portal (scholarships.gov.in).\n3. Upload income certificate and marksheet for institute verification.',
    source_url: 'https://scholarships.gov.in/',
    source_label: 'National Scholarship Portal (NSP)',
    application_method: 'EXTERNAL',
    secondary_method: null,
    application_url: 'https://scholarships.gov.in/',
    tracking_url: 'https://scholarships.gov.in/',
    offline_office_type: null,
    offline_instructions: null,
    locator_url: null,
    responsible_org: 'Ministry of Education (Dept. of Higher Education)',
    application_cycle: 'Verify current NSP cycle on scholarships.gov.in',
    enrolment_status: 'VERIFY_PORTAL',
    verified_status: 'VERIFIED',
    last_checked_at: CHECKED_DATE,
    deadline: null,
    rules: [
      {
        id: 'rule-csss-income',
        field: 'annual_income',
        operator: '<=',
        value_json: 450000,
        label: 'Annual family income must not exceed ₹4,50,000',
        explanation: 'A valid income certificate from a competent authority is mandatory.',
        sort_order: 1,
      },
      {
        id: 'rule-csss-percentile',
        field: 'board_percentile',
        operator: '>',
        value_json: 80,
        label: 'Scored strictly above the 80th percentile in Class XII Board exam (relevant stream)',
        explanation: 'Mandatory merit cutoff for fresh PM-USP CSSS applications (80.00 does not qualify; strictly > 80).',
        sort_order: 2,
      },
      {
        id: 'rule-csss-mode',
        field: 'study_mode',
        operator: '=',
        value_json: 'REGULAR',
        label: 'Must be enrolled in a regular (full-time) degree course',
        explanation: 'Distance, correspondence, and diploma programmes are not eligible.',
        sort_order: 3,
      },
      {
        id: 'rule-csss-other-sch',
        field: 'other_scholarship',
        operator: '=',
        value_json: false,
        label: 'Must not receive any other Central/State scholarship or fee reimbursement',
        explanation: 'Overlapping scholarships are excluded under CSSS guidelines.',
        sort_order: 4,
      },
    ],
    documents: [
      {
        doc_key: 'class12_marksheet',
        name: 'Class XII Marksheet (Above 80th Percentile)',
        how_to_obtain: 'Obtain from your recognized State or Central Board (or DigiLocker).',
        is_required: true,
        sort_order: 1,
      },
      {
        doc_key: 'income_certificate',
        name: 'Family Income Certificate (≤ ₹4.5 Lakh)',
        how_to_obtain: 'Apply through your Tehsildar / e-District portal.',
        is_required: true,
        sort_order: 2,
      },
      {
        doc_key: 'college_bonafide',
        name: 'College / University Admission & Bonafide Proof',
        how_to_obtain: 'Issued by your recognized college/university verifying regular course enrollment.',
        is_required: true,
        sort_order: 3,
      },
      {
        doc_key: 'bank_passbook',
        name: 'Aadhaar-Seeded Student Bank Account',
        how_to_obtain: 'Active bank account in the student name for DBT.',
        is_required: true,
        sort_order: 4,
      },
    ],
  },
  {
    id: 'sch-pm-vidyalaxmi',
    slug: 'pm-vidyalaxmi',
    title: 'PM-Vidyalaxmi Education Loan Scheme',
    short_title: 'PM-Vidyalaxmi',
    category: 'Education',
    topic_label: 'Repayable Education Loan',
    ministry: 'Ministry of Education',
    summary:
      'Repayable collateral-free and guarantor-free education loan portal (NOT a scholarship grant) for meritorious students admitted to Quality Higher Educational Institutions (QHEIs).',
    benefits:
      'Collateral-free education loan (repayable up to 15 years post-moratorium). 75% government credit guarantee on loans up to ₹7.5 lakh, and 3% interest subvention on loans up to ₹10 lakh for family income up to ₹8 lakh.',
    apply_steps:
      '1. Confirm your institution is an eligible QHEI and admission is merit-based (not management quota).\n2. Submit the digital loan application on pmvidyalaxmi.co.in.\n3. Upload admission offer, fee structure, and income proof.',
    source_url: 'https://pmvidyalaxmi.co.in/',
    source_label: 'PM-Vidyalaxmi Official Portal',
    application_method: 'EXTERNAL',
    secondary_method: null,
    application_url: 'https://pmvidyalaxmi.co.in/',
    tracking_url: 'https://pmvidyalaxmi.co.in/',
    offline_office_type: null,
    offline_instructions: null,
    locator_url: null,
    responsible_org: 'Ministry of Education / Participating Banks',
    application_cycle: 'Ongoing — verify on portal',
    enrolment_status: 'VERIFY_PORTAL',
    verified_status: 'VERIFIED',
    last_checked_at: CHECKED_DATE,
    deadline: null,
    rules: [
      {
        id: 'rule-vidya-qhei-v3',
        field: 'is_qhei',
        operator: '=',
        value_json: true,
        label: 'Admitted to a notified Quality Higher Education Institution (QHEI)',
        explanation: 'AICTE approval alone does not establish QHEI status. Verify on pmvidyalaxmi.co.in.',
        benefit_scope: 'PRIMARY',
        sort_order: 1,
      },
      {
        id: 'rule-vidya-merit-v3',
        field: 'admission_route',
        operator: 'IN',
        value_json: ['MERIT', 'CAP'],
        label: 'Admission must be on merit / competitive exam (management or NRI quota excluded)',
        explanation: 'SBI & Ministry of Education FAQs exclude management/NRI quota seats.',
        benefit_scope: 'PRIMARY',
        sort_order: 2,
      },
      {
        id: 'rule-vidyalaxmi-income',
        field: 'annual_income',
        operator: '<=',
        value_json: 800000,
        label: 'Annual family income up to ₹8,00,000 (for 3% interest subvention only — not required for the loan)',
        explanation: 'Loans above ₹8 lakh income may still proceed without the 3% subsidy.',
        benefit_scope: 'INTEREST_SUBVENTION',
        sort_order: 3,
      },
    ],
    documents: [
      {
        doc_key: 'qhei_admission_letter',
        name: 'Merit-Based QHEI Admission Offer Letter',
        how_to_obtain: 'Issued by the eligible Quality Higher Educational Institution.',
        is_required: true,
        sort_order: 1,
      },
      {
        doc_key: 'fee_schedule',
        name: 'Official Tuition & Institutional Fee Structure',
        how_to_obtain: 'Request the signed fee breakup from your college/university accounts office.',
        is_required: true,
        sort_order: 2,
      },
      {
        doc_key: 'income_certificate',
        name: 'Family Income Certificate (for interest subvention)',
        how_to_obtain: 'Issued by an authorized State Government revenue authority.',
        is_required: true,
        sort_order: 3,
      },
      {
        doc_key: 'academic_records',
        name: 'Previous Academic Marksheets (Sample Only)',
        how_to_obtain: 'Class X/XII/qualifying exam marksheets.',
        is_required: true,
        sort_order: 4,
      },
    ],
  },
  {
    id: 'sch-aicte-pragati',
    slug: 'aicte-pragati',
    title: 'AICTE Pragati Scholarship Scheme for Girl Students',
    short_title: 'AICTE Pragati',
    category: 'Education',
    topic_label: 'Non-Repayable Scholarship',
    ministry: 'AICTE (Ministry of Education)',
    summary:
      'Non-repayable technical education scholarship empowering female students admitted to Degree or Diploma courses in AICTE-approved institutions.',
    benefits:
      '₹50,000 per annum lump sum for tuition fees, books, laptop/computer, equipment, and software (max two girl children per family).',
    apply_steps:
      '1. Verify 1st-year (or 2nd-year lateral entry) admission in an AICTE-approved institution.\n2. Apply online via the National Scholarship Portal (scholarships.gov.in).',
    source_url: 'https://www.aicte-india.org/',
    source_label: 'AICTE Official Website',
    application_method: 'EXTERNAL',
    secondary_method: null,
    application_url: 'https://scholarships.gov.in/',
    tracking_url: 'https://scholarships.gov.in/',
    offline_office_type: null,
    offline_instructions: null,
    locator_url: null,
    responsible_org: 'AICTE (via National Scholarship Portal)',
    application_cycle: 'Verify current NSP cycle on scholarships.gov.in',
    enrolment_status: 'VERIFY_PORTAL',
    verified_status: 'VERIFIED',
    last_checked_at: CHECKED_DATE,
    deadline: null,
    rules: [
      {
        id: 'rule-pragati-gender',
        field: 'gender',
        operator: '=',
        value_json: 'FEMALE',
        label: 'Must be a female (girl) student',
        explanation: 'Open to up to two girl children per family.',
        sort_order: 1,
      },
      {
        id: 'rule-pragati-income',
        field: 'annual_income',
        operator: '<=',
        value_json: 800000,
        label: 'Annual family income must not exceed ₹8,00,000',
        explanation: 'Income certificate from a competent State/UT authority is mandatory.',
        sort_order: 2,
      },
      {
        id: 'rule-pragati-inst',
        field: 'institution_eligible',
        operator: '=',
        value_json: true,
        label: 'Must be admitted to an AICTE-approved institution',
        explanation: 'Applies to 1st year or 2nd year lateral entry Degree/Diploma programmes.',
        sort_order: 3,
      },
      {
        id: 'rule-pragati-year',
        field: 'study_year',
        operator: 'IN',
        value_json: ['FIRST_YEAR', 'LATERAL_SECOND'],
        label: 'Fresh entry must be 1st year (or 2nd year lateral entry)',
        explanation: 'Continuing years are covered under renewal rules on NSP.',
        sort_order: 4,
      },
    ],
    documents: [
      {
        doc_key: 'aicte_admission_proof',
        name: 'AICTE-Approved Institution Admission Letter',
        how_to_obtain: 'Obtain from your technical college/polytechnic.',
        is_required: true,
        sort_order: 1,
      },
      {
        doc_key: 'income_certificate',
        name: 'Family Income Certificate (≤ ₹8 Lakh)',
        how_to_obtain: 'Issued by Tehsildar or authorized State/UT authority.',
        is_required: true,
        sort_order: 2,
      },
      {
        doc_key: 'fee_receipt',
        name: 'Tuition Fee Receipt',
        how_to_obtain: 'Current academic year fee payment receipt from the institution.',
        is_required: true,
        sort_order: 3,
      },
      {
        doc_key: 'bank_passbook',
        name: 'Aadhaar-Seeded Bank Account Proof',
        how_to_obtain: 'Active bank account in the student name for DBT.',
        is_required: true,
        sort_order: 4,
      },
    ],
  },
  {
    id: 'sch-aicte-saksham',
    slug: 'aicte-saksham',
    title: 'AICTE Saksham Scholarship Scheme for Specially-Abled Students',
    short_title: 'AICTE Saksham',
    category: 'Education',
    topic_label: 'Non-Repayable Scholarship',
    ministry: 'AICTE (Ministry of Education)',
    summary:
      'Non-repayable scholarship supporting specially-abled students (minimum 40% disability) pursuing technical Degree or Diploma courses in AICTE-approved institutions.',
    benefits:
      '₹50,000 per annum lump sum toward tuition fees, computer/laptop, books, equipment, and specialized software.',
    apply_steps:
      '1. Confirm disability certificate shows 40% or higher disability.\n2. Verify admission in an AICTE-approved institution.\n3. Apply online via the National Scholarship Portal (scholarships.gov.in).',
    source_url: 'https://www.aicte-india.org/',
    source_label: 'AICTE Official Website',
    application_method: 'EXTERNAL',
    secondary_method: null,
    application_url: 'https://scholarships.gov.in/',
    tracking_url: 'https://scholarships.gov.in/',
    offline_office_type: null,
    offline_instructions: null,
    locator_url: null,
    responsible_org: 'AICTE (via National Scholarship Portal)',
    application_cycle: 'Verify current NSP cycle on scholarships.gov.in',
    enrolment_status: 'VERIFY_PORTAL',
    verified_status: 'VERIFIED',
    last_checked_at: CHECKED_DATE,
    deadline: null,
    rules: [
      {
        id: 'rule-saksham-disability',
        field: 'has_disability',
        operator: '=',
        value_json: true,
        label: 'Must have a disability status (40% or more required officially)',
        explanation: 'Supported by a valid UDID or competent medical authority certificate.',
        sort_order: 1,
      },
      {
        id: 'rule-saksham-income',
        field: 'annual_income',
        operator: '<=',
        value_json: 800000,
        label: 'Annual family income must not exceed ₹8,00,000',
        explanation: 'Valid income certificate from Tehsildar or higher is required.',
        sort_order: 2,
      },
      {
        id: 'rule-saksham-inst',
        field: 'institution_eligible',
        operator: '=',
        value_json: true,
        label: 'Must be admitted to an AICTE-approved institution',
        explanation: 'Applies to 1st year or 2nd year lateral entry Degree/Diploma programmes.',
        sort_order: 3,
      },
    ],
    documents: [
      {
        doc_key: 'disability_certificate',
        name: 'Disability Certificate / UDID Card (≥ 40%)',
        how_to_obtain: 'Issued by the competent medical board or via swavlambancard.gov.in.',
        is_required: true,
        sort_order: 1,
      },
      {
        doc_key: 'income_certificate',
        name: 'Family Income Certificate (≤ ₹8 Lakh)',
        how_to_obtain: 'Issued by Tehsildar or authorized State/UT authority.',
        is_required: true,
        sort_order: 2,
      },
      {
        doc_key: 'aicte_admission_proof',
        name: 'AICTE-Approved Institution Admission Letter',
        how_to_obtain: 'Issued by your technical college or polytechnic.',
        is_required: true,
        sort_order: 3,
      },
    ],
  },
  {
    id: 'sch-rcsm-ebc',
    slug: 'rcsm-ebc-maharashtra',
    title: 'Rajarshi Chhatrapati Shahu Maharaj Shikshan Shulkh Shishyavrutti Yojana',
    short_title: 'RCSM EBC (Maharashtra)',
    category: 'Education',
    topic_label: 'Fee Concession Scholarship',
    ministry: 'Government of Maharashtra (Directorate of Higher / Technical Education)',
    summary:
      'Maharashtra state tuition and exam fee concession scholarship (non-repayable) for Open/General, EWS, and SEBC students admitted through CAP to recognized courses.',
    benefits:
      'For professional courses (family income up to ₹8 lakh): 50% tuition & exam fee concession for male students and 100% concession for female students.',
    apply_steps:
      '1. Confirm Maharashtra domicile and CAP-round admission.\n2. For 2026–27 fresh and renewal applications, apply on MahaDBT 2.0 (mahadbt2.maharashtra.gov.in).\n3. Upload domicile, income certificate, CAP allotment letter, and fee receipt.',
    source_url: 'https://mahadbt.maharashtra.gov.in/',
    source_label: 'MahaDBT Official Portal',
    application_method: 'EXTERNAL',
    secondary_method: null,
    application_url: 'https://mahadbt2.maharashtra.gov.in/',
    tracking_url: 'https://mahadbt2.maharashtra.gov.in/',
    offline_office_type: null,
    offline_instructions: null,
    locator_url: null,
    responsible_org: 'Government of Maharashtra (Higher & Technical Education)',
    application_cycle: 'Academic Year 2026–27 (MahaDBT 2.0)',
    enrolment_status: 'VERIFY_PORTAL',
    verified_status: 'VERIFIED',
    last_checked_at: CHECKED_DATE,
    deadline: null,
    rules: [
      {
        id: 'rule-rcsm-state',
        field: 'state',
        operator: '=',
        value_json: 'Maharashtra',
        label: 'Must be domiciled in Maharashtra',
        explanation: 'This state scholarship is restricted to Maharashtra residents.',
        sort_order: 1,
      },
      {
        id: 'rule-rcsm-income',
        field: 'annual_income',
        operator: '<=',
        value_json: 800000,
        label: 'Annual family income must not exceed ₹8,00,000',
        explanation: 'A valid Tehsildar income certificate is required.',
        sort_order: 2,
      },
      {
        id: 'rule-rcsm-cat',
        field: 'category',
        operator: 'IN',
        value_json: ['GENERAL', 'EWS'],
        label: 'Open/General or EWS category (confirm SEBC eligibility on MahaDBT 2.0)',
        explanation: 'SC/ST/OBC students typically check category-specific MahaDBT post-matric scholarships.',
        sort_order: 3,
      },
      {
        id: 'rule-rcsm-cap',
        field: 'admission_route',
        operator: '=',
        value_json: 'CAP',
        label: 'Must have secured admission through CAP (Centralized Admission Process)',
        explanation: 'Institute-level/management quota admissions are not eligible.',
        sort_order: 4,
      },
    ],
    documents: [
      {
        doc_key: 'domicile_certificate',
        name: 'Maharashtra Domicile Certificate',
        how_to_obtain: 'Obtain through Aaple Sarkar portal or local Tehsildar office.',
        is_required: true,
        sort_order: 1,
      },
      {
        doc_key: 'income_certificate',
        name: 'Family Income Certificate (≤ ₹8 Lakh)',
        how_to_obtain: 'Issued by Tehsildar for the applicable financial year.',
        is_required: true,
        sort_order: 2,
      },
      {
        doc_key: 'cap_allotment',
        name: 'CAP Allotment Letter & Admission Proof',
        how_to_obtain: 'Downloaded from the Maharashtra CET Cell CAP portal.',
        is_required: true,
        sort_order: 3,
      },
      {
        doc_key: 'fee_receipt',
        name: 'College Fee Receipt',
        how_to_obtain: 'Issued by your college accounts office.',
        is_required: true,
        sort_order: 4,
      },
    ],
  },

  // ---- HEALTHCARE & WOMEN (4) ----
  {
    id: 'sch-pmjjby',
    slug: 'pmjjby',
    title: 'Pradhan Mantri Jeevan Jyoti Bima Yojana (PMJJBY)',
    short_title: 'PMJJBY',
    category: 'Healthcare',
    topic_label: 'Life Insurance',
    ministry: 'Ministry of Finance (Department of Financial Services)',
    summary:
      'One-year renewable term life insurance scheme offering affordable family protection for citizens aged 18–50 with an eligible savings bank or post office account.',
    benefits:
      'Life insurance cover of ₹2,00,000 payable to the nominee on death due to any cause. Annual premium ₹436 via auto-debit (pro-rata applies mid-year).',
    apply_steps:
      '1. Enrol through one savings bank or post office account only.\n2. Apply via JanSuraksha / net banking or submit the consent form at your branch.',
    source_url: 'https://jansuraksha.gov.in/',
    source_label: 'JanSuraksha Portal',
    application_method: 'EXTERNAL',
    secondary_method: 'OFFLINE',
    application_url: 'https://jansuraksha.gov.in/',
    tracking_url: null,
    offline_office_type: 'Participating Bank Branch or Post Office',
    offline_instructions: 'Submit the PMJJBY consent form at your bank or post office branch and authorize annual ₹436 auto-debit.',
    locator_url: null,
    responsible_org: 'Department of Financial Services / Banks & India Post',
    application_cycle: 'Annual (June 1 – May 31)',
    enrolment_status: 'OPEN',
    verified_status: 'VERIFIED',
    last_checked_at: CHECKED_DATE,
    deadline: null,
    rules: [
      {
        id: 'rule-pmjjby-age-min',
        field: 'age',
        operator: '>=',
        value_json: 18,
        label: 'Age must be at least 18 years',
        explanation: 'Minimum entry age is 18 years.',
        sort_order: 1,
      },
      {
        id: 'rule-pmjjby-age-max',
        field: 'age',
        operator: '<=',
        value_json: 50,
        label: 'Entry age must be 50 years or below',
        explanation: 'Enrolment closes at age 50 (renewed policies continue up to age 55).',
        sort_order: 2,
      },
      {
        id: 'rule-pmjjby-bank',
        field: 'has_savings_account',
        operator: '=',
        value_json: true,
        label: 'Must have an active savings bank or post office account',
        explanation: 'Auto-debit premium requires an eligible savings account.',
        sort_order: 3,
      },
    ],
    documents: [
      {
        doc_key: 'bank_account_proof',
        name: 'Savings Bank / Post Office Account Details',
        how_to_obtain: 'Active bank/post office account linked for annual ₹436 auto-debit.',
        is_required: true,
        sort_order: 1,
      },
      {
        doc_key: 'consent_form',
        name: 'PMJJBY Consent-cum-Declaration Form',
        how_to_obtain: 'Download from jansuraksha.gov.in or enrol via net banking.',
        is_required: true,
        sort_order: 2,
      },
    ],
  },
  {
    id: 'sch-ab-pmjay-senior',
    slug: 'ab-pmjay-senior',
    title: 'Ayushman Bharat – PM-JAY (Senior Citizens 70+)',
    short_title: 'Ayushman Vay Vandana',
    category: 'Healthcare',
    topic_label: 'Senior Citizen Health Cover',
    ministry: 'Ministry of Health and Family Welfare (NHA)',
    summary:
      'Universal health insurance cover for all Indian senior citizens aged 70 years and above irrespective of income, providing cashless hospitalization across empanelled hospitals.',
    benefits:
      'Up to ₹5 lakh per year cashless secondary and tertiary care hospitalization via the Ayushman Vay Vandana Card.',
    apply_steps:
      '1. Verify age is 70 years or above per Aadhaar record.\n2. Complete Aadhaar e-KYC on beneficiary.nha.gov.in / Ayushman App or at a CSC / Ayushman Mitra desk.',
    source_url: 'https://pmjay.gov.in/',
    source_label: 'AB PM-JAY Official Portal',
    application_method: 'EXTERNAL',
    secondary_method: 'OFFLINE',
    application_url: 'https://beneficiary.nha.gov.in/',
    tracking_url: 'https://beneficiary.nha.gov.in/',
    offline_office_type: 'Common Service Centre (CSC) / Ayushman Mitra Desk',
    offline_instructions: 'Visit any empanelled hospital Ayushman Mitra desk or CSC with Aadhaar for biometric e-KYC and card download.',
    locator_url: 'https://pmjay.gov.in/',
    responsible_org: 'National Health Authority (NHA)',
    application_cycle: 'Ongoing — verify on portal',
    enrolment_status: 'OPEN',
    verified_status: 'VERIFIED',
    last_checked_at: CHECKED_DATE,
    deadline: null,
    rules: [
      {
        id: 'rule-pmjay70-age',
        field: 'age',
        operator: '>=',
        value_json: 70,
        label: 'Age must be 70 years or above',
        explanation: 'All citizens aged 70+ qualify irrespective of income (CGHS/ECHS/CAPF beneficiaries must choose one scheme).',
        sort_order: 1,
      },
    ],
    documents: [
      {
        doc_key: 'age_proof',
        name: 'Age Verification Proof (Sample Only)',
        how_to_obtain: 'Official enrolment uses Aadhaar e-KYC.',
        is_required: true,
        sort_order: 1,
      },
    ],
  },
  {
    id: 'sch-pmmvy',
    slug: 'pmmvy',
    title: 'Pradhan Mantri Matru Vandana Yojana (PMMVY)',
    short_title: 'PMMVY',
    category: 'Women',
    topic_label: 'Maternity Benefit',
    ministry: 'Ministry of Women and Child Development',
    summary:
      'Conditional maternity cash benefit scheme supporting pregnant women and lactating mothers from socially and economically disadvantaged sections.',
    benefits:
      'Direct Benefit Transfer of ₹5,000 for the first living child and ₹6,000 in a single installment for the second living child if the second child is a girl.',
    apply_steps:
      '1. Confirm eligibility under one of the notified categories.\n2. Register on pmmvy.wcd.gov.in or at your local Anganwadi Centre / ASHA worker.',
    source_url: 'https://pmmvy.wcd.gov.in/',
    source_label: 'PMMVY Official Portal',
    application_method: 'EXTERNAL',
    secondary_method: 'OFFLINE',
    application_url: 'https://pmmvy.wcd.gov.in/',
    tracking_url: 'https://pmmvy.wcd.gov.in/',
    offline_office_type: 'Anganwadi Centre / ASHA Worker',
    offline_instructions: 'Visit your local Anganwadi Centre or ASHA worker with your MCP card, eligibility proof, and bank passbook.',
    locator_url: null,
    responsible_org: 'Ministry of Women and Child Development',
    application_cycle: 'Ongoing — verify on portal',
    enrolment_status: 'OPEN',
    verified_status: 'VERIFIED',
    last_checked_at: CHECKED_DATE,
    deadline: null,
    rules: [
      {
        id: 'rule-pmmvy-gender',
        field: 'gender',
        operator: '=',
        value_json: 'FEMALE',
        label: 'Open to eligible pregnant women and lactating mothers',
        explanation: 'Regular Central/State Govt or PSU employees receiving similar paid maternity leave are excluded.',
        sort_order: 1,
      },
      {
        id: 'rule-pmmvy-maternity-v3',
        field: 'maternity_status',
        operator: 'IN',
        value_json: ['PREGNANT', 'LACTATING'],
        label: 'Currently pregnant or lactating mother',
        explanation: 'PMMVY applies only during pregnancy or for a recent birth (never from gender + income alone).',
        sort_order: 2,
      },
      {
        id: 'rule-pmmvy-govemp-v3',
        field: 'regular_gov_employee',
        operator: '=',
        value_json: false,
        label: 'Not a regular Central/State Government or PSU employee',
        explanation: 'Employees receiving matching maternity benefits under another law are excluded.',
        sort_order: 3,
      },
      {
        id: 'rule-pmmvy-group-v3',
        field: 'pmmvy_target_group',
        operator: '=',
        value_json: true,
        label: 'Belongs to a qualifying PMMVY category (SC/ST, BPL, e-Shram, PM-JAY, MGNREGA, PM-KISAN, 40%+ PwD, etc.)',
        explanation: 'Any one qualifying category satisfies this requirement.',
        rule_group: 'pmmvy_qualifying_group',
        sort_order: 4,
      },
      {
        id: 'rule-pmmvy-income',
        field: 'annual_income',
        operator: '<=',
        value_json: 800000,
        label: 'Net family income less than ₹8,00,000/year (OR any other qualifying PMMVY group)',
        explanation: 'Alternative to the listed PMMVY target groups.',
        rule_group: 'pmmvy_qualifying_group',
        sort_order: 5,
      },
    ],
    documents: [
      {
        doc_key: 'mcp_card',
        name: 'Mother & Child Protection (MCP) Card',
        how_to_obtain: 'Issued by your nearest Anganwadi Centre or government health facility.',
        is_required: true,
        sort_order: 1,
      },
      {
        doc_key: 'eligibility_proof',
        name: 'Income / Category / BPL Eligibility Proof (Sample Only)',
        how_to_obtain: 'Valid income certificate, caste certificate, or BPL/PM-JAY/e-Shram card.',
        is_required: true,
        sort_order: 2,
      },
      {
        doc_key: 'bank_passbook',
        name: 'Aadhaar-Linked Bank / Post Office Account',
        how_to_obtain: 'Active savings account in the beneficiary name for DBT.',
        is_required: true,
        sort_order: 3,
      },
    ],
  },
  {
    id: 'sch-ssy',
    slug: 'sukanya-samriddhi-yojana',
    title: 'Sukanya Samriddhi Yojana (SSY)',
    short_title: 'SSY',
    category: 'Women',
    topic_label: 'Girl Child Savings',
    ministry: 'Ministry of Finance (National Savings Institute)',
    summary:
      'Government-backed small savings scheme enabling parents/guardians to build an education and future fund for a resident Indian girl child below age 10.',
    benefits:
      'Flexible yearly deposits from ₹250 to ₹1,50,000 with government-notified tax-exempt interest rates. Account runs for 21 years from opening (or marriage after age 18).',
    apply_steps:
      '1. Confirm the girl child is a resident Indian citizen below 10 years of age.\n2. Visit any Post Office or authorized commercial bank branch with birth certificate and guardian KYC.',
    source_url: 'https://www.nsiindia.gov.in/',
    source_label: 'National Savings Institute',
    application_method: 'OFFLINE',
    secondary_method: null,
    application_url: null,
    tracking_url: null,
    offline_office_type: 'Post Office or Authorized Commercial Bank Branch',
    offline_instructions: 'Visit any India Post office or authorized bank branch with the SSY account opening form, girl child birth certificate, guardian KYC, and initial deposit (₹250+).',
    locator_url: 'https://www.indiapost.gov.in/',
    responsible_org: 'National Savings Institute / India Post & Authorized Banks',
    application_cycle: 'Ongoing (in-person account opening)',
    enrolment_status: 'OPEN',
    verified_status: 'VERIFIED',
    last_checked_at: CHECKED_DATE,
    deadline: null,
    rules: [
      {
        id: 'rule-ssy-girl-age-v3',
        field: 'girl_child_age',
        operator: '<',
        value_json: 10,
        label: 'Beneficiary girl child must be below 10 years of age when opening the account',
        explanation: 'Any natural/legal guardian (mother or father) opens the account in the girl child’s name — never substitute the adult guardian’s age or gender.',
        sort_order: 1,
      },
    ],
    documents: [
      {
        doc_key: 'birth_certificate',
        name: "Girl Child's Birth Certificate",
        how_to_obtain: 'Issued by municipal authority or Gram Panchayat.',
        is_required: true,
        sort_order: 1,
      },
      {
        doc_key: 'guardian_kyc',
        name: 'Parent / Legal Guardian KYC (Sample Only)',
        how_to_obtain: 'Banks/Post Offices verify guardian ID & address proof.',
        is_required: true,
        sort_order: 2,
      },
    ],
  },
];

/**
 * Safe, additive, idempotent seed & routing backfill.
 * - Base scheme rows use ON CONFLICT (slug) DO NOTHING (never overwrites admin edits/status).
 * - Routing metadata columns are backfilled ONLY when currently NULL so admin edits survive reseeds.
 * - Mandatory v2 rules (e.g., CSSS percentile/mode/other scholarship) are added safely by rule ID.
 * - Local-only practice scheme (setu-student-practice) is NEVER published to production.
 */
export async function runSeed(existingDb, { includePractice = !isProductionTarget() } = {}) {
  const db = existingDb || (await getDb());
  await applySchema(db);

  let insertedCount = 0;
  let skippedCount = 0;
  let backfilledCount = 0;

  const catalog = includePractice ? [...SEED_SCHEMES, PRACTICE_SCHEME] : [...SEED_SCHEMES];

  for (const s of catalog) {
    const mrTranslation = SCHEME_MR_TRANSLATIONS[s.slug]
      ? { mr: { ...SCHEME_MR_TRANSLATIONS[s.slug], version: 1 } }
      : null;

    const sourceStatus = s.is_practice ? 'PROVIDER_LISTING' : s.verified_status === 'VERIFIED' ? 'OFFICIAL_SOURCE' : 'UNVERIFIED';
    const jurisdiction = s.slug === 'rcsm-ebc-maharashtra' ? 'Maharashtra' : 'All India';

    const res = await db.query(
      `INSERT INTO schemes (
         id, slug, title, short_title, category, topic_label, ministry, summary, benefits, apply_steps,
         source_url, source_label, source_status, jurisdiction, application_method, secondary_method, application_url, tracking_url,
         offline_office_type, offline_instructions, locator_url, responsible_org, application_cycle,
         enrolment_status, is_practice, is_draft, content_version, translations_json,
         verified_status, last_checked_at, deadline, is_active, is_archived
       ) VALUES (
         $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,
         $11,$12,$13,$14,$15,$16,$17,$18,
         $19,$20,$21,$22,$23,
         $24,$25,FALSE,1,$26::jsonb,
         $27,$28,$29,TRUE,FALSE
       )
       ON CONFLICT (slug) DO NOTHING
       RETURNING id`,
      [
        s.id,
        s.slug,
        s.title,
        s.short_title,
        s.category,
        s.topic_label || null,
        s.ministry,
        s.summary,
        s.benefits,
        s.apply_steps,
        s.source_url,
        s.source_label,
        sourceStatus,
        jurisdiction,
        s.application_method,
        s.secondary_method || null,
        s.application_url || null,
        s.tracking_url || null,
        s.offline_office_type || null,
        s.offline_instructions || null,
        s.locator_url || null,
        s.responsible_org || null,
        s.application_cycle || null,
        s.enrolment_status || 'VERIFY_PORTAL',
        Boolean(s.is_practice),
        mrTranslation ? JSON.stringify(mrTranslation) : null,
        s.verified_status,
        s.last_checked_at,
        s.deadline,
      ]
    );

    let schemeId;
    if (res.rows.length > 0) {
      insertedCount += 1;
      schemeId = res.rows[0].id;
    } else {
      skippedCount += 1;
      const existing = await db.query(
        'SELECT id, application_url, offline_office_type, responsible_org, translations_json, topic_label, enrolment_status FROM schemes WHERE slug = $1 LIMIT 1',
        [s.slug]
      );
      if (!existing.rows[0]) continue;
      schemeId = existing.rows[0].id;

      // Safe backfill: ONLY fill missing v2 routing/translation columns (never overwrite admin edits!)
      const row = existing.rows[0];
      const needsRoutingBackfill =
        !row.responsible_org ||
        (!row.application_url && s.application_url) ||
        (!row.offline_office_type && s.offline_office_type) ||
        !row.translations_json ||
        !row.topic_label;

      if (needsRoutingBackfill) {
        await db.query(
          `UPDATE schemes SET
             topic_label = COALESCE(topic_label, $1),
             application_method = CASE WHEN responsible_org IS NULL THEN $2 ELSE application_method END,
             secondary_method = CASE WHEN responsible_org IS NULL THEN $3 ELSE secondary_method END,
             application_url = COALESCE(application_url, $4),
             tracking_url = COALESCE(tracking_url, $5),
             offline_office_type = COALESCE(offline_office_type, $6),
             offline_instructions = COALESCE(offline_instructions, $7),
             locator_url = COALESCE(locator_url, $8),
             responsible_org = COALESCE(responsible_org, $9),
             application_cycle = COALESCE(application_cycle, $10),
             enrolment_status = CASE WHEN responsible_org IS NULL THEN $11 ELSE enrolment_status END,
             translations_json = COALESCE(translations_json, $12::jsonb)
           WHERE id = $13`,
          [
            s.topic_label || null,
            s.application_method,
            s.secondary_method || null,
            s.application_url || null,
            s.tracking_url || null,
            s.offline_office_type || null,
            s.offline_instructions || null,
            s.locator_url || null,
            s.responsible_org || null,
            s.application_cycle || null,
            s.enrolment_status || 'VERIFY_PORTAL',
            mrTranslation ? JSON.stringify(mrTranslation) : null,
            schemeId,
          ]
        );
        backfilledCount += 1;
      }
    }

    // Add missing audited v2 rules by stable ID without wiping custom admin rules
    for (const r of s.rules) {
      await db.query(
        `INSERT INTO scheme_rules (id, scheme_id, field, operator, value_json, label, explanation, benefit_scope, rule_group, sort_order)
         VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7, $8, $9, $10)
         ON CONFLICT (id) DO NOTHING`,
        [
          r.id,
          schemeId,
          r.field,
          r.operator,
          JSON.stringify(r.value_json),
          r.label,
          r.explanation || null,
          r.benefit_scope || 'PRIMARY',
          r.rule_group || null,
          r.sort_order,
        ]
      );
    }

    // Ensure CSSS does not retain the old weak age-only placeholder rule
    if (s.slug === 'pm-usp-csss') {
      await db.query(`DELETE FROM scheme_rules WHERE id = 'rule-csss-age' AND scheme_id = $1`, [schemeId]);
    }

    for (const d of s.documents) {
      await db.query(
        `INSERT INTO scheme_documents (id, scheme_id, doc_key, name, how_to_obtain, is_required, sort_order)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (scheme_id, doc_key) DO NOTHING`,
        [
          `${schemeId}-${d.doc_key}`,
          schemeId,
          d.doc_key,
          d.name,
          d.how_to_obtain,
          d.is_required,
          d.sort_order,
        ]
      );
    }
  }

  return { totalDefined: catalog.length, insertedCount, skippedCount, backfilledCount };
}

const isMain = process.argv[1] && process.argv[1].endsWith('seed.js');
if (isMain) {
  runSeed()
    .then(async (stats) => {
      const db = await getDb();
      console.log(
        `Seed complete: ${stats.insertedCount} new scheme(s) added, ${stats.skippedCount} existing preserved, ${stats.backfilledCount} backfilled (mode: ${db.mode}).`
      );
      await db.close?.();
    })
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    });
}
