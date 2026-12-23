// Public messages deliberately raised by Budget-Panda. Other service text can
// contain provider or database details and is never displayed verbatim.
const appMessages = new Set([
  "Check the family name, member name and password.",
  "Sign in to your family.",
  "Check trip participants, amounts and payment details.",
  "Keep the same sharing setting throughout a schedule.",
  "Too many account removals. Try again later.", "Account unavailable.", "Choose a current member as the new family head.",
  "Choose a successor or confirm closing the family.", "Account changed. Refresh and try again.",
  "A conversion requires the original record and snapshot when creating a series.",
  "An active future rule needs a valid inclusive end month on or after its start.",
  "Begin a new schedule with an active rule.",
  "Begin a schedule with a future rule.",
  "Check the expense fields and payer.",
  "Choose a member of this family, or Shared for a plan.",
  "Choose a valid organizer document and revision.",
  "Create or join a family first.",
  "Each month and scope can have only one rule.",
  "Edit one month or replace the schedule from one month forward.",
  "Expected an array of monthly rules.",
  "Expected an array of records.",
  "Import between 1 and 2000 records at a time.",
  "Invalid date, amount or participant.",
  "Invalid monthly rule.",
  "Invalid organizer cursor.",
  "Invalid recurring amount or day of month.",
  "Invalid recurring entry fields.",
  "Join a family before managing recurring entries.",
  "Member not found in this family.",
  "Members can manage only their own recurring expenses.",
  "More than one invitation matches. Enter the family name or its ID.",
  "No pending family invitation matches this account.",
  "Only the family master can add members.",
  "Only the family master can edit members.",
  "Only the master of this family can open its organizer.",
  "Original record has changed. Refresh before converting it.",
  "Original record is unavailable. Refresh and try again.",
  "Provide 1 to 1200 monthly rules within 2 MB.",
  "Provide a document within 256 KiB.",
  "Provide a series ID and its nonnegative revision.",
  "Sign in first.",
  "Sign in to this family to open your ledger.",
  "Sign in with your verified guest email.",
  "The conversion must keep the original member, kind and starting month.",
  "The member and kind must stay the same throughout a recurring entry.",
  "The organizer document must be a JSON object.",
  "The shares must add up to the expense.",
  "The start month cannot change.",
  "This expense belongs to another person.",
  "This invitation is no longer available.",
  "This organizer changed in another session. Reload the latest version before saving.",
  "This recurring entry has changed. Refresh and try again.",
  "This trip changed. Refresh it before saving.",
  "This trip has reached its storage limit.",
  "This trip is closed for entries.",
  "This trip is unavailable to this account.",
  "Unknown trip action.",
  "Verify your email before creating a family.",
  "Verify your email before joining a family.",
  "You already belong to a family."
]);
const messagesByCode = new Map(Object.entries({
  PT429: "Too many guest expense changes. Try again in ten minutes.",
  invalid_credentials: "Check your email and password.",
  email_not_confirmed: "Confirm your email before signing in.",
  weak_password: "Choose a stronger password that meets the project’s password policy.",
  same_password: "Choose a different password.",
  user_already_exists: "Check your confirmation email or sign in.",
  otp_expired: "The link has expired. Request another email link.",
  over_email_send_rate_limit: "Too many email requests. Wait before requesting another link.",
  over_request_rate_limit: "Too many requests. Try again later.",
  '23505': "An entry with these details already exists.",
  '23503': "A related record changed. Refresh and try again.",
  '23514': "One or more fields are outside the allowed range.",
  '23502': "Complete all required fields.",
  '42501': "Your account cannot perform this action.",
  '40001': "This record changed. Refresh before saving.",
  PGRST204: "Apply the latest database setup before saving shared expenses.",
  "42703": "Apply the latest database setup before saving shared expenses.",
  PGRST202: "Ask the deployment owner to apply the current database setup."
}));

export function serviceMessage(error) {
  if (appMessages.has(error?.message)) return error.message;
  if (typeof error?.message === "string" && /^Row [1-9]\d{0,3} (requires this family and a stable record ID\.|conflicts with an existing record ID\. No records were imported\.)$/.test(error?.message)) return error.message;
  if (messagesByCode.has(error?.code)) return messagesByCode.get(error.code);
  if (error?.status === 429) return "Too many requests. Try again later.";
  if (error?.status === 401) return "Sign in again to continue.";
  return "The service could not complete the request. Try again or contact the workspace owner.";
}


// SDKs can both resolve with an error and reject. Map both paths to reviewed
// UI copy. Keep caller-generated validation errors outside this boundary.
export async function serviceCall(request) {
  try {
    return await request();
  } catch (error) {
    throw Error(serviceMessage(error));
  }
}

export function hostedMessage(body, status) {
  return serviceMessage({
    message: typeof body?.error === "string" ? body.error : undefined,
    code: typeof body?.code === "string" ? body.code : undefined,
    status,
  });
}
