/**
 * Students sign in with an LRN and have no real email, so their account row
 * stores an LRN-derived placeholder. Hide it wherever contact details show.
 */
export const STUDENT_EMAIL_DOMAIN = "@students.attendease.local";

export const isPlaceholderStudentEmail = (email?: string | null): boolean =>
  !!email && email.toLowerCase().endsWith(STUDENT_EMAIL_DOMAIN);
