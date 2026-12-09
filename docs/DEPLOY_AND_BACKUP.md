# دليل نشر CougarX على Vercel وإدارة النسخ الاحتياطي (Backup)

## 1. النشر على Vercel (في دقيقتين ومجاناً)
1. ادخل على [vercel.com](https://vercel.com) وسجّل دخول بحساب **GitHub** بتاعك.
2. اضغط **Add New → Project** واختار الـ Repo: `SaadElsayed93/cougarx`.
3. في قسم **Environment Variables** أضف المتغيرات دي:
   - `NEXT_PUBLIC_SUPABASE_URL` = `https://vcrtnitarxhrocacdsxx.supabase.co`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = `sb_publishable_61yzOTtZZUgQ6kf_sqrUxg_Beu3qUxF`
4. اضغط **Deploy** — في أقل من دقيقة هيطلعلك لينك الموقع اللايف (مثلاً `https://cougarx.vercel.app`).
5. **تحديث تلقائي:** بعد كده أي Commit نعمله على GitHub هينزل تلقائياً على الموقع اللايف بدون أي تدخل منك!

---

## 2. تحديث روابط Supabase بعد النشر (خطوة مهمة جداً)
بعد ما تاخد رابط موقعك اللايف من Vercel:
1. ادخل على **Supabase Dashboard → Authentication → URL Configuration**.
2. غيّر **Site URL** لرابط موقعك على Vercel (مثلاً `https://cougarx.vercel.app`).
3. في **Redirect URLs** أضف:
   - `https://cougarx.vercel.app/auth/callback`
   - `https://cougarx.vercel.app/**`
4. اضغط **Save**.
*(ولو فعّلت Google / Facebook OAuth، راجع [docs/OAUTH_SETUP.md](./OAUTH_SETUP.md) للتأكد من إضافة الرابط).*

---

## 3. طرق النسخ الاحتياطي (Backup)
بياناتك محمية بـ 3 مستويات:
1. **تصدير سريع من داخل الموقع (يومياً/أسبوعياً):**
   - من أي مساحة أو جروب، اضغط زرار **JSON** أو **Excel** لتحميل نسخة كاملة فورية من كل أكونتاتك وحقولها.
2. **نسخ احتياطي كامل لقاعدة البيانات من Supabase:**
   - ادخل على **Supabase Dashboard → Project Settings → Database → Backups** (أو استخدم `pg_dump` من الـ Connection String لتنزيل نسخة SQL كاملة على جهازك في أي وقت).
3. **حماية ضد الحذف بالخطأ:**
   - أي حذف أكونت بيدخل **سلة المحذوفات (Trash)** الأول وتقدر تسترجعه بضغطة زر.
