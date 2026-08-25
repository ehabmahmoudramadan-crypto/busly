<div align="center">

# 🚌 باصلي | Busly

**Smart Transport Booking Platform for University Students**

منصة مواصلات ذكية لطلاب الجامعات: حجز تذاكر، تتبع محطات الباصات، اشتراكات، وداشبوردات كاملة للطلاب والمالكين والإدارة.

![Node.js](https://img.shields.io/badge/Node.js-20%2B-339933?logo=node.js&logoColor=white)
![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-better--sqlite3-003B57?logo=sqlite&logoColor=white)
![JWT](https://img.shields.io/badge/Auth-JWT%20%2B%20bcrypt-black?logo=jsonwebtokens&logoColor=white)
![License](https://img.shields.io/badge/License-ISC-blue)

</div>

---

## ✨ المميزات | Features

| | |
|---|---|
| 🎫 **حجز التذاكر** | محرك تذاكر فوري من اللاندنج بيج أو داشبورد الطالب |
| 📡 **تتبع مباشر** | محطات الباصات مع تحديث تلقائي كل 10 ثواني |
| 💳 **اشتراكات** | اشتراكات شهرية للطلاب مع تأكيد الحالة |
| 👥 **3 أدوار** | صلاحيات منفصلة بالكامل: طالب / مالك باص / أدمن |
| 🛡️ **أمان** | JWT في كوكي `httpOnly` + تشفير كلمات المرور بـ bcrypt |
| 📊 **لوحة أدمن شاملة** | كل الطلاب والحجوزات والمواعيد والرسائل — لحظياً |
| 📱 **واجهة موبايل** | عرض توضيحي لواجهات التطبيق (`app.html`) |

## 🚀 التشغيل | Quick Start

> محتاج **Node.js 20** أو أحدث.

```bash
git clone https://github.com/ehabmahmoudramadan-crypto/busly.git
cd busly
npm install
npm start
```

افتح المتصفح على: **http://localhost:3000**

## 🔑 الحسابات

- **لا توجد حسابات تجريبية** — كل طالب ينشئ حسابه بنفسه من `register.html` (رقم هاتف يبدأ بـ `01`، 11 رقم).
- **الأدمن (admin1 / admin2 / admin3):** كلمات المرور بتتولّد **عشوائياً أول مرة** وتُحفظ في ملف **`admin-credentials.txt`** محلياً (غير مرفوع على GitHub).
  - لتحديد كلمة مرور يدوياً:
    ```bash
    BUSLY_ADMIN_PASSWORD=كلمة-السر node server.js
    ```
  - لو فقدت الملف: امسح `busly.db` وشغّل السيرفر مرة أخرى — ستتولد كلمات مرور جديدة.
- **كل حساب جديد وكل حجز وكل رسالة بتظهر فوراً في لوحة الأدمن** (`admin.html`).

## 🔐 الصلاحيات

الأدمن ليه كل الصلاحيات (الطلاب المسجلين + كل الحجوزات + المواعيد + محطات الباصات + الرسائل). الطالب صلاحياته محدودة (حجز/إلغاء رحلاته + اشتراكه).

## 🗂️ هيكل المشروع | Project Structure

| الملف | الوصف |
|-------|-------|
| `server.js` | السيرفر (Express + SQLite) + كل الـ REST API |
| `index.html` | اللاندنج + محرك التذاكر + FAQ + تواصل معنا |
| `student.html` | داشبورد الطالب (حجز + رحلاتي + اشتراكات) |
| `owners.html` | محطات الباصات (متاحة للأدمن فقط — كل الباصات) |
| `admin.html` | لوحة الإدارة (كل الصلاحيات: مواعيد + تقارير + مالكين) |
| `login.html` / `register.html` | دخول وإنشاء حساب الطلاب |
| `app.html` | واجهات الموبايل (عرض توضيحي) |
| `js/api.js` | مساعد الـ API المشترك |
| `css/style.css` | كل التنسيقات |

## 🧰 التقنيات | Tech Stack

| الطبقة | التقنية |
|--------|---------|
| Backend | Node.js 20 · Express 5 |
| Database | SQLite (better-sqlite3) |
| Auth | JWT · bcrypt · httpOnly cookies |
| Frontend | Vanilla HTML5 · CSS3 · JavaScript |

## 🌐 الـ API

| Method | Endpoint | الوصف |
|--------|----------|-------|
| `POST` | `/api/auth/register` | إنشاء حساب طالب |
| `POST` | `/api/auth/login` | دخول طالب |
| `POST` | `/api/auth/admin-login` | دخول الأدمن |
| `GET` | `/api/auth/me` | بيانات المستخدم الحالي |
| `POST` | `/api/auth/logout` | خروج |
| `GET` / `PUT` | `/api/schedule` | المواعيد |
| `POST` | `/api/bookings` | إنشاء حجز |
| `GET` | `/api/my/bookings` | حجوزات الطالب |
| `DELETE` | `/api/my/bookings/:id` | إلغاء حجز |
| `POST` | `/api/subscriptions` | إنشاء اشتراك |
| `GET` | `/api/my/subscription` | اشتراك الطالب |
| `POST` | `/api/contact` | رسائل التواصل |
| `GET` | `/api/admin/dashboard` | لوحة الأدمن الكاملة |
| `GET` | `/api/admin/stations` | محطات كل الباصات (أدمن فقط) |

الجلسات بتتحفظ في كوكي محمي (`httpOnly`)، وكلمات المرور متشفرة بـ `bcrypt`، والبيانات في ملف `busly.db` (SQLite).

## 📌 ملاحظات للإطلاق الفعلي

- **الدفع**: الاشتراكات حالياً "تأكيد تجريبي" بدون بوابة دفع حقيقية — اربطها بـ Vodafone Cash / Fawry عند الإطلاق.
- **الإنتاج**: غيّر `JWT_SECRET` (متغير بيئة) واستخدم HTTPS.
- **المواعيد**: التغييرات من لوحة الأدمن بتظهر فوراً لكل الطلاب (تحديث كل 10 ثواني).

---

<div align="center">

صُنع بـ ❤️ لطلاب الجامعات المصرية

</div>
