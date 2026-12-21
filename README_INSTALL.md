# Install

1. Supabase SQL editor: run sql/001_assignments.sql
2. Copy into your repo:
   src/components/PrintSheet.jsx, src/components/print.css
   src/pages/RollCallPrint.jsx, FinancePrint.jsx, Assignments.jsx
3. If your Supabase client is not at src/lib/supabase.js (named export `supabase`), fix the import at the top of each page.
4. Add three routes and three menu links (for example /print/rollcall, /print/finance, /assignments).
5. Push to GitHub; Vercel/Cloudflare redeploys.
