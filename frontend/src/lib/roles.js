// Who is on the GLOBENTRA team, and where their area starts. The server checks every request
// (backend/src/middleware/authMiddleware.js); these only decide what the website shows.
// "staff" = a team member who handles the service requests of some services only
// (user.staffServices), and opens nothing else in the admin area.
export const isTeam = (user) => user?.role === "admin" || user?.role === "staff";
export const isStaff = (user) => user?.role === "staff";
export const STAFF_HOME = "/admin/service-waitlist";
export const teamHome = (user) => (isStaff(user) ? STAFF_HOME : "/admin");
