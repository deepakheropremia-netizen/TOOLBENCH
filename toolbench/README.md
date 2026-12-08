# Toolbench

46 browser tools, Vercel functions and an admin dashboard at `/admin.html`.

## Deploy
1. Upload everything in this folder to the root of a private GitHub repository (`index.html` at the top level).
2. Vercel: Add New > Project > import it. Framework: Other. No build command.

## Backend
1. Supabase: run all of `supabase.sql` in the SQL Editor (safe to run again).
2. Vercel environment variables: `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `ADMIN_USER`,
   `ADMIN_PASSWORD` (12+ characters), `SESSION_SECRET` (32+ random characters).
3. Redeploy. `/api/health` should say `configured`.

## Ads
Vercel's Hobby plan is for non-commercial use only. Move to a paid plan before showing ads.

**Your own banner:** log in at `/admin.html`, choose "My own banner", add image, link and description, save.

**Google AdSense:**
1. Apply at AdSense with your own domain.
2. Delete `vercel.json` and rename `vercel.adsense.json` to `vercel.json`. Redeploy.
   This loosens the home page's security rules, which Google's ad code needs.
3. In the admin dashboard enter publisher ID and ad slot ID, choose "Google AdSense", save.
4. Check that `/ads.txt` matches the line shown in your AdSense account.
5. Set up the consent message in AdSense for visitors from Europe and the UK.

## Security
- Turn on two-step login for GitHub, Vercel and Supabase.
- Never put keys or passwords in the code.
