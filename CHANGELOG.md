# 📋 DBO Basketball Academy — Release & Deployment Changelog

ไฟล์นี้บันทึกสรุปการแก้ไขทั้งหมด **ทุกครั้งที่มีการ Deploy ขึ้น Production (`main`)** เพื่อให้ทีมงานและ Co-Editor ใช้ตรวจสอบได้ทันทีเมื่อดึงโค้ด (`git pull`) กลับมาว่าหลัง Deploy ล่าสุดมีการเปลี่ยนแปลงอะไรไปบ้าง (ทั้งไฟล์ที่แก้ ฟีเจอร์ใหม่ และการแก้ไขบั๊ก)

> 💡 **วิธีดูความเปลี่ยนแปลงหลัง Deploy ล่าสุดจาก Git:**
> ```bash
> git fetch --all
> git log --oneline origin/main..origin/dev
> git diff --stat origin/main..origin/dev
> ```

---

## `[v23.1]` — 2026-12-08 (Production: `bcd80c8` / `dev`: `6134479`)
- **Production URL:** https://dbobasketball.vercel.app/
- **Baseline:** Merge `6134479` (`dev`) -> `bcd80c8` (`main`)

### สรุปสิ่งที่แก้ไขหลัง v23.0
1. **เลือกโค้ชผู้สอนได้หลายคน (Multi-Select Lead Coaches — 2–3+ คนพร้อมกัน)**
   - เปลี่ยนช่องเลือกโค้ชผู้สอนในฟอร์มเช็คชื่อ (`#teachingRecordModal`) จาก `<select>` เดี่ยวเป็นชิปเลือกพร้อมกันหลายคน (`โค้ชโอ๊ต (Head Coach)`, `โค้ชโอ๊ค (Head Coach)`, `ผู้ช่วยโค้ช (Assistant)`)
   - เพิ่มช่องพิมพ์ชื่อโค้ชเพิ่มเติม (`#recordCustomLeadCoachInput`) + ปุ่ม **"+ เพิ่มโค้ช"** สำหรับโค้ชคนที่ 3+
   - บันทึกทั้ง `rec.coach` (string คั่นด้วย `, `) และ `rec.coaches` (array) พร้อมซิงก์ `#recordCoachSelect` (hidden input) ให้เข้ากันได้กับโค้ดและเทสเดิม
2. **ระบบนับจำนวนครั้งสอนของผู้ช่วยโค้ช + ปุ่ม `+`/`-` + แจ้งเตือนจ่ายค่าสอนครบ 10 ครั้ง**
   - **แสดงจำนวนครั้งสอนทันทีเมื่อเช็คชื่อ:** ใน `#recordAssistantCoachesContainer` แสดงยอดสะสม `สอนแล้ว X/10 ครั้ง` และพรีวิว `+1 รอบนี้` ทันทีที่ติ๊กเลือกผู้ช่วยโค้ช
   - **บวกสะสมทีละ `+1` ต่อเนื่อง:** บันทึกยอดไว้ใน `assistantCoaches[].teachingCount` (เพิ่ม `+1` เมื่อเช็คชื่อในรอบสอนใหม่ หรือเมื่อผู้ช่วยลงชื่อเข้าสอนเองใน `#assistantDutyCard` และลด `-1` อัตโนมัติเมื่อติ๊กออกหรือลบ Record)
   - **แจ้งเตือนครบ 10 ครั้งเพื่อจ่ายค่าสอน:** เมื่อถึง `10` ครั้งขึ้นไป แสดงแถบแจ้งเตือนในหน้าเช็คชื่อ (`#recordAsstPayoutAlert`), แบนเนอร์แจ้งเตือนบนหน้า Roster ของ Head Coach/แอดมิน (`#assistantPayoutAlertSection`), Modal จัดการผู้ช่วย (`#assistantCoachModal`), Toast และแจ้งเตือน Telegram
   - **ปุ่มปรับยอด `+` / `-` และเคลียร์รอบจ่าย:** เพิ่มปุ่ม `-` / `+` ปรับจำนวนครั้งได้เหมือนเช็คเด็ก พร้อมปุ่ม **"จ่ายค่าสอนแล้ว (-10)"** และ **"รีเซ็ต 0"** (บันทึกประวัติลง `payoutHistory`) จำกัดสิทธิ์ปรับยอด/จ่ายเงินเฉพาะ Head Coach และแอดมิน
3. **Cache Busting:** อัปเดต `APP_VERSION = 'v23.1'` และ `?v=23.1` ใน `index.html`

### ไฟล์ที่เปลี่ยนแปลงในรอบนี้
- `index.html` — Multi-select lead coach UI, assistant counter + inline `+/-`, `#assistantPayoutAlertSection`, `#assistantCoachModal` controls, `?v=23.1`
- `js/config/constants.js` — `APP_VERSION = 'v23.1'`, `teachingCount: 0` & `payoutHistory: []` บน `defaultAssistantCoaches`
- `js/modules/attendance.js` — Logic multi-select lead coaches, live preview count, auto increment/decrement `teachingCount` บน save/edit/delete
- `js/modules/coach.js` — `getAssistantSessionCount`, `adjustAssistantSessionCount`, `settleAssistantCoachPayout`, `renderAssistantPayoutBanner`, `renderAssistantCoachModalDetails`
- `js/modules/auth.js` — อัปเดตการแสดงผล `#assistantPayoutAlertSection` ตามสิทธิ์ Staff
- `js/state/cloudSync.js` — Merge `teachingCount` และ `payoutHistory` ของ `assistantCoaches`

### หมายเหตุสำหรับทีมงานเมื่อดึง Repo กลับไปทำงานต่อ
- ก่อนพัฒนาฟีเจอร์ใหม่ ให้ `git pull origin dev` (หรือ `dbobasketball dev`) เพื่อให้ได้ `v23.1` + `CHANGELOG.md` ล่าสุด
- คง `<input type="hidden" id="recordCoachSelect">` ไว้เสมอเพื่อรองรับ unit tests ใน `tests/attendance.test.js`

---

## `[v23.0]` — 2026-12-07 (Production: `beb8910` / `dev`: `7513697`)
### สรุปสิ่งที่แก้ไขหลัง v22.1
- **Staff 4-Digit PIN Gate (`api/sync.js`, `js/modules/auth.js`):** เพิ่มระบบยืนยันรหัส PIN 4 หลักแบบ SHA-256 สำหรับทีมโค้ช/แอดมิน พร้อมตั้ง PIN เริ่มต้น `0000`, ระบบเปลี่ยน PIN เอง, แบนเนอร์เตือนเปลี่ยนรหัสเริ่มต้น, และ Admin รีเซ็ต PIN ให้ผู้ช่วย
- **PDPA Privacy Isolation (`js/modules/parent.js`, `js/modules/auth.js`, `index.html`):** ซ่อนหน้าหลักไว้หลัง Login Gate เมื่อยังไม่ล็อกอิน และซ่อนรายชื่อนักเรียนคนอื่น/รายการลาจากหน้าผู้ปกครอง เปลี่ยน dropdown เลือกชื่อเด็กตอนผูกเบอร์เป็นช่องพิมพ์ชื่อเล่น
- **UI/UX Pro Max & Coach Board (`css/style.css`, `js/modules/coachBoard.js`):** รีดีไซน์ Coach Board ในสไตล์ Dark Slate / Purple Arena และปรับปรุง UX รายบทบาท รวมถึงรองรับทดสอบใน `tests/attendance.test.js`

---

## `[v22.1]` — 2026-12-02 (Production: `3c7cd9d` / `dev`: `6416764`)
### สรุปสิ่งที่แก้ไขหลัง v21.9
- **Walk-in & Assistant Coach Check-in (`js/modules/attendance.js`, `index.html`):** เพิ่มช่องพิมพ์รายชื่อนักเรียนรายครั้ง (Walk-in) และติ๊กเช็คชื่อผู้ช่วยโค้ชที่เข้าสอนในรอบซ้อม พร้อมปุ่มเพิ่มรายชื่อเด็กด่วนจากหน้าเช็คชื่อ
- **Calendar Academy Activity Status (`js/modules/schedule.js`, `css/style.css`):** เพิ่มสถานะสีเฉพาะในปฏิทินสำหรับวันกิจกรรมภายในอคาเดมี่ (ไม่มีเรียนปกติ ไม่ได้งด)
- **Mobile UI/UX Pro Max & 3x3 Coach Board (`js/modules/coachBoard.js`, `css/style.css`):** ปรับ Header มือถือและการจัดตำแหน่งกระดานแทคติก 3x3 / 5x5

---

## `[v21.9]` — 2026-12-01 (Production: `a1a55e1` / `dev`: `4c007d1`)
### สรุปสิ่งที่แก้ไขหลัง v21.8
- **Monthly Unlimited Attendance & Cutoff (`js/config/constants.js`, `js/modules/parent.js`, `js/modules/coach.js`):** รองรับคอร์สรายเดือนเช็คชื่อซ้อมไม่จำกัดครั้งและตัดรอบอัตโนมัติในวันเดียวกันของเดือนถัดไป
