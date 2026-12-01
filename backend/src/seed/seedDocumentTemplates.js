import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import mongoose from "mongoose";
import DocumentTemplate from "../models/documentTemplate.js";
import { uploadsDir } from "../middleware/uploadMiddleware.js";
import { buildTemplateDocx } from "../utils/docxGenerator.js";

const DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

// Updated 2026 starter library organized by document type (CV, SOP, LOR, etc.)
// and target purpose (Scholarship, PhD, Job, Master's, Bachelor's, Fellowship).
const TEMPLATES = [
  // ==================== CV / RESUME ====================
  {
    slug: "scholarship-academic-cv-2026",
    title: "Scholarship Academic CV Template",
    category: "CV & Resume",
    documentType: "cv",
    purpose: "scholarship",
    versionLabel: "2026 Edition",
    order: 1,
    isFeatured: true,
    description:
      "Tailored for international scholarship committees (Chevening, Erasmus Mundus, DAAD, MEXT, Fulbright). Highlights CGPA/ranking, awards, leadership, and community impact in 2 clean pages.",
    guidelines: [
      "Keep to 1–2 pages max with clear reverse-chronological education.",
      "Include exact CGPA/percentage and grading scale (e.g., 3.82 / 4.00).",
      "Highlight leadership, volunteering, and community impact aligned with the scholarship.",
      "List verified English proficiency scores (IELTS/TOEFL) and graduation dates.",
      "Remove photos, marital status, or unnecessary personal details unless explicitly requested.",
    ],
    docx: {
      subtitle: "GLOBENTRA 2026 EDITION · PURPOSE: SCHOLARSHIP APPLICATIONS",
      note: "Instructions: Replace all [bracketed placeholders] with your real details. Export as PDF before uploading unless Word format is requested.",
      sections: [
        {
          heading: "APPLICANT HEADER",
          lines: [
            { prefix: "Full Name: ", text: "[Your Full Name (matching passport)]" },
            { prefix: "Location & Contact: ", text: "[City, Country] | [Phone with Country Code] | [Professional Email]" },
            { prefix: "Links: ", text: "[LinkedIn URL] | [Google Scholar / Portfolio / GitHub URL]" },
          ],
        },
        {
          heading: "ACADEMIC PROFILE SUMMARY",
          lines: [
            "[2–3 concise sentences summarizing your degree background, key research/academic focus, and how you plan to apply this scholarship toward measurable impact.]",
          ],
        },
        {
          heading: "EDUCATION",
          lines: [
            { prefix: "[Degree Name, e.g., B.Sc. in Computer Science] ", text: "— [University Name, City, Country] ([Start Month Year] – [End Month Year])" },
            "• CGPA / Grade: [e.g., 3.85 / 4.00] (Top [X]% of cohort) | Thesis: [Title of undergraduate/master's thesis]",
            "• Relevant Coursework: [Course 1], [Course 2], [Course 3], [Course 4]",
          ],
        },
        {
          heading: "HONORS, SCHOLARSHIPS & AWARDS",
          lines: [
            "• [Award / Dean's List / Merit Scholarship Name] — [Issuing Institution], [Year] ([Brief 1-line context, e.g., Awarded to top 2% of graduating class])",
            "• [Competition / Olympiad / Grant] — [Organization], [Year]",
          ],
        },
        {
          heading: "RESEARCH, PROJECTS & PUBLICATIONS",
          lines: [
            { prefix: "[Project or Paper Title] ", text: "([Year]) — [Role / Lab / Advisor]" },
            "• [Action verb + methodology + measurable outcome or key finding]",
          ],
        },
        {
          heading: "LEADERSHIP, VOLUNTEERING & WORK EXPERIENCE",
          lines: [
            { prefix: "[Role Title] — [Organization Name] ", text: "([Month Year] – [Month Year])" },
            "• [Led/coordinated X initiative impacting Y people, resulting in Z measurable outcome]",
          ],
        },
        {
          heading: "SKILLS, LANGUAGES & TEST SCORES",
          lines: [
            { prefix: "Language Proficiency: ", text: "[English: IELTS X.X / TOEFL XXX] | [Native Language] | [Other Languages]" },
            { prefix: "Technical & Research Skills: ", text: "[Tool 1], [Tool 2], [Statistical / Lab / Coding Skills]" },
            { prefix: "Referees: ", text: "Available upon request (or list 2 academic/professional referees with institutional emails)" },
          ],
        },
      ],
    },
  },
  {
    slug: "phd-research-cv-2026",
    title: "PhD & Research Academic CV Template",
    category: "CV & Resume",
    documentType: "cv",
    purpose: "phd",
    versionLabel: "2026 Edition",
    order: 2,
    isFeatured: true,
    description:
      "Academic CV built for doctoral admissions and direct professor outreach. Prioritizes research interests, publications, lab methods, conference talks, and academic referees.",
    guidelines: [
      "Place Research Interests and Education at the very top of page 1.",
      "Separate Peer-Reviewed Publications, Preprints/Under Review, and Conference Presentations.",
      "Bold your name in multi-author citation lists and use consistent citation style.",
      "Detail experimental, computational, or qualitative research methods you can run independently.",
      "Include 2–3 academic referees with full titles and institutional email addresses.",
    ],
    docx: {
      subtitle: "GLOBENTRA 2026 EDITION · PURPOSE: PHD & RESEARCH POSITIONS",
      note: "Tip: Professors scan page 1 in 30 seconds. Keep research focus, degree GPA, and publications immediately visible.",
      sections: [
        {
          heading: "CONTACT & ACADEMIC IDENTIFIERS",
          lines: [
            { prefix: "Name: ", text: "[Full Name]" },
            { prefix: "Contact: ", text: "[Email] | [Phone] | [City, Country]" },
            { prefix: "Research Profiles: ", text: "[ORCID] | [Google Scholar] | [GitHub / Personal Lab Page]" },
          ],
        },
        {
          heading: "RESEARCH INTERESTS",
          lines: [
            "[Area 1, e.g., Climate-resilient urban water systems] · [Area 2] · [Area 3]",
          ],
        },
        {
          heading: "EDUCATION & THESIS",
          lines: [
            { prefix: "[M.Sc. / M.Phil. in Field] ", text: "— [University, Country] ([Year] – [Year]) | GPA: [X.XX/4.00]" },
            "• Master's Thesis: \"[Thesis Title]\" | Supervisor: [Prof. Name]",
            { prefix: "[B.Sc. / B.A. in Field] ", text: "— [University, Country] ([Year] – [Year]) | GPA: [X.XX/4.00]" },
          ],
        },
        {
          heading: "PUBLICATIONS & MANUSCRIPTS",
          lines: [
            "Peer-Reviewed Journal Articles:",
            "1. [Author A], [Your Name (bold)], [Author C]. \"[Paper Title].\" [Journal Name], [Year], [Volume/DOI].",
            "Manuscripts Under Review / In Preparation:",
            "2. [Your Name], [Co-authors]. \"[Working Title].\" Submitted to [Journal/Conference], [Year].",
          ],
        },
        {
          heading: "RESEARCH & TEACHING EXPERIENCE",
          lines: [
            { prefix: "[Graduate Research Assistant] — [Lab / Department, University] ", text: "([Dates])" },
            "• [Designed and executed X experiment/model; analyzed Y dataset; mentored Z junior students]",
            { prefix: "[Teaching Assistant: Course Code & Name] ", text: "([Dates])" },
            "• [Conducted weekly labs/tutorials for XX undergraduate students; graded assignments and exams]",
          ],
        },
        {
          heading: "TECHNICAL METHODS, GRANTS & REFEREES",
          lines: [
            { prefix: "Methods & Tools: ", text: "[Lab techniques / Python / R / MATLAB / NVivo / GIS / etc.]" },
            { prefix: "Grants & Fellowships: ", text: "[Grant Name, Funding Body, Year, Amount if applicable]" },
            { prefix: "Academic Referees: ", text: "[1. Prof. Name, Title, University, Email] | [2. Prof. Name, Title, University, Email]" },
          ],
        },
      ],
    },
  },
  {
    slug: "ats-career-job-cv-2026",
    title: "ATS-Friendly Career & Job CV Template",
    category: "CV & Resume",
    documentType: "cv",
    purpose: "job",
    versionLabel: "2026 ATS Standard",
    order: 3,
    isFeatured: true,
    description:
      "Clean single-column, ATS-parseable resume for international jobs, graduate schemes, and internships. Uses quantified achievement bullets and clear skills grouping.",
    guidelines: [
      "Use a single-column layout without tables, text boxes, or graphics so ATS parses cleanly.",
      "Limit to 1 page for early-career roles (0–5 years) or 2 pages for senior roles.",
      "Start every bullet with a strong action verb and include measurable metrics (%, $, time saved).",
      "Mirror relevant keywords from the target job description truthfully in Skills and Experience.",
    ],
    docx: {
      subtitle: "GLOBENTRA 2026 EDITION · PURPOSE: INTERNATIONAL JOBS & INTERNSHIPS",
      note: "ATS Rule: Keep standard section headings (Experience, Education, Skills) and save as PDF unless .docx is required.",
      sections: [
        {
          heading: "HEADER",
          lines: [
            { prefix: "Name: ", text: "[First Name Last Name]" },
            { prefix: "Target Role Headline: ", text: "[e.g., Data Analyst | Python, SQL & Business Intelligence]" },
            { prefix: "Contact: ", text: "[City, Country] · [Phone] · [Email] · [LinkedIn] · [Portfolio/GitHub]" },
          ],
        },
        {
          heading: "PROFESSIONAL SUMMARY",
          lines: [
            "[Role title] with [X]+ years of experience in [domain]. Proven track record of [key quantified achievement] using [core tools/methods]. Seeking to contribute to [Target Company/Role].",
          ],
        },
        {
          heading: "WORK EXPERIENCE",
          lines: [
            { prefix: "[Job Title] — [Company Name, City] ", text: "([Month Year] – [Present / Month Year])" },
            "• [Action Verb] [what you built/led] using [tool/method], resulting in [X% improvement / $Y saved / Z users impacted].",
            "• Collaborated with [cross-functional team] to deliver [project] ahead of [deadline].",
            { prefix: "[Intern / Junior Role] — [Company Name] ", text: "([Month Year] – [Month Year])" },
            "• [Quantified achievement 1]",
          ],
        },
        {
          heading: "KEY PROJECTS (OPTIONAL FOR GRADUATES)",
          lines: [
            { prefix: "[Project Name] ", text: "— [Tech Stack / Tools] ([Year])" },
            "• [Problem solved, approach taken, and measurable result or live link]",
          ],
        },
        {
          heading: "EDUCATION & CERTIFICATIONS",
          lines: [
            { prefix: "[Degree & Major] ", text: "— [University Name] ([Graduation Year])" },
            "• Certifications: [Relevant Certification, Issuer, Year]",
          ],
        },
        {
          heading: "CORE SKILLS",
          lines: [
            { prefix: "Technical / Domain Skills: ", text: "[Skill 1], [Skill 2], [Skill 3], [Skill 4]" },
            { prefix: "Tools & Platforms: ", text: "[Tool 1], [Tool 2], [Tool 3]" },
            { prefix: "Languages: ", text: "[English (Fluent)], [Other]" },
          ],
        },
      ],
    },
  },

  // ==================== STATEMENT OF PURPOSE (SOP) ====================
  {
    slug: "scholarship-sop-template-2026",
    title: "Scholarship Statement of Purpose (SOP) Template",
    category: "Statements",
    documentType: "sop",
    purpose: "scholarship",
    versionLabel: "2026 Edition",
    order: 4,
    isFeatured: true,
    description:
      "5-paragraph winning SOP framework for merit and government-funded scholarships. Connects your academic story, programme fit, leadership, and post-study return/impact plan.",
    guidelines: [
      "Target 700–1,000 words unless the scholarship specifies an exact word or character limit.",
      "Show clear alignment between your prior work, the chosen degree, and the scholarship's mission.",
      "Name 2–3 specific courses, labs, or faculty at the host university—avoid generic praise.",
      "Include concrete short-term (1–3 yr) and long-term (5–10 yr) goals benefiting your community/sector.",
      "Avoid repeating your CV line by line; explain the 'why' and 'how' behind key milestones.",
    ],
    docx: {
      subtitle: "GLOBENTRA 2026 EDITION · PURPOSE: SCHOLARSHIP APPLICATIONS",
      note: "Target Length: 750–1,000 words (approx. 1.5–2 pages single-spaced). Delete prompts in brackets before submitting.",
      sections: [
        {
          heading: "DOCUMENT HEADER",
          lines: [
            { prefix: "Title: ", text: "Statement of Purpose — [Target Programme Name] ([Scholarship Name])" },
            { prefix: "Applicant: ", text: "[Your Full Name] | [Target University & Country]" },
          ],
        },
        {
          heading: "1. OPENING HOOK & CORE PURPOSE (~120 words)",
          lines: [
            "[Open with a specific problem, academic moment, or turning point in your field—not a childhood cliché. State clearly which degree and scholarship you are applying for and the core question or challenge you want to solve.]",
          ],
        },
        {
          heading: "2. ACADEMIC FOUNDATION & RESEARCH/PROJECT PROOF (~200 words)",
          lines: [
            "[Discuss your undergraduate/prior academic training, key coursework, and 1–2 major projects or thesis work. Highlight what you learned, analytical skills gained, and any quantifiable achievements or awards.]",
          ],
        },
        {
          heading: "3. PROFESSIONAL, LEADERSHIP & COMMUNITY IMPACT (~180 words)",
          lines: [
            "[Describe relevant internships, work experience, or leadership initiatives. Show initiative, resilience, and measurable impact on peers, organizations, or communities.]",
          ],
        },
        {
          heading: "4. WHY THIS PROGRAMME, UNIVERSITY & SCHOLARSHIP (~200 words)",
          lines: [
            "[Explain why this exact curriculum, university lab/faculty, and host country are essential now. Mention 2–3 specific modules, professors, or cross-cultural opportunities, and why the scholarship cohort matters to you.]",
          ],
        },
        {
          heading: "5. FUTURE GOALS & HOME/GLOBAL IMPACT (~150 words)",
          lines: [
            "[Outline realistic short-term goals immediately after graduation and long-term impact in your field/home country. Close with a confident, forward-looking statement.]",
          ],
        },
      ],
    },
  },
  {
    slug: "phd-research-sop-template-2026",
    title: "PhD Research Statement of Purpose (SOP) Template",
    category: "Statements",
    documentType: "sop",
    purpose: "phd",
    versionLabel: "2026 Edition",
    order: 5,
    description:
      "Research-intensive SOP designed for doctoral admissions committees and PIs. Frames your research questions, methodological maturity, and exact supervisor/lab fit.",
    guidelines: [
      "Lead with your research focus and doctoral readiness rather than personal biography.",
      "Cite 1–2 concrete research gaps or questions you want to investigate during your PhD.",
      "Demonstrate mastery of relevant methodologies from your Master's/Bachelor's research.",
      "Name 2–3 target faculty members and connect your background to their recent publications/labs.",
    ],
    docx: {
      subtitle: "GLOBENTRA 2026 EDITION · PURPOSE: PHD ADMISSIONS",
      note: "Target Length: 900–1,200 words. Tone: scholarly, evidence-based, and collegial.",
      sections: [
        {
          heading: "1. RESEARCH FOCUS & DOCTORAL MOTIVATION (~150 words)",
          lines: [
            "[Define the specific scientific/scholarly problem motivating your PhD application and why it matters now.]",
          ],
        },
        {
          heading: "2. PRIOR RESEARCH EXPERIENCE & METHODOLOGY (~350 words)",
          lines: [
            "[Detail your Master's thesis or primary research projects: hypothesis/research question, methods/tools used, challenges overcome, results, and publications or presentations.]",
          ],
        },
        {
          heading: "3. PROPOSED DOCTORAL DIRECTION (~250 words)",
          lines: [
            "[Articulate 1–2 specific research questions or directions you aim to pursue, plus the analytical or experimental approach you anticipate using.]",
          ],
        },
        {
          heading: "4. FACULTY, LAB & DEPARTMENTAL FIT (~200 words)",
          lines: [
            "[Name Prof. [Name A] (mention specific recent paper/project) and Prof. [Name B]. Explain how your skills complement their lab's ongoing work and departmental facilities.]",
          ],
        },
        {
          heading: "5. LONG-TERM RESEARCH CAREER VISION (~100 words)",
          lines: [
            "[State your post-PhD goals (academia, R&D lab, policy research) and how this programme prepares you.]",
          ],
        },
      ],
    },
  },
  {
    slug: "masters-admission-sop-template-2026",
    title: "Master's Admission Statement of Purpose (SOP)",
    category: "Statements",
    documentType: "sop",
    purpose: "masters",
    versionLabel: "2026 Edition",
    order: 6,
    description:
      "Structured graduate admissions SOP showing academic readiness, practical projects, curriculum fit, and clear post-Master's career progression.",
    guidelines: [
      "Keep to 600–900 words (or match the university's exact word limit).",
      "Address any GPA dips, gap years, or field switches briefly and constructively.",
      "Connect specific elective courses or capstone tracks in the Master's to your career target.",
    ],
    docx: {
      subtitle: "GLOBENTRA 2026 EDITION · PURPOSE: MASTER'S ADMISSIONS",
      note: "Check university portal instructions for exact word/page caps before finalizing.",
      sections: [
        {
          heading: "1. ACADEMIC & CAREER MOTIVATION (~120 words)",
          lines: ["[Introduce your discipline, key motivating problem, and why a Master's is your next step.]"],
        },
        {
          heading: "2. UNDERGRADUATE TRAINING & PROJECTS (~220 words)",
          lines: ["[Summarize core coursework, capstone/thesis project, and technical/analytical growth.]"],
        },
        {
          heading: "3. INDUSTRY / INTERNSHIP EXPERIENCE (~180 words)",
          lines: ["[Explain what real-world gaps or skills gaps you discovered during work or internships.]"],
        },
        {
          heading: "4. WHY THIS UNIVERSITY & CURRICULUM (~180 words)",
          lines: ["[Cite specific modules, specialization tracks, labs, or faculty at the target university.]"],
        },
        {
          heading: "5. POST-GRADUATION CAREER PLAN (~100 words)",
          lines: ["[Define your target role/industry after graduation and close concisely.]"],
        },
      ],
    },
  },

  // ==================== LETTER OF RECOMMENDATION (LOR) ====================
  {
    slug: "academic-lor-scholarship-2026",
    title: "Academic Letter of Recommendation (LOR) — Scholarship & Master's",
    category: "Recommendation Letters",
    documentType: "lor",
    purpose: "scholarship",
    versionLabel: "2026 Edition",
    order: 7,
    isFeatured: true,
    description:
      "Professional LOR template for professors and academic advisors supporting scholarship and Master's applicants. Covers relationship context, top-percentile ranking, and concrete examples.",
    guidelines: [
      "Print or export on official university/department letterhead with signature and stamp/date.",
      "State how long and in what capacity the recommender has taught or supervised the applicant.",
      "Include specific evidence (projects, grades, class percentile like 'top 5% of 80 students').",
      "Address intellectual curiosity, communication, and readiness for international study.",
    ],
    docx: {
      subtitle: "GLOBENTRA 2026 EDITION · PURPOSE: SCHOLARSHIP & MASTER'S LOR",
      note: "Note for Recommenders/Applicants: Always customize concrete examples so the letter reflects authentic first-hand observation.",
      sections: [
        {
          heading: "OFFICIAL LETTERHEAD & DATE",
          lines: [
            "[University / Department Official Letterhead]",
            { prefix: "Date: ", text: "[DD Month YYYY]" },
            { prefix: "To: ", text: "The Admissions / Scholarship Selection Committee, [University or Scholarship Name]" },
            { prefix: "Subject: ", text: "Letter of Recommendation for [Applicant Full Name]" },
          ],
        },
        {
          heading: "1. INTRODUCTION & CAPACITY",
          lines: [
            "I am pleased to strongly recommend [Applicant Full Name] for admission and scholarship consideration for [Target Programme Name]. I have known [First Name] since [Month Year] in my capacity as [Professor / Associate Professor / Thesis Advisor] in the Department of [Department] at [University Name], where I taught them in [Course 1] and [Course 2] and supervised their [project/thesis].",
          ],
        },
        {
          heading: "2. ACADEMIC PERFORMANCE & CLASS RANKING",
          lines: [
            "Among the [number, e.g., 120] students I have taught over the past [X] years, [First Name] ranks in the top [X]%. In [Course Name], they achieved [grade/score] and stood out for [specific analytical or technical strength].",
          ],
        },
        {
          heading: "3. SPECIFIC PROJECT / LEADERSHIP EVIDENCE",
          lines: [
            "During [thesis/project/seminar], [First Name] demonstrated [independent problem-solving / research rigor / teamwork] by [describe 1 concrete example and outcome]. Beyond academics, they contributed as [role/initiative], showing maturity and collaborative leadership.",
          ],
        },
        {
          heading: "4. ENDORSEMENT & SIGN-OFF",
          lines: [
            "I am confident that [Applicant Full Name] will thrive in an international academic cohort and make meaningful contributions to your programme. Please contact me if you require further details.",
            "Sincerely,",
            "[Recommender Full Name, Ph.D.]",
            "[Academic Title], Department of [Department], [University Name]",
            "[Official Institutional Email] | [Office Phone]",
          ],
        },
      ],
    },
  },
  {
    slug: "research-lor-phd-2026",
    title: "Research Supervisor LOR Template — PhD Applications",
    category: "Recommendation Letters",
    documentType: "lor",
    purpose: "phd",
    versionLabel: "2026 Edition",
    order: 8,
    description:
      "Doctoral-level LOR template focusing on research independence, experimental/analytical rigor, manuscript preparation, and suitability for a 3–5 year PhD.",
    guidelines: [
      "Emphasize independent research design, troubleshooting, and intellectual ownership.",
      "Mention thesis quality, manuscripts/publications, and ability to work with minimal supervision.",
      "Explicitly evaluate suitability for doctoral research and teaching/mentoring potential.",
    ],
    docx: {
      subtitle: "GLOBENTRA 2026 EDITION · PURPOSE: PHD ADMISSIONS LOR",
      note: "Best suited for Master's thesis supervisors, lab PIs, or senior co-authors.",
      sections: [
        {
          heading: "HEADER",
          lines: [
            "[Institutional Letterhead]",
            "[Date] | To: Doctoral Admissions Committee / Prof. [Target PI Name], [Target University]",
            { prefix: "Re: ", text: "Doctoral Recommendation for [Applicant Full Name]" },
          ],
        },
        {
          heading: "1. SUPERVISION CONTEXT",
          lines: [
            "I write with my highest recommendation for [Applicant Full Name] as a candidate for the PhD programme in [Field]. I supervised [First Name]'s [Master's thesis / research assistantship] in [Lab Name] from [Start Date] to [End Date].",
          ],
        },
        {
          heading: "2. RESEARCH INDEPENDENCE & METHODOLOGY",
          lines: [
            "Working on \"[Research Topic],\" [First Name] independently designed [experiment/model/framework], mastered [specific tools/methods], and resolved [technical challenge]. Unlike peers who need step-by-step direction, [First Name] formulated testable hypotheses and critically interpreted anomalous results.",
          ],
        },
        {
          heading: "3. SCHOLARLY OUTPUT & POTENTIAL",
          lines: [
            "Their findings resulted in [thesis distinction / co-authored manuscript / conference presentation]. Based on mentoring [X] graduate researchers, I place [First Name] in the top [X]% for doctoral readiness.",
          ],
        },
        {
          heading: "SIGNATURE",
          lines: [
            "[Supervisor Name, Title, Department, University, Official Email]",
          ],
        },
      ],
    },
  },
  {
    slug: "professional-lor-job-2026",
    title: "Employer & Professional LOR Template — Job & Fellowship",
    category: "Recommendation Letters",
    documentType: "lor",
    purpose: "job",
    versionLabel: "2026 Edition",
    order: 9,
    description:
      "Manager/employer recommendation template for international jobs, leadership fellowships, and MBA/professional graduate programmes.",
    guidelines: [
      "Use company letterhead and verify the manager's official title and corporate email.",
      "Focus on workplace deliverables, reliability, stakeholder communication, and teamwork.",
      "Include at least one measurable business or organizational outcome.",
    ],
    docx: {
      subtitle: "GLOBENTRA 2026 EDITION · PURPOSE: JOBS & PROFESSIONAL FELLOWSHIPS",
      note: "Keep to 1 full page (350–500 words) for busy hiring managers and fellowship reviewers.",
      sections: [
        {
          heading: "COMPANY LETTERHEAD & RECIPIENT",
          lines: [
            "[Company / Organization Letterhead] · [Date]",
            "To: Hiring Committee / Fellowship Selection Panel",
            { prefix: "Subject: ", text: "Professional Recommendation for [Applicant Name]" },
          ],
        },
        {
          heading: "1. REPORTING RELATIONSHIP",
          lines: [
            "I directly managed [Applicant Name] during their tenure as [Job Title] at [Company Name] from [Month Year] to [Month Year].",
          ],
        },
        {
          heading: "2. KEY DELIVERABLES & WORKPLACE IMPACT",
          lines: [
            "[First Name] consistently delivered high-quality work under tight timelines. Most notably, they [describe project/initiative], which [quantified outcome: improved efficiency by X% / supported Y clients / reduced errors].",
          ],
        },
        {
          heading: "3. COLLABORATION & ENDORSEMENT",
          lines: [
            "Colleagues valued their calm communication and ownership mindset. I recommend [Applicant Name] without reservation for [Target Role / Fellowship].",
            "[Manager Name, Title, Company, Official Email, Phone]",
          ],
        },
      ],
    },
  },

  // ==================== OTHER NECESSARY DOCUMENTS ====================
  {
    slug: "scholarship-motivation-letter-2026",
    title: "Scholarship Motivation Letter Template (European / Erasmus / DAAD)",
    category: "Motivation & Cover Letters",
    documentType: "motivation-letter",
    purpose: "scholarship",
    versionLabel: "2026 Edition",
    order: 10,
    description:
      "Concise 1-page formal letter format preferred by European universities, Erasmus Mundus Joint Master's, and DAAD programmes.",
    guidelines: [
      "Format as a formal business letter (Sender address, Date, Recipient, Salutation, Sign-off).",
      "Strictly fit on 1 page (~450–600 words) unless a 2-page limit is explicitly stated.",
      "Clearly explain why you chose this specific country/consortium mobility track.",
    ],
    docx: {
      subtitle: "GLOBENTRA 2026 EDITION · PURPOSE: EUROPEAN & MERIT SCHOLARSHIPS",
      note: "Difference from SOP: A Motivation Letter uses formal letter headers and is typically tighter (1 page).",
      sections: [
        {
          heading: "FORMAL LETTER HEADER",
          lines: [
            "[Your Name] | [City, Country] | [Email] | [Phone]",
            "[Date]",
            "To: Selection Committee, [Programme / Scholarship Name], [University / Consortium]",
            { prefix: "Subject: ", text: "Letter of Motivation for [Programme Name]" },
          ],
        },
        {
          heading: "LETTER BODY",
          lines: [
            "Dear Members of the Selection Committee,",
            "[Paragraph 1 — Motivation & Target]: State the programme you are applying to, your current qualification, and the core motivation behind your application.",
            "[Paragraph 2 — Academic & Practical Readiness]: Summarize relevant degree results, projects, or work experience proving you can succeed in this curriculum.",
            "[Paragraph 3 — Programme & Mobility Fit]: Explain why this specific consortium/university tracks and European academic environment fit your goals.",
            "[Paragraph 4 — Impact & Closing]: Summarize your career objective after completion and thank the committee.",
            "Yours sincerely,",
            "[Your Full Name]",
          ],
        },
      ],
    },
  },
  {
    slug: "phd-research-proposal-template-2026",
    title: "PhD Research Proposal Template",
    category: "Research & Proposals",
    documentType: "research-proposal",
    purpose: "phd",
    versionLabel: "2026 Edition",
    order: 11,
    isFeatured: true,
    description:
      "Complete doctoral research proposal blueprint with working title, abstract, literature gap, research questions, methodology, ethical considerations, timeline, and bibliography.",
    guidelines: [
      "Aim for 1,500–2,500 words (4–6 pages) unless the university sets a strict page cap.",
      "Ensure your Research Questions map 1-to-1 to your Methodology and Timeline.",
      "Include recent (last 5 years) peer-reviewed citations to show current field awareness.",
      "Check feasibility: confirm data sources, lab equipment, or ethics approvals are realistic in 3–4 years.",
    ],
    docx: {
      subtitle: "GLOBENTRA 2026 EDITION · PURPOSE: PHD ADMISSIONS & FUNDING GRANTS",
      note: "Send a concise 1-page summary when emailing potential supervisors cold; attach the full proposal when requested.",
      sections: [
        {
          heading: "1. WORKING TITLE & ABSTRACT (150–200 words)",
          lines: [
            { prefix: "Working Title: ", text: "[Clear, specific academic title indicating topic, context, and method]" },
            { prefix: "Proposed Supervisor / Department: ", text: "[Prof. Name, Department, University]" },
            "[Abstract summarizing problem, gap, method, and expected contribution.]",
          ],
        },
        {
          heading: "2. BACKGROUND & LITERATURE GAP (400–600 words)",
          lines: [
            "[Synthesize key scholarship and pinpoint the specific empirical, theoretical, or methodological gap your study addresses.]",
          ],
        },
        {
          heading: "3. RESEARCH QUESTIONS & OBJECTIVES",
          lines: [
            "• Primary Question: [RQ1]",
            "• Sub-questions: [RQ2], [RQ3]",
          ],
        },
        {
          heading: "4. METHODOLOGY, DATA & ETHICS (400–600 words)",
          lines: [
            "[Research design, sampling/dataset/experimental setup, analytical techniques, validation strategy, and ethical considerations.]",
          ],
        },
        {
          heading: "5. TIMELINE (3-YEAR PLAN) & EXPECTED CONTRIBUTION",
          lines: [
            "• Year 1: Literature review, ethics approval, pilot study / initial setup.",
            "• Year 2: Primary data collection / experiments, conference paper.",
            "• Year 3: Final analysis, journal submission, thesis writing and defense.",
            "• Expected Contribution: [Academic and practical significance].",
          ],
        },
        {
          heading: "6. INDICATIVE REFERENCES",
          lines: ["[List 8–12 key peer-reviewed references in APA/IEEE/Chicago format.]"],
        },
      ],
    },
  },
  {
    slug: "job-cover-letter-template-2026",
    title: "International Job & Internship Cover Letter Template",
    category: "Motivation & Cover Letters",
    documentType: "cover-letter",
    purpose: "job",
    versionLabel: "2026 Edition",
    order: 12,
    description:
      "Modern 3-paragraph cover letter linking a company's immediate priorities to two concrete achievements from your background.",
    guidelines: [
      "Keep under 350–400 words on a single clean page.",
      "Address the hiring manager by name if available, otherwise 'Dear Hiring Team,'.",
      "Focus on what value you bring to the employer—not just why you want the job.",
    ],
    docx: {
      subtitle: "GLOBENTRA 2026 EDITION · PURPOSE: JOBS & INTERNSHIPS",
      note: "Customize Paragraph 2 for every company by referencing a real product, mission, or job requirement.",
      sections: [
        {
          heading: "HEADER",
          lines: [
            "[Your Name] | [City, Country] | [Email] | [Phone] | [LinkedIn/Portfolio]",
            "[Date] | [Hiring Manager Name / Hiring Team], [Company Name]",
            { prefix: "Re: ", text: "Application for [Job Title] ([Job ID if any])" },
          ],
        },
        {
          heading: "BODY",
          lines: [
            "Dear [Hiring Manager Name / Hiring Team],",
            "[Opening]: State the exact role, where you saw it or who referred you, and 1 compelling sentence summarizing your fit.",
            "[Evidence Paragraph 1 — Core Skill Match]: Highlight one project or role directly solving a challenge listed in the job description, with numbers.",
            "[Evidence Paragraph 2 — Collaboration & Company Fit]: Mention why [Company Name]'s mission/product resonates and how your team skills add value.",
            "[Closing]: Express enthusiasm for an interview and thank them for their time.",
            "Best regards, [Your Full Name]",
          ],
        },
      ],
    },
  },
  {
    slug: "academic-study-plan-scholarship-2026",
    title: "Academic Study Plan Template (MEXT / CSC / GKS)",
    category: "Research & Proposals",
    documentType: "study-plan",
    purpose: "scholarship",
    versionLabel: "2026 Edition",
    order: 13,
    description:
      "Structured Study Plan template required by government scholarships in Japan (MEXT), China (CSC), Korea (GKS), and Taiwan (MOE).",
    guidelines: [
      "Clearly divide into Pre-Departure Preparation, Semester-by-Semester Study Plan, Language Plan, and Post-Study Goals.",
      "Include target credits, core courses, and thesis milestones.",
      "Mention cultural adaptation and language study commitments (e.g., JLPT/HSK/TOPIK).",
    ],
    docx: {
      subtitle: "GLOBENTRA 2026 EDITION · PURPOSE: GOVERNMENT SCHOLARSHIPS (MEXT / CSC / GKS)",
      note: "Align course titles with the host university's published syllabus.",
      sections: [
        {
          heading: "1. APPLICANT & PROGRAMME DETAILS",
          lines: [
            "[Full Name] | [Target Country & Scholarship] | [Host University & Major]",
          ],
        },
        {
          heading: "2. ACADEMIC MOTIVATION & PRE-ARRIVAL PREPARATION",
          lines: [
            "[Why this country, why this major, and foundational reading/language study you are completing before arrival.]",
          ],
        },
        {
          heading: "3. SEMESTER-BY-SEMESTER STUDY & RESEARCH PLAN",
          lines: [
            "• Year 1 (Semesters 1–2): [Core coursework, language classes, research methodology, literature review]",
            "• Year 2 (Semesters 3–4): [Advanced electives, data collection/lab work, thesis drafting and defense]",
          ],
        },
        {
          heading: "4. LANGUAGE & CULTURAL ADAPTATION PLAN",
          lines: [
            "[Target language proficiency level and plan to engage with local academic/student communities.]",
          ],
        },
        {
          heading: "5. POST-GRADUATION CONTRIBUTION",
          lines: [
            "[How this degree enables long-term academic/industry collaboration between your home country and host country.]",
          ],
        },
      ],
    },
  },
  {
    slug: "undergrad-personal-statement-2026",
    title: "Undergraduate Personal Statement Template",
    category: "Statements",
    documentType: "personal-statement",
    purpose: "bachelor",
    versionLabel: "2026 Edition",
    order: 14,
    description:
      "Story-driven personal statement blueprint for international Bachelor's admissions (UCAS, Common App, and direct university portals).",
    guidelines: [
      "Focus on 1–2 genuine intellectual or personal interests rather than listing every high school club.",
      "Show curiosity outside the classroom (independent reading, coding, volunteering, competitions).",
      "Keep tone authentic, reflective, and free of exaggerated clichés.",
    ],
    docx: {
      subtitle: "GLOBENTRA 2026 EDITION · PURPOSE: UNDERGRADUATE ADMISSIONS",
      note: "Length guide: 650 words (Common App) or 4,000 characters (UCAS).",
      sections: [
        {
          heading: "1. PERSONAL HOOK & CURIOSITY",
          lines: ["[Share an authentic moment or question that sparked your interest in your chosen major.]"],
        },
        {
          heading: "2. EXPLORATION BEYOND THE CLASSROOM",
          lines: ["[Describe projects, Olympiads, books, or community initiatives where you explored this interest.]"],
        },
        {
          heading: "3. GROWTH, CHALLENGE & PERSPECTIVE",
          lines: ["[Reflect on a challenge you navigated and how it shaped your values and resilience.]"],
        },
        {
          heading: "4. WHY THIS DEGREE & CAMPUS COMMUNITY",
          lines: ["[Connect your curiosity to university study and how you will contribute to campus life.]"],
        },
      ],
    },
  },
  {
    slug: "fellowship-application-cv-2026",
    title: "Fellowship & Exchange Leadership CV Template",
    category: "CV & Resume",
    documentType: "cv",
    purpose: "fellowship",
    versionLabel: "2026 Edition",
    order: 15,
    description:
      "Designed for global fellowships, policy cohorts, and exchange programmes (SUSI, YSEALI, Mandela/Civic fellowships) emphasizing civic impact and cross-cultural leadership.",
    guidelines: [
      "Center community initiatives, civic leadership, and cross-cultural projects in the top half of page 1.",
      "Quantify people reached, funds raised, or policy/community outcomes.",
      "Keep to 1–2 pages with crisp formatting.",
    ],
    docx: {
      subtitle: "GLOBENTRA 2026 EDITION · PURPOSE: FELLOWSHIPS & EXCHANGE PROGRAMMES",
      note: "Tailor the Leadership Initiatives section to match the fellowship's thematic track.",
      sections: [
        {
          heading: "CONTACT & PROFILE",
          lines: [
            "[Full Name] | [City, Country] | [Email] | [Phone] | [LinkedIn]",
            "[2-sentence summary highlighting civic leadership focus and target fellowship track.]",
          ],
        },
        {
          heading: "LEADERSHIP & COMMUNITY INITIATIVES",
          lines: [
            { prefix: "[Founder / Coordinator] — [Initiative Name] ", text: "([Dates])" },
            "• [Impact metric: mobilized X volunteers, reached Y beneficiaries, partnered with Z institutions]",
          ],
        },
        {
          heading: "PROFESSIONAL & ACADEMIC BACKGROUND",
          lines: [
            "[Role / Degree] — [Organization / University] ([Dates])",
          ],
        },
        {
          heading: "AWARDS, LANGUAGES & SKILLS",
          lines: [
            "[Awards] | [Languages] | [Core Skills]",
          ],
        },
      ],
    },
  },
];

// Run with: npm run seed:documents
const run = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    fs.mkdirSync(uploadsDir, { recursive: true });

    let created = 0;
    let updatedFiles = 0;

    for (const item of TEMPLATES) {
      const fileName = `seed-${item.slug}.docx`;
      const diskPath = path.join(uploadsDir, fileName);
      const fileUrl = `/uploads/${fileName}`;

      // Always ensure the .docx file exists on disk so downloads work cleanly.
      const buffer = buildTemplateDocx({
        title: item.title,
        subtitle: item.docx.subtitle,
        note: item.docx.note,
        sections: item.docx.sections,
      });
      if (!fs.existsSync(diskPath)) {
        fs.writeFileSync(diskPath, buffer);
        updatedFiles += 1;
      }

      // The displayed file name must match the file the browser actually downloads.
      const record = {
        title: item.title,
        description: item.description,
        category: item.category,
        documentType: item.documentType,
        purpose: item.purpose,
        versionLabel: item.versionLabel,
        guidelines: item.guidelines,
        fileUrl,
        fileSize: buffer.length,
        fileType: DOCX_MIME,
        order: item.order,
        isActive: true,
        isFeatured: Boolean(item.isFeatured),
      };

      // $setOnInsert preserves admin edits. Older seed records used a friendly
      // display name but served a "seed-" file, so repair only those records.
      const existing = await DocumentTemplate
        .findOne({ slug: item.slug }, "fileUrl fileName")
        .lean();

      const update = { $setOnInsert: { ...record, fileName } };
      if (existing && existing.fileUrl === fileUrl && existing.fileName !== fileName) {
        update.$setOnInsert = record;
        update.$set = { fileName };
      }

      const result = await DocumentTemplate.updateOne(
        { slug: item.slug },
        update,
        { upsert: true }
      );
      created += result.upsertedCount;
    }

    console.log(
      `Document templates: ${created} created, ${TEMPLATES.length - created} already existed (${updatedFiles} files written to uploads).`
    );
  } catch (error) {
    console.error("Seed document templates failed:", error.message);
  } finally {
    await mongoose.disconnect();
  }
};

run();
