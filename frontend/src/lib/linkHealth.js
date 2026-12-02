// Official-link health (Module 21): true when an admin should look at this link's last check.
export const isLinkProblem = (linkCheck) => Boolean(linkCheck) && linkCheck.status !== "ok";
