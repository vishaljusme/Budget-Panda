# Set up online family logins

For a household stored on this device, choose **Use this browser** on the welcome screen. Local profiles are names for tracking spending and do not need accounts or provisioning.

## Private hosted app

Enter your family and profile names on the sign-in page. Each profile has a separate login. Use the password already set for that profile. If the original master has never set a password, use the privately supplied setup password once. The master can issue a new temporary password to an existing member in Family. Newly created families select their own strong master password.

## Vercel and Supabase

A synced Vercel installation uses Supabase Auth, with a distinct real email and password per person. The master verifies their email, creates a household and invites each member using their own name and email. Each person signs up, verifies that email, signs in and selects **Join a family**. See README.md for database setup, email delivery and redirect URLs.

### Optional one-time administrator provisioning

1. Run `public/setup.sql` in your own Supabase SQL Editor. The master signs up and confirms their real email. They can stop at the family creation screen.
2. Run `provision/verified-family.sql` in the same SQL Editor. Only the project's service role can invoke the resulting provisioning function.
3. On your own computer put these settings in a local `.env.provision` file. Choose the master account email from step 1 and the other two members' own email addresses.

```dotenv
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SECRET_KEY=your-server-side-secret
HEARTH_MASTER_EMAIL=master@example.com
HEARTH_MEMBER_ONE_EMAIL=first@example.com
HEARTH_MEMBER_TWO_EMAIL=second@example.com
HEARTH_FAMILY_NAME="Your household"
HEARTH_MEMBER_ONE_NAME="First member"
HEARTH_MEMBER_TWO_NAME="Second member"
```

4. With Node 22 or newer, run `node --env-file=.env.provision provision/family.mjs` from the project root. The command creates or reuses the confirmed master's family and reserves invitations for the other two profiles in one transaction. It preserves existing credentials and rejects conflicting assignments.
5. Share the app URL with the two members. Each verifies their designated email and chooses **Join a family**. The helper does not send email or create shared passwords.
6. Remove the local secret file. After one-time setup, the SQL Editor command `drop function public.hearth_provision_profiles(text,text,text,text,text,text);` removes the optional administrative function without removing family records.

Keep the secret key off the frontend, out of version control, and out of any VITE_* variables. Only your public/publishable key belongs in the browser configuration.
