// Shared document template and review options matching the backend models.

export const documentTypeOptions = [
  { value: "cv", label: "CV / Resume" },
  { value: "sop", label: "Statement of Purpose (SOP)" },
  { value: "lor", label: "Letter of Recommendation (LOR)" },
  { value: "motivation-letter", label: "Motivation Letter" },
  { value: "cover-letter", label: "Cover Letter" },
  { value: "research-proposal", label: "Research Proposal" },
  { value: "study-plan", label: "Study Plan" },
  { value: "personal-statement", label: "Personal Statement" },
  { value: "teaching-statement", label: "Teaching Statement" },
  { value: "summary", label: "Summary" },
  { value: "checklist", label: "Checklist" },
  { value: "plan", label: "Plan / Budget" },
  { value: "letter", label: "Letter" },
  { value: "other", label: "Other Document" },
];

export const purposeOptions = [
  { value: "scholarship", label: "Scholarship" },
  { value: "phd", label: "PhD & Research" },
  { value: "job", label: "Job & Internship" },
  { value: "masters", label: "Master's Admission" },
  { value: "bachelor", label: "Undergraduate Admission" },
  { value: "fellowship", label: "Fellowship & Exchange" },
  { value: "medical", label: "Medical Treatment" },
  { value: "travel", label: "Travel & Tourism" },
  { value: "academic", label: "Academic Careers" },
  { value: "relocation", label: "Relocation & Family" },
  { value: "general", label: "General / Visa" },
];

export const serviceTypeOptions = [
  { value: "check", label: "Document Check" },
  { value: "correction", label: "Correction & Editing" },
  { value: "make", label: "Make One (Drafting)" },
];

export const requestStatusOptions = [
  { value: "pending", label: "Pending" },
  { value: "in-review", label: "In review" },
  { value: "needs-info", label: "Needs info" },
  { value: "completed", label: "Completed" },
];

export const priorityOptions = [
  { value: "normal", label: "Normal" },
  { value: "urgent", label: "Urgent" },
];

const toMap = (items) => Object.fromEntries(items.map((item) => [item.value, item.label]));

export const documentTypeLabels = toMap(documentTypeOptions);
export const purposeLabels = toMap(purposeOptions);
export const serviceTypeLabels = toMap(serviceTypeOptions);
export const requestStatusLabels = toMap(requestStatusOptions);

export const requestStatusTone = {
  pending: "warm",
  "in-review": "brand",
  "needs-info": "danger",
  completed: "muted",
};

export const serviceTypeTone = {
  check: "muted",
  correction: "brand",
  make: "warm",
};

export const defaultCategoryByType = {
  cv: "CV & Resume",
  sop: "Statements",
  lor: "Recommendation Letters",
  "motivation-letter": "Motivation & Cover Letters",
  "cover-letter": "Motivation & Cover Letters",
  "research-proposal": "Research & Proposals",
  "study-plan": "Research & Proposals",
  "personal-statement": "Statements",
  "teaching-statement": "Academic Careers",
  summary: "Medical Treatment",
  checklist: "Checklists",
  plan: "Plans & Budgets",
  letter: "Letters",
  other: "General",
};

// Standard review checkpoints admins can load in one click while reviewing a submission.
export const defaultChecklistByType = {
  cv: [
    "Clear reverse-chronological education & accurate grades/scale",
    "Action verbs & quantified achievements in experience/projects",
    "Clean formatting within 1–2 pages (ATS-friendly structure)",
    "No spelling, grammar, or date inconsistencies",
  ],
  sop: [
    "Compelling opening hook and clear target degree/purpose",
    "Specific alignment with target university/scholarship/faculty",
    "Evidence-backed academic & project milestones (not just CV repetition)",
    "Clear short-term and long-term post-study goals",
    "Within word/page limit with polished academic tone",
  ],
  lor: [
    "Official letterhead, date, and recommender contact details present",
    "States relationship duration, capacity, and comparative ranking",
    "Includes specific academic, research, or workplace examples",
    "Consistent tone and strong, unambiguous endorsement",
  ],
  "research-proposal": [
    "Clear working title, abstract, and defined research gap",
    "Testable research questions aligned with methodology",
    "Feasible timeline, data/ethics plan, and recent citations",
  ],
  "motivation-letter": [
    "Formal letter header, salutation, and sign-off",
    "Fits target length (typically 1 page) with clear programme fit",
    "Explains motivation and post-programme goals persuasively",
  ],
  "cover-letter": [
    "Tailored to the specific employer and job requirements",
    "Highlights 1–2 measurable, relevant achievements",
    "Concise single-page business letter format",
  ],
};
