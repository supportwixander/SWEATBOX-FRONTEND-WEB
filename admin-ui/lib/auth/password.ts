/** The length every password endpoint on the API enforces. */
const MIN_LENGTH = 8;

/** What is wrong with a new password, or null when it can be sent. */
export function newPasswordProblem(password: string, confirmation: string): string | null {
  if (password.trim().length === 0) return "Please enter a new password.";
  if (password.length < MIN_LENGTH) return `The new password must be at least ${MIN_LENGTH} characters.`;
  if (password !== confirmation) return "The two passwords do not match.";
  return null;
}
