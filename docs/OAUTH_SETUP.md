# دليل تفعيل Google & Facebook Login في Supabase لـ CougarX

## 1. إعداد روابط التوجيه في Supabase
ادخل على **Supabase Dashboard → Authentication → URL Configuration**:
- **Site URL:** `http://localhost:3000` (ولما نرفع على Vercel هنغيره لرابط الموقع)
- **Redirect URLs:** أضف:
  - `http://localhost:3000/auth/callback`
  - `https://YOUR-DOMAIN.vercel.app/auth/callback`

## 2. تفعيل Google OAuth
1. ادخل على [Google Cloud Console](https://console.cloud.google.com/apis/credentials).
2. اعمل **OAuth 2.0 Client ID** (نوع: Web application).
3. في **Authorized redirect URIs** أضف:
   `https://vcrtnitarxhrocacdsxx.supabase.co/auth/v1/callback`
4. انسخ **Client ID** و **Client Secret** وحطهم في **Supabase → Authentication → Providers → Google** واضغط Save.

## 3. تفعيل Facebook OAuth
1. ادخل على [Meta for Developers](https://developers.facebook.com/apps) واعمل App جديد (نوع: Consumer / Authenticate and request data from users with Facebook Login).
2. في **Facebook Login → Settings → Valid OAuth Redirect URIs** أضف:
   `https://vcrtnitarxhrocacdsxx.supabase.co/auth/v1/callback`
3. انسخ **App ID** و **App Secret** وحطهم في **Supabase → Authentication → Providers → Facebook** واضغط Save.
