/**
 * Reviewed English (en) and everyday Marathi (mr) UI translations for Yojana Setu.
 * Extensible for Hindi (hi) or other Indian languages in future passes without rewrites.
 * Internal backend enum keys (SUBMITTED, APPROVED, LIKELY_ELIGIBLE, etc.) remain unchanged.
 */

export const SUPPORTED_LANGUAGES = [
  { code: 'en', label: 'English', nativeLabel: 'English', htmlLang: 'en-IN' },
  { code: 'mr', label: 'Marathi', nativeLabel: 'मराठी', htmlLang: 'mr-IN' },
];

export const TRANSLATIONS = {
  en: {
    brand: 'Yojana Setu',
    descriptor: 'Public Access to Schemes',
    sloganLine1: 'Your Benefits. Your Right.',
    sloganLine2: 'One Bridge.',
    sloganFull: 'Your Benefits. Your Right. One Bridge.',
    announcementBadge: 'WELCOME',
    announcementText:
      'Discover government schemes, check your eligibility and find the benefits available to you.',
    heroSubtitle:
      'Discover government schemes that match your needs. Check your eligibility, understand the required documents and track your application progress — all in one place.',
    searchPlaceholder: "Search schemes like 'Scholarship', 'Farmer', 'Pension'...",
    searchBtn: 'Search',

    navHome: 'HOME',
    navSchemes: 'SCHEMES',
    navEligibility: 'ELIGIBILITY',
    navHelp: 'HELP CENTRE',
    navDashboard: 'DASHBOARD',
    navAdmin: 'ADMIN',
    navApplications: 'APPLICATIONS',
    loginRegister: 'Login / Register',
    signOut: 'Sign Out',
    myDashboard: 'My Dashboard',
    myProfile: 'My Profile',
    myApplications: 'My Applications',
    adminDashboard: 'Admin Dashboard',
    notifications: 'Notifications',
    markAllRead: 'Mark all read',
    noNotifications: 'No notifications yet.',

    tileEligibilityTitle: 'Check Eligibility',
    tileEligibilityDesc: 'Find schemes that may fit your profile.',
    tileTrackTitle: 'Track Application',
    tileTrackDesc: 'Follow your application progress.',
    tileDirectoryTitle: 'Scheme Directory',
    tileDirectoryDesc: 'Browse schemes by category.',

    statActiveSchemes: 'Active Schemes',
    statRegisteredCitizens: 'Registered Citizens',
    statSchemeCategories: 'Scheme Categories',
    statApplicationsSubmitted: 'Official Applications',
    statOnlineAccess: 'Official Portal Routes',
    statInPersonOptions: 'In-Person Options',
    statOnlineOptions: 'Online Options',
    statDirectProgrammes: 'Setu Direct Programmes',

    // Unified directory & hybrid labels
    allSchemes: 'All Schemes',
    browseSchemes: 'Browse Schemes',
    govSchemesTab: 'Official Schemes',
    demoSchemesTab: 'Apply on Yojana Setu',
    filterAllMethods: 'All Methods',
    filterDirect: 'Apply on Yojana Setu',
    filterOfficialPortal: 'Official Portal',
    filterInPerson: 'Apply in Person',
    applyOnYojanaSetu: 'Apply on Yojana Setu',
    submitDemoApplication: 'Submit Application',
    demoBadge: 'Yojana Setu prototype programme',
    prototypeBadge: 'Yojana Setu prototype programme',
    demoNotice:
      'Yojana Setu prototype programme. Use sample files only. The Yojana Setu team reviews these submissions. No government application or payment is created.',
    practiceArea: 'Direct Programmes',

    latestSchemes: 'Featured Schemes',
    viewAll: 'View All',
    docsRequired: 'Documents required:',
    checkEligibility: 'Check Eligibility',
    viewDetails: 'View Details',
    keyBenefit: 'Key benefit:',

    contactHelp: 'Contact & Help',
    importantLinks: 'Important Links',
    quickAssistance: 'Quick Assistance',
    askAssistant: 'Ask Assistant',
    viewSchemes: 'View Schemes',
    footerExplore: 'Explore Schemes',
    footerAbout: 'About Us',
    footerPrivacy: 'Privacy',

    // Categories
    cat_All: 'All',
    cat_Education: 'Education',
    cat_Employment: 'Employment',
    cat_Healthcare: 'Healthcare',
    cat_Women: 'Women',
    cat_Housing: 'Housing',
    cat_Agriculture: 'Agriculture',
    'cat_Senior Citizens': 'Senior Citizens',

    // Eligibility statuses
    elig_LIKELY_ELIGIBLE: 'Likely Eligible',
    elig_NEEDS_CONFIRMATION: 'Needs Confirmation',
    elig_NOT_ELIGIBLE: 'Not Eligible',

    // Application statuses
    app_SUBMITTED: 'Submitted',
    app_DOCUMENT_VERIFICATION: 'Document Verification',
    app_CORRECTION_REQUIRED: 'Correction Requested',
    app_DEPARTMENT_REVIEW: 'Yojana Setu Review',
    app_APPROVED: 'Approved',
    app_REJECTED: 'Rejected',

    // Source statuses
    src_OFFICIAL_SOURCE: 'Official Source',
    src_PROVIDER_LISTING: 'Provider Listing',
    src_UNVERIFIED: 'Unverified Source',

    // Topic tags
    'topic_Girl Child Savings': 'Girl Child Savings',
    'topic_Maternity Benefit': 'Maternity Benefit',
    'topic_Senior Citizen Health Cover': 'Senior Citizen Health Cover',
    'topic_Life Insurance': 'Life Insurance',
    'topic_Accidental Insurance': 'Accidental Insurance',
    'topic_Fee Concession Scholarship': 'Fee Concession Scholarship',
    'topic_Non-Repayable Scholarship': 'Non-Repayable Scholarship',
    'topic_Repayable Education Loan': 'Repayable Education Loan',
    'topic_Retirement Planning': 'Retirement Planning',
    'topic_Senior Citizen Pension': 'Senior Citizen Pension',
    'topic_Farmer Income Support': 'Farmer Income Support',
    'topic_Rural Housing': 'Rural Housing',
    'topic_Micro-Enterprise Loan': 'Micro-Enterprise Loan',
    'topic_Self-Employment & Micro-Enterprise Subsidy': 'Self-Employment & Micro-Enterprise Subsidy',

    // Extra workflow labels
    selfReportedLabel: 'Self-reported',
    startAnotherDemo: 'Start another application',
    lastUpdatedLabel: 'Last updated',
    noRecordedEvent: 'No recorded event',
    completeMissingDetails: 'Complete missing details',
    demoDocNotice:
      'Use sample files only. The Yojana Setu team reviews these submissions. No government application or payment is created.',

    // External tracker statuses
    ext_PREPARING: 'Preparing',
    ext_PORTAL_OPENED: 'Portal opened',
    ext_SUBMITTED_EXTERNALLY: 'I submitted on the official portal',

    // Application routing methods
    method_INTERNAL: 'Apply on Yojana Setu',
    method_EXTERNAL: 'Apply on Official Portal',
    method_OFFLINE: 'Apply in Person',
    applyOnOfficialPortal: 'Apply on Official Portal',
    trackOnOfficialPortal: 'Track on Official Portal',
    viewWhereHow: 'View where and how to apply',
    viewOfficialSource: 'View official source',
    submitPracticeApplication: 'Submit Application',
    practiceNotice:
      'Yojana Setu prototype programme. Use sample files only. The Yojana Setu team reviews these submissions. No government application or payment is created.',

    // Auth
    signInHeading: 'Sign In to Yojana Setu',
    signInSub: 'Choose the sign-in option that matches your account.',
    citizenLoginTitle: 'Citizen Login',
    citizenLoginDesc:
      'Discover schemes, complete your profile, submit an application and track its status.',
    createCitizenAccount: 'Create Citizen Account',
    adminLoginTitle: 'Administrator Login',
    adminLoginDesc:
      'Manage schemes, review applications, record decisions and view registered citizens.',
    adminOnlyNote: 'Authorised administrators only.',
    adminLoginBtn: 'Admin Login',
    adminUsernameLabel: 'Admin Username',
    emailLabel: 'Email Address',
    passwordLabel: 'Password',

    // Smart Eligibility
    eligibilityHeading: 'Smart Eligibility Check',
    eligibilitySub:
      'Review the suggested starting values below and answer any extra questions needed. Unknown facts produce Needs Confirmation.',
    checkNow: 'Check Now',
    checkAgain: 'Check Again',
    exploreOtherSchemes: 'Explore other schemes',
    stateLabel: 'State of Residence',
    ageLabel: 'Your Age (years)',
    categoryLabel: 'Social Category',
    incomeLabel: 'Annual Family Income (₹)',
    areaLabel: 'Area of Residence',
    taxpayerLabel: 'Current or Previous Income Tax Payer?',
    farmerLabel: 'Farmer Family Member?',
    bplLabel: 'BPL Household?',
    unselected: 'Not selected (confirm later)',
    yes: 'Yes',
    no: 'No',
    rural: 'Rural',
    urban: 'Urban',

    // Assistant
    assistantName: 'Setu Assistant',
    assistantSub: 'Public scheme guidance',
    assistantTipTitle: 'Need help?',
    assistantTipSub: 'Ask Setu Assistant',
    assistantPlaceholder: 'Ask about scholarships, farmers, pensions...',
    retry: 'Retry',
    save: 'Save',
    cancel: 'Cancel',
    close: 'Close',
    gotIt: 'Got it!',
    loading: 'Loading...',
  },

  mr: {
    brand: 'योजना सेतू',
    descriptor: 'शासकीय योजनांची माहिती',
    sloganLine1: 'तुमचे लाभ. तुमचा हक्क.',
    sloganLine2: 'एकच सेतू.',
    sloganFull: 'तुमचे लाभ. तुमचा हक्क. एकच सेतू.',
    announcementBadge: 'स्वागत',
    announcementText:
      'शासकीय योजना शोधा, तुमची पात्रता तपासा आणि तुमच्यासाठी उपलब्ध असलेले लाभ जाणून घ्या.',
    heroSubtitle:
      'तुमच्या गरजेनुसार शासकीय योजना शोधा. तुमची पात्रता तपासा, लागणारी कागदपत्रे समजून घ्या आणि अर्जाची स्थिती पाहा — सर्व एकाच ठिकाणी.',
    searchPlaceholder: "शोधा: 'शिष्यवृत्ती', 'शेतकरी', 'पेन्शन'...",
    searchBtn: 'शोधा',

    navHome: 'मुख्यपृष्ठ',
    navSchemes: 'योजना',
    navEligibility: 'पात्रता',
    navHelp: 'मदत केंद्र',
    navDashboard: 'डॅशबोर्ड',
    navAdmin: 'प्रशासन',
    navApplications: 'माझे अर्ज',
    loginRegister: 'लॉगिन / नोंदणी',
    signOut: 'बाहेर पडा',
    myDashboard: 'माझा डॅशबोर्ड',
    myProfile: 'माझी माहिती',
    myApplications: 'माझे अर्ज',
    adminDashboard: 'प्रशासन डॅशबोर्ड',
    notifications: 'सूचना',
    markAllRead: 'सर्व वाचल्याचे नोंदवा',
    noNotifications: 'अद्याप कोणतीही सूचना नाही.',

    tileEligibilityTitle: 'पात्रता तपासा',
    tileEligibilityDesc: 'तुमच्यासाठी योग्य ठरू शकणाऱ्या योजना शोधा.',
    tileTrackTitle: 'अर्जाची स्थिती पाहा',
    tileTrackDesc: 'तुमच्या अर्जाची प्रगती पाहा.',
    tileDirectoryTitle: 'योजनांची यादी',
    tileDirectoryDesc: 'वर्गवारीनुसार योजना पहा.',

    statActiveSchemes: 'सक्रिय योजना',
    statRegisteredCitizens: 'नोंदणीकृत नागरिक',
    statSchemeCategories: 'योजना वर्ग',
    statApplicationsSubmitted: 'अधिकृत अर्ज',
    statOnlineAccess: 'अधिकृत पोर्टल मार्ग',
    statInPersonOptions: 'प्रत्यक्ष कार्यालय पर्याय',
    statOnlineOptions: 'ऑनलाइन पर्याय',
    statDirectProgrammes: 'योजना सेतू कार्यक्रम',

    // Unified directory & hybrid labels
    allSchemes: 'सर्व योजना',
    browseSchemes: 'योजना पहा',
    govSchemesTab: 'अधिकृत योजना',
    demoSchemesTab: 'योजना सेतूवर अर्ज',
    filterAllMethods: 'सर्व मार्ग',
    filterDirect: 'योजना सेतूवर अर्ज',
    filterOfficialPortal: 'अधिकृत पोर्टल',
    filterInPerson: 'प्रत्यक्ष कार्यालय',
    applyOnYojanaSetu: 'योजना सेतूवर अर्ज करा',
    submitDemoApplication: 'अर्ज सादर करा',
    demoBadge: 'योजना सेतू प्रोटोटाइप कार्यक्रम',
    prototypeBadge: 'योजना सेतू प्रोटोटाइप कार्यक्रम',
    demoNotice:
      'हा योजना सेतू प्रोटोटाइप कार्यक्रम आहे. फक्त नमुना फाईल्स वापरा. योजना सेतू संघ या अर्जांचे पुनरावलोकन करतो. कोणताही सरकारी अर्ज किंवा पेमेंट तयार होत नाही.',
    practiceArea: 'थेट कार्यक्रम',

    latestSchemes: 'निवडक योजना',
    viewAll: 'सर्व पहा',
    docsRequired: 'आवश्यक कागदपत्रे:',
    checkEligibility: 'पात्रता तपासा',
    viewDetails: 'तपशील पाहा',
    keyBenefit: 'मुख्य लाभ:',

    contactHelp: 'संपर्क आणि मदत',
    importantLinks: 'महत्त्वाच्या लिंक्स',
    quickAssistance: 'त्वरित मदत',
    askAssistant: 'सहाय्यकाला विचारा',
    viewSchemes: 'योजना पहा',
    footerExplore: 'योजना शोधा',
    footerAbout: 'आमच्याबद्दल',
    footerPrivacy: 'गोपनीयता',

    // Categories
    cat_All: 'सर्व',
    cat_Education: 'शिक्षण',
    cat_Employment: 'रोजगार',
    cat_Healthcare: 'आरोग्य सेवा',
    cat_Women: 'महिला',
    cat_Housing: 'आवास',
    cat_Agriculture: 'कृषी',
    'cat_Senior Citizens': 'ज्येष्ठ नागरिक',

    // Eligibility statuses
    elig_LIKELY_ELIGIBLE: 'पात्र असण्याची शक्यता',
    elig_NEEDS_CONFIRMATION: 'आणखी माहिती हवी आहे',
    elig_NOT_ELIGIBLE: 'अपात्र',

    // Application statuses
    app_SUBMITTED: 'अर्ज सादर',
    app_DOCUMENT_VERIFICATION: 'कागदपत्र पडताळणी',
    app_CORRECTION_REQUIRED: 'दुरुस्ती आवश्यक',
    app_DEPARTMENT_REVIEW: 'योजना सेतू पुनरावलोकन',
    app_APPROVED: 'मंजूर',
    app_REJECTED: 'नाकारले',

    // Source statuses
    src_OFFICIAL_SOURCE: 'अधिकृत स्रोत',
    src_PROVIDER_LISTING: 'संस्था नोंद',
    src_UNVERIFIED: 'असत्यापित स्रोत',

    // Topic tags
    'topic_Girl Child Savings': 'मुलींच्या बचतीची योजना',
    'topic_Maternity Benefit': 'मातृत्व लाभ',
    'topic_Senior Citizen Health Cover': 'ज्येष्ठ नागरिक आरोग्य संरक्षण',
    'topic_Life Insurance': 'जीवन विमा',
    'topic_Accidental Insurance': 'अपघात विमा',
    'topic_Fee Concession Scholarship': 'शुल्क सवलत शिष्यवृत्ती',
    'topic_Non-Repayable Scholarship': 'परतफेड न करावी लागणारी शिष्यवृत्ती',
    'topic_Repayable Education Loan': 'परतफेड करावे लागणारे शैक्षणिक कर्ज',
    'topic_Retirement Planning': 'निवृत्ती नियोजन',
    'topic_Senior Citizen Pension': 'ज्येष्ठ नागरिक पेन्शन',
    'topic_Farmer Income Support': 'शेतकरी उत्पन्न सहाय्य',
    'topic_Rural Housing': 'ग्रामीण घरकुल',
    'topic_Micro-Enterprise Loan': 'सूक्ष्म उद्योग कर्ज',
    'topic_Self-Employment & Micro-Enterprise Subsidy': 'स्वयंरोजगार व सूक्ष्म उद्योग अनुदान',

    // Extra workflow labels
    selfReportedLabel: 'स्वयं-नोंदणीकृत',
    startAnotherDemo: 'नवीन अर्ज सुरू करा',
    lastUpdatedLabel: 'शेवटचे अद्यतन',
    noRecordedEvent: 'कोणतीही नोंद केलेली घटना नाही',
    completeMissingDetails: 'उर्वरित माहिती भरा',
    demoDocNotice:
      'फक्त नमुना फाईल्स वापरा. योजना सेतू संघ या अर्जांचे पुनरावलोकन करतो. कोणताही सरकारी अर्ज किंवा पेमेंट तयार होत नाही.',

    // External tracker statuses
    ext_PREPARING: 'तयारी सुरू',
    ext_PORTAL_OPENED: 'पोर्टल उघडले',
    ext_SUBMITTED_EXTERNALLY: 'मी अधिकृत पोर्टलवर अर्ज सादर केला',

    // Application routing methods
    method_INTERNAL: 'योजना सेतूवर अर्ज',
    method_EXTERNAL: 'अधिकृत पोर्टलवर अर्ज',
    method_OFFLINE: 'प्रत्यक्ष कार्यालय',
    applyOnOfficialPortal: 'अधिकृत पोर्टलवर अर्ज करा',
    trackOnOfficialPortal: 'अधिकृत पोर्टलवर स्थिती पाहा',
    viewWhereHow: 'कोठे व कसा अर्ज करावा ते पहा',
    viewOfficialSource: 'अधिकृत स्रोत पहा',
    submitPracticeApplication: 'अर्ज सादर करा',
    practiceNotice:
      'हा योजना सेतू प्रोटोटाइप कार्यक्रम आहे. फक्त नमुना फाईल्स वापरा. योजना सेतू संघ या अर्जांचे पुनरावलोकन करतो. कोणताही सरकारी अर्ज किंवा पेमेंट तयार होत नाही.',

    // Auth
    signInHeading: 'योजना सेतू मध्ये लॉगिन करा',
    signInSub: 'तुमच्या खात्यानुसार योग्य लॉगिन पर्याय निवडा.',
    citizenLoginTitle: 'नागरिक लॉगिन',
    citizenLoginDesc:
      'योजना शोधा, तुमची माहिती पूर्ण करा, अर्ज सादर करा आणि त्याची स्थिती पाहा.',
    createCitizenAccount: 'नवीन नागरिक खाते तयार करा',
    adminLoginTitle: 'प्रशासक लॉगिन',
    adminLoginDesc:
      'योजना व्यवस्थापित करा, अर्ज तपासा, निर्णय नोंदवा आणि नोंदणीकृत नागरिक पहा.',
    adminOnlyNote: 'केवळ अधिकृत प्रशासकांसाठी.',
    adminLoginBtn: 'प्रशासक लॉगिन',
    adminUsernameLabel: 'प्रशासक युझरनेम',
    emailLabel: 'ईमेल पत्ता',
    passwordLabel: 'पासवर्ड',

    // Smart Eligibility
    eligibilityHeading: 'स्मार्ट पात्रता तपासणी',
    eligibilitySub:
      'खालील सुचविलेले प्रारंभिक तपशील तपासा व आवश्यक प्रश्न भरा. अपूर्ण माहितीसाठी "आणखी माहिती हवी आहे" दिसेल.',
    checkNow: 'आता तपासा',
    checkAgain: 'पुन्हा तपासा',
    exploreOtherSchemes: 'इतर योजना पहा',
    stateLabel: 'रहिवाशी राज्य',
    ageLabel: 'तुमचे वय (वर्षे)',
    categoryLabel: 'सामाजिक प्रवर्ग',
    incomeLabel: 'वार्षिक कौटुंबिक उत्पन्न (₹)',
    areaLabel: 'निवास क्षेत्र',
    taxpayerLabel: 'सध्याचे किंवा मागील आयकरदाता आहात का?',
    farmerLabel: 'शेतकरी कुटुंबातील आहात का?',
    bplLabel: 'दारिद्र्यरेषेखालील (BPL) कुटुंब?',
    unselected: 'निवडलेले नाही (नंतर निश्चित करा)',
    yes: 'होय',
    no: 'नाही',
    rural: 'ग्रामीण',
    urban: 'शहरी',

    // Assistant
    assistantName: 'सेतू सहाय्यक',
    assistantSub: 'सार्वजनिक योजना मार्गदर्शन',
    assistantTipTitle: 'मदत हवी आहे?',
    assistantTipSub: 'सेतू सहाय्यकाला विचारा',
    assistantPlaceholder: 'शिष्यवृत्ती, शेतकरी, पेन्शन याबाबत विचारा...',
    retry: 'पुन्हा प्रयत्न करा',
    save: 'जतन करा',
    cancel: 'रद्द करा',
    close: 'बंद करा',
    gotIt: 'समजले!',
    loading: 'लोड होत आहे...',
  },
};
