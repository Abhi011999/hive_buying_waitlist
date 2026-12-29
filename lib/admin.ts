export const ADMIN_EMAILS = [
  "namanworks7@gmail.com",
  "abhi.dubey011999@gmail.com",
  "abh.idubey011999@gmail.com",
];
export function isAdminEmail(email?: string | null) {
  return !!email && ADMIN_EMAILS.includes(email.toLowerCase());
}
