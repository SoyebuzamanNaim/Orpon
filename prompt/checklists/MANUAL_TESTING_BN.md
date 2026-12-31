# Orpon manual testing — বাংলা guide

এই guide synthetic demo-র জন্য। একই কাজ দুইবার গুনে না ফেলে প্রতিটি run-এর title-এ `QA-<সময়>` ব্যবহার করো। আসল খাবার, ব্যক্তিগত address, পরিচয়পত্র বা beneficiary details দেবে না।

## 1. চালু করা এবং environment check

Live Singapore deployment: **https://orpon-mocha.vercel.app**। এই URL-এ test করলে local server/Docker চালাতে হবে না। একই private hosted accounts ব্যবহার করবে। Deployed source, CI ও live checks-এর ফল [deployment evidence](../coordination/naim/vercel-singapore.md)-এ আছে।

### এখন যে sample records দিয়ে শুরু করতে পারো

- `/explore`: School books, winter jackets, desks, kitchen sets, desk fans এবং sealed food packs আছে। মোট ১৩টি নতুন donation-এর মধ্যে available public records দেখা যায়; private draft, pending batch review ও fully allocated offer আলাদা আছে।
- `/campaigns`: **A reading corner for every learner** ও **Warm layers for the season** active; **Reading room starter drive**-এ ১০টি বইয়ের confirmed contribution ও completed state আছে।
- Donor account-এ **Laptop stands for home study** draft এবং books-এর incoming claim দেখো। Admin/handler দিয়ে seasonal vegetables-এর pending food review দেখো। Sponsor/recipient accounts-এ offered, accepted ও fulfilled support আছে।
- Organization names: businessA → Green Basket Market; businessB → Renew Resource Centre; NGO → Community Bridge Foundation; sponsor → RouteWorks Support; community → Northside Neighbourhood Network। Account ID/password আগেরগুলোই।
- Reservation বা scheduled task-এর সময় শেষ হলে expiry হওয়া স্বাভাবিক। নতুন claim/approval দিয়ে fresh collection window নেবে; expired food বা reservation-এর সময় জোর করে বাড়াবে না।

Synthetic-data disclosure README-তে আছে; website-এ সাধারণ labels ব্যবহার করা হয়েছে। বিস্তারিত [sample-content evidence](../coordination/naim/hosted-sample-content.md)-এ আছে।

Repository root: `/home/naim/Codebase/Orpon`। Node version `.nvmrc` অনুযায়ী `22.23.1`, npm `12.2.2`। Dependencies আগে থেকে থাকলে আবার install দরকার নেই। নতুন checkout হলে `npm ci`।

বর্তমান `.env`-এর hosted Supabase-তে 31 December-এর অনুমোদিত upgrade-এ আগের pending 18 migration এবং নতুন campaign-area migration apply হয়েছে; সব 25 migration history-তে মিলেছে। Hosted data reset করা হয়নি। এই environment ব্যবহার করতে Docker লাগে না। Credentials অন্য কারও environment-এ copy কোরো না।

```sh
npm run dev
```

তারপর **http://localhost:3000** খোলো। যদি production preview ইতিমধ্যে ওই port-এ চলে, একই port-এ আরেকটি server চালাবে না। `.env`-এ `APP_URL` না থাকলে localhost:3000-ই default। অন্য port চাইলে app process-এ matching origin দাও:

```sh
APP_URL=http://localhost:3100 npm run start -- --port 3100
```

`localhost` আর `127.0.0.1` আলাদা origin; URL ইচ্ছামতো বদলালে form 403 হতে পারে। আগে guest অবস্থায় `/explore`, `/needs`, `/partners`, `/campaigns`, `/impact` খোলো। Loading শেষে real list অথবা honest empty state চাই। 503 এলে সেটাকে feature pass বলবে না। Terminal থেকে non-destructive service check:

```sh
PLAYWRIGHT_BASE_URL=http://localhost:3000 npx playwright test tests/e2e/connected-services.spec.ts --workers=1
```

সব 9 check পাস করা উচিত। এর মধ্যে public contracts, private 401 এবং origin protection আছে; এটি পুরো manual journey-র বিকল্প নয়।

### Local Docker ব্যবহার করতে চাইলে

Docker daemon-এ access থাকা প্রয়োজন। `docker info` permission denied দিলে নিজের terminal-এ authorized administrator দিয়ে Docker access ঠিক করো। Docker group শক্তিশালী machine access দেয়। Hosted environment-এর key local key হিসেবে ব্যবহার করবে না।

```sh
npm run db:start
npx supabase migration up
```

CLI-এর private local URL/publishable key দিয়ে ignored `.env.local` তৈরি করবে; `APP_URL=http://localhost:3000`, demo mode true, real prepared food false, fixture mode false। `.env` সংরক্ষণ করো। Normal app-এর local override-এ optional hosted AI/Cloudinary values blank রাখবে। Demo seed কেবল explicit local synthetic opt-in নিয়ে চালাবে; private account manifest `supabase/.temp/`-এ থাকে। **Persistent development DB-তে reset/test:db চালাবে না**—SQL tests-এর জন্য fresh disposable project লাগে।

## 2. Independent accounts এবং test data

এই workspace-এর hosted account guide: `supabase/.temp/hosted-demo-accounts.md`। এতে দশটি throwaway persona-র private login ও user IDs আছে। File ignored; commit, screenshot বা public video-তে password দেখাবে না।

| Browser/profile | Persona | কাজ |
|---|---|---|
| A | `donor` বা `businessA` | Listing, approval, pickup PIN |
| B | `receiver` বা `ngo` | Need, claim, independent receipt |
| C | `volunteer` | Availability ও pickup/delivery |
| D | `admin` | Verification, food review, reports, recall |
| প্রয়োজনমতো | `businessB` | Partner acceptance, দ্বিতীয় contribution |
| প্রয়োজনমতো | `sponsor`, `community`, `handler` | In-kind offer, assisted needs, synthetic qualified handling |

একই browser-এর দুই normal tab একই session share করে। Chrome-এর আলাদা profile অথবা Chrome + Firefox ব্যবহার করো। একই browser-এর একাধিক incognito window-ও সাধারণত একই incognito session share করে। আলাদা profile-ই সহজ। প্রতি profile-এ sign-in-এর পর `/portal/profile` থেকে পরিচয় যাচাই করো।

তোমার আলাদা অনুমতিতে `sponsor`, `community` ও `handler` যোগ হয়েছে। আগের সাতটির account ID/password অপরিবর্তিত মিলেছে। সব দশটির independent sign-in, expected role এবং logout যাচাই হয়েছে; handler-এর explicit synthetic review permission-ও যাচাই হয়েছে। নতুন signup/verification test করতে আরও fictional `.test` account বানাতে পারো। সাধারণ volunteer/admin role নির্বাচনই trained qualification নয়; seeded handler permission সম্পূর্ণ synthetic।

সব test-এ ভবিষ্যতের deadline/pickup window দেবে। আগের demo offer সময় পেরিয়ে গেলে আর claimable থাকা উচিত নয়। উদাহরণ item input:

- Title: `QA-<সময়> reusable books`; category Books; condition Good; quantity **6 UNIT**।
- Area: `Demo North`; approximate latitude `23.81`, longitude `90.41`।
- Pickup opens: এখন থেকে 5 মিনিট আগে; closes: এখন থেকে 2 ঘণ্টা পরে।
- Approved pickup point-এর name দিয়ে suggestion বেছে নাও, অথবা `/portal/pickup-points` থেকে reference copy করো। Suggestions-এর বাইরে থাকা valid reference-ও দেওয়া যায়। Point-এ Books allowed থাকতে হবে। Form-এর browse link নতুন tab খুলবে।

## 3. প্রথম সম্পূর্ণ flow: item → partial claim → independent receipt

1. **Donor A:** `/portal/donations/new` → ব্যক্তিগত item offer → উপরোক্ত 6-unit books form পূরণ → **Review donation** → সব দেখো → **Save donation**। DRAFT হওয়া উচিত। প্রয়োজনে photo upload করো। Publish action ও reason দাও। Public URL copy করো।
2. **Receiver B:** `/portal/needs/new` → Books, UNIT, target **3**, future deadline, Demo North → Save। Need detail-এ matches দেখো; reasons ও estimate labels যাচাই করো।
3. **Receiver B:** donation URL খোলো → quantity **3**, self-pickup → চাইলে compatible need link করো → **Request quantity**। State REQUESTED; এটি reservation নয়।
4. **Donor A:** `/portal/claims` থেকে request খোলো → APPROVE → quantity **2** → reason → submit। State RESERVED, approved 2 এবং server expiry চাই। Donation-এ available **4**, reserved **2** হওয়া উচিত।
5. Task detail/handover link খোলো। Schedule action লাগলে বর্তমান pickup window-র মধ্যে slot দাও। Scheduled start-এর আগে pickup চেষ্টা করলে deny হওয়া সঠিক।
6. **Donor A:** handover page-এ PICKUP PIN issue করো। **Receiver B:** একই task-এর PICKUP PIN redeem করবে এবং condition check করবে। Donor নিজের issued pickup PIN redeem করতে পারবে না। State PICKED_UP হওয়া উচিত।
7. **Donor A:** RECEIPT PIN issue করো। **Receiver B:** RECEIPT PIN redeem করবে। State CONFIRMED চাই। Same PIN আবার দিলে replay reject হবে।
8. Refresh করে donation delivered **2**, reserved **0**, available **4** দেখো। Linked need-এ confirmed **2**; confirmed receipt ও `/portal/analytics`-এ actual unit দেখো। আগে/পরে totals লিখে রাখবে—demo DB-তে আগে থেকেই records থাকতে পারে।

যেকোনো action-এর আগে server-এর available actions দেখো। Listing/claim/task reference আলাদা; একটি ID অন্য field-এ দেবে না।

## 4. SDG 17 flow: partnership এবং campaign

1. **businessA:** active organization বেছে `/partners` → organization name/type/**area/capability** দিয়ে search → businessB profile → Request partnership। Purpose ও দুই পক্ষের responsibilities লিখে পাঠাও।
2. **businessB:** আলাদা session-এর `/portal/partnerships` → incoming request ACCEPT ও reason। History-তে দুজনের actions এবং accepted state চাই। PAUSE/RESUME করলে bilateral consent পরীক্ষা করো।
3. **NGO:** active organization → `/portal/capacity`-তে Books, UNIT, অন্তত **4** এবং পুরো delivery window cover করা receiving slot দাও। তারপর `/portal/campaigns/new` → title/objective, future deadline, Books **4 UNIT** target → draft save → publish। অন্য organization invite/join করে কিনা দেখো।
4. Campaign-এ pledge দাও। **Confirmed** যেন pledge দিয়ে না বাড়ে। Compatible donation/claim/contribution link করে section 3-এর independent receipt সম্পূর্ণ করো। BusinessB-এর দ্বিতীয় donation দিয়েও পুনরাবৃত্তি করো।
5. Campaign pledged/reserved/confirmed আলাদা চাই। এক allocation দুই campaign-এ গুনবে না। Delivered লক্ষ্য পূরণ হওয়ার পরে organizer close করলে সঠিক completed/closed outcome চাই।
6. `/campaigns`-এ search/category এবং organizer-এর community area filter করো। Area হলো organizer profile-এর coarse area। Next page থেকে নতুন search দিলে প্রথম page-এ ফিরতে হবে।

## 5. Volunteer flow

Receiver request-এ volunteer method বেছে নাও। Donor approval ও pickup schedule দেওয়ার পরে volunteer `/portal/availability`-তে একই area/category/unit-এর পুরো slot cover করে capacity দেবে। `/portal/tasks` থেকে eligible task ACCEPT করবে। Conflicting একই সময়ের আরেক task accept করতে পারা উচিত নয়।

Donor PICKUP PIN issue করবে → volunteer redeem → volunteer MARK_DELIVERED ও checks → volunteer RECEIPT PIN issue → receiver redeem। Food হলে applicable trained handler permission-ও দরকার। Pickup-এর পরে failure দিয়ে stock আবার available হয়ে যাচ্ছে কিনা দেখো—এটি হওয়া চলবে না; custody/disposition লাগবে।

## 6. বাকি pages-এর acceptance checklist

| Requirement | Route / actor | কী করবে এবং expected result |
|---|---|---|
| M01–M02 | `/register`, `/login`, `/portal/profile`, `/portal/verification`, admin | Fictional `.test` account, profile update, role/org application, independent approve/reject with reason; unapproved action denied; logout removes private UI |
| M03/M14/M17 | Donation form, `/portal/moderation` | Packaged/produce-এর actual synthetic history/allergens/dates; donor eligibility application ও separate qualified batch review; incomplete/expired/unknown history reject; quarantine/recall blocks claims and pickup |
| M04/S14 | My donations, templates | Draft edit, photo upload/remove, save reusable fields, start fresh draft; quantity/dates/safety পুনরায় দিতে হয়; published edit/cancel server policy মানে |
| M05/S16 | Need Board + NGO/community | Partial fulfillment, close/cancel; assisted aggregate need-এ authority/consent, public beneficiary identity নেই |
| M08/S05 | Need/listing matches, allocation policy | Compatible unit/capacity/time, ranked explanation, transparent limits; reason দিলেও expiry/recall override হয় না |
| M09/S01 | Claim detail | Reject/withdraw/pre-pickup cancel, eligible release, timeout and alternatives; post-pickup stock release নয় |
| M11 | Explore/map/list/directories | Food/items/category/area/current availability; map failure-এ list usable; private home pin নেই; filters + next/first page |
| M12–M13 | Notifications/messages | Context participant conversation, independent reply/unread, report/block; unrelated account URL খুললে denied; critical recall read করলেও resolved নয় |
| M15–M16/S09/S13 | Workspace/analytics/receipts | Role-relevant records, original units, confirmed-only CSV scoped to own org/date/campaign, participant-only receipt; tax claim নেই |
| S02–S03 | Recurring commitments | Donation fresh occurrence and partnership mutual consent, pause/end/history; due schedule food auto-publish করে না |
| S04/S06/S07 | Availability/pickup points/handover | Slot overlap/capacity, proposed point admin review, hours/accessibility/category restrictions, QR expiry/wrong-user/replay + manual PIN |
| S08 | Business analytics | Dated produced/surplus/rescued/discarded with measured/declared basis; compatible units and weekly tables; waste entry verified impact বাড়ায় না |
| S10 | Sponsor dashboard | In-kind offer → recipient accept → sponsor reports → independent recipient confirms; no payment fields |
| S11 | Listing AI assist | Optional opt-in, editable description/category only; key/model absent বা provider failure-এ manual form কাজ করে; safety/allergens/dates তৈরি করে না |
| S12 | Public partner history | Aggregate confirmed/failed/on-time/cancelled history, new partner unfair low score পায় না; existing claim report দিয়ে dispute ও admin decision audit যাচাই |
| S15 | Organization team | Owner invites synthetic user ID → invitee independently accepts → staff restricted access → owner revoke; refresh/direct request-এ access নেই |
| M18 | PWA/offline | Supported browser-এ install, DevTools Offline + refresh-এ public fallback; claim/approval/handover submit blocked; reconnect-এ current state refresh |
| M19 | `/docs`, mobile/desktop | Setup/disclosures, no private credentials leaked, loading/error/empty states, keyboard labels/focus, 320/390/768/1440px; public HTTPS/video/submission পৃথক release checks |

## 7. Negative checks বাদ দেবে না

- Guest বা unrelated profile দিয়ে private claim/task/message/receipt URL খোলো: private data দেখা যাবে না।
- Available 4 হলে 5 request/approve চেষ্টা করো; conflicting approval হলে refresh করো। Rapid double click-এ duplicate state change হওয়া উচিত নয়।
- Cancelled/expired/recalled offer claim/pickup করা যাবে না; inventory cleanup না চললেও server time enforce করবে। Safety test-এর জন্য নতুন clearly labelled batch নাও।
- Camera denied/unsupported হলে PIN fallback থাকতে হবে। Wrong PIN/old PIN/replay reject; warning bypass করবে না।
- DevTools Network → Offline দিয়ে mutation চেষ্টা করো: local fake success বা পরে চালানোর queue থাকবে না। Online ফিরে server state দেখো।
- Keyboard-only Tab/Shift+Tab/Enter/Escape, mobile menu dismissal, form errors, long title/empty lists এবং browser back পরীক্ষা করো।

## 8. Issue report এবং যা release-এ বাকি

Issue হলে লিখবে: URL, role/profile, record ID, steps, expected, actual, browser/viewport, সময়, Network status/error request ID। Password, token, private cookie বা `.env` screenshot দেবে না। Refresh-এর আগে error note করো।

Exact-SHA Singapore HTTPS, hosted migrations, দশটি account-এর live browser login/role/logout, public APIs, photo processing/privacy এবং চারটি viewport-এর automated checks পাস করেছে। Passwords তোমার নির্দেশে private রাখা হয়েছে। এখন physical device/camera ও interactive manual journey, matching <=3-minute video এবং official eligibility/submission receipt বাকি। Interactive browser tool unavailable থাকায় automated Playwright ফলকে interactive manual review বলা হয়নি।
