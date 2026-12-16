// Starter templates for the services beyond study: medical treatment, travel, overseas jobs,
// academic careers and relocation. Same shape as the study templates in templateLibrary.js (which
// adds these to TEMPLATES), built into .docx files the same way.
//
// They are fill-in documents and checklists, not official forms. Requirements differ by country,
// embassy, hospital and employer and change over time, so every template says where to confirm
// the current rules, and none of them states a fee, a processing time or a guaranteed result.

const CHECK_OFFICIAL = "Requirements change and differ by country. Always confirm the current list on the embassy, visa centre or official government website before you apply.";

export const SERVICE_TEMPLATES = [
  // ==================== MEDICAL TREATMENT ====================
  {
    slug: "patient-medical-summary-2026",
    title: "Patient Medical Summary for a Hospital Abroad",
    category: "Medical Treatment",
    documentType: "summary",
    purpose: "medical",
    versionLabel: "2026 Edition",
    order: 16,
    isFeatured: true,
    description:
      "A one-to-two page summary of the patient's condition, past treatment, current medicines and reports, so a hospital abroad can review the case and reply with options and an estimate.",
    guidelines: [
      "Fill it in together with the patient's current doctor in Bangladesh where possible.",
      "Copy diagnoses and medicine names exactly as written in the reports and prescriptions.",
      "List every report you attach, with its date, so nothing is missed.",
      "Share it only with the hospital or coordinator handling the case, never in public groups.",
      "This summary does not replace a doctor's advice. In an emergency, call 999 or go to the nearest hospital.",
    ],
    docx: {
      subtitle: "GLOBENTRA 2026 EDITION · MEDICAL TREATMENT ABROAD",
      note: "Private health information. Share only with the treating hospital or your coordinator. Replace every [bracketed placeholder] and remove sections that do not apply.",
      sections: [
        {
          heading: "PATIENT DETAILS",
          lines: [
            { prefix: "Full name (as in passport): ", text: "[Patient's full name]" },
            { prefix: "Date of birth / Age / Sex: ", text: "[DD Month YYYY] / [Age] / [Sex]" },
            { prefix: "Passport number: ", text: "[Only if the hospital asks for it]" },
            { prefix: "Contact person: ", text: "[Name, relationship to patient] | [+880 1XXX-XXXXXX] | [Email]" },
            { prefix: "Preferred language: ", text: "[Bangla / English / other]" },
          ],
        },
        {
          heading: "MAIN PROBLEM AND WHAT YOU ARE ASKING FOR",
          lines: [
            { prefix: "Diagnosis (as written in reports): ", text: "[e.g., as stated by the doctor]" },
            { prefix: "Since when: ", text: "[Month YYYY]" },
            { prefix: "What we are looking for: ", text: "[Second opinion / surgery / specialist consultation / further tests]" },
            { prefix: "Preferred country or city (if any): ", text: "[Country, city]" },
          ],
        },
        {
          heading: "TREATMENT SO FAR",
          lines: [
            "• [Date] — [Hospital / doctor, city] — [Test, procedure or treatment] — [Result in one line]",
            "• [Date] — [Hospital / doctor, city] — [Test, procedure or treatment] — [Result in one line]",
          ],
        },
        {
          heading: "CURRENT MEDICINES",
          lines: [
            "• [Medicine name] — [Strength] — [How often] — [Since when]",
            "• [Medicine name] — [Strength] — [How often] — [Since when]",
          ],
        },
        {
          heading: "OTHER HEALTH INFORMATION",
          lines: [
            { prefix: "Allergies: ", text: "[Medicines / foods / none known]" },
            { prefix: "Other conditions: ", text: "[e.g., diabetes, high blood pressure, heart or kidney disease]" },
            { prefix: "Previous operations: ", text: "[Operation, year]" },
            { prefix: "Can the patient travel by air?: ", text: "[Yes / needs a wheelchair / needs oxygen / ask the doctor]" },
          ],
        },
        {
          heading: "REPORTS ATTACHED",
          lines: [
            "1. [Report name, e.g., MRI brain] — [Date] — [Hospital or lab]",
            "2. [Report name] — [Date] — [Hospital or lab]",
            "3. [Discharge summary / prescription] — [Date]",
          ],
        },
        {
          heading: "QUESTIONS FOR THE HOSPITAL",
          lines: [
            "• What treatment do you suggest, and how long would the patient need to stay?",
            "• What is the estimated total cost, and what does it include and exclude?",
            "• Which documents do you need before you can send a visa invitation letter?",
          ],
        },
      ],
    },
  },
  {
    slug: "hospital-enquiry-letter-2026",
    title: "Hospital Enquiry Letter: Treatment Options and Estimate",
    category: "Medical Treatment",
    documentType: "letter",
    purpose: "medical",
    versionLabel: "2026 Edition",
    order: 17,
    description:
      "A polite first email or letter to an international patient desk, asking for a doctor's review of the reports, treatment options, an estimated cost and an invitation letter for the medical visa.",
    guidelines: [
      "Write to the hospital's international patient department, using the address on its official website.",
      "Attach the Patient Medical Summary and the most recent reports, not every paper you have.",
      "Ask for the estimate in writing, with what it includes, what it excludes and how long it is valid.",
      "Never send money to a personal account or to someone who contacted you first on social media.",
    ],
    docx: {
      subtitle: "GLOBENTRA 2026 EDITION · MEDICAL TREATMENT ABROAD",
      note: "Keep it short and factual. Replace every [bracketed placeholder].",
      sections: [
        {
          heading: "SUBJECT LINE",
          lines: ["Request for medical review and treatment estimate — [Patient name], [Age], from Bangladesh"],
        },
        {
          heading: "LETTER",
          lines: [
            "Dear International Patient Services team,",
            "I am writing on behalf of [patient name], my [relationship], aged [age], from [city], Bangladesh. [He/She] has been diagnosed with [diagnosis as in reports] and has been treated at [hospital in Bangladesh] since [month, year].",
            "We would like Dr. [name, if known] or a specialist in [department] to review the attached reports and advise:",
            "• the treatment you recommend and the expected length of stay;",
            "• an estimated total cost, with what is included and excluded;",
            "• the documents you need to issue a visa invitation letter for the patient and [number] attendant(s).",
            "Attached: Patient Medical Summary, [report 1, date], [report 2, date].",
            "We can be reached at [+880 1XXX-XXXXXX] (WhatsApp) or [email]. Thank you for your time.",
            "Yours sincerely,",
            "[Your full name] | [Relationship to patient] | [City, Bangladesh]",
          ],
        },
      ],
    },
  },
  {
    slug: "medical-travel-checklist-2026",
    title: "Medical Travel Checklist: Patient and Attendant",
    category: "Medical Treatment",
    documentType: "checklist",
    purpose: "medical",
    versionLabel: "2026 Edition",
    order: 18,
    description:
      "A tick-box list of the papers, money and arrangements a patient and attendant usually prepare before travelling for treatment, from passports and reports to the hospital's invitation letter.",
    guidelines: [
      CHECK_OFFICIAL,
      "Ask the hospital what it needs from the patient on arrival, and the embassy what it needs for the medical visa.",
      "Carry original reports and copies in your hand luggage, plus a digital copy on your phone.",
      "Keep a written record of every payment, with receipts.",
    ],
    docx: {
      subtitle: "GLOBENTRA 2026 EDITION · MEDICAL TREATMENT ABROAD",
      note: "A general checklist, not an official list. " + CHECK_OFFICIAL,
      sections: [
        {
          heading: "PASSPORTS AND VISA",
          lines: [
            "☐ Patient's passport, valid well beyond the travel dates",
            "☐ Attendant's passport (ask the embassy how many attendants are allowed)",
            "☐ Hospital's invitation or appointment letter",
            "☐ Visa application form and photos in the size the embassy asks for",
            "☐ Proof of money for treatment and stay (e.g., bank statement or solvency certificate)",
          ],
        },
        {
          heading: "MEDICAL PAPERS",
          lines: [
            "☐ Patient Medical Summary",
            "☐ Latest reports, scans (with CDs or download links) and discharge summaries",
            "☐ Current prescriptions, and enough medicine for the journey",
            "☐ Referral letter from the doctor in Bangladesh, if you have one",
            "☐ Fitness-to-fly note if the airline asks for one",
          ],
        },
        {
          heading: "TRAVEL AND STAY",
          lines: [
            "☐ Flights booked; wheelchair or special assistance requested from the airline",
            "☐ Airport pick-up arranged and confirmed in writing",
            "☐ Place to stay near the hospital for the expected length of stay",
            "☐ Travel or health insurance details, if any",
          ],
        },
        {
          heading: "MONEY AND CONTACTS",
          lines: [
            "☐ The hospital's written estimate, with inclusions and exclusions",
            "☐ How you will pay (card, bank transfer, endorsed dollars), and records of every payment",
            "☐ Emergency contacts in Bangladesh and abroad, written on paper as well as in the phone",
            "☐ Contact of the Bangladesh embassy or high commission in that country",
          ],
        },
      ],
    },
  },

  // ==================== TRAVEL & TOURISM ====================
  {
    slug: "travel-itinerary-2026",
    title: "Day-by-Day Travel Itinerary",
    category: "Travel",
    documentType: "plan",
    purpose: "travel",
    versionLabel: "2026 Edition",
    order: 19,
    isFeatured: true,
    description:
      "A clear day-by-day plan of where you will be, how you will get there and where you will stay. Many visa applications ask for one, and it keeps a family trip organised.",
    guidelines: [
      "Match the dates exactly with your flight and hotel bookings.",
      "One line per day is enough: city, main plan, where you sleep.",
      "Keep booking reference numbers here so everything is in one place.",
      "If an embassy asks for an itinerary, check whether it wants confirmed or provisional bookings.",
    ],
    docx: {
      subtitle: "GLOBENTRA 2026 EDITION · TRAVEL & TOURISM",
      note: "Replace every [bracketed placeholder]. Add or remove days as needed.",
      sections: [
        {
          heading: "TRIP SUMMARY",
          lines: [
            { prefix: "Travellers: ", text: "[Names as in passports] ([number] adults, [number] children)" },
            { prefix: "Destination(s): ", text: "[Country — cities]" },
            { prefix: "Dates: ", text: "[DD Month YYYY] to [DD Month YYYY] ([number] nights)" },
            { prefix: "Purpose: ", text: "[Tourism / visiting family / business meeting]" },
          ],
        },
        {
          heading: "FLIGHTS",
          lines: [
            "• Outbound: [Dhaka (DAC)] → [City] — [Date] — [Airline, flight number] — Booking ref: [XXXXXX]",
            "• Return: [City] → [Dhaka (DAC)] — [Date] — [Airline, flight number] — Booking ref: [XXXXXX]",
          ],
        },
        {
          heading: "DAY BY DAY",
          lines: [
            "Day 1 — [Date] — [City]: Arrive, check in at [hotel]. [Evening plan]",
            "Day 2 — [Date] — [City]: [Places to visit] — Stay: [hotel]",
            "Day 3 — [Date] — [City → City]: [Train / bus / flight] — Stay: [hotel]",
            "Day [N] — [Date]: Check out, travel to the airport, fly home.",
          ],
        },
        {
          heading: "WHERE WE STAY",
          lines: [
            "• [Hotel name, address] — [Check-in date] to [check-out date] — Booking ref: [XXXXXX]",
          ],
        },
        {
          heading: "IMPORTANT CONTACTS",
          lines: [
            { prefix: "Hotel phone: ", text: "[+XX ...]" },
            { prefix: "Emergency contact in Bangladesh: ", text: "[Name] | [+880 1XXX-XXXXXX]" },
            { prefix: "Bangladesh embassy / high commission: ", text: "[Address, phone from the official website]" },
          ],
        },
      ],
    },
  },
  {
    slug: "trip-budget-taka-2026",
    title: "Trip Budget Planner (in Taka)",
    category: "Travel",
    documentType: "plan",
    purpose: "travel",
    versionLabel: "2026 Edition",
    order: 20,
    description:
      "Add up the real cost of a trip in taka before you book: visa, flights, hotels, food, local transport, insurance and a safety margin, for the whole family.",
    guidelines: [
      "Use current prices you have checked yourself, and write down the date you checked them.",
      "Write foreign-currency prices in that currency and the rate you used to convert them to taka.",
      "Keep 10–15% extra for surprises such as price changes or a missed connection.",
      "Check your card's international limit and the money rules for carrying foreign currency.",
    ],
    docx: {
      subtitle: "GLOBENTRA 2026 EDITION · TRAVEL & TOURISM",
      note: "All figures are yours to fill in. Prices and exchange rates change: write the date you checked them.",
      sections: [
        {
          heading: "BASICS",
          lines: [
            { prefix: "Travellers: ", text: "[number] adults, [number] children" },
            { prefix: "Nights: ", text: "[number]" },
            { prefix: "Exchange rate used: ", text: "1 [currency] = ৳[rate] (checked on [date], source: [bank / Bangladesh Bank])" },
          ],
        },
        {
          heading: "BEFORE YOU GO",
          lines: [
            "• Visa fees (all travellers): ৳[amount]",
            "• Flights (all travellers, return): ৳[amount]",
            "• Travel insurance: ৳[amount]",
            "• Documents, photos, translations, courier: ৳[amount]",
          ],
        },
        {
          heading: "DURING THE TRIP",
          lines: [
            "• Hotels: [nights] × ৳[per night] = ৳[amount]",
            "• Food: [days] × ৳[per day for the family] = ৳[amount]",
            "• Local transport (airport transfers, trains, taxis): ৳[amount]",
            "• Tickets, tours and activities: ৳[amount]",
            "• SIM card / mobile data: ৳[amount]",
            "• Shopping and gifts: ৳[amount]",
          ],
        },
        {
          heading: "TOTAL",
          lines: [
            { prefix: "Subtotal: ", text: "৳[amount]" },
            { prefix: "Safety margin (10–15%): ", text: "৳[amount]" },
            { prefix: "Total to plan for: ", text: "৳[amount]" },
            { prefix: "Money available: ", text: "৳[amount] — [enough / short by ৳amount]" },
          ],
        },
      ],
    },
  },
  {
    slug: "tourist-visa-cover-letter-2026",
    title: "Tourist Visa Cover Letter",
    category: "Travel",
    documentType: "cover-letter",
    purpose: "travel",
    versionLabel: "2026 Edition",
    order: 21,
    description:
      "A short, honest letter to the embassy explaining who is travelling, why, for how long, who pays, and why you will come back home: your job, studies, family and property in Bangladesh.",
    guidelines: [
      CHECK_OFFICIAL,
      "Every fact must match your documents exactly: dates, names, amounts, employer.",
      "Keep it to one page and sign it.",
      "Do not exaggerate. A clear, simple letter is stronger than a long one.",
    ],
    docx: {
      subtitle: "GLOBENTRA 2026 EDITION · TRAVEL & TOURISM",
      note: "A cover letter supports your application; it does not replace any required document. Replace every [bracketed placeholder].",
      sections: [
        {
          heading: "HEADER",
          lines: [
            "[Your full name] | [Address, city, Bangladesh] | [+880 1XXX-XXXXXX] | [Email]",
            "[Date]",
            "To: The Visa Officer, [Embassy / High Commission / Consulate of Country], [Dhaka]",
            "Subject: Application for a tourist visa — [Your name], passport no. [XXXXXXXX]",
          ],
        },
        {
          heading: "LETTER",
          lines: [
            "Dear Sir or Madam,",
            "I am applying for a tourist visa to visit [country] from [date] to [date] ([number] days) with [my wife / my family: names and passport numbers]. We plan to visit [cities]; our day-by-day itinerary is attached.",
            "I work as [job title] at [employer] in [city] since [year]. My employer has approved my leave for these dates (leave letter attached). [Or: I run my own business, [name], registered since [year]; trade licence attached.]",
            "The trip will be paid for by [me / sponsor's name and relationship]. Bank statements for the last [number] months are attached.",
            "We will return to Bangladesh on [date] (return ticket booking attached) to continue my work and my [children's studies / family responsibilities].",
            "Attached: [list each document].",
            "Thank you for considering my application.",
            "Yours faithfully,",
            "[Signature] — [Your full name]",
          ],
        },
      ],
    },
  },
  {
    slug: "employer-noc-leave-letter-2026",
    title: "Employer Leave Approval / No Objection Letter",
    category: "Travel",
    documentType: "letter",
    purpose: "travel",
    versionLabel: "2026 Edition",
    order: 22,
    description:
      "The letter your employer prints on its letterhead to confirm your job, salary and approved leave, and that you will return to work. Embassies often ask employed applicants for one.",
    guidelines: [
      "Your employer issues it on official letterhead, signed and stamped by HR or a manager.",
      "It must show your designation, joining date, salary and the exact leave dates.",
      "Give this template to your HR team; do not sign it yourself.",
    ],
    docx: {
      subtitle: "GLOBENTRA 2026 EDITION · TRAVEL & TOURISM",
      note: "For the employer to issue on its own letterhead. Replace every [bracketed placeholder].",
      sections: [
        {
          heading: "LETTER (ON COMPANY LETTERHEAD)",
          lines: [
            "[Date]",
            "To: The Visa Officer, [Embassy / High Commission of Country], [Dhaka]",
            "Subject: Leave approval and no objection — [Employee name], passport no. [XXXXXXXX]",
            "This is to certify that [employee name] has been working at [company name] as [designation] since [joining date]. [His/Her] monthly salary is ৳[amount].",
            "[He/She] has been granted leave from [date] to [date] to travel to [country] for [tourism / visiting family / medical treatment]. We have no objection to this travel, and [he/she] will resume duty on [date].",
            "For verification, please contact [name, designation] at [phone] or [official email].",
            "[Signature and company stamp]",
            "[Name] | [Designation] | [Company name and address]",
          ],
        },
      ],
    },
  },

  // ==================== OVERSEAS JOBS ====================
  {
    slug: "skilled-worker-cv-2026",
    title: "Skilled Worker CV (Construction, Driving, Hospitality, Care)",
    category: "CV & Resume",
    documentType: "cv",
    purpose: "job",
    versionLabel: "2026 Edition",
    order: 23,
    isFeatured: true,
    description:
      "A simple one-page CV for skilled and semi-skilled jobs abroad: trade, years of experience, certificates, licences and languages. No university degree needed.",
    guidelines: [
      "One page. Put your trade and years of experience at the very top.",
      "List training certificates (e.g., from a technical training centre) and driving licences with their numbers and dates.",
      "Write the tools, machines or vehicles you can use.",
      "Only list experience you can prove with a letter or certificate.",
    ],
    docx: {
      subtitle: "GLOBENTRA 2026 EDITION · OVERSEAS JOBS",
      note: "Keep it to one page. Replace every [bracketed placeholder] and remove lines that do not apply.",
      sections: [
        {
          heading: "PERSONAL DETAILS",
          lines: [
            { prefix: "Name (as in passport): ", text: "[Full name]" },
            { prefix: "Trade: ", text: "[e.g., Electrician / Mason / Heavy vehicle driver / Cook / Caregiver]" },
            { prefix: "Experience: ", text: "[number] years" },
            { prefix: "Phone (WhatsApp) / Email: ", text: "[+880 1XXX-XXXXXX] / [email]" },
            { prefix: "Passport number / expiry: ", text: "[XXXXXXXX] / [DD Month YYYY]" },
            { prefix: "Home district: ", text: "[e.g., Cumilla]" },
          ],
        },
        {
          heading: "WORK EXPERIENCE",
          lines: [
            { prefix: "[Job title] — [Company], [City, Country] ", text: "([Month YYYY] – [Month YYYY])" },
            "• [What you did every day, e.g., installed wiring in 10-storey residential buildings]",
            "• [Machines, tools or vehicles you used]",
            { prefix: "[Job title] — [Company], [City, Country] ", text: "([Month YYYY] – [Month YYYY])" },
            "• [Main duties]",
          ],
        },
        {
          heading: "TRAINING, CERTIFICATES AND LICENCES",
          lines: [
            "• [Certificate name] — [Training centre], [Year]",
            "• Driving licence: [Class / type], no. [XXXX], valid until [date]",
          ],
        },
        {
          heading: "EDUCATION",
          lines: ["• [SSC / HSC / Class 8 / diploma] — [School or institute], [Year]"],
        },
        {
          heading: "LANGUAGES AND OTHER SKILLS",
          lines: [
            "• Languages: Bangla (native), [English: basic / good], [Arabic / Malay / other: basic / good]",
            "• Other: [e.g., safety training, first aid, cooking for large groups]",
          ],
        },
      ],
    },
  },
  {
    slug: "job-offer-safety-checklist-2026",
    title: "Overseas Job Offer and Recruiter Safety Checklist",
    category: "Overseas Jobs",
    documentType: "checklist",
    purpose: "job",
    versionLabel: "2026 Edition",
    order: 24,
    isFeatured: true,
    description:
      "Check a job offer before you pay anyone or hand over your passport: who the employer is, what the contract says, whether the agency is licensed, and the warning signs of recruitment fraud.",
    guidelines: [
      "Check the recruiting agency's licence with the Bureau of Manpower, Employment and Training (BMET) or the Ministry of Expatriates' Welfare and Overseas Employment.",
      "Get the contract in writing, in a language you understand, before you pay or travel.",
      "Never pay into a personal account, and always ask for a receipt.",
      "If anything feels wrong, stop and ask for help before you pay.",
    ],
    docx: {
      subtitle: "GLOBENTRA 2026 EDITION · OVERSEAS JOBS",
      note: "A safety guide, not legal advice. Confirm agency licences and migration rules on official government websites.",
      sections: [
        {
          heading: "THE EMPLOYER AND THE JOB",
          lines: [
            "☐ I know the employer's full company name, address and website",
            "☐ The job title, workplace and city are written down",
            "☐ The monthly salary, working hours, overtime and days off are written down",
            "☐ Accommodation, food, transport and medical cover: who pays is written down",
          ],
        },
        {
          heading: "THE CONTRACT",
          lines: [
            "☐ I have a written contract (or offer) and I understand every line",
            "☐ The contract length, notice period and return ticket are stated",
            "☐ The visa type is a work visa for this job (not a visit or tourist visa)",
          ],
        },
        {
          heading: "THE AGENCY AND THE MONEY",
          lines: [
            "☐ The agency's licence number is checked on an official government source",
            "☐ Every fee is written down, and I get a receipt for each payment",
            "☐ No payment to a personal bank or mobile-money account",
            "☐ I keep my own passport; I give copies, not the original, unless an official process needs it",
          ],
        },
        {
          heading: "WARNING SIGNS: STOP AND ASK FOR HELP",
          lines: [
            "⚠ A job 'guaranteed' after payment, or a salary that sounds too good to be true",
            "⚠ Pressure to pay quickly or to keep it secret",
            "⚠ Travel on a tourist or visit visa 'to get the work permit later'",
            "⚠ No written contract, or a contract you are not allowed to read",
            "⚠ Contact only through social media, with no office or company details",
          ],
        },
      ],
    },
  },
  {
    slug: "work-experience-certificate-2026",
    title: "Work Experience Certificate (from Your Employer)",
    category: "Overseas Jobs",
    documentType: "letter",
    purpose: "job",
    versionLabel: "2026 Edition",
    order: 25,
    description:
      "The certificate a current or past employer issues to confirm your job title, dates and duties. Overseas employers and work-visa applications commonly ask for proof of experience.",
    guidelines: [
      "Your employer issues it on letterhead, signed and stamped; you do not write it yourself.",
      "Dates and job title must match your CV exactly.",
      "Ask for one certificate per employer you list on your CV.",
    ],
    docx: {
      subtitle: "GLOBENTRA 2026 EDITION · OVERSEAS JOBS",
      note: "For the employer to issue on its own letterhead. Replace every [bracketed placeholder].",
      sections: [
        {
          heading: "CERTIFICATE (ON COMPANY LETTERHEAD)",
          lines: [
            "[Date]",
            "TO WHOM IT MAY CONCERN",
            "This is to certify that [employee name], son/daughter of [father's name], holder of passport/NID no. [XXXX], worked at [company name], [address], as [job title] from [start date] to [end date / till date].",
            "[His/Her] main duties were:",
            "• [Duty 1]",
            "• [Duty 2]",
            "• [Duty 3]",
            "During this period [his/her] work and conduct were [satisfactory / good]. We wish [him/her] success.",
            "[Signature and company stamp]",
            "[Name] | [Designation] | [Phone] | [Official email]",
          ],
        },
      ],
    },
  },

  // ==================== ACADEMIC CAREERS ====================
  {
    slug: "academic-job-cover-letter-2026",
    title: "Academic Job Cover Letter (Lecturer, Postdoc, Faculty)",
    category: "Academic Careers",
    documentType: "cover-letter",
    purpose: "academic",
    versionLabel: "2026 Edition",
    order: 26,
    isFeatured: true,
    description:
      "A cover letter for lecturer, assistant professor, postdoc and research-fellow posts abroad: your research, your teaching, and why you fit this department.",
    guidelines: [
      "Name the exact post and reference number from the advertisement.",
      "Show you know the department: name its research groups and courses you could teach.",
      "Keep it to 1–2 pages; your CV holds the full lists.",
      "Follow the advert's instructions on documents, page limits and referees.",
    ],
    docx: {
      subtitle: "GLOBENTRA 2026 EDITION · ACADEMIC CAREERS",
      note: "Replace every [bracketed placeholder]. Tailor every paragraph to the department.",
      sections: [
        {
          heading: "HEADER",
          lines: [
            "[Your name], [Current title], [Department, University, City, Country] | [Email] | [ORCID / Google Scholar]",
            "[Date]",
            "[Chair of the Search Committee], [Department], [University]",
            "Re: [Post title], reference [XXXX]",
          ],
        },
        {
          heading: "LETTER",
          lines: [
            "Dear [Professor name / Members of the Search Committee],",
            "Opening: I am applying for the post of [title] in [department]. I am currently [position] at [institution], where I work on [research area in one line].",
            "Research: [2–3 sentences on your main results, best publications and where your research goes next, linked to the department's groups or centres.]",
            "Teaching: [Courses you have taught, class sizes, methods, and the courses you could teach or design here.]",
            "Fit and service: [Why this department and city; collaborations, supervision, outreach or administration you can contribute.]",
            "I enclose my CV, [research statement], [teaching statement] and the names of [number] referees. Thank you for considering my application.",
            "Yours sincerely,",
            "[Your full name]",
          ],
        },
      ],
    },
  },
  {
    slug: "teaching-statement-2026",
    title: "Teaching Statement (Teaching Philosophy)",
    category: "Academic Careers",
    documentType: "teaching-statement",
    purpose: "academic",
    versionLabel: "2026 Edition",
    order: 27,
    description:
      "A one-to-two page statement of how you teach, with real examples from your classes, how you know students are learning, and what you would teach in the new department.",
    guidelines: [
      "Use concrete examples from your own classes, not general statements.",
      "Show evidence: student feedback, results, materials you made.",
      "Mention how you support students from different backgrounds.",
      "Keep within the page limit in the advertisement (often 1–2 pages).",
    ],
    docx: {
      subtitle: "GLOBENTRA 2026 EDITION · ACADEMIC CAREERS",
      note: "Replace every [bracketed placeholder]. Write in the first person.",
      sections: [
        {
          heading: "MY APPROACH TO TEACHING",
          lines: ["[2–3 sentences: what you believe helps students learn, in your field.]"],
        },
        {
          heading: "IN MY CLASSROOM",
          lines: [
            "[Example 1: a course you taught, the method you used (e.g., problem-based learning, lab work, case studies) and what students achieved.]",
            "[Example 2: how you changed a course after feedback.]",
          ],
        },
        {
          heading: "HOW I KNOW STUDENTS ARE LEARNING",
          lines: ["[Assessment methods, feedback you collect, evidence such as evaluation scores or student projects.]"],
        },
        {
          heading: "SUPERVISION AND MENTORING",
          lines: ["[Undergraduate or postgraduate students you have supervised and their results.]"],
        },
        {
          heading: "WHAT I WOULD TEACH HERE",
          lines: ["[Existing courses in the department you could teach, and one new course you could propose.]"],
        },
      ],
    },
  },
  {
    slug: "research-visit-invitation-request-2026",
    title: "Research Visit or Conference: Invitation Letter Request",
    category: "Academic Careers",
    documentType: "letter",
    purpose: "academic",
    versionLabel: "2026 Edition",
    order: 28,
    description:
      "An email to a host professor or conference organiser asking for an official invitation letter for your research visit or talk, with the details a visa officer usually looks for.",
    guidelines: [
      "Give the host every detail they need to write the letter in one email.",
      "Ask for the letter on institutional letterhead, signed, with the host's contact details.",
      "Ask early: many embassies need the letter weeks before travel.",
      CHECK_OFFICIAL,
    ],
    docx: {
      subtitle: "GLOBENTRA 2026 EDITION · ACADEMIC CAREERS",
      note: "Replace every [bracketed placeholder].",
      sections: [
        {
          heading: "SUBJECT LINE",
          lines: ["Request for an invitation letter — [research visit / conference talk], [dates]"],
        },
        {
          heading: "EMAIL",
          lines: [
            "Dear Professor [name] / Dear [conference] organisers,",
            "Thank you for [inviting me to visit your group / accepting my paper \"[title]\"]. To apply for my visa from Bangladesh, I need an official invitation letter. Could it include:",
            "• my full name as in my passport: [name], passport no. [XXXXXXXX], and my position: [title, institution];",
            "• the purpose: [joint research on topic / presenting my paper at conference];",
            "• the exact dates: [date] to [date], and the place: [institution, city];",
            "• who pays for travel, stay and registration: [me / my university / your institution / a grant];",
            "• your contact details, on institutional letterhead and signed.",
            "I attach my CV and passport information page. Thank you very much for your help.",
            "Best regards,",
            "[Your name] | [Position, institution] | [Email] | [+880 1XXX-XXXXXX]",
          ],
        },
      ],
    },
  },

  // ==================== RELOCATION & FAMILY ====================
  {
    slug: "family-relocation-checklist-2026",
    title: "Family Relocation Document Checklist",
    category: "Relocation & Family",
    documentType: "checklist",
    purpose: "relocation",
    versionLabel: "2026 Edition",
    order: 29,
    isFeatured: true,
    description:
      "The personal, family, education, money and property papers families usually gather when moving abroad together, with notes on translations and attestations.",
    guidelines: [
      CHECK_OFFICIAL,
      "Start early: birth and marriage certificates, attestations and translations can take weeks.",
      "Keep originals, certified copies and scanned copies, in separate places.",
      "Check whether documents must be attested by the Ministry of Foreign Affairs and translated.",
    ],
    docx: {
      subtitle: "GLOBENTRA 2026 EDITION · RELOCATION & FAMILY",
      note: "A general checklist, not an official list or legal advice. " + CHECK_OFFICIAL,
      sections: [
        {
          heading: "FOR EVERY FAMILY MEMBER",
          lines: [
            "☐ Passport (valid well beyond the move date)",
            "☐ National ID (NID) or birth registration certificate",
            "☐ Photos in the size the embassy asks for",
            "☐ Police clearance certificate, if asked",
            "☐ Medical check or vaccination records, if asked",
          ],
        },
        {
          heading: "FAMILY RELATIONSHIP",
          lines: [
            "☐ Marriage certificate (nikah nama or registration), with English translation if needed",
            "☐ Children's birth certificates",
            "☐ Proof of relationship for any other dependant",
            "☐ Attestation by the Ministry of Foreign Affairs, if the destination asks for it",
          ],
        },
        {
          heading: "EDUCATION AND WORK",
          lines: [
            "☐ Certificates and transcripts (SSC, HSC, degree), attested if needed",
            "☐ Children's school records and transfer certificates",
            "☐ Job offer, contract, or admission letter of the main applicant",
            "☐ Experience certificates",
          ],
        },
        {
          heading: "MONEY",
          lines: [
            "☐ Bank statements and bank solvency certificate",
            "☐ Income tax returns or TIN certificate",
            "☐ Sponsorship letter, if someone else supports the move",
          ],
        },
        {
          heading: "BEFORE LEAVING BANGLADESH",
          lines: [
            "☐ Home: rent notice / property arrangements",
            "☐ Bank accounts and mobile banking you will keep open",
            "☐ Power of attorney for someone in Bangladesh, if needed",
            "☐ Scanned copies of everything, saved safely online",
          ],
        },
      ],
    },
  },
  {
    slug: "cost-of-living-budget-2026",
    title: "Monthly Cost-of-Living Budget Abroad",
    category: "Relocation & Family",
    documentType: "plan",
    purpose: "relocation",
    versionLabel: "2026 Edition",
    order: 30,
    description:
      "Plan a family's monthly costs in the new country, in local currency and in taka: rent, bills, food, transport, school, health and savings, plus the one-time costs of the move.",
    guidelines: [
      "Use current local prices from reliable sources, and write the date you checked them.",
      "Plan the first three months carefully: deposits and setting up a home cost more.",
      "Compare the total with the expected income after tax.",
    ],
    docx: {
      subtitle: "GLOBENTRA 2026 EDITION · RELOCATION & FAMILY",
      note: "All figures are yours to fill in. Write the exchange rate and the date you used.",
      sections: [
        {
          heading: "BASICS",
          lines: [
            { prefix: "City: ", text: "[City, country]" },
            { prefix: "Household: ", text: "[number] adults, [number] children (ages [X, Y])" },
            { prefix: "Exchange rate used: ", text: "1 [currency] = ৳[rate] (checked on [date])" },
          ],
        },
        {
          heading: "EVERY MONTH",
          lines: [
            "• Rent: [amount] [currency] (৳[amount])",
            "• Electricity, gas, water, internet, phone: [amount] [currency]",
            "• Groceries and household items: [amount] [currency]",
            "• Transport (public transport pass / car costs): [amount] [currency]",
            "• Childcare and school costs: [amount] [currency]",
            "• Health insurance and medicines: [amount] [currency]",
            "• Money sent home to family in Bangladesh: [amount] [currency]",
            "• Savings: [amount] [currency]",
          ],
        },
        {
          heading: "ONE-TIME MOVING COSTS",
          lines: [
            "• Visas and document fees (all family members): ৳[amount]",
            "• Flights: ৳[amount]",
            "• Rent deposit and first month's rent: [amount] [currency]",
            "• Furniture and household setup: [amount] [currency]",
            "• Money to live on until the first salary: [amount] [currency]",
          ],
        },
        {
          heading: "DOES IT ADD UP?",
          lines: [
            { prefix: "Monthly costs: ", text: "[amount] [currency]" },
            { prefix: "Expected monthly income after tax: ", text: "[amount] [currency]" },
            { prefix: "Left over each month: ", text: "[amount] [currency]" },
          ],
        },
      ],
    },
  },
  {
    slug: "financial-sponsorship-letter-2026",
    title: "Financial Sponsorship Letter (Family Sponsor)",
    category: "Relocation & Family",
    documentType: "letter",
    purpose: "relocation",
    versionLabel: "2026 Edition",
    order: 31,
    description:
      "A letter in which a parent, spouse or relative confirms they will pay for the applicant's studies, travel or stay abroad, with their relationship, income and the documents that prove it.",
    guidelines: [
      CHECK_OFFICIAL,
      "The sponsor writes and signs it; the amounts must match their bank statements.",
      "Attach proof of relationship (e.g., birth certificate) and proof of income.",
      "Some embassies want it notarised or on stamp paper: check before you apply.",
    ],
    docx: {
      subtitle: "GLOBENTRA 2026 EDITION · RELOCATION & FAMILY",
      note: "For the sponsor to sign. Replace every [bracketed placeholder].",
      sections: [
        {
          heading: "LETTER",
          lines: [
            "[Date]",
            "To: The Visa Officer, [Embassy / High Commission of Country], [Dhaka]",
            "Subject: Financial sponsorship for [applicant name], passport no. [XXXXXXXX]",
            "I, [sponsor's full name], NID no. [XXXX], of [address], am the [father / mother / spouse / brother] of [applicant name].",
            "I confirm that I will pay for [his/her] [tuition / travel / living costs / stay] in [country] from [date] to [date], estimated at ৳[amount] / [amount in foreign currency].",
            "I work as [occupation] at [employer / own business], with a monthly income of ৳[amount]. My bank statements and [salary certificate / trade licence / tax return] are attached.",
            "Attached: proof of relationship ([document]), bank statements ([months]), income proof ([document]).",
            "[Signature]",
            "[Sponsor's full name] | [Phone] | [Email]",
          ],
        },
      ],
    },
  },
  {
    slug: "moving-plan-timeline-2026",
    title: "Moving Abroad Plan: 6-Month Timeline",
    category: "Relocation & Family",
    documentType: "plan",
    purpose: "relocation",
    versionLabel: "2026 Edition",
    order: 32,
    description:
      "A month-by-month plan for the six months before and the first weeks after a move abroad, so the visa, documents, home, school and money are handled in the right order.",
    guidelines: [
      "Put the real deadlines from your visa or job offer at the top and plan backwards.",
      "Give each task a person and a date.",
      "Review the plan every two weeks.",
    ],
    docx: {
      subtitle: "GLOBENTRA 2026 EDITION · RELOCATION & FAMILY",
      note: "Replace every [bracketed placeholder]. Move tasks to fit your own deadlines.",
      sections: [
        {
          heading: "KEY DATES",
          lines: [
            { prefix: "Planned move date: ", text: "[DD Month YYYY]" },
            { prefix: "Visa application deadline / appointment: ", text: "[Date]" },
            { prefix: "Job / school start date: ", text: "[Date]" },
          ],
        },
        {
          heading: "6 TO 4 MONTHS BEFORE",
          lines: [
            "☐ Check the official visa requirements for every family member — [who] — [date]",
            "☐ Renew passports that expire soon — [who] — [date]",
            "☐ Order certificates, attestations and translations — [who] — [date]",
          ],
        },
        {
          heading: "3 TO 2 MONTHS BEFORE",
          lines: [
            "☐ Submit visa applications — [who] — [date]",
            "☐ Look for housing and schools in the new city — [who] — [date]",
            "☐ Plan money: budget, savings, how to transfer funds legally — [who] — [date]",
          ],
        },
        {
          heading: "LAST MONTH",
          lines: [
            "☐ Book flights once visas are issued — [who] — [date]",
            "☐ Notice to landlord; arrange belongings — [who] — [date]",
            "☐ Copies of all documents in hand luggage and online — [who] — [date]",
          ],
        },
        {
          heading: "FIRST WEEKS ABROAD",
          lines: [
            "☐ Register your address where required — [date]",
            "☐ Open a bank account; get a local SIM — [date]",
            "☐ School enrolment; health registration — [date]",
            "☐ Register with the Bangladesh embassy or high commission, if you wish — [date]",
          ],
        },
      ],
    },
  },
  {
    slug: "document-tracker-2026",
    title: "Document Tracker for Any Application",
    category: "General",
    documentType: "checklist",
    purpose: "general",
    versionLabel: "2026 Edition",
    order: 33,
    description:
      "One table for every document an application needs, whatever the service: who prepares it, whether it needs attestation or translation, and when it is ready.",
    guidelines: [
      "List each document the official checklist asks for, in the same order.",
      "Update the status as soon as anything changes.",
      "Share it with the family member or advisor helping you.",
    ],
    docx: {
      subtitle: "GLOBENTRA 2026 EDITION · ALL SERVICES",
      note: "Copy the line for each document you need. Replace every [bracketed placeholder].",
      sections: [
        {
          heading: "APPLICATION",
          lines: [
            { prefix: "For: ", text: "[Study / treatment / travel / job / academic post / family move]" },
            { prefix: "Country and office: ", text: "[Country] — [embassy, university, hospital or employer]" },
            { prefix: "Official checklist link and date checked: ", text: "[URL] — [date]" },
            { prefix: "Deadline: ", text: "[DD Month YYYY]" },
          ],
        },
        {
          heading: "DOCUMENTS",
          lines: [
            "1. [Document] — Who: [name] — Attestation/translation: [needed / not needed] — Status: [to do / in progress / ready] — Ready by: [date]",
            "2. [Document] — Who: [name] — Attestation/translation: [needed / not needed] — Status: [to do / in progress / ready] — Ready by: [date]",
            "3. [Document] — Who: [name] — Attestation/translation: [needed / not needed] — Status: [to do / in progress / ready] — Ready by: [date]",
          ],
        },
        {
          heading: "NOTES",
          lines: ["[Questions to ask, offices to visit, fees paid with receipt numbers]"],
        },
      ],
    },
  },
];
