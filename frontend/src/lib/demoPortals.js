// The pretend "university application portals" behind the fictional demo listings (backend:
// src/utils/demoSeed.js links each listing to /apply/<key>). They let the owner show the
// whole journey in a presentation: Apply -> fill in the form -> "Applied" in My Applications.
// All universities are fictional; the form's details and files are never sent anywhere.
export const DEMO_PORTALS = {
  rheinwald: {
    university: "Rheinwald University of Applied Sciences",
    scheme: "Rheinwald Excellence Scholarship",
    code: "RHW", colour: "#0f4c81", country: "Germany", intake: "Winter semester 2027/28",
    programmes: [
      "MSc Computer Science", "MSc Data Science", "MSc Artificial Intelligence", "MSc Cyber Security",
      "MSc Electrical Engineering", "MSc Mechatronics", "MSc Renewable Energy Systems", "MSc Automotive Engineering",
      "MSc Business Informatics", "MSc International Business",
    ],
    documents: ["CV (Europass format)", "Statement of purpose", "Bachelor's transcript and certificate", "IELTS certificate", "Two academic reference letters"],
  },
  northbridge: {
    university: "Northbridge University",
    scheme: "Northbridge Global Leaders Scholarship",
    code: "NBU", colour: "#6b1d3a", country: "United Kingdom", intake: "September 2027",
    programmes: [
      "MSc Public Health", "MSc Global Health Policy", "MBA Business Administration", "MSc Finance and Investment",
      "MSc Marketing", "MA Development Studies", "MA International Relations", "LLM International Law",
      "MSc Education Leadership", "MSc Environmental Management",
    ],
    documents: ["CV", "Personal statement", "Transcripts", "IELTS certificate", "One reference letter"],
  },
  eastmoor: {
    university: "University of Eastmoor",
    scheme: "Eastmoor Graduate Entrance Award",
    code: "UEM", colour: "#9b1c1c", country: "Canada", intake: "Fall 2027",
    programmes: [
      "MASc Civil Engineering", "MASc Mechanical Engineering", "MSc Environmental Science", "MSc Computer Science",
      "MSc Statistics", "MSc Biology", "MA Economics", "PhD Computer Science", "PhD Civil Engineering", "PhD Chemistry",
    ],
    documents: ["CV", "Research statement", "Transcripts", "IELTS certificate", "Three reference letters", "Writing sample"],
  },
  kitamura: {
    university: "Kitamura Institute of Technology",
    scheme: "Kitamura International Research Fellowship",
    code: "KIT", colour: "#1f2937", country: "Japan", intake: "October 2027",
    programmes: [
      "PhD Robotics", "PhD Materials Science", "PhD Mechanical Engineering", "PhD Electrical and Electronic Engineering",
      "PhD Information Science", "PhD Applied Physics", "PhD Chemical Engineering", "PhD Biotechnology",
    ],
    documents: ["CV", "Research proposal", "Master's transcript", "Letter of acceptance from a supervisor", "Passport copy"],
  },
  scmu: {
    university: "Southern Cross Metropolitan University",
    scheme: "SCMU Bangladesh Merit Scholarship",
    code: "SCM", colour: "#0e7490", country: "Australia", intake: "Semester 1, 2028",
    programmes: [
      "Bachelor of Information Technology", "Bachelor of Computer Science", "Bachelor of Nursing", "Bachelor of Business (Accounting)",
      "Master of Professional Accounting", "Master of Information Technology", "Master of Data Science", "Master of Engineering (Civil)",
      "Master of Public Health", "Master of Project Management",
    ],
    documents: ["Passport", "Academic transcripts", "IELTS certificate", "Statement of purpose"],
  },
  selatan: {
    university: "Selatan University Malaysia",
    scheme: "Bachelor of Engineering (Hons): International Intake",
    code: "SUM", colour: "#166534", country: "Malaysia", intake: "September 2027",
    programmes: [
      "BEng Mechanical Engineering", "BEng Electrical Engineering", "BEng Chemical Engineering", "BEng Civil Engineering",
      "BEng Computer Engineering", "BEng Biomedical Engineering", "BEng Petroleum Engineering", "BEng Mechatronics",
    ],
    documents: ["Passport", "SSC and HSC certificates and transcripts", "IELTS certificate", "Passport photos"],
  },
};

// Nationality and country of residence choices (Bangladesh first: most GLOBENTRA students).
export const COUNTRIES = [
  "Bangladesh", "Afghanistan", "Algeria", "Bhutan", "Brazil", "Cambodia", "Cameroon", "China", "Egypt", "Ethiopia",
  "Ghana", "India", "Indonesia", "Iran", "Iraq", "Jordan", "Kazakhstan", "Kenya", "Lebanon", "Malaysia", "Maldives",
  "Mexico", "Morocco", "Myanmar", "Nepal", "Nigeria", "Oman", "Pakistan", "Philippines", "Qatar", "Saudi Arabia",
  "South Africa", "Sri Lanka", "Sudan", "Syria", "Tanzania", "Thailand", "Tunisia", "Turkey", "Uganda",
  "United Arab Emirates", "Uzbekistan", "Vietnam", "Yemen", "Other",
];

// The subject of the applicant's previous degree.
export const SUBJECTS = [
  "Accounting", "Agriculture", "Applied Physics", "Architecture", "Biochemistry", "Biology", "Biomedical Engineering",
  "Biotechnology", "Business Administration", "Chemical Engineering", "Chemistry", "Civil Engineering",
  "Computer Science and Engineering", "Economics", "Education", "Electrical and Electronic Engineering",
  "English Literature", "Environmental Science", "Finance", "Geography", "Industrial and Production Engineering",
  "Information Technology", "Law", "Marketing", "Mathematics", "Mechanical Engineering", "Medicine (MBBS)",
  "Microbiology", "Naval Architecture", "Nursing", "Petroleum Engineering", "Pharmacy", "Physics",
  "Political Science", "Psychology", "Public Health", "Sociology", "Statistics", "Textile Engineering", "Other",
];

// A reference number like "RHW-2027-48213", as a real portal would show.
export function demoReference(code, random = Math.random) {
  return `${code}-${new Date().getFullYear() + 1}-${String(Math.floor(random() * 90000) + 10000)}`;
}

// The Apply link of a listing. A demo-portal link also carries the listing's id, so the portal
// can mark it as applied in My Applications; every other link is left exactly as it is.
// The portal's address: /apply/<key> (/demo-apply/<key> before), for these portals only.
const PORTAL_LINK = new RegExp(`/(demo-)?apply/(${Object.keys(DEMO_PORTALS).join("|")})$`);

export function applyHref(opportunity) {
  const link = opportunity.officialLink || "";
  if (!PORTAL_LINK.test(link)) return link;
  return `${link}?opportunity=${encodeURIComponent(opportunity._id)}`;
}
