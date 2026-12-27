# حموصة المقاتل — نسخة الموقع المجاني (Static Web Site)

تم تجهيز هذا المشروع ليعمل كموقع ويب ثابت (**Static Site**) متكامل داخل المتصفح على الجوال والتابلت وسطح المكتب، بدون أي خدمات مدفوعة أو خادم خلفي إجباري أو ملفات تثبيت تطبيق (APK / IPA / PWA).

## 1) التشغيل المحلي المباشر (Local)
```bash
npm install
npm run build:static
npm run preview
```
ثم افتح الرابط الظاهر في الطرفية داخل المتصفح (مثال: `http://localhost:4173`).

## 2) النشر المجاني على المتصفح

### الخيار أ: Netlify (الأسرع — سحب وإفلات)
1. شغّل `npm run build:static` ليُنشأ مجلد `dist`.
2. افتح [app.netlify.com/drop](https://app.netlify.com/drop) واسحب مجلد `dist` مباشرة.
- أو اربط مستودع GitHub مباشرة؛ ملف `netlify.toml` و`public/_redirects` جاهزان تلقائياً.

### الخيار ب: Cloudflare Pages (مجاني بالكامل)
- **Framework preset**: Vite
- **Build command**: `npm run build:static`
- **Build output directory**: `dist`

### الخيار ج: GitHub Pages (مجاني بالكامل)
1. ارفع المشروع إلى مستودع GitHub على فرع `main`.
2. من **Settings → Pages → Source** اختر **GitHub Actions**.
3. ملف `.github/workflows/deploy-pages.yml` سينشر الموقع تلقائياً عند كل تحديث.

## 3) الحسابات والتخزين والبدائل المجانية
- جميع بيانات المملكة والتقدم والإعدادات تُحفظ **تلقائياً في السحابة** عبر **Firebase Auth + Firestore** (الخطة المجانية Spark) لكل حساب بشكل منفصل ومؤمّن، مع نسخة محلية تلقائية في **`localStorage`**.
- يمكنك **تصدير / استيراد نسخة احتياطية JSON** من داخل نافذة الإعدادات لنقل حفظك بين الأجهزة مجاناً.
- **ملاحظة نشر**: عند النشر على نطاق مخصص جديد (مثل GitHub Pages أو Netlify أو Cloudflare Pages)، أضف النطاق الجديد في **Firebase Console → Authentication → Settings → Authorized domains** ليعمل تسجيل الدخول بحساب جوجل على الرابط الجديد.
- **نظام المحاولات (`HamoosaLives`)**: يعمل تلقائياً بوضع التخزين المحلي المجاني عند عدم وجود خادم، مع زر **«استعادة +4 محاولات مجاناً (محلياً)»** داخل نافذة المحاولات حتى لا يتوقف اللعب أبداً.
- **فحص الإصدار**: يقرأ `./version.json` تلقائياً بدون حاجة لخادم خلفي.
