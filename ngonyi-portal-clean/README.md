# St. Peters Ngonyi School Portal

React + Vite school portal foundation with Supabase authentication and a connected finance module.

## Run on Windows
1. Install Node.js LTS.
2. Extract this ZIP.
3. Open the extracted folder in VS Code (or open Command Prompt in this folder).
4. Run `npm install`.
5. Copy `.env.example` to `.env`.
6. Fill in your Supabase project URL and public anon/publishable key.
7. Run `npm run dev` and open the local address shown.

## Environment variables
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY` — public anon/publishable key only
- `VITE_SCHOOL_ID` — current school UUID is already provided in `.env.example`

Never place a Supabase `service_role` key in frontend code or `.env`.

## Connected finance features
- Reads `student_financial_balances`
- Reads `financial_transactions`
- Records deposits through `record_student_deposit`
- Student withdrawal requests through `withdrawal_requests`
- Approval through `approve_withdrawal`
- Rejection through `reject_withdrawal`
- Payout completion through `complete_withdrawal`

All actions rely on the existing database RLS policies and SECURITY DEFINER RPC checks. Do not loosen database security to make the UI work.

## Important
The other modules are currently interface foundations and will be connected in later stages. Student accounts must be linked using `students.auth_user_id`; staff accounts must have the correct `school_memberships` role.
