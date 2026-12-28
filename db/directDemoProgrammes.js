/**
 * Eight fictional Yojana Setu prototype programmes accepting direct submissions inside this portal.
 *
 * Truthfulness & Safety Invariants:
 * - Preserves stable IDs (`sch-demo-*`) and slugs (`setu-demo-*`) for foreign-key and link compatibility.
 * - application_method = 'INTERNAL', is_practice = true, verified_status = 'FICTIONAL_DEMO', source_status = 'PROVIDER_LISTING'
 * - secondary_method = null, responsible_org = 'Yojana Setu', ministry = null
 * - No external application/tracking URLs, no invented government notification, grant amount, deadline, or approval.
 * - Clearly states: "Yojana Setu prototype programme. Use sample files only. The Yojana Setu team reviews these submissions. No government application or payment is created."
 */

export const DIRECT_DEMO_SOURCE_URL = '/schemes';
export const DIRECT_DEMO_SOURCE_LABEL = 'Yojana Setu Prototype Catalogue';
export const DIRECT_DEMO_ORG = 'Yojana Setu';

export const PROTOTYPE_NOTICE_EN =
  'Yojana Setu prototype programme. Use sample files only. The Yojana Setu team reviews these submissions. No government application or payment is created.';
export const PROTOTYPE_NOTICE_MR =
  'हा योजना सेतू प्रोटोटाइप कार्यक्रम आहे. फक्त नमुना फाईल्स वापरा. योजना सेतू संघ या अर्जांचे पुनरावलोकन करतो. कोणताही सरकारी अर्ज किंवा पेमेंट तयार होत नाही.';

export const DIRECT_DEMO_PROGRAMMES = [
  {
    id: 'sch-demo-merit',
    slug: 'setu-demo-merit',
    title: 'Setu Student Merit Scholarship',
    short_title: 'Setu Merit',
    category: 'Education',
    topic_label: 'Yojana Setu prototype programme',
    ministry: null,
    summary:
      'Yojana Setu prototype programme illustrating how students aged 18–25 apply inside this portal for college fee support using sample files. No government application or payment is created.',
    benefits:
      'Illustrative college fee support workflow reviewed by the Yojana Setu team (no real funds or government entitlement are issued).',
    apply_steps:
      '1. Check eligibility (age 18–25 and annual family income up to ₹4,50,000).\n2. Attach a sample marksheet and sample income certificate.\n3. Submit to receive a YS reference number and track updates from the Yojana Setu team.',
    source_url: DIRECT_DEMO_SOURCE_URL,
    source_label: DIRECT_DEMO_SOURCE_LABEL,
    source_status: 'PROVIDER_LISTING',
    application_method: 'INTERNAL',
    secondary_method: null,
    application_url: null,
    tracking_url: null,
    offline_office_type: null,
    offline_instructions: null,
    locator_url: null,
    responsible_org: DIRECT_DEMO_ORG,
    application_cycle: 'Open for submissions',
    enrolment_status: 'OPEN',
    is_practice: true,
    verified_status: 'FICTIONAL_DEMO',
    last_checked_at: null,
    deadline: null,
    rules: [
      {
        id: 'rule-demo-merit-age-min',
        field: 'age',
        operator: '>=',
        value_json: 18,
        label: 'Minimum age: 18 years or older',
        explanation: 'Applicant age must be between 18 and 25 inclusive.',
        sort_order: 1,
      },
      {
        id: 'rule-demo-merit-age-max',
        field: 'age',
        operator: '<=',
        value_json: 25,
        label: 'Maximum age: 25 years or younger',
        explanation: 'Applicant age must be between 18 and 25 inclusive.',
        sort_order: 2,
      },
      {
        id: 'rule-demo-merit-income',
        field: 'annual_income',
        operator: '<=',
        value_json: 450000,
        label: 'Annual family income up to ₹4,50,000',
        explanation: 'Enter annual family income to evaluate this Setu programme rule.',
        sort_order: 3,
      },
    ],
    documents: [
      {
        doc_key: 'sample_marksheet',
        name: 'Sample Marksheet',
        how_to_obtain: 'Upload a fictional PDF/PNG/JPG/TXT sample or attach a generated placeholder.',
        is_required: true,
        sort_order: 1,
      },
      {
        doc_key: 'sample_income_cert',
        name: 'Sample Income Certificate',
        how_to_obtain: 'Upload a fictional PDF/PNG/JPG/TXT sample or attach a generated placeholder.',
        is_required: true,
        sort_order: 2,
      },
    ],
  },
  {
    id: 'sch-demo-digital',
    slug: 'setu-demo-digital',
    title: 'Setu Digital Learning Support',
    short_title: 'Setu Digital',
    category: 'Education',
    topic_label: 'Yojana Setu prototype programme',
    ministry: null,
    summary:
      'Yojana Setu prototype programme for learning-device support applications submitted inside this portal with sample files. No government application or payment is created.',
    benefits:
      'Illustrative learning-device support workflow reviewed by the Yojana Setu team (no real equipment or funds are issued).',
    apply_steps:
      '1. Check eligibility (age 18–30 and annual family income up to ₹3,50,000).\n2. Attach a sample enrolment letter and device estimate.\n3. Submit and track status updates from the Yojana Setu team.',
    source_url: DIRECT_DEMO_SOURCE_URL,
    source_label: DIRECT_DEMO_SOURCE_LABEL,
    source_status: 'PROVIDER_LISTING',
    application_method: 'INTERNAL',
    secondary_method: null,
    application_url: null,
    tracking_url: null,
    offline_office_type: null,
    offline_instructions: null,
    locator_url: null,
    responsible_org: DIRECT_DEMO_ORG,
    application_cycle: 'Open for submissions',
    enrolment_status: 'OPEN',
    is_practice: true,
    verified_status: 'FICTIONAL_DEMO',
    last_checked_at: null,
    deadline: null,
    rules: [
      {
        id: 'rule-demo-dig-age-min',
        field: 'age',
        operator: '>=',
        value_json: 18,
        label: 'Minimum age: 18 years or older',
        explanation: 'Applicant age must be between 18 and 30 inclusive.',
        sort_order: 1,
      },
      {
        id: 'rule-demo-dig-age-max',
        field: 'age',
        operator: '<=',
        value_json: 30,
        label: 'Maximum age: 30 years or younger',
        explanation: 'Applicant age must be between 18 and 30 inclusive.',
        sort_order: 2,
      },
      {
        id: 'rule-demo-dig-income',
        field: 'annual_income',
        operator: '<=',
        value_json: 350000,
        label: 'Annual family income up to ₹3,50,000',
        explanation: 'Enter annual family income to evaluate this Setu programme rule.',
        sort_order: 3,
      },
    ],
    documents: [
      {
        doc_key: 'sample_enrolment_letter',
        name: 'Sample Enrolment Letter',
        how_to_obtain: 'Upload a fictional sample file or generate a placeholder text sample.',
        is_required: true,
        sort_order: 1,
      },
      {
        doc_key: 'sample_device_estimate',
        name: 'Sample Device Estimate',
        how_to_obtain: 'Upload a fictional sample file or generate a placeholder text sample.',
        is_required: true,
        sort_order: 2,
      },
    ],
  },
  {
    id: 'sch-demo-higher-education',
    slug: 'setu-demo-higher-education',
    title: 'Setu Higher Education Financial Assistance',
    short_title: 'Setu Higher Ed',
    category: 'Education',
    topic_label: 'Yojana Setu prototype programme',
    ministry: null,
    summary:
      'Yojana Setu prototype programme illustrating direct admission-cost assistance requests submitted inside this portal. No government application or payment is created.',
    benefits:
      'Illustrative admission-cost assistance workflow reviewed by the Yojana Setu team (no real funds or government approval are issued).',
    apply_steps:
      '1. Check eligibility (age 18+ and annual family income up to ₹3,00,000).\n2. Attach a sample admission letter and fee estimate.\n3. Submit to receive a YS reference and follow reviewer updates.',
    source_url: DIRECT_DEMO_SOURCE_URL,
    source_label: DIRECT_DEMO_SOURCE_LABEL,
    source_status: 'PROVIDER_LISTING',
    application_method: 'INTERNAL',
    secondary_method: null,
    application_url: null,
    tracking_url: null,
    offline_office_type: null,
    offline_instructions: null,
    locator_url: null,
    responsible_org: DIRECT_DEMO_ORG,
    application_cycle: 'Open for submissions',
    enrolment_status: 'OPEN',
    is_practice: true,
    verified_status: 'FICTIONAL_DEMO',
    last_checked_at: null,
    deadline: null,
    rules: [
      {
        id: 'rule-demo-he-age-min',
        field: 'age',
        operator: '>=',
        value_json: 18,
        label: 'Minimum age: 18 years or older',
        explanation: 'Applicant must be an adult aged 18 or older.',
        sort_order: 1,
      },
      {
        id: 'rule-demo-he-income',
        field: 'annual_income',
        operator: '<=',
        value_json: 300000,
        label: 'Annual family income up to ₹3,00,000',
        explanation: 'Enter annual family income to evaluate this Setu programme rule.',
        sort_order: 2,
      },
    ],
    documents: [
      {
        doc_key: 'sample_admission_letter',
        name: 'Sample Admission Letter',
        how_to_obtain: 'Attach a fictional sample file or generate a placeholder text sample.',
        is_required: true,
        sort_order: 1,
      },
      {
        doc_key: 'sample_fee_estimate',
        name: 'Sample Fee Estimate',
        how_to_obtain: 'Attach a fictional sample file or generate a placeholder text sample.',
        is_required: true,
        sort_order: 2,
      },
    ],
  },
  {
    id: 'sch-demo-skills',
    slug: 'setu-demo-skills',
    title: 'Setu Youth Skill Development Programme',
    short_title: 'Setu Skills',
    category: 'Employment',
    topic_label: 'Yojana Setu prototype programme',
    ministry: null,
    summary:
      'Yojana Setu prototype programme illustrating vocational training applications submitted inside this portal. No government application or payment is created.',
    benefits:
      'Illustrative vocational training support workflow reviewed by the Yojana Setu team (no real placement, stipend, or certificate is issued).',
    apply_steps:
      '1. Check eligibility (age 18–35 inclusive).\n2. Attach a sample course selection sheet and education record.\n3. Submit and track status updates.',
    source_url: DIRECT_DEMO_SOURCE_URL,
    source_label: DIRECT_DEMO_SOURCE_LABEL,
    source_status: 'PROVIDER_LISTING',
    application_method: 'INTERNAL',
    secondary_method: null,
    application_url: null,
    tracking_url: null,
    offline_office_type: null,
    offline_instructions: null,
    locator_url: null,
    responsible_org: DIRECT_DEMO_ORG,
    application_cycle: 'Open for submissions',
    enrolment_status: 'OPEN',
    is_practice: true,
    verified_status: 'FICTIONAL_DEMO',
    last_checked_at: null,
    deadline: null,
    rules: [
      {
        id: 'rule-demo-skills-age-min',
        field: 'age',
        operator: '>=',
        value_json: 18,
        label: 'Minimum age: 18 years or older',
        explanation: 'Applicant age must be between 18 and 35 inclusive.',
        sort_order: 1,
      },
      {
        id: 'rule-demo-skills-age-max',
        field: 'age',
        operator: '<=',
        value_json: 35,
        label: 'Maximum age: 35 years or younger',
        explanation: 'Applicant age must be between 18 and 35 inclusive.',
        sort_order: 2,
      },
    ],
    documents: [
      {
        doc_key: 'sample_course_selection',
        name: 'Sample Course Selection',
        how_to_obtain: 'Attach a fictional sample file or generate a placeholder text sample.',
        is_required: true,
        sort_order: 1,
      },
      {
        doc_key: 'sample_education_record',
        name: 'Sample Education Record',
        how_to_obtain: 'Attach a fictional sample file or generate a placeholder text sample.',
        is_required: true,
        sort_order: 2,
      },
    ],
  },
  {
    id: 'sch-demo-enterprise',
    slug: 'setu-demo-enterprise',
    title: 'Setu Women Entrepreneurship Support',
    short_title: 'Setu Enterprise',
    category: 'Women',
    topic_label: 'Yojana Setu prototype programme',
    ministry: null,
    summary:
      'Yojana Setu prototype programme illustrating small-business mentoring requests for adult women inside this portal. No government application or payment is created.',
    benefits:
      'Illustrative small-business mentoring workflow reviewed by the Yojana Setu team (no real grant, loan, or approval is issued).',
    apply_steps:
      '1. Check eligibility (adult woman aged 18 or older).\n2. Attach a sample business plan and cost estimate.\n3. Submit to view document checks and reviewer remarks.',
    source_url: DIRECT_DEMO_SOURCE_URL,
    source_label: DIRECT_DEMO_SOURCE_LABEL,
    source_status: 'PROVIDER_LISTING',
    application_method: 'INTERNAL',
    secondary_method: null,
    application_url: null,
    tracking_url: null,
    offline_office_type: null,
    offline_instructions: null,
    locator_url: null,
    responsible_org: DIRECT_DEMO_ORG,
    application_cycle: 'Open for submissions',
    enrolment_status: 'OPEN',
    is_practice: true,
    verified_status: 'FICTIONAL_DEMO',
    last_checked_at: null,
    deadline: null,
    rules: [
      {
        id: 'rule-demo-ent-age-min',
        field: 'age',
        operator: '>=',
        value_json: 18,
        label: 'Minimum age: 18 years or older',
        explanation: 'Applicant must be an adult woman aged 18 or older.',
        sort_order: 1,
      },
      {
        id: 'rule-demo-ent-gender',
        field: 'gender',
        operator: '=',
        value_json: 'FEMALE',
        label: 'Applicant gender must be Female',
        explanation: 'Select Female in eligibility inputs to match this Setu programme rule.',
        sort_order: 2,
      },
    ],
    documents: [
      {
        doc_key: 'sample_business_plan',
        name: 'Sample Business Plan',
        how_to_obtain: 'Attach a fictional sample file or generate a placeholder text sample.',
        is_required: true,
        sort_order: 1,
      },
      {
        doc_key: 'sample_cost_estimate',
        name: 'Sample Cost Estimate',
        how_to_obtain: 'Attach a fictional sample file or generate a placeholder text sample.',
        is_required: true,
        sort_order: 2,
      },
    ],
  },
  {
    id: 'sch-demo-farm',
    slug: 'setu-demo-farm',
    title: 'Setu Farmer Equipment Assistance',
    short_title: 'Setu Farm',
    category: 'Agriculture',
    topic_label: 'Yojana Setu prototype programme',
    ministry: null,
    summary:
      'Yojana Setu prototype programme illustrating equipment-assistance requests for adult farmers inside this portal. No government application or payment is created.',
    benefits:
      'Illustrative farm equipment assistance workflow reviewed by the Yojana Setu team (no subsidy, equipment, or government entitlement is provided).',
    apply_steps:
      '1. Check eligibility (age 18+ and farmer family member).\n2. Attach a sample farmer declaration and equipment quotation.\n3. Submit to track status updates from the Yojana Setu team.',
    source_url: DIRECT_DEMO_SOURCE_URL,
    source_label: DIRECT_DEMO_SOURCE_LABEL,
    source_status: 'PROVIDER_LISTING',
    application_method: 'INTERNAL',
    secondary_method: null,
    application_url: null,
    tracking_url: null,
    offline_office_type: null,
    offline_instructions: null,
    locator_url: null,
    responsible_org: DIRECT_DEMO_ORG,
    application_cycle: 'Open for submissions',
    enrolment_status: 'OPEN',
    is_practice: true,
    verified_status: 'FICTIONAL_DEMO',
    last_checked_at: null,
    deadline: null,
    rules: [
      {
        id: 'rule-demo-farm-age-min',
        field: 'age',
        operator: '>=',
        value_json: 18,
        label: 'Minimum age: 18 years or older',
        explanation: 'Applicant must be an adult farmer aged 18 or older.',
        sort_order: 1,
      },
      {
        id: 'rule-demo-farm-farmer',
        field: 'is_farmer',
        operator: '=',
        value_json: true,
        label: 'Applicant must be a farmer',
        explanation: 'Select Yes for farmer status to match this Setu programme rule.',
        sort_order: 2,
      },
    ],
    documents: [
      {
        doc_key: 'sample_farmer_declaration',
        name: 'Sample Farmer Declaration',
        how_to_obtain: 'Attach a fictional sample file or generate a placeholder text sample.',
        is_required: true,
        sort_order: 1,
      },
      {
        doc_key: 'sample_equipment_quote',
        name: 'Sample Equipment Quotation',
        how_to_obtain: 'Attach a fictional sample file or generate a placeholder text sample.',
        is_required: true,
        sort_order: 2,
      },
    ],
  },
  {
    id: 'sch-demo-health',
    slug: 'setu-demo-health',
    title: 'Setu Medical Assistance Programme',
    short_title: 'Setu Medical',
    category: 'Healthcare',
    topic_label: 'Yojana Setu prototype programme',
    ministry: null,
    summary:
      'Yojana Setu prototype programme illustrating treatment-expense requests. Never upload real medical records. No government application or payment is created.',
    benefits:
      'Illustrative medical assistance workflow reviewed by the Yojana Setu team (no real healthcare cover, funds, or clinical advice are provided).',
    apply_steps:
      '1. Check eligibility (age 18+ and annual family income up to ₹3,00,000).\n2. Attach a fictional cost estimate and sample declaration — never real health records.\n3. Submit to track reviewer remarks.',
    source_url: DIRECT_DEMO_SOURCE_URL,
    source_label: DIRECT_DEMO_SOURCE_LABEL,
    source_status: 'PROVIDER_LISTING',
    application_method: 'INTERNAL',
    secondary_method: null,
    application_url: null,
    tracking_url: null,
    offline_office_type: null,
    offline_instructions: null,
    locator_url: null,
    responsible_org: DIRECT_DEMO_ORG,
    application_cycle: 'Open for submissions',
    enrolment_status: 'OPEN',
    is_practice: true,
    verified_status: 'FICTIONAL_DEMO',
    last_checked_at: null,
    deadline: null,
    rules: [
      {
        id: 'rule-demo-health-age-min',
        field: 'age',
        operator: '>=',
        value_json: 18,
        label: 'Minimum age: 18 years or older',
        explanation: 'Applicant must be an adult aged 18 or older.',
        sort_order: 1,
      },
      {
        id: 'rule-demo-health-income',
        field: 'annual_income',
        operator: '<=',
        value_json: 300000,
        label: 'Annual family income up to ₹3,00,000',
        explanation: 'Enter annual family income to evaluate this Setu programme rule.',
        sort_order: 2,
      },
    ],
    documents: [
      {
        doc_key: 'sample_cost_estimate',
        name: 'Fictional Cost Estimate (No Real Medical Info)',
        how_to_obtain: 'Attach a fictional sample file or generate a placeholder — never upload real medical records.',
        is_required: true,
        sort_order: 1,
      },
      {
        doc_key: 'sample_declaration',
        name: 'Sample Declaration',
        how_to_obtain: 'Attach a fictional sample file or generate a placeholder text sample.',
        is_required: true,
        sort_order: 2,
      },
    ],
  },
  {
    id: 'sch-demo-senior',
    slug: 'setu-demo-senior',
    title: 'Setu Senior Citizen Welfare Assistance',
    short_title: 'Setu Senior',
    category: 'Senior Citizens',
    topic_label: 'Yojana Setu prototype programme',
    ministry: null,
    summary:
      'Yojana Setu prototype programme illustrating community-support requests for senior citizens inside this portal. No government application or payment is created.',
    benefits:
      'Illustrative community support workflow reviewed by the Yojana Setu team (no pension, grant, or government entitlement is issued).',
    apply_steps:
      '1. Check eligibility (age 60 or older).\n2. Attach a sample age declaration and request form.\n3. Submit to track reviewer decisions and remarks.',
    source_url: DIRECT_DEMO_SOURCE_URL,
    source_label: DIRECT_DEMO_SOURCE_LABEL,
    source_status: 'PROVIDER_LISTING',
    application_method: 'INTERNAL',
    secondary_method: null,
    application_url: null,
    tracking_url: null,
    offline_office_type: null,
    offline_instructions: null,
    locator_url: null,
    responsible_org: DIRECT_DEMO_ORG,
    application_cycle: 'Open for submissions',
    enrolment_status: 'OPEN',
    is_practice: true,
    verified_status: 'FICTIONAL_DEMO',
    last_checked_at: null,
    deadline: null,
    rules: [
      {
        id: 'rule-demo-senior-age-min',
        field: 'age',
        operator: '>=',
        value_json: 60,
        label: 'Minimum age: 60 years or older',
        explanation: 'Applicant must be aged 60 or older.',
        sort_order: 1,
      },
    ],
    documents: [
      {
        doc_key: 'sample_age_declaration',
        name: 'Sample Age Declaration',
        how_to_obtain: 'Attach a fictional sample file or generate a placeholder text sample.',
        is_required: true,
        sort_order: 1,
      },
      {
        doc_key: 'sample_request_form',
        name: 'Sample Request Form',
        how_to_obtain: 'Attach a fictional sample file or generate a placeholder text sample.',
        is_required: true,
        sort_order: 2,
      },
    ],
  },
];

export const DIRECT_DEMO_MR_TRANSLATIONS = {
  'setu-demo-merit': {
    title: 'सेतू विद्यार्थी गुणवत्ता शिष्यवृत्ती',
    topic_label: 'योजना सेतू प्रोटोटाइप कार्यक्रम',
    summary:
      '१८–२५ वयोगटातील विद्यार्थी नमुना फाईल्ससह या पोर्टलवर महाविद्यालयीन शुल्क सहाय्यासाठी अर्ज कसा करतात हे दाखवणारा योजना सेतू प्रोटोटाइप कार्यक्रम. कोणताही सरकारी अर्ज किंवा पेमेंट तयार होत नाही.',
    benefits:
      'योजना सेतू संघाकडून पुनरावलोकन होणारी नमुना महाविद्यालयीन शुल्क मदत प्रक्रिया (प्रत्यक्ष निधी किंवा सरकारी हक्क दिला जात नाही).',
    apply_steps:
      '१. पात्रता तपासा (वय १८–२५ आणि वार्षिक कौटुंबिक उत्पन्न ₹4,50,000 पर्यंत).\n२. नमुना गुणपत्रिका व उत्पन्न दाखला जोडा.\n३. YS संदर्भ क्रमांक मिळवून योजना सेतू संघाची अद्यतने पहा.',
    responsible_org: 'योजना सेतू',
    rule_labels: {
      'rule-demo-merit-age-min': 'किमान वय: १८ वर्षे किंवा अधिक',
      'rule-demo-merit-age-max': 'कमाल वय: २५ वर्षे किंवा कमी',
      'rule-demo-merit-income': 'वार्षिक कौटुंबिक उत्पन्न ₹4,50,000 पर्यंत असावे',
    },
    doc_labels: {
      sample_marksheet: {
        name: 'नमुना गुणपत्रिका',
        how_to_obtain: 'काल्पनिक PDF/PNG/JPG/TXT फाईल निवडा किंवा तयार केलेला नमुना जोडा.',
      },
      sample_income_cert: {
        name: 'नमुना उत्पन्न दाखला',
        how_to_obtain: 'काल्पनिक PDF/PNG/JPG/TXT फाईल निवडा किंवा तयार केलेला नमुना जोडा.',
      },
    },
  },
  'setu-demo-digital': {
    title: 'सेतू डिजिटल शिक्षण सहाय्य',
    topic_label: 'योजना सेतू प्रोटोटाइप कार्यक्रम',
    summary:
      'नमुना फाईल्ससह शैक्षणिक उपकरण सहाय्यासाठी योजना सेतू प्रोटोटाइप कार्यक्रम. कोणताही सरकारी अर्ज किंवा पेमेंट तयार होत नाही.',
    benefits:
      'योजना सेतू संघाकडून पुनरावलोकन होणारी नमुना शैक्षणिक उपकरण मदत प्रक्रिया (प्रत्यक्ष साहित्य किंवा निधी दिला जात नाही).',
    apply_steps:
      '१. पात्रता तपासा (वय १८–३० आणि वार्षिक कौटुंबिक उत्पन्न ₹3,50,000 पर्यंत).\n२. नमुना नोंदणीपत्र व उपकरणाचा अंदाज जोडा.\n३. अर्ज सादर करून स्थितीचा इतिहास पहा.',
    responsible_org: 'योजना सेतू',
    rule_labels: {
      'rule-demo-dig-age-min': 'किमान वय: १८ वर्षे किंवा अधिक',
      'rule-demo-dig-age-max': 'कमाल वय: ३० वर्षे किंवा कमी',
      'rule-demo-dig-income': 'वार्षिक कौटुंबिक उत्पन्न ₹3,50,000 पर्यंत असावे',
    },
    doc_labels: {
      sample_enrolment_letter: {
        name: 'नमुना नोंदणीपत्र',
        how_to_obtain: 'काल्पनिक नमुना फाईल जोडा किंवा तयार केलेला नमुना वापरा.',
      },
      sample_device_estimate: {
        name: 'नमुना उपकरण अंदाज',
        how_to_obtain: 'काल्पनिक नमुना फाईल जोडा किंवा तयार केलेला नमुना वापरा.',
      },
    },
  },
  'setu-demo-higher-education': {
    title: 'सेतू उच्च शिक्षण आर्थिक सहाय्य',
    topic_label: 'योजना सेतू प्रोटोटाइप कार्यक्रम',
    summary:
      'प्रवेश खर्चाच्या मदतीसाठी या पोर्टलवर अर्ज प्रक्रिया दाखवणारा योजना सेतू प्रोटोटाइप कार्यक्रम. कोणताही सरकारी अर्ज किंवा पेमेंट तयार होत नाही.',
    benefits:
      'योजना सेतू संघाकडून पुनरावलोकन होणारी नमुना प्रवेश खर्च मदत प्रक्रिया (प्रत्यक्ष रक्कम किंवा सरकारी मंजुरी नाही).',
    apply_steps:
      '१. पात्रता तपासा (वय १८+ आणि वार्षिक कौटुंबिक उत्पन्न ₹3,00,000 पर्यंत).\n२. नमुना प्रवेशपत्र व शुल्क अंदाज जोडा.\n३. संदर्भ क्रमांक व पुनरावलोकन अद्यतने पहा.',
    responsible_org: 'योजना सेतू',
    rule_labels: {
      'rule-demo-he-age-min': 'किमान वय: १८ वर्षे किंवा अधिक',
      'rule-demo-he-income': 'वार्षिक कौटुंबिक उत्पन्न ₹3,00,000 पर्यंत असावे',
    },
    doc_labels: {
      sample_admission_letter: {
        name: 'नमुना प्रवेशपत्र',
        how_to_obtain: 'काल्पनिक नमुना फाईल जोडा किंवा तयार केलेला नमुना वापरा.',
      },
      sample_fee_estimate: {
        name: 'नमुना शुल्क अंदाज',
        how_to_obtain: 'काल्पनिक नमुना फाईल जोडा किंवा तयार केलेला नमुना वापरा.',
      },
    },
  },
  'setu-demo-skills': {
    title: 'सेतू युवा कौशल्य विकास कार्यक्रम',
    topic_label: 'योजना सेतू प्रोटोटाइप कार्यक्रम',
    summary:
      'व्यावसायिक प्रशिक्षणासाठी या पोर्टलवर अर्ज प्रक्रिया दाखवणारा योजना सेतू प्रोटोटाइप कार्यक्रम. कोणताही सरकारी अर्ज किंवा पेमेंट तयार होत नाही.',
    benefits:
      'योजना सेतू संघाकडून पुनरावलोकन होणारी नमुना प्रशिक्षण मदत प्रक्रिया (प्रत्यक्ष नोकरी, मानधन किंवा प्रमाणपत्र नाही).',
    apply_steps:
      '१. पात्रता तपासा (वय १८–३५).\n२. नमुना अभ्यासक्रम निवड व शिक्षण नोंद जोडा.\n३. अर्ज सादर करून स्थितीचा इतिहास पहा.',
    responsible_org: 'योजना सेतू',
    rule_labels: {
      'rule-demo-skills-age-min': 'किमान वय: १८ वर्षे किंवा अधिक',
      'rule-demo-skills-age-max': 'कमाल वय: ३५ वर्षे किंवा कमी',
    },
    doc_labels: {
      sample_course_selection: {
        name: 'नमुना अभ्यासक्रम निवड',
        how_to_obtain: 'काल्पनिक नमुना फाईल जोडा किंवा तयार केलेला नमुना वापरा.',
      },
      sample_education_record: {
        name: 'नमुना शिक्षण नोंद',
        how_to_obtain: 'काल्पनिक नमुना फाईल जोडा किंवा तयार केलेला नमुना वापरा.',
      },
    },
  },
  'setu-demo-enterprise': {
    title: 'सेतू महिला उद्योजकता सहाय्य',
    topic_label: 'योजना सेतू प्रोटोटाइप कार्यक्रम',
    summary:
      'प्रौढ महिलांसाठी लहान व्यवसाय मार्गदर्शनाचा योजना सेतू प्रोटोटाइप कार्यक्रम. कोणताही सरकारी अर्ज किंवा पेमेंट तयार होत नाही.',
    benefits:
      'योजना सेतू संघाकडून पुनरावलोकन होणारे नमुना व्यवसाय मार्गदर्शन (प्रत्यक्ष अनुदान, कर्ज किंवा सरकारी मंजुरी नाही).',
    apply_steps:
      '१. पात्रता तपासा (वय १८ किंवा त्याहून अधिक व महिला).\n२. नमुना व्यवसाय आराखडा व खर्च अंदाज जोडा.\n३. कागदपत्र तपासणी व निर्णय शेरे पहा.',
    responsible_org: 'योजना सेतू',
    rule_labels: {
      'rule-demo-ent-age-min': 'किमान वय: १८ वर्षे किंवा अधिक',
      'rule-demo-ent-gender': 'अर्जदाराचे लिंग महिला असावे',
    },
    doc_labels: {
      sample_business_plan: {
        name: 'नमुना व्यवसाय आराखडा',
        how_to_obtain: 'काल्पनिक नमुना फाईल जोडा किंवा तयार केलेला नमुना वापरा.',
      },
      sample_cost_estimate: {
        name: 'नमुना खर्च अंदाज',
        how_to_obtain: 'काल्पनिक नमुना फाईल जोडा किंवा तयार केलेला नमुना वापरा.',
      },
    },
  },
  'setu-demo-farm': {
    title: 'सेतू शेतकरी अवजार सहाय्य',
    topic_label: 'योजना सेतू प्रोटोटाइप कार्यक्रम',
    summary:
      'प्रौढ शेतकऱ्यांसाठी शेती अवजार सहाय्याचा योजना सेतू प्रोटोटाइप कार्यक्रम. कोणताही सरकारी अर्ज किंवा पेमेंट तयार होत नाही.',
    benefits:
      'योजना सेतू संघाकडून पुनरावलोकन होणारी नमुना अवजार मदत प्रक्रिया (प्रत्यक्ष अनुदान, अवजार किंवा सरकारी लाभ नाही).',
    apply_steps:
      '१. पात्रता तपासा (वय १८+ आणि शेतकरी).\n२. नमुना शेतकरी घोषणापत्र व अवजार कोटेशन जोडा.\n३. अर्ज सादर करून पुनरावलोकन अद्यतने पहा.',
    responsible_org: 'योजना सेतू',
    rule_labels: {
      'rule-demo-farm-age-min': 'किमान वय: १८ वर्षे किंवा अधिक',
      'rule-demo-farm-farmer': 'अर्जदार शेतकरी असावा',
    },
    doc_labels: {
      sample_farmer_declaration: {
        name: 'नमुना शेतकरी घोषणापत्र',
        how_to_obtain: 'काल्पनिक नमुना फाईल जोडा किंवा तयार केलेला नमुना वापरा.',
      },
      sample_equipment_quote: {
        name: 'नमुना अवजार कोटेशन',
        how_to_obtain: 'काल्पनिक नमुना फाईल जोडा किंवा तयार केलेला नमुना वापरा.',
      },
    },
  },
  'setu-demo-health': {
    title: 'सेतू वैद्यकीय सहाय्य कार्यक्रम',
    topic_label: 'योजना सेतू प्रोटोटाइप कार्यक्रम',
    summary:
      'उपचार खर्चाच्या मदतीचा योजना सेतू प्रोटोटाइप कार्यक्रम. खरी वैद्यकीय माहिती अपलोड करू नका. कोणताही सरकारी अर्ज किंवा पेमेंट तयार होत नाही.',
    benefits:
      'योजना सेतू संघाकडून पुनरावलोकन होणारी नमुना मदत प्रक्रिया (प्रत्यक्ष आरोग्य विमा, निधी किंवा वैद्यकीय सल्ला नाही).',
    apply_steps:
      '१. पात्रता तपासा (वय १८+ आणि वार्षिक उत्पन्न ₹3,00,000 पर्यंत).\n२. फक्त काल्पनिक खर्च अंदाज व नमुना घोषणापत्र जोडा (खरी आरोग्य माहिती देऊ नका).\n३. पुनरावलोकन शेरे पाहण्यासाठी अर्ज सादर करा.',
    responsible_org: 'योजना सेतू',
    rule_labels: {
      'rule-demo-health-age-min': 'किमान वय: १८ वर्षे किंवा अधिक',
      'rule-demo-health-income': 'वार्षिक कौटुंबिक उत्पन्न ₹3,00,000 पर्यंत असावे',
    },
    doc_labels: {
      sample_cost_estimate: {
        name: 'काल्पनिक खर्च अंदाज (खरी वैद्यकीय माहिती नाही)',
        how_to_obtain: 'काल्पनिक नमुना फाईल जोडा किंवा तयार केलेला नमुना वापरा.',
      },
      sample_declaration: {
        name: 'नमुना घोषणापत्र',
        how_to_obtain: 'काल्पनिक नमुना फाईल जोडा किंवा तयार केलेला नमुना वापरा.',
      },
    },
  },
  'setu-demo-senior': {
    title: 'सेतू ज्येष्ठ नागरिक कल्याण सहाय्य',
    topic_label: 'योजना सेतू प्रोटोटाइप कार्यक्रम',
    summary:
      'ज्येष्ठ नागरिकांसाठी समुदाय सेवा विनंतीचा योजना सेतू प्रोटोटाइप कार्यक्रम. कोणताही सरकारी अर्ज किंवा पेमेंट तयार होत नाही.',
    benefits:
      'योजना सेतू संघाकडून पुनरावलोकन होणारी नमुना समुदाय सेवा प्रक्रिया (प्रत्यक्ष पेन्शन, अनुदान किंवा सरकारी हक्क नाही).',
    apply_steps:
      '१. पात्रता तपासा (वय ६० किंवा त्याहून अधिक).\n२. नमुना वय घोषणापत्र व विनंती फॉर्म जोडा.\n३. अर्ज सादर करून निर्णय व शेरे पहा.',
    responsible_org: 'योजना सेतू',
    rule_labels: {
      'rule-demo-senior-age-min': 'किमान वय: ६० वर्षे किंवा अधिक',
    },
    doc_labels: {
      sample_age_declaration: {
        name: 'नमुना वय घोषणापत्र',
        how_to_obtain: 'काल्पनिक नमुना फाईल जोडा किंवा तयार केलेला नमुना वापरा.',
      },
      sample_request_form: {
        name: 'नमुना विनंती फॉर्म',
        how_to_obtain: 'काल्पनिक नमुना फाईल जोडा किंवा तयार केलेला नमुना वापरा.',
      },
    },
  },
};

export const DIRECT_DEMO_IDS = DIRECT_DEMO_PROGRAMMES.map((p) => p.id);
export const DIRECT_DEMO_SLUGS = DIRECT_DEMO_PROGRAMMES.map((p) => p.slug);
