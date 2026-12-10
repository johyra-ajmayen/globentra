// The pretend "university application portals" behind the fictional demo listings (backend:
// src/utils/demoSeed.js links each listing to /demo-apply/<key>). They let the owner show the
// whole journey in a presentation: Apply -> fill in the form -> back on GLOBENTRA "Did you
// apply?" -> My Applications. All universities are fictional; nothing typed here is sent anywhere.
export const DEMO_PORTALS = {
  rheinwald: {
    university: "Rheinwald University of Applied Sciences",
    scheme: "Rheinwald Excellence Scholarship",
    code: "RHW", colour: "#0f4c81", country: "Germany", intake: "Winter semester 2027/28",
    programmes: ["MSc Computer Science", "MSc Data Science", "MSc Electrical Engineering"],
    documents: ["CV (Europass format)", "Statement of purpose", "Bachelor's transcript and certificate", "IELTS certificate", "Two academic reference letters"],
  },
  northbridge: {
    university: "Northbridge University",
    scheme: "Northbridge Global Leaders Scholarship",
    code: "NBU", colour: "#6b1d3a", country: "United Kingdom", intake: "September 2027",
    programmes: ["MSc Public Health", "MBA Business Administration", "MA Development Studies"],
    documents: ["CV", "Personal statement", "Transcripts", "IELTS certificate", "One reference letter"],
  },
  eastmoor: {
    university: "University of Eastmoor",
    scheme: "Eastmoor Graduate Entrance Award",
    code: "UEM", colour: "#9b1c1c", country: "Canada", intake: "Fall 2027",
    programmes: ["MASc Civil Engineering", "MSc Environmental Science", "PhD Computer Science"],
    documents: ["CV", "Research statement", "Transcripts", "IELTS certificate", "Three reference letters", "Writing sample"],
  },
  kitamura: {
    university: "Kitamura Institute of Technology",
    scheme: "Kitamura International Research Fellowship",
    code: "KIT", colour: "#1f2937", country: "Japan", intake: "October 2027",
    programmes: ["PhD Robotics", "PhD Materials Science", "PhD Mechanical Engineering"],
    documents: ["CV", "Research proposal", "Master's transcript", "Letter of acceptance from a supervisor", "Passport copy"],
  },
  scmu: {
    university: "Southern Cross Metropolitan University",
    scheme: "SCMU Bangladesh Merit Scholarship",
    code: "SCM", colour: "#0e7490", country: "Australia", intake: "Semester 1, 2028",
    programmes: ["Bachelor of Information Technology", "Master of Professional Accounting", "Bachelor of Nursing"],
    documents: ["Passport", "Academic transcripts", "IELTS certificate", "Statement of purpose"],
  },
  selatan: {
    university: "Selatan University Malaysia",
    scheme: "Bachelor of Engineering (Hons): International Intake",
    code: "SUM", colour: "#166534", country: "Malaysia", intake: "September 2027",
    programmes: ["BEng Mechanical Engineering", "BEng Electrical Engineering", "BEng Chemical Engineering"],
    documents: ["Passport", "SSC and HSC certificates and transcripts", "IELTS certificate", "Passport photos"],
  },
};

// A reference number like "RHW-2027-48213", as a real portal would show.
export function demoReference(code, random = Math.random) {
  return `${code}-${new Date().getFullYear() + 1}-${String(Math.floor(random() * 90000) + 10000)}`;
}
