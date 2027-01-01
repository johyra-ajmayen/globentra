# GLOBENTRA presentation guide

How to demonstrate GLOBENTRA honestly: what to prepare, which accounts to use, the exact
click-through for the customer and the admin, and how to clean up afterwards.

The demo data reads like real data: there are no "demo" or "sample" labels on screen. The people
are made up. Their emails are aliases of the GLOBENTRA Gmail (`globentra.team+name@gmail.com`),
so every email the site sends them arrives in that one inbox and none reaches a stranger; the universities and scholarships are made up too. A hidden flag lets `--remove`
find and delete exactly these records. No real patient, job or visa facts are used.

## 1. Before the day

**You need**
- The backend and frontend running, or the live site (Vercel + Render + MongoDB Atlas).
- Your own admin account (email and password).
- In `backend/.env` (names only; never share the values):
  - `MONGODB_URI`: the database the demo goes into.
  - `DEMO_PASSWORD`: the password of every demo account (at least 12 characters).
  - `DEMO_SITE_URL`: only when your `CLIENT_URL` is `localhost`, so the demo "Apply" links point
    at the live site (e.g. `https://globentra.vercel.app`).

**Add the demo** (from the `backend` folder). `SEED_INBOX` is the Gmail the accounts are aliases of;
`DEMO_SITE_URL` is the live website the university portals live on. Use the same `SEED_INBOX` for
`--remove` later. On Windows PowerShell, set them first:
`$env:SEED_INBOX="globentra.team@gmail.com"; $env:DEMO_SITE_URL="https://globentra.vercel.app"`.

```bash
npm run demo:live                      # shows what is there now
npm run demo:live -- --add             # demo students + fictional listings (hidden) + demo customers with enquiries + the staff team
npm run demo:live -- --add-enquiries   # only the demo customers, if the students are there already
npm run demo:live -- --add-staff       # only the staff team (one person for every service), if the rest is there already
npm run demo:live -- --add-students    # only the 4 students, using the listings already there (not changed)
npm run demo:live -- --publish         # just before presenting: show the fictional listings
npm run demo:live -- --pin             # keep the 6 listings at the top of Explore (--unpin: normal order)
```

The made-up listings are public while published (and search engines may pick them up), and they
no longer say they are made up. Publish them just before presenting and run `--unpublish` right
after, so no real student mistakes them for real scholarships.

**Add the service packages** (once; they stay on the site as normal offers, and you can change
every price in Admin → Pricing):

```bash
npm run packages              # shows what is there now
npm run packages -- --add     # the starting packages, for study abroad and the five services (skips any already there)
```

The demo enquiries get the next free references (for example `MED-1001` to `REL-1005`); the
command prints them.

## 2. The demo accounts

All use the password in your `DEMO_PASSWORD`.

**Study abroad (students)**

| Account | Shows |
|---|---|
| `globentra.team+nusrat.jahan@gmail.com` | An offer (with after-offer checklists), an interview and a submitted application |
| `globentra.team+tanvir.ahmed@gmail.com` | Applications being prepared and planned, saved listings |
| `globentra.team+rakib.hasan@gmail.com` | A new student, in Bangla: track, Apply on the demo portal, "Did you apply?" |
| `globentra.team+farhana.islam@gmail.com` | An alumna with an earlier offer |

**The other five services (customers)**: one enquiry each, at a different stage.

| Account | From | Service and stage | What to show |
|---|---|---|---|
| `globentra.team+shirin.akter@gmail.com` | Dhaka | **Medical**: knee replacement for her father; **waiting for her reply** (the team asked for an X-ray summary) | The customer replies; the case goes back to "Under review" |
| `globentra.team+mahmudul.karim@gmail.com` | Chattogram | **Travel**: family holiday to Malaysia; **waiting for his decision** on a ৳6,000 sample estimate | The customer accepts; the case becomes "In progress" |
| `globentra.team+jamal.uddin@gmail.com` | Cumilla | **Jobs**: an agent asks ৳3 lakh for a Dubai job; **new**, in Bangla, no reply yet | The admin sends the first reply (the "reply within 2 days" target) |
| `globentra.team+sabrina.rahman@gmail.com` | Rajshahi | **Academic**: postdoc in Germany; quote **accepted**, **in progress** | The full history: messages, a fixed quote, acceptance |
| `globentra.team+kamrul.hossain@gmail.com` | Sylhet | **Relocation**: wife and daughter joining him in Canada; **completed** with a document checklist | A finished case, with an honest "guidance, not legal advice" note |

**Staff (the team)**: one person for every service except study (study is handled by the admins).

| Account | Handles |
|---|---|
| `globentra.team+mehnaz.chowdhury@gmail.com` (Mehnaz Chowdhury) | **Medical** and **Travel** |
| `globentra.team+sabbir.rahman@gmail.com` (Sabbir Rahman) | **Jobs** |
| `globentra.team+farzana.haque@gmail.com` (Farzana Haque) | **Academic** |
| `globentra.team+arif.hasan@gmail.com` (Arif Hasan) | **Relocation** |

They sign in with their email and password, and see only the Work board and Service requests of
their own services. Everything a staff member writes to a
customer waits for an admin's check (section 6b).

**Admin**: your own admin account. There is no demo admin, on purpose: a demo admin with a known
password would be a way into the real site.

## 3. What the site does on its own (say this once, early)

When anyone asks for help, the site moves the request forward without waiting for a person:

1. **At once**: a reference (e.g. `TRV-1006`), a confirmation email, and an **automatic message**
   on the enquiry saying by which date a person will reply (2 working days, Bangladesh time). It is
   labelled "automatic" and does not count as the team's reply.
2. **The journey**: every enquiry shows six steps (request received → first reply → options and
   costs → you decide → we work on it → finished), with the date of each done step and the
   **target date** of the next ones, counted in working days.
3. **Get ready**: the service's checklist (passports, reports, CV…) on the enquiry. The customer
   ticks what they have; the team sees the same ticks on the case.
4. **Reminders** (the scheduled jobs): when the team has asked something or sent a price and the
   customer has not answered for 3 working days, the customer gets one reminder (bell + email).
   When an enquiry passes the 2-working-day target without a reply, the admins and the staff of
   that service get one alert.
5. **Ready replies** for the team: on a case, "Ready replies" fills in a well-written message for
   that service in the customer's language (English or Bangla), which the team reads and sends.
6. **Packages**: a customer who wants a price now chooses a package on the service page. It
   arrives on the enquiry as a **fixed-price quote**: accept → pay (SSLCommerz test store) → the team works.
7. **Apply and pay** (Pricing → a package → "Apply and pay", also "Get help from our team to apply"
   on an opportunity's page): the customer fills in their details, studies and goal, uploads
   documents and accepts the Terms and Refund Policy. The site makes the request with a tracking
   number (for example `STU-1001` for study abroad) and an order at the package's price, then opens
   the SSLCommerz payment. A second open request for the same service is refused, so nobody pays
   twice. The customer follows the stages on My enquiries (Submitted → Payment pending → Paid →
   Under review / Documents required → Processing → Completed), can print an **invoice** before
   paying, uploads missing documents there, and downloads the **finished documents** the team
   sends (a message with a file, ticked "finished document"; a staff member's goes through the
   admin check first). The team sees the application on the case, a "Verified by SSLCommerz" mark
   with the validation ID once paid, and can press **Check with SSLCommerz** in Payments & refunds
   for an order that stays unpaid.

What is NOT automatic, on purpose: replies about a person's case, estimates for custom help, and
status changes are written by a person. The site never pretends a person answered.

## 4. Every service, end to end (about 1 to 2 minutes each)

Use a second browser window (or a private window) for the admin, so you can show both sides of the
same record.

| Service | Customer side | Team side | Ends with |
|---|---|---|---|
| **Study** | Sign in as Rakib (Bangla). Explore → a listing → **Track** → **Apply** on the portal → "Did you apply?" → Yes. Show the checklist and deadline on My applications. Then Nusrat: offer stage with after-offer checklist. | Admin → Opportunities: the listing; Dashboard numbers. | Nusrat's offer, with next steps |
| **Medical** | As a visitor on Medical, choose the **Treatment trip planning** package (৳4,500), then send the form. Show the reference, then sign in as Shirin: her X-ray request waits for her reply; reply with a PDF. | Open her case: journey, checklist ticks, the PDF (private link). **Ready replies → Ask for medical reports** (or answer). Send an estimate of hospital options. | Shirin accepts, pays (SSLCommerz test store), status "In progress" |
| **Travel** | Sign in as Mahmudul: his journey is at "You decide". Accept the ৳6,000 estimate → **Pay** → Paid. | His acceptance appears on the case; the history shows who did what. | "In progress", then set **Completed** with a next step |
| **Jobs** | Sign in as Jamal (Bangla): the automatic message and the journey with the reply target. | Ready reply **Ask for CV and job wishes** (filled in Bangla) + an internal note about the ৳3 lakh agent. Status → Waiting for customer. | Jamal sees the question, the bell and an email |
| **Academic** | Sign in as Sabrina: a fixed quote accepted, work in progress; tick her checklist. | The case shows her ticks; send an update with a file. | Set **Completed** |
| **Relocation** | Sign in as Kamrul: a finished case with a document checklist and an honest "guidance, not legal advice" note. Show **Family move starter pack** on the Relocation page and on **Pricing**. | History of the finished case. | Closed; a new enquiry would start a new case |

The **reminders** are sent by the scheduled jobs: every hour while the server is awake, and by the
GitHub "Scheduled jobs" workflow (GitHub → Actions → Scheduled jobs → **Run workflow** runs it now).
A reminder needs 3 working days of waiting, so in a live demo show one that is already due, or
explain it with the test `backend/tests/enquiryAutomation.test.js`. Each reminder is sent once per
wait, so running the jobs twice is safe.

## 5. Customer story (about 6 minutes)

1. **Homepage** (signed out). Point out the promise under the heading: free to ask, a reply
   within 2 working days, English or Bangla. Scroll to "What do you need help with?": six equal
   services. Further down, **Where will you go?** lists countries with photos. Tap **India**: the
   country page shows everything there in one place (scholarships, fellowships and the help we
   offer: medical, travel, jobs and more), with one row of filters. Tap **Medical**, then
   **Ask about this** on an option: the medical page opens with that option already chosen.
   Back on the homepage, the last tile **See every country** opens the full list, with a search
   box (try "jap") and sorting.
2. Switch to **বাংলা** in the top bar, then back to English.
3. Open **Medical treatment abroad**: what we help with, realistic options with estimated costs
   (and what they include), the emergency warning ("call 999"), the FAQ. Show the option filters:
   search, country, budget ("Under ৳1 lakh") and sort by estimate; "Clear filters" brings all back.
4. In **Ask for free help**, fill in the form as a visitor with a made-up name and an
   email you can open (or another `globentra.team+…@gmail.com` alias). Show the optional questions (who needs treatment, what kind). Send it:
   the confirmation shows the **reference number**.
5. **Sign in** as `globentra.team+mahmudul.karim@gmail.com`. The dashboard shows **Your enquiries**; open
   **My enquiries**: the travel enquiry says **"Your reply is needed"**.
6. Open it: the next step, the **estimate** in taka with what is and isn't included and the
   note on what the price covers, the team's messages, the progress on the right.
7. Write a short reply and send it; you can attach a picture or PDF to it (stored privately: only
   the customer and admins can open it). Then **Accept** the estimate and confirm. The status
   becomes **In progress** and a **Pay ৳6,000** button appears: it opens the checkout for exactly
   the accepted amount (the server takes it from the estimate, never from the browser). Press
   **Pay ৳6,000**: the checkout asks for a mobile number, address, city and postcode (SSLCommerz
   needs them; use made-up ones such as 01712345678, House 12, Road 4, Sylhet, 3100). Below the
   form, point out the **Refund Policy in short** box: the Pay button stays grey until the customer
   ticks **I have read and agree to the Refund Policy and Terms of Service** (the server also refuses
   a payment without it, and keeps when it was accepted). Press **Pay ৳6,000 securely**: the browser moves to **SSLCommerz's own test payment page**
   (sandbox.sslcommerz.com), which offers cards, bKash, Nagad, Rocket and internet banking.
   Pick a method and finish the test payment there; it is SSLCommerz's test system, so no real
   money moves. SSLCommerz then sends the customer back to GLOBENTRA with **"Payment received"**
   (if it says it is still confirming, press **Check again**). The server confirmed the payment
   with SSLCommerz itself before marking the order paid. The enquiry then shows **Paid**, an
   itemised receipt arrives by email, and the receipt is also under **Payments & receipts** (in the account menu).
   Below a paid order, the page says whether the Refund Policy still gives a full refund (yes until
   the team starts work). **Request a refund** sends the request to the team, and the customer sees
   three steps: **Requested → Approved → Money sent**. In Admin → Payments & refunds →
   **Refund requests**, the admin sees the policy check, then presses **Approve…** (with an optional
   note) or **Decline** (with a reason). After approving, the admin sends the money back in the
   SSLCommerz merchant panel, then opens **Refunds to send** and presses **Record refund as sent**,
   with SSLCommerz's refund reference. The customer gets an email at each step, and the reference
   appears on their payment page.
   If the customer instead presses **Cancel this enquiry** on an enquiry they have already paid for, the
   site first warns that cancelling stops the work but does not return the money by itself. After
   cancelling, the request says the money is not returned by itself and shows the link **Ask for a
   refund on Payments & receipts**, which leads to the same **Request a refund** button.
8. Sign out, sign in as `globentra.team+shirin.akter@gmail.com` and show the medical case waiting for her
   reply, and the **notification** bell.

## 6. Admin story (about 6 minutes)

1. **Sign in** with your admin account (email and password, or Google).
2. **Dashboard**: the numbers come from the database. Then **Work board** (first item in the admin
   menu): every open case of every service in one column each (Overdue, Waiting for admin check,
   Returned to staff, New, Waiting for customer, In progress) and **Done** for the last 30 days, with
   counts per service and a table of each team member's work.
3. **Service requests**: one tab per service with how many are open and new. Use the filters
   (Open, Reply overdue, Waiting for customer, Closed) and the search box (try the jobs reference).
4. Open the **jobs** enquiry from Jamal (in Bangla, new):
   - The request: preferred contact (phone), language, his answers, his message.
   - Add an **internal note**, e.g. "Asked for ৳3 lakh up front: likely fraud". Say that only
     admins ever see notes.
   - Send a **message**: warn him never to pay an agent before checking the offer, and ask for
     the agent's name and the employer's details. Tick "This asks the customer for information":
     the status becomes **Waiting for customer**.
   - Set **Handled by** to yourself, and a **next step** for the customer. Save.
5. Show the **History** box: every change, with who and when.
6. Open the **travel** enquiry: the customer's reply and acceptance from the customer story are
   there (the same record on both sides).
7. **Activity log** (Admin → Activity log): the admin actions, without the message texts.
8. Optional: sign in as `globentra.team+jamal.uddin@gmail.com` on a phone to show the message arriving in
   Bangla, as a notification and on My enquiries.
9. **Least privilege** (about 1 minute): Admin → Users shows Mehnaz as "staff · Medical treatment,
   Travel" (the **Staff access** button changes her services). Sign in as her in a private window:
   she lands on Service requests with only the Medical and Travel tabs, can reply, add notes and
   send an estimate, but cannot delete a request, and any other admin address sends her back. Try
   opening the jobs case's address as her: "Request not found" (the server checks every request).

## 6b. Team work and the admin check (about 3 minutes)

This shows the "four-eyes" rule: nothing a staff member writes reaches a customer until an admin has
checked it. Use two windows: Mehnaz in a private window, your admin account in the normal one.

1. **As Mehnaz**: Work board → open Shirin's medical case (or a new medical enquiry). Write a reply and
   press **Send for admin check**. The message shows **Waiting for admin check**, and the line under
   the box says an admin checks it first.
2. **As Shirin** (optional, third window): her enquiry does not show the message yet. The server
   leaves it out; it is not just hidden on the page.
3. **As the admin**: the bell shows the new message to check, and the Work board has it in
   **Waiting for admin check**. Open the case. Under the message you can:
   - **Approve and send**: the customer gets it now, with a notification and email; Mehnaz is told.
   - correct a small mistake first, then **Send corrected message**;
   - **Return with note** ("What should change?"): it goes back to Mehnaz as **Returned for changes**.
4. Show a return: write a note such as "Please add the estimated hospital stay". **As Mehnaz**: the
   note is under her message; she edits it and presses **Send for check again** (or **Withdraw**).
5. **As the admin**: approve it. **As Shirin**: the message is there now, and the bell shows it.
6. **Activity log**: the approval is recorded. The Work board shows the case in its new column.

Estimates are not part of this check yet (say so if asked: it is the next planned step).

## 6c. More to show if there is time

- **Community** (`/community`, about 2 minutes): everything works by tapping, without leaving the
  list. Sign in as a student and tap **Ask a question about studying, visas or life abroad…** at the
  top; the form opens right there. A member with a confirmed email is published at once and the
  question opens in the list. As another student, tap the question's title: the full text, the answers
  and **View 1 reply** open inside the card. Tap **Answer** (or **Write an answer…**), then **Reply**
  under that answer; replying to a reply starts with "@Name" and stays in the same thread. Show
  **Most helpful / Newest / Oldest**, the **Unanswered** filter, **Copy link** and **Open full page**
  (the post's own page, for sharing), and press **Helpful**. **Report** opens a short form (spam, rude,
  wrong, private, other). After three different members report a post it is hidden automatically;
  Admin → Community shows it, and **Keep and show again** publishes it again, or it can be removed. The writer is
  never told who reported it.
- **Video calls by service** (about 1 minute): on any service page press **Book a free video call**,
  or use **Book a consultation** in the account menu. The customer chooses the service first, then a
  topic that fits it (a medical call cannot be booked with a study topic) and a free time.
  Admin → Consultations: open times for all services or for one, filter bookings by service, add the
  video link (https only); the customer gets it by email and a reminder about a day before.
- **Interview practice** (about 2 minutes, use Chrome or Edge): account menu → **Interview
  practice**, choose a country. **Hear the question** reads it aloud; **Speak your answer** turns
  speech into text in the box (or type the answer). Each answer gets feedback and a score from 1 to 5.
  At the end, **Download report** saves a Word file with every question, answer and score.

Other admin areas you can show: opportunities (including the demo listings), Service options (the
options and estimated prices per service), Document Templates, Pricing, Payments & refunds
(SSLCommerz test payments), Community, Messages, Consultations, Interview questions, Email.

## 7. What is simulated and what is real

| Part | In the demo |
|---|---|
| Payments | **SSLCommerz test system** (`SSLCOMMERZ_LIVE=false`): the real SSLCommerz gateway with a test (sandbox) store. The customer pays on SSLCommerz's own page with its test cards, bKash, Nagad or bank options; **no real money moves**, and GLOBENTRA never sees card or wallet details. The server confirms every payment with SSLCommerz's validation service (and its background notification, IPN) before marking the order paid. Receipts, refund requests, refunds and their emails are real records; the money of an approved refund is returned from the SSLCommerz merchant panel. Real payments need a live merchant store (business documents); then only the store settings change. **Background:** from mid-December 2026 SSLCommerz's test server stopped answering the Render server in Singapore ("fetch failed", error 502), so for about a week the site used a temporary built-in payment page instead; on 22 Dec 2026 the connection worked again, a full test payment succeeded, and SSLCommerz was switched back on. The temporary page was then removed, so every payment now goes through SSLCommerz. **If the SSLCommerz page does not open on the day:** Admin → Payments & refunds → **Test SSLCommerz connection** shows SSLCommerz's own answer; show an already-paid order and its receipt instead, and explain that the payment step depends on SSLCommerz's servers. Accepting an enquiry estimate charges nothing by itself; it creates an order the customer then pays. |
| Files on enquiries | **Real** private storage (local folder, or S3/R2 when configured); opened only through short-lived links by the customer or an admin. |
| Email | Real when Gmail is connected (`EMAIL_PROVIDER=gmail`, docs/DEPLOYMENT.md step 9): Admin → Email then says "Real emails are sent through Gmail" and lists **Recently sent** emails. Admins also get an email for each new enquiry, customer reply, estimate decision, cancellation and Contact-page message (who and which case, with a link; never what the customer wrote). Otherwise **mock** (emails appear in Admin → Email). |
| AI guide | **Demo mode** (`AI_PROVIDER=mock`, answers from GLOBENTRA data only) unless a live provider key is set; the guide says which. |
| Demo portal | The "Apply" form of the demo universities sends nothing anywhere. |
| Enquiries, messages, notes, estimates, statuses | **Real**: stored in the database, with real notifications. |
| Automatic acknowledgement, journey dates, reminders | **Real**: made by the site from the enquiry and the working-day calendar; clearly labelled automatic. |
| Service packages | **Real** offers at the prices in Admin → Pricing (starting prices you can change). Choosing one creates a fixed-price quote; paying it goes through the SSLCommerz test store (no real money). |
| Apply and pay, invoices, finished documents | **Real**: the request, the order, the uploaded and finished files (private storage) and the stages come from the database. The payment is confirmed only by SSLCommerz's validation (test store: no real money). |
| Admin check of staff messages, Work board | **Real**: the message is stored as waiting and the server leaves it out of the customer's view until an admin approves it; the Work board counts come from the database. |
| Community | **Real** posts, answers, replies, Helpful marks and reports, stored in the database. Any community posts you write in the demo stay until you delete them. |
| Video calls | **Real** bookings and emails. GLOBENTRA does not host the call: the admin adds a link (for example Google Meet). |
| Interview practice | Questions, feedback and the Word report are **real**. Reading aloud and voice answers use the browser's own speech features: Chrome and Edge support voice answers; in other browsers the answer is typed. |
| Hospitals, employers, visa rules | Not claimed. The demo cases give general guidance and point to official sources. |

## 8. After the presentation

```bash
npm run demo:live -- --unpublish   # hide the fictional listings again
npm run demo:live -- --remove      # (with the same SEED_INBOX) remove the demo students, customers, their enquiries and the fictional listings
npm run demo:live                  # check: everything at 0
```

`--remove` only removes the demo accounts (the emails listed in `src/utils/demoSeed.js`, including the four staff members)
and enquiries with the hidden demo flag. Real users and real enquiries are never touched. The enquiry you
sent as a visitor in step 4 of the customer story is not a demo record: delete it in
Admin → Service requests if you don't want to keep it.

## 9. Known limits (honest answers for questions)

- The **2-working-day target** counts Sunday to Thursday (Bangladesh time), without the fixed
  national holidays (Shaheed Day, Independence Day, Pohela Boishakh, May Day, Victory Day,
  Christmas). Holidays that move every year (Eid, Puja and others) count only once an admin adds
  them in Admin → Site & contact info, from the government's yearly list.
- **Staff** see only the Work board and the enquiries of their services; they cannot see payments,
  documents, users or anything else. Study applications are not part of staff access (admins handle
  those). Their messages (and files) wait for an admin's check; their **estimates do not yet**.
- **Voice answers** in Interview practice need a browser with speech recognition (Chrome or Edge)
  and permission to use the microphone; otherwise the student types.
- Files on enquiries: one picture or PDF (max 5 MB) per message. A visitor without an account
  can't attach files: they sign in first, so private files always belong to an account.
- If a customer cancels an enquiry after paying, the payment is not returned automatically. The
  site warns them before they cancel and then links to Payments & receipts, where they press
  **Request a refund**; the admin can also refund it in Payments & refunds.
- Refunds are not sent by GLOBENTRA itself: SSLCommerz's refund API needs a fixed server IP address,
  which Render's free plan doesn't have. The admin sends the money in the SSLCommerz merchant panel
  and records it in GLOBENTRA with the refund reference.
