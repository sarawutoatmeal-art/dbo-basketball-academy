// ========================================================
// DBO Basketball Academy - Comprehensive Bilingual (TH/EN), PDPA Consent,
// Athlete U-Age Competition Classifier, Multi-Device Logout & Slip Receipt
// ========================================================

let currentAppLang = localStorage.getItem('dbo_app_lang_v1') || 'th';

// Names read the same in both languages.
function getStudentDisplayName(name) {
  if (!name) return '';
  return `น้อง ${String(name).replace(/^น้อง\s*/, '').trim()}`;
}

const DBO_I18N_DICT = {
  th: {
    // Nav
    nav_home: 'หน้าหลัก',
    nav_calendar: 'ตาราง',
    nav_today_class: 'วันนี้',
    nav_growth: 'พัฒนาการ',
    nav_finance: 'การเงิน',
    nav_renew: 'ต่อคอร์ส',
    nav_coach_board: 'บอร์ด',
    nav_coach_panel: 'นักเรียน',
    open_coach_board: 'เปิดบอร์ดโค้ช',
    next_class_title: 'รอบซ้อมถัดไป',
    daily_btn_rollcall: 'เช็กชื่อ',
    records_heading: 'บันทึกการสอนที่ผ่านมา',
    records_all: 'ทั้งหมด',
    audit_heading: 'ประวัติเพิ่ม/หักสิทธิ์',
    renew_step_package: 'เลือกแพ็กเกจ',
    renew_step_pay: 'โอนเงิน',
    renew_step_slip: 'แนบสลิป',
    renew_submit: 'ส่งสลิปให้ทีมงานตรวจ',
    account_change_pin: 'เปลี่ยน PIN',
    account_language: 'ภาษา',
    account_pin_warning: 'ยังใช้ PIN เริ่มต้น 0000 ควรเปลี่ยนเป็นรหัสของตัวเอง',

    // Header & Status
    header_demo_badge: 'จำลองระบบเสมือนจริง (Demo Playground)',
    header_notify_on: 'แจ้งเตือนเปิดอยู่',
    header_notify_enable: 'เปิดรับแจ้งเตือน',
    header_install: 'ติดตั้งแอป',
    header_online: 'ออนไลน์',
    header_offline: 'ออฟไลน์',

    // Login
    login_title: 'เข้าสู่ระบบผู้ปกครอง & โค้ช',
    login_subtitle: 'กรอกเบอร์โทรศัพท์มือถือที่ผูกกับนักเรียน',
    login_phone_label: 'เบอร์โทรศัพท์มือถือ',
    login_btn: 'เข้าสู่ระบบ',
    login_link_btn: 'ผูกเบอร์กับนักเรียน',
    login_today_btn: 'ดูตารางและคลาสวันนี้',
    login_new_prompt: 'สนใจสมัครเรียนบาสเกตบอลใหม่? ',
    login_new_link: 'กดสมัครเรียนที่นี่',
    back_to_login_btn: 'กลับหน้าเข้าสู่ระบบ',

    // Student Dashboard & Quota
    remaining_quota_label: 'สิทธิ์คงเหลือ',
    ready_for_practice: 'พร้อมเข้าฝึกซ้อม',
    quota_exhausted: 'เรียนครบจำนวนครั้งแล้ว',
    sessions_unit: 'ครั้ง',
    btn_renew_course: 'ต่อคอร์ส',
    course_regular_10: 'คอร์สปกติ 10 ครั้ง',
    course_saturday_4: 'คอร์สวันเสาร์ 4 ครั้ง',
    course_both: 'คอร์สปกติ 10 + เสาร์ 4',
    course_monthly: 'แพ็กเกจรายเดือนสม่ำเสมอ',
    parent_phone_prefix: 'ผปค: ',
    last_practice_prefix: 'ซ้อมล่าสุด ',
    no_practice_yet: 'ยังไม่มีบันทึกการซ้อม',

    // Family / Sibling
    family_account_label: 'สลับดูข้อมูลพี่น้อง (บัญชีครอบครัว)',
    sibling_count_badge: 'พี่น้อง',
    sibling_modal_title: 'เลือกข้อมูลบุตรหลาน',
    sibling_modal_subtitle: 'เข้าสู่ระบบบัญชีครอบครัว DBO',
    sibling_modal_prompt: 'เบอร์โทรนี้ผูกข้อมูลนักเรียนไว้หลายคน กรุณากดเลือกบุตรหลานที่ต้องการเข้าดูข้อมูล:',
    btn_switch_sibling: 'สลับคน',
    close_btn: 'ปิดหน้าต่าง',
    quota_remaining_child: 'สิทธิ์คงเหลือ: ',
    btn_renew_for_prefix: 'ต่อคอร์ส ',
    btn_attend_prefix: 'ยืนยันมาเรียน',
    btn_leave_prefix: 'แจ้งลาเรียน',
    showing_history_for: 'กำลังดูประวัติ',
    tap_to_view_history: 'กดดูประวัติ',
    quota_remaining_label: 'คงเหลือ',
    btn_athlete_info: 'ข้อมูลนักกีฬา',

    // Today's Practice Card
    daily_practice_heading: 'คลาสฝึกซ้อมประจำวัน',
    status_unspecified: 'ยังไม่ได้ระบุสถานะ',
    status_attending: '✓ มาเรียนวันนี้',
    status_leave: 'แจ้งลา',
    btn_attend_today: 'มาเรียน',
    btn_leave_today: 'แจ้งลา',
    no_class_today: 'วันนี้ไม่มีคลาส',
    class_canceled: 'วันนี้นัดงดคลาสการฝึกซ้อม',

    // Category Tabs

    // History Table
    history_heading: 'ประวัติเข้าเรียน',
    col_date: 'วันที่ซ้อม',
    col_class: 'คลาส',
    col_status: 'สถานะ',
    col_deduct: 'หักสิทธิ์',
    col_balance: 'คงเหลือ',
    status_present: 'มาเรียน',
    status_excused: 'แจ้งลา',
    status_rsvp: 'แจ้งมา',
    class_regular: 'คลาสปกติ',
    class_saturday: 'คลาสเสาร์',
    no_history_records: 'ยังไม่มีประวัติเข้าเรียน',
    renew_notice_expired: 'เรียนครบจำนวนครั้งแล้ว กรุณาต่อคอร์สใหม่',
    renew_notice_ok: 'ไม่มีวันตัดรอบ • เรียนให้ครบจำนวนครั้ง (จ./อ./พฤ.)',

    // Growth & Fitness Tab
    athlete_info_heading: 'ข้อมูลนักกีฬาสำหรับส่งแข่งขัน & PDPA',
    athlete_edit_btn: 'แก้ไขข้อมูลนักกีฬา / วันเกิด',
    real_name_label: 'ชื่อ-นามสกุลจริง',
    birthdate_label: 'วันเกิด & รุ่นอายุ',
    citizen_id_label: 'เลขบัตรประชาชน (ส่งแข่ง)',
    pdpa_status_label: 'สถานะความยินยอม PDPA',
    pdpa_accepted: '✓ ยินยอมแล้ว (มีบันทึก Log)',
    pdpa_pending: 'รอยืนยัน PDPA',
    coach_oat_title: 'โค้ชโอ๊ต (Head Coach)',
    coach_oak_title: 'โค้ชโอ๊ค (Head Coach)',
    oat_specialty: 'บาสเกตบอล & Game IQ',
    oak_specialty: 'สมรรถภาพ & Footwork',
    eval_pending_oat: 'อยู่ระหว่างการประเมินพัฒนาการโดยโค้ชโอ๊ต',
    eval_pending_oak: 'อยู่ระหว่างการประเมินพัฒนาการโดยโค้ชโอ๊ค',
    vjump_title: 'Vertical Jump (กระโดดสูง)',
    longjump_title: 'Long Jump (กระโดดไกล)',
    cm_unit: 'ซม.',
    pending_test: 'รอทดสอบ',

    // Classmates Tab
    no_classmates_attending: 'ยังไม่มีเพื่อนร่วมคลาสยืนยันมาเรียน',
    no_classmates_leave: 'ไม่มีเพื่อนร่วมคลาสแจ้งลา',

    // Calendar & Curriculum
    curriculum_heading: 'หัวข้อซ้อมรายสัปดาห์',
    training_topic_label: 'หัวข้อซ้อม:',
    coaches_label: 'โค้ชผู้ฝึกสอน:',
    time_prefix: 'เวลา: ',
    gym_techawit: 'โรงยิม รร.เตชะวิทย์',
    cal_btn_weekly: 'รายสัปดาห์',
    cal_btn_monthly: 'รายเดือน',
    cal_today_btn: 'วันนี้',
    cal_legend_regular: 'คลาสปกติ',
    cal_legend_regular_hours: 'จ. / อ. / พฤ. · 17:30–19:30',
    cal_legend_saturday: 'คลาสวันเสาร์',
    cal_legend_saturday_hours: '16:00–17:30',
    cal_legend_canceled: 'งดคลาส',
    cal_legend_private: 'ไพรเวท/พิเศษ',
    cal_legend_activity: 'กิจกรรมอคาเดมี',
    cal_legend_activity_desc: 'ไม่มีเรียน · กิจกรรมพิเศษ',

    // Coach Board
    board_mode_full: 'เต็มสนาม (Full Court)',
    board_mode_half: 'ครึ่งสนาม 3×3',
    board_tool_move: 'ขยับหมาก',
    board_tool_arrow: 'ลูกศรวิ่ง/ส่ง',
    board_tool_line_pass: 'ส่งบอล (เส้นประ)',
    board_tool_dribble: 'เลี้ยงบอล',
    board_tool_line_dribble: 'เคลื่อนที่/วิ่ง',
    board_tool_screen: 'สกรีน',
    board_tool_line_screen: 'สกรีน (เส้นตัว T)',
    board_tool_pen: 'วาดอิสระ',
    board_undo: 'ย้อนกลับ',
    board_tool_undo: 'ย้อนกลับ',
    board_clear: 'ล้างเส้น',
    board_tool_clear: 'ล้างเส้นวาด',
    board_reset: 'รีเซ็ต',
    board_tool_reset: 'รีเซ็ตตำแหน่ง',
    board_add_cone: '+ กรวย',
    board_tool_cone: 'เพิ่มกรวยฝึก',
    board_tool_export: 'บันทึกรูปแผน',
    board_change_def_color: 'เปลี่ยนสีหมาก X:',
    board_drawer_colors: 'สีหมาก & สีเส้น',
    board_drawer_presets: 'แผนสำเร็จรูป',
    board_drawer_lineup: 'ชื่อนักเรียน (1–5)',
    board_drawer_saves: 'บันทึกแผน',
    board_tokens_o: 'ทีมบุก (น้ำเงิน)',
    board_tokens_d: 'ทีมรับ (ส้ม)',

    // Auth & Logout
    logout_this_device: 'ออกจากระบบเครื่องนี้',
    logout_all_devices: 'ออกจากระบบทุกอุปกรณ์',

    // Bank & Payment Details
    bank_account_holder: 'นายศราวุธ สระแกทอง',
    bank_account_holder_short: 'ชื่อบัญชี: ศราวุธ สระแกทอง',
    bank_account_name_label: 'ชื่อบัญชี:',
    bank_account_num_label: 'เลขที่บัญชี:',
    bank_name_label: 'ธนาคาร:',
    bank_kbank: 'กสิกรไทย (KBANK)',
    btn_copy: 'คัดลอก',

    // Accordion History
    history_th_date: 'วันที่ซ้อม',
    history_th_status: 'สถานะ',
    history_th_deduct: 'หักสิทธิ์',
    history_th_remain: 'คงเหลือ',

    // Calendar & Buttons
    btn_sync_calendar: 'ซิงค์ปฏิทิน',
    btn_google_calendar: 'Google Calendar',
    btn_download_ical: 'ดาวน์โหลด iCal (.ics)',
    cal_cur_month_btn: 'เดือนปัจจุบัน',

    // Curriculum
    weekly_curriculum_main_title: 'หัวข้อซ้อมรายสัปดาห์',
    weekly_focus_title: 'เป้าหมายการฝึกซ้อมประจำสัปดาห์:',
    edit_weekly_schedule_btn: 'แก้ไขทั้งสัปดาห์',

    // Registration Form
    reg_title: 'สมัครเรียน',
    reg_subtitle: 'คลาสที่โรงเรียนเตชะวิทย์',
    reg_choose_course: 'เลือกคอร์ส',
    reg_course_regular: 'คอร์สปกติ 10 ครั้ง',
    reg_course_regular_time: 'จ. / อ. / พฤ. · 17:30–19:30 น.',
    reg_price_regular: '4,290 บาท',
    reg_course_sat: 'คอร์สวันเสาร์ 4 ครั้ง',
    reg_course_sat_time: 'โค้ชโอ๊ต · 16:00–17:30 น.',
    reg_price_sat: '1,690 บาท',
    reg_course_monthly: 'แพ็กเกจรายเดือน',
    reg_course_monthly_desc: 'ซ้อม 2 วันต่อสัปดาห์',
    reg_price_monthly: '2,790 บาท/เดือน',
    reg_course_private: 'คลาสส่วนตัว',
    reg_course_private_desc: 'เลือกเวลาและโค้ชได้',
    reg_price_private: 'คิดตามเวลา',
    reg_fullname_label: 'ชื่อ - นามสกุล นักเรียน *',
    reg_nickname_label: 'ชื่อเล่นน้อง *',
    reg_birthdate_label: 'วัน/เดือน/ปีเกิด *',
    reg_age_label: 'อายุ (ปี)',
    reg_school_label: 'โรงเรียนปัจจุบัน *',
    reg_referral_check: 'มีคนแนะนำมาเป็นคนภายใน DBO Academy (รับส่วนลดพิเศษ)',
    reg_referral_desc: 'สมาชิกแนะนำ: รับสิทธิ์ส่วนลดคอร์สปกติเหลือ 3,990.- / วันเสาร์เหลือ 1,500.- ทันที',
    reg_parent_name_label: 'ชื่อผู้ปกครอง',
    reg_phone_label: 'เบอร์โทรศัพท์ (ใช้ล็อกอินระบบ) *',
    reg_start_date_label: 'วันที่ต้องการเริ่มเรียนวันแรก *',
    reg_monthly_hint: '* สำหรับรายเดือน ระบบจะตัดรอบการต่อคอร์สในวันเดิมของเดือนถัดไปให้อัตโนมัติ',
    reg_total_pay_label: 'ยอดชำระที่ต้องโอน:',
    reg_slip_label: 'แนบสลิปโอนเงิน *',
    reg_slip_tap_label: 'แตะเพื่อแนบรูปสลิป',
    reg_slip_hint: 'เมื่อแอดมิน (โค้ชโอ๊ต/โค้ชโอ๊ค/ไอริส/ออม) ตรวจสอบสลิป จะเปิดบัญชีให้ทันที',
    reg_submit_btn: 'ยืนยันการสมัคร & ส่งสลิปโอนเงิน',
    reg_school_quick_btn: 'เตชะวิทย์',
    bank_kbank_full: 'ธนาคารกสิกรไทย (KBANK)',

    // Today's Board & Status
    daily_board_title: 'วันนี้',
    daily_choose_student: 'เลือกนักเรียน',
    gym_badge: 'โรงยิม รร.เตชะวิทย์',
    daily_stat_attending: 'มาเรียน',
    daily_stat_leave: 'แจ้งลา',
    daily_stat_unconfirmed: 'ยังไม่แจ้ง',
    daily_section_attending: 'มาเรียน',
    daily_section_leave: 'แจ้งลา',
    daily_section_other: 'ยังไม่แจ้ง',
    btn_edit_today_curriculum: 'แก้ไขหัวข้อซ้อม',
    btn_edit_schedule_full: 'แก้หัวข้อซ้อม'
  },
  en: {
    // Nav
    nav_home: 'Home',
    nav_calendar: 'Schedule',
    nav_today_class: 'Today',
    nav_growth: 'Progress',
    nav_finance: 'Finance',
    nav_renew: 'Renew',
    nav_coach_board: 'Board',
    nav_coach_panel: 'Students',
    open_coach_board: 'Open coach board',
    next_class_title: 'Next session',
    daily_btn_rollcall: 'Check in',
    records_heading: 'Past sessions',
    records_all: 'All',
    audit_heading: 'Quota changes',
    renew_step_package: 'Choose a package',
    renew_step_pay: 'Transfer',
    renew_step_slip: 'Attach slip',
    renew_submit: 'Send slip for review',
    account_change_pin: 'Change PIN',
    account_language: 'Language',
    account_pin_warning: 'You still use the default PIN 0000. Please set your own.',

    // Header & Status
    header_demo_badge: 'Simulated Sandbox (Demo Playground)',
    header_notify_on: 'Alerts Active',
    header_notify_enable: 'Enable Alerts',
    header_install: 'Install App',
    header_online: 'Online',
    header_offline: 'Offline',

    // Login
    login_title: 'Parent & Coach Sign In',
    login_subtitle: 'Enter mobile number linked to athlete account',
    login_phone_label: 'Mobile Phone Number',
    login_btn: 'Sign In',
    login_link_btn: 'Link Phone to Student',
    login_today_btn: "View Today's Class Board",
    login_new_prompt: 'New to DBO Basketball Academy? ',
    login_new_link: 'Enroll New Student Here',
    back_to_login_btn: 'Back to Sign In',

    // Student Dashboard & Quota
    remaining_quota_label: 'REMAINING SESSIONS',
    ready_for_practice: 'Ready for Practice',
    quota_exhausted: 'Course completed. Please renew.',
    sessions_unit: 'Sessions',
    btn_renew_course: 'Renew Course',
    course_regular_10: 'Regular Course (10 Sessions)',
    course_saturday_4: 'Saturday Course (4 Sessions)',
    course_both: 'Regular 10 + Saturday 4',
    course_monthly: 'Monthly Membership Package',
    parent_phone_prefix: 'Parent: ',
    last_practice_prefix: 'Last practice: ',
    no_practice_yet: 'No practice records yet',

    // Family / Sibling
    family_account_label: 'Switch Sibling (Family Account)',
    sibling_count_badge: 'Siblings',
    sibling_modal_title: 'Select Student Profile',
    sibling_modal_subtitle: 'DBO Family Account Login',
    sibling_modal_prompt: 'This phone number is linked to multiple students. Please select which student to view:',
    btn_switch_sibling: 'Switch',
    close_btn: 'Close Window',
    quota_remaining_child: 'Remaining: ',
    btn_renew_for_prefix: 'Renew for ',
    btn_attend_prefix: 'Confirm Attend',
    btn_leave_prefix: 'Request Leave',
    showing_history_for: 'Viewing records for',
    tap_to_view_history: 'View records for',
    quota_remaining_label: 'Remaining',
    btn_athlete_info: 'Athlete Profile',

    // Today's Practice Card
    daily_practice_heading: 'Daily Training Session',
    status_unspecified: 'Status Not Specified',
    status_attending: '✓ Attending Today',
    status_leave: 'Excused / Leave',
    btn_attend_today: 'Attending',
    btn_leave_today: 'Report leave',
    no_class_today: 'No Class Scheduled Today',
    class_canceled: 'Class Canceled Today',

    // Category Tabs

    // History Table
    history_heading: 'Attendance Log & Quota History',
    col_date: 'Date',
    col_class: 'Class',
    col_status: 'Status',
    col_deduct: 'Used',
    col_balance: 'Balance',
    status_present: 'Present',
    status_excused: 'Excused',
    status_rsvp: 'RSVP',
    class_regular: 'Regular Class',
    class_saturday: 'Saturday Class',
    no_history_records: 'No attendance records yet',
    renew_notice_expired: 'Course completed. Please renew course.',
    renew_notice_ok: 'No expiration date • Complete all sessions (Mon/Tue/Thu)',

    // Growth & Fitness Tab
    athlete_info_heading: 'Athlete Tournament Profile & PDPA',
    athlete_edit_btn: 'Edit Athlete Info / Birthday',
    real_name_label: 'Full Legal Name',
    birthdate_label: 'Birth Date & Age Group',
    citizen_id_label: 'Citizen ID / Passport',
    pdpa_status_label: 'PDPA Consent Status',
    pdpa_accepted: '✓ Consented (Audit Logged)',
    pdpa_pending: 'Pending Consent',
    coach_oat_title: 'โค้ชโอ๊ต (Head Coach)',
    coach_oak_title: 'โค้ชโอ๊ค (Head Coach)',
    oat_specialty: 'Basketball & Game IQ',
    oak_specialty: 'Fitness & Footwork',
    eval_pending_oat: 'Currently undergoing assessment by โค้ชโอ๊ต',
    eval_pending_oak: 'Currently undergoing assessment by โค้ชโอ๊ค',
    vjump_title: 'Vertical Jump',
    longjump_title: 'Long Jump',
    cm_unit: 'cm',
    pending_test: 'Pending Test',

    // Classmates Tab
    no_classmates_attending: 'No classmates confirmed attending yet',
    no_classmates_leave: 'No classmates on leave today',

    // Calendar & Curriculum
    curriculum_heading: 'Weekly Training Curriculum',
    training_topic_label: 'Drill Topic:',
    coaches_label: 'Coaches:',
    time_prefix: 'Time: ',
    gym_techawit: 'Techawit School Gymnasium',
    cal_btn_weekly: 'Weekly View',
    cal_btn_monthly: 'Monthly View',
    cal_today_btn: 'Today',
    cal_legend_regular: 'Regular class',
    cal_legend_regular_hours: 'Mon / Tue / Thu · 17:30–19:30',
    cal_legend_saturday: 'Saturday class',
    cal_legend_saturday_hours: '16:00–17:30',
    cal_legend_canceled: 'Canceled',
    cal_legend_private: 'Private/Special',
    cal_legend_activity: 'Academy Activity',
    cal_legend_activity_desc: 'No class · Special Event',

    // Coach Board
    board_mode_full: 'Full Court',
    board_mode_half: 'Half Court 3×3',
    board_tool_move: 'Move Tokens',
    board_tool_arrow: 'Movement / Pass',
    board_tool_line_pass: 'Pass Ball (Dashed)',
    board_tool_dribble: 'Dribble',
    board_tool_line_dribble: 'Player Movement',
    board_tool_screen: 'Screen',
    board_tool_line_screen: 'Screen (T-Line)',
    board_tool_pen: 'Freehand Pen',
    board_undo: 'Undo',
    board_tool_undo: 'Undo',
    board_clear: 'Clear',
    board_tool_clear: 'Clear Drawings',
    board_reset: 'Reset',
    board_tool_reset: 'Reset Positions',
    board_add_cone: '+ Cone',
    board_tool_cone: 'Add Cone',
    board_tool_export: 'Export Image',
    board_change_def_color: 'Defense Token Color:',
    board_drawer_colors: 'Colors',
    board_drawer_presets: 'Preset Plays',
    board_drawer_lineup: 'Roster Lineup',
    board_drawer_saves: 'Saved Plays',
    board_tokens_o: 'Offense (Blue)',
    board_tokens_d: 'Defense (Orange)',

    // Auth & Logout
    logout_this_device: 'Sign Out (This Device)',
    logout_all_devices: 'Sign Out of All Devices',

    // Bank & Payment Details
    bank_account_holder: 'นายศราวุธ สระแกทอง',
    bank_account_holder_short: 'Account Name: ศราวุธ สระแกทอง',
    bank_account_name_label: 'Account Name:',
    bank_account_num_label: 'Account Number:',
    bank_name_label: 'Bank:',
    bank_kbank: 'Kasikornbank (KBANK)',
    btn_copy: 'Copy',

    // Accordion History
    history_th_date: 'Date',
    history_th_status: 'Status',
    history_th_deduct: 'Deduction',
    history_th_remain: 'Balance',

    // Calendar & Buttons
    btn_sync_calendar: 'Sync Calendar',
    btn_google_calendar: 'Google Calendar',
    btn_download_ical: 'Download iCal (.ics)',
    cal_cur_month_btn: 'Current Month',

    // Curriculum
    weekly_curriculum_main_title: 'Weekly Training Curriculum',
    weekly_focus_title: 'Weekly Training Focus:',
    edit_weekly_schedule_btn: 'Edit week',

    // Registration Form
    reg_title: 'Enroll / Register',
    reg_subtitle: 'Basketball training at Techawit School Gymnasium',
    reg_choose_course: 'Select Course',
    reg_course_regular: 'Regular Course (10 Sessions)',
    reg_course_regular_time: 'Mon / Tue / Thu · 5:30–7:30 PM',
    reg_price_regular: '4,290 THB',
    reg_course_sat: 'Saturday Course (4 Sessions)',
    reg_course_sat_time: 'โค้ชโอ๊ต · 4:00–5:30 PM',
    reg_price_sat: '1,690 THB',
    reg_course_monthly: 'Monthly Membership',
    reg_course_monthly_desc: 'Practice 2 days per week',
    reg_price_monthly: '2,790 THB/Month',
    reg_course_private: 'Private Coaching',
    reg_course_private_desc: 'Flexible time & personalized coach',
    reg_price_private: 'Custom Hourly Rate',
    reg_fullname_label: 'Student Full Name *',
    reg_nickname_label: 'Nickname *',
    reg_birthdate_label: 'Date of Birth *',
    reg_age_label: 'Age (Years)',
    reg_school_label: 'Current School *',
    reg_referral_check: 'Referred by active DBO Academy member (Discount applied)',
    reg_referral_desc: 'Referral benefit: Regular course discounted to 3,990.- / Saturday to 1,500.-',
    reg_parent_name_label: 'Parent Name',
    reg_phone_label: 'Mobile Phone (Used for login) *',
    reg_start_date_label: 'Requested Start Date *',
    reg_monthly_hint: '* For monthly packages, billing cycles renew automatically on the same calendar day next month.',
    reg_total_pay_label: 'Total Amount Due:',
    reg_slip_label: 'Attach Payment Slip *',
    reg_slip_tap_label: 'Tap to upload payment slip photo',
    reg_slip_hint: 'Account activates immediately once verified by coaching staff.',
    reg_submit_btn: 'Submit Enrollment & Transfer Slip',
    reg_school_quick_btn: 'Techawit',
    bank_kbank_full: 'Kasikornbank (KBANK)',

    // Today's Board & Status
    daily_board_title: 'Today',
    daily_choose_student: "Choose a student",
    gym_badge: 'Techawit School Gymnasium',
    daily_stat_attending: 'Attending / Confirmed',
    daily_stat_leave: 'On Leave',
    daily_stat_unconfirmed: 'Not reported',
    daily_section_attending: 'Attending',
    daily_section_leave: 'On leave',
    daily_section_other: 'Not reported',
    btn_edit_today_curriculum: 'Edit Training Topic',
    btn_edit_schedule_full: 'Edit Topic'
  }
};

function tLang(key) {
  const dict = DBO_I18N_DICT[currentAppLang] || DBO_I18N_DICT.th;
  return dict[key] || DBO_I18N_DICT.th[key] || key;
}

// ========================================================
// Screen translation: every Thai text the app draws goes through tText() in English mode.
// ========================================================
const TH_MONTHS = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
const TH_MONTHS_SHORT = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
const EN_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const TH_WEEKDAYS = { 'อาทิตย์': 'Sunday', 'จันทร์': 'Monday', 'อังคาร': 'Tuesday', 'พุธ': 'Wednesday', 'พฤหัสบดี': 'Thursday', 'พฤหัสฯ': 'Thursday', 'พฤหัส': 'Thursday', 'ศุกร์': 'Friday', 'เสาร์': 'Saturday', 'อา.': 'Sun', 'จ.': 'Mon', 'อ.': 'Tue', 'พ.': 'Wed', 'พฤ.': 'Thu', 'ศ.': 'Fri', 'ส.': 'Sat' };
const regexText = value => value.replace(/[.*+?^$()|[\]\\/{}]/g, '\\$&');
const TH_DATE = new RegExp('^(?:(?:วัน)?(' + Object.keys(TH_WEEKDAYS).map(regexText).join('|') + ')(?:ที่)?,?)?\\s*(?:(\\d{1,2})\\s*)?(' + [...TH_MONTHS, ...TH_MONTHS_SHORT].map(regexText).join('|') + ')?(?:\\s*(?:พ\\.ศ\\.\\s*)?(\\d{4}|\\d{2}))?(\\s+\\d{1,2}:\\d{2}.*)?$');

function translateThaiDate(text) {
  const m = text.match(TH_DATE);
  if (!m || (!m[1] && !m[3])) return null;
  const month = TH_MONTHS.indexOf(m[3]) >= 0 ? EN_MONTHS[TH_MONTHS.indexOf(m[3])] : m[3] ? EN_MONTHS[TH_MONTHS_SHORT.indexOf(m[3])].slice(0, 3) : '';
  const year = m[4] ? (m[4].length === 2 ? 2500 + Number(m[4]) : Number(m[4])) : '';
  return [TH_WEEKDAYS[m[1]], m[2], month, year > 2400 ? year - 543 : year, m[5] && tText(m[5].trim())].filter(Boolean).join(' ');
}

let textTables = null;
function getTextTables() {
  if (textTables) return textTables;
  const exact = new Map();
  Object.entries(DBO_I18N_DICT.th).forEach(([key, th]) => {
    if (DBO_I18N_DICT.en[key] && !th.includes('<')) exact.set(th, DBO_I18N_DICT.en[key]);
  });
  const patterns = [];
  Object.entries(typeof DBO_TEXT_EN === 'undefined' ? {} : DBO_TEXT_EN).forEach(([th, en]) => {
    if (!/\{n?\}/.test(th)) return exact.set(th, en);
    // "น้อง" belongs to the name, so it is kept together with it.
    const source = regexText(th.replace(/น้อง ?\{\}/g, '{s}')).replace(/\\\{(n|s)?\\\}/g, (slot, kind) =>
      kind === 'n' ? '([+\\-−~]?\\d[\\d.,/+\\-]*)' : kind === 's' ? '(น้อง ?.+?)' : '(.+?)');
    patterns.push({ regex: new RegExp('^' + source + '$'), en, weight: th.replace(/\{n?\}/g, '').length });
  });
  patterns.sort((a, b) => b.weight - a.weight);
  textTables = { exact, patterns };
  return textTables;
}

let personNames = new Set();
function refreshPersonNames() {
  const names = [];
  if (typeof students !== 'undefined') students.forEach(s => names.push(s.name));
  if (typeof teachingRecords !== 'undefined') teachingRecords.forEach(r => (r.walkInStudents || []).forEach(w => names.push(w.name)));
  personNames = new Set(names.filter(Boolean));
}

// Returns the English text, or the text unchanged when it is a name or something a person typed.
function tText(value) {
  if (typeof value !== 'string' || !/[ก-๛]/.test(value)) return value;
  const text = value.replace(/\s+/g, ' ').trim();
  if (personNames.has(text)) return value;
  const { exact, patterns } = getTextTables();
  if (exact.has(text)) return exact.get(text);
  const date = translateThaiDate(text);
  if (date) return date;
  if (/^[\d:.\s–-]+น\.$/.test(text)) return text.replace(/\s*น\.$/, '');
  for (const { regex, en } of patterns) {
    const m = text.match(regex);
    if (m) { let i = 1; return en.replace(/\{n?\}/g, () => tText(m[i++])).replace(/(?<![\d.,])1 (session|day|hr|hour|slip|student)s\b/g, '1 $1').replace(/(?<![\d.,])1 people\b/g, '1 person'); }
  }
  const bracket = text.match(/^(.+) \(([^()]+)\)$/);
  if (bracket) return `${tText(bracket[1])} (${tText(bracket[2])})`;
  const parts = text.split(/( [·•|—&–-] |, |: |\/ )/);
  if (parts.length > 1) return parts.map(tText).join('');
  const edge = text.match(/^([\s·•(+*✓🔔-]*)(.+?)([\s):·•]*)$/u);
  if (edge && edge[2] !== text) return edge[1] + tText(edge[2]) + edge[3];
  return value;
}

const LANG_ATTRIBUTES = ['placeholder', 'title', 'aria-label', 'label'];
const thaiOriginals = new WeakMap(); // Text or Attr node -> { th, en }

function translateNode(node) {
  const isText = node.nodeType === 3;
  // The court statement is a Thai document for the school; it stays Thai.
  if (isText ? node.parentElement?.closest('script, style, textarea, #printCourtDocumentSheet') : node.ownerElement?.closest('#printCourtDocumentSheet')) return;
  const th = node.nodeValue;
  const en = tText(th);
  if (en === th) return;
  const shown = isText ? th.match(/^\s*/)[0] + en.trim() + th.match(/\s*$/)[0] : en;
  thaiOriginals.set(node, { th, en: shown });
  node.nodeValue = shown;
}

function restoreNode(node) {
  const saved = thaiOriginals.get(node);
  if (saved && node.nodeValue === saved.en) node.nodeValue = saved.th;
}

function eachLangNode(root, visit) {
  if (root.nodeType === 3) return visit(root);
  if (root.nodeType !== 1) return;
  const walker = document.createTreeWalker(root, 5); // elements and text
  for (let node = root; node; node = walker.nextNode()) {
    if (node.nodeType === 3) visit(node);
    else LANG_ATTRIBUTES.forEach(name => { const attr = node.getAttributeNode(name); if (attr) visit(attr); });
  }
}

const langObserver = typeof MutationObserver === 'undefined' ? null : new MutationObserver(changes => {
  refreshPersonNames();
  changes.forEach(change => {
    if (change.type === 'childList') change.addedNodes.forEach(node => { if (node.isConnected) eachLangNode(node, translateNode); });
    else if (change.type === 'characterData') translateNode(change.target);
    else { const attr = change.target.getAttributeNode(change.attributeName); if (attr) translateNode(attr); }
  });
  langObserver.takeRecords(); // our own edits
});

function syncScreenLanguage() {
  if (!langObserver) return;
  langObserver.disconnect();
  if (currentAppLang !== 'en') return eachLangNode(document.documentElement, restoreNode);
  refreshPersonNames();
  eachLangNode(document.documentElement, translateNode);
  langObserver.observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: LANG_ATTRIBUTES });
}

// Browser dialogs are not part of the page, so the observer cannot reach them.
if (typeof window !== 'undefined') ['confirm', 'prompt'].forEach(name => {
  const native = window[name]?.bind(window);
  if (native) window[name] = (message, ...rest) => native(currentAppLang === 'en' ? tText(message) : message, ...rest);
});

function toggleAppLanguage(lang) {
  currentAppLang = lang || (currentAppLang === 'th' ? 'en' : 'th');
  localStorage.setItem('dbo_app_lang_v1', currentAppLang);
  syncScreenLanguage();
  if (typeof updateHeaderProfileUI === 'function') updateHeaderProfileUI();
  if (typeof updateNotificationPermissionUI === 'function') updateNotificationPermissionUI();
  if (typeof renderParentView === 'function') renderParentView();
  if (typeof renderWeeklyScheduleView === 'function') renderWeeklyScheduleView();
  refreshAllViews();
}

function applyAppLanguageUI() {
  const isEn = currentAppLang === 'en';
  document.documentElement.lang = currentAppLang;

  // Update language toggle buttons
  const btnTop = document.getElementById('btnHeaderLangToggle');
  if (btnTop) btnTop.textContent = isEn ? 'EN | TH' : 'TH | EN';
  const btnLogin = document.getElementById('btnLoginBoxLangToggle');
  if (btnLogin) btnLogin.textContent = isEn ? 'EN | TH' : 'TH | EN';
  document.querySelectorAll('.dbo-lang-toggle-label').forEach(el => {
    el.textContent = isEn ? 'EN | TH' : 'TH | EN';
  });

  // Translate elements with data-i18n attribute
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    const txt = tLang(key);
    if (txt) {
      if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
        el.placeholder = txt;
      } else if (txt.includes('<') && txt.includes('>')) {
        el.innerHTML = txt;
      } else {
        el.textContent = txt;
      }
    }
  });

  // Update localized placeholders
  const phMap = {
    'regFullName': isEn ? 'e.g. Alex Smith' : 'เช่น ด.ช. ธนกร พัฒนาดี',
    'regNickName': isEn ? 'e.g. Alex' : 'เช่น น้องเจเจ',
    'regAge': isEn ? 'e.g. 10 years' : 'เช่น 10 ปี',
    'regSchool': isEn ? 'e.g. Techawit School...' : 'เช่น โรงเรียนเตชะวิทย์...',
    'regParentName': isEn ? 'e.g. Parent Name' : 'เช่น คุณแม่ธนกร',
    'regParentPhone': isEn ? '08x-xxx-xxxx (10 digits)' : '08x-xxx-xxxx (10 หลัก)',
    'parentPhoneInput': isEn ? 'e.g. 081-234-5678' : 'เช่น 081-234-5678'
  };
  Object.entries(phMap).forEach(([id, ph]) => {
    const inp = document.getElementById(id);
    if (inp) inp.placeholder = ph;
  });

  const demoBadge = document.querySelector('.demo-banner span');
  if (demoBadge) demoBadge.textContent = tLang('header_demo_badge');
  const testDemoBanner = document.getElementById('testDemoModeBanner');
  if (testDemoBanner) testDemoBanner.textContent = isEn ? 'Test Mode · Isolated from live production data' : 'โหมดทดสอบ · ใช้ข้อมูลแยกจากระบบจริง';
  const installAppBtn = document.querySelector('#btnOpenInstallModal span');
  if (installAppBtn) installAppBtn.textContent = tLang('header_install');

  // Login Box
  const loginH1 = document.querySelector('#parent-login-box .workspace-title h1');
  if (loginH1) loginH1.textContent = tLang('login_title');
  const loginP = document.querySelector('#parent-login-box .workspace-title p');
  if (loginP) loginP.textContent = tLang('login_subtitle');
  const loginPhoneLabel = document.querySelector('label[for="parentPhoneInput"], label[for="loginPhone"]');
  if (loginPhoneLabel) loginPhoneLabel.textContent = tLang('login_phone_label');
  const loginBtnSpan = document.querySelector('#btnLoginSubmit span');
  if (loginBtnSpan) loginBtnSpan.textContent = tLang('login_btn');
  const loginLinkBtnSpan = document.querySelector('#btnOpenLinkModal span');
  if (loginLinkBtnSpan) loginLinkBtnSpan.textContent = tLang('login_link_btn');
  const loginTodaySpan = document.querySelector('#btnLoginViewTodayBoard span');
  if (loginTodaySpan) loginTodaySpan.textContent = tLang('login_today_btn');

  // Dashboard static cards & headers
  // Quota card labels
  const isLoggedMonthly = (typeof loggedInStudent !== 'undefined' && loggedInStudent && loggedInStudent.courseType === 'monthly');
  const quotaHeaderLabel = document.getElementById('dash-quota-card-title') || document.querySelector('.player-quota .text-nike-ink.uppercase');
  if (quotaHeaderLabel) {
    quotaHeaderLabel.textContent = isLoggedMonthly
      ? (isEn ? 'Monthly Check-ins' : 'เช็คชื่อเข้าซ้อมรอบเดือนนี้')
      : tLang('remaining_quota_label');
  }
  const quotaUnitLabel = document.getElementById('dash-quota-unit') || document.querySelector('.player-quota .text-sm.font-bold.text-nike-mute');
  if (quotaUnitLabel) quotaUnitLabel.textContent = tLang('sessions_unit');


  // Sibling Modal Static Labels
  const sibModalH2 = document.querySelector('#siblingSelectModal [data-i18n="sibling_modal_title"]');
  if (sibModalH2) sibModalH2.textContent = tLang('sibling_modal_title');
  const sibModalSub = document.querySelector('#siblingSelectModal [data-i18n="sibling_modal_subtitle"]');
  if (sibModalSub) sibModalSub.textContent = tLang('sibling_modal_subtitle');
  const sibModalCloseBtn = document.querySelector('#siblingSelectModal [data-i18n="close_btn"]');
  if (sibModalCloseBtn) sibModalCloseBtn.textContent = tLang('close_btn');

  // Bank Info Labels
  const bankHolderEl = document.querySelector('[data-i18n="bank_account_holder"]');
  if (bankHolderEl) bankHolderEl.textContent = tLang('bank_account_holder');
  const bankHolderShortEl = document.querySelector('[data-i18n="bank_account_holder_short"]');
  if (bankHolderShortEl) bankHolderShortEl.textContent = tLang('bank_account_holder_short');
  const bankAccountNameLabel = document.querySelector('[data-i18n="bank_account_name_label"]');
  if (bankAccountNameLabel) bankAccountNameLabel.textContent = tLang('bank_account_name_label');

  // Curriculum Main Section Heading
  const currHeadingSpan = document.querySelector('#weeklyScheduleCardsContainer')?.previousElementSibling?.previousElementSibling?.querySelector('h3 span');
  if (currHeadingSpan) currHeadingSpan.textContent = tLang('weekly_curriculum_main_title');
  const editWkBtnSpan = document.querySelector('#btnEditWeeklySchedule span');
  if (editWkBtnSpan) editWkBtnSpan.textContent = tLang('edit_weekly_schedule_btn');

  // Calendar toggle buttons
  const btnCalW = document.getElementById('btnCalWeekly');
  if (btnCalW) btnCalW.textContent = tLang('cal_btn_weekly');
  const btnCalM = document.getElementById('btnCalMonthly');
  if (btnCalM) btnCalM.textContent = tLang('cal_btn_monthly');
  const btnCalToday = document.getElementById('btnCalToday');
  if (btnCalToday) btnCalToday.textContent = tLang('cal_today_btn');

  // Coach Board tools
  const boardHalfBtn = document.getElementById('btnCourtHalf');
  if (boardHalfBtn) {
    const halfSpan = boardHalfBtn.querySelector('span');
    if (halfSpan) halfSpan.textContent = tLang('board_mode_half');
  }
  const boardFullBtn = document.getElementById('btnCourtFull');
  if (boardFullBtn) {
    const fullSpan = boardFullBtn.querySelector('span');
    if (fullSpan) fullSpan.textContent = tLang('board_mode_full');
  }
  const exportBtn = document.getElementById('btnExportPlay');
  if (exportBtn) {
    const expSpan = exportBtn.querySelector('span');
    if (expSpan) expSpan.textContent = tLang('board_tool_export');
  }
  const resetTokensBtn = document.getElementById('btnResetTokens');
  if (resetTokensBtn) {
    const resSpan = resetTokensBtn.querySelector('span');
    if (resSpan) resSpan.textContent = tLang('board_tool_reset');
  }
  const undoBtn = document.getElementById('btnUndoDraw');
  if (undoBtn) {
    const uSpan = undoBtn.querySelector('span');
    if (uSpan) uSpan.textContent = tLang('board_tool_undo');
  }
  const clearBtn = document.getElementById('btnClearDraw');
  if (clearBtn) {
    const cSpan = clearBtn.querySelector('span');
    if (cSpan) cSpan.textContent = tLang('board_tool_clear');
  }

  // Calculate Fee Display in Registration
  if (typeof calculateFee === 'function') {
    calculateFee();
  }

  if (typeof lucide !== 'undefined') lucide.createIcons();
}

// ========================================================
// 2. Athlete Age & U-Category Calculator (U8/U10/U12/U14/U16/U18)
// ========================================================
function calculateAthleteAgeAndUCategory(student) {
  const isEn = typeof currentAppLang !== 'undefined' && currentAppLang === 'en';
  if (!student) return { age: null, ageText: '', uCategory: isEn ? 'Birthday Pending' : 'ยังไม่ระบุวันเกิด', birthYear: null };
  let age = null;
  let birthYear = null;

  if (student.birthDate && /^\d{4}-\d{2}-\d{2}$/.test(student.birthDate)) {
    const [y, m, d] = student.birthDate.split('-').map(Number);
    birthYear = y;
    const now = new Date();
    age = now.getFullYear() - y;
  } else if (student.age && Number(student.age) > 0) {
    age = Number(student.age);
    birthYear = new Date().getFullYear() - age;
  }

  if (age === null || isNaN(age) || age <= 0) {
    return { age: null, ageText: '', uCategory: isEn ? 'Birthday Pending' : 'รอระบุวันเกิด', birthYear: null };
  }

  let uCat = 'Open';
  if (age <= 8) uCat = 'U8';
  else if (age <= 10) uCat = 'U10';
  else if (age <= 12) uCat = 'U12';
  else if (age <= 14) uCat = 'U14';
  else if (age <= 16) uCat = 'U16';
  else if (age <= 18) uCat = 'U18';

  return { age, ageText: isEn ? `${age} yrs` : `${age} ปี`, uCategory: uCat, birthYear };
}

function maskCitizenId(cid) {
  if (!cid) return 'ยังไม่ระบุ';
  const clean = String(cid).replace(/\D/g, '');
  if (clean.length < 13) return clean;
  return `${clean[0]}-${clean.slice(1, 5)}-xxxxx-${clean.slice(10, 12)}-${clean[12]}`;
}

// ========================================================
// 3. PDPA First-Login Consent Modal & Audit Log
// ========================================================
function checkAndPromptPdpaConsent() {
  if (!loggedInStudent || isCoachAuth) return;
  const family = (typeof getLinkedStudents === 'function') ? getLinkedStudents(loggedInStudent) : [loggedInStudent];
  const hasConsented = family.some(s => s && s.pdpaConsentAcceptedAt);
  if (hasConsented) return;

  const modal = document.getElementById('pdpaConsentModal');
  if (modal) {
    const nameLabel = document.getElementById('pdpaStudentNamesLabel');
    if (nameLabel) {
      nameLabel.textContent = family.map(s => `น้อง ${s.name}`).join(', ');
    }
    modal.classList.remove('hidden');
    if (typeof lucide !== 'undefined') lucide.createIcons();
  }
}

function acceptPdpaConsent() {
  const chk = document.getElementById('pdpaConsentCheckbox') || document.getElementById('pdpaAcceptCheckbox');
  if (chk && !chk.checked) {
    if (typeof showToast === 'function') showToast('กรุณาติ๊กถูกเพื่อยืนยันความยินยอม PDPA ก่อนดำเนินการต่อครับ');
    return;
  }

  const nowTs = Date.now();
  const nowIso = new Date().toISOString();
  const family = (typeof getLinkedStudents === 'function' && loggedInStudent) ? getLinkedStudents(loggedInStudent) : (loggedInStudent ? [loggedInStudent] : []);

  family.forEach(s => {
    s.pdpaConsentAcceptedAt = nowIso;
    s.pdpaConsentTimestamp = nowTs;
    s.pdpaConsentVersion = 'DBO-PDPA-2026-v1';
  });

  if (loggedInStudent) {
    loggedInStudent.pdpaConsentAcceptedAt = nowIso;
    localStorage.setItem('dbo_parent_logged_v14', JSON.stringify(loggedInStudent));
  }
  localStorage.setItem('dbo_students_v14', JSON.stringify(students));

  const modal = document.getElementById('pdpaConsentModal');
  if (modal) modal.classList.add('hidden');

  if (typeof saveState === 'function') {
    saveState(true, `ผู้ปกครองยืนยันความยินยอม PDPA (${family.map(s => s.name).join(', ')})`, true);
  }
  if (typeof renderParentView === 'function') renderParentView();
  if (typeof showToast === 'function') showToast('บันทึกหลักฐานความยินยอม PDPA เรียบร้อยแล้ว ขอบคุณครับ');
}

// ========================================================
// 4. Logout All Devices (Revoke Session Across All Phones/iPads)
// ========================================================
async function parentLogoutAllDevices() {
  if (!loggedInStudent) {
    if (typeof parentLogout === 'function') parentLogout();
    return;
  }

  const family = (typeof getLinkedStudents === 'function') ? getLinkedStudents(loggedInStudent) : [loggedInStudent];
  const names = family.map(s => `น้อง ${s.name}`).join(', ');
  if (!confirm(`ยืนยัน "ออกจากระบบทุกเครื่อง (Logout All Devices)" สำหรับบัญชีของ ${names} หรือไม่?\n\nมือถือและ iPad ทุกเครื่องที่ล็อกอินค้างไว้จะถูกบังคับออกจากระบบทันที`)) {
    return;
  }

  if (isCloudMode() && !(await callAuthApi('logout_all', {}))?.ok) {
    showToast('ออกจากระบบทุกเครื่องไม่สำเร็จ กรุณาตรวจอินเทอร์เน็ตแล้วลองใหม่');
    return;
  }

  const revokeTs = Date.now();
  const phoneClean = (loggedInStudent.phone || '').replace(/\D/g, '');

  family.forEach(s => {
    s.sessionRevokedAt = revokeTs;
  });

  localStorage.setItem('dbo_students_v14', JSON.stringify(students));
  localStorage.setItem('dbo_my_device_login_ts', String(revokeTs - 5000));

  // Other tabs leave now; other devices leave on their next sync
  const revokePayload = {
    senderId: window.dboClientId || 'dbo_peer',
    type: 'FORCE_LOGOUT_ALL_DEVICES',
    phone: phoneClean,
    studentIds: family.map(s => Number(s.id)),
    revokedAt: revokeTs
  };

  if (window.dboRealtimeBC) {
    try { window.dboRealtimeBC.postMessage(revokePayload); } catch (e) {}
  }

  if (typeof parentLogout === 'function') parentLogout();
  if (typeof showToast === 'function') showToast('สั่งออกจากระบบทุกเครื่อง (มือถือ / iPad ทุกอุปกรณ์) เรียบร้อยแล้ว');
}

// ========================================================
// 5. Athlete Competition Info Modal (Full Name, BirthDate, Citizen ID, Enrolled Days)
// ========================================================
function openAthleteProfileModal(studentId) {
  const targetId = studentId != null ? Number(studentId) : (loggedInStudent ? Number(loggedInStudent.id) : null);
  const st = students.find(s => Number(s.id) === targetId);
  if (!st) return;

  const idEl = document.getElementById('athleteModalStudentId');
  if (idEl) idEl.value = st.id;

  const titleEl = document.getElementById('athleteModalTitle') || document.getElementById('athleteModalNickName');
  if (titleEl) titleEl.textContent = `ข้อมูลนักกีฬา & รุ่นอายุ: น้อง ${st.name} (#${st.id})`;

  const fnEl = document.getElementById('athleteModalFullName');
  if (fnEl) fnEl.value = st.fullName || '';

  const bdEl = document.getElementById('athleteModalBirthDate');
  if (bdEl) bdEl.value = st.birthDate || '';

  const cidEl = document.getElementById('athleteModalCitizenId');
  if (cidEl) cidEl.value = st.citizenId || '';

  const schEl = document.getElementById('athleteModalSchool');
  if (schEl) schEl.value = st.school || '';

  const defaultDays = st.courseType === 'saturday' ? ['sat'] : st.courseType === 'both' ? ['mon', 'tue', 'thu', 'sat'] : ['mon', 'tue', 'thu'];
  const enrolled = Array.isArray(st.enrolledDays) && st.enrolledDays.length > 0 ? st.enrolledDays : defaultDays;
  ['mon', 'tue', 'thu', 'sat'].forEach(d => {
    const cb = document.getElementById(`athleteDay-${d}`) || document.getElementById(`athleteDay_${d}`);
    if (cb) cb.checked = enrolled.includes(d);
  });

  updateAthleteModalAgePreview();
  document.getElementById('athleteProfileModal')?.classList.remove('hidden');
  if (typeof lucide !== 'undefined') lucide.createIcons();
}

function closeAthleteProfileModal() {
  document.getElementById('athleteProfileModal')?.classList.add('hidden');
}

function previewAthleteModalUCategory() {
  updateAthleteModalAgePreview();
}

function updateAthleteModalAgePreview() {
  const bDate = document.getElementById('athleteModalBirthDate')?.value || '';
  const previewEl = document.getElementById('athleteModalUCategoryBadge') || document.getElementById('athleteModalUCatPreview');
  if (!previewEl) return;
  if (!bDate) {
    previewEl.textContent = 'รอกรอกวันเกิด (U8–U18)';
    return;
  }
  const info = calculateAthleteAgeAndUCategory({ birthDate: bDate });
  previewEl.textContent = `${info.uCategory} (อายุ ${info.age} ปี • เกิด พ.ศ. ${info.birthYear + 543})`;
}

function saveAthleteProfileModal(e) {
  if (e) e.preventDefault();
  const sid = Number(document.getElementById('athleteModalStudentId')?.value);
  const st = students.find(s => Number(s.id) === sid);
  if (!st) return;

  st.fullName = (document.getElementById('athleteModalFullName')?.value || '').trim();
  st.birthDate = (document.getElementById('athleteModalBirthDate')?.value || '').trim();
  st.citizenId = (document.getElementById('athleteModalCitizenId')?.value || '').replace(/\D/g, '').slice(0, 13);
  const schEl = document.getElementById('athleteModalSchool');
  if (schEl) st.school = (schEl.value || '').trim();

  const selectedDays = [];
  ['mon', 'tue', 'thu', 'sat'].forEach(d => {
    const cb = document.getElementById(`athleteDay-${d}`) || document.getElementById(`athleteDay_${d}`);
    if (cb && cb.checked) selectedDays.push(d);
  });
  if (selectedDays.length > 0) st.enrolledDays = selectedDays;

  const info = calculateAthleteAgeAndUCategory(st);
  if (info.age) st.age = info.age;

  if (!st.pdpaConsentAcceptedAt) {
    st.pdpaConsentAcceptedAt = new Date().toISOString();
  }
  st.pdpaConsentAccepted = true;

  localStorage.setItem('dbo_students_v14', JSON.stringify(students));
  if (loggedInStudent && Number(loggedInStudent.id) === sid) {
    loggedInStudent = st;
    localStorage.setItem('dbo_parent_logged_v14', JSON.stringify(loggedInStudent));
  }

  if (typeof saveState === 'function') {
    saveState(true, `อัปเดตข้อมูลนักกีฬาและรุ่นอายุ: น้อง ${st.name} (${info.uCategory})`, true);
  }

  closeAthleteProfileModal();
  if (typeof renderParentView === 'function') renderParentView();
  if (typeof renderCoachRosterTable === 'function') renderCoachRosterTable();
  if (typeof showToast === 'function') showToast(`บันทึกข้อมูลนักกีฬาของน้อง ${st.name} (${info.uCategory}) เรียบร้อยแล้ว`);
}

// ========================================================
// 6. Instant Payment Slip Submission Receipt Modal (For Parent Screenshot)
// ========================================================
function showSlipSubmissionReceiptModal(receipt) {
  const modal = document.getElementById('slipReceiptConfirmationModal');
  if (!modal) return;

  const refCode = receipt.refId || ('DBO-' + String(Date.now()).slice(-6));
  const nowStr = receipt.submittedAt || (new Date().toLocaleString('th-TH', {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
  }) + ' น.');

  const refEl = document.getElementById('receiptRefId') || document.getElementById('receiptRefCode');
  if (refEl) refEl.textContent = refCode;

  const timeEl = document.getElementById('receiptTime') || document.getElementById('receiptDateTime');
  if (timeEl) timeEl.textContent = nowStr;

  const nameEl = document.getElementById('receiptStudentName');
  if (nameEl) nameEl.textContent = receipt.studentName ? `น้อง ${receipt.studentName}` : '-';

  const pkgEl = document.getElementById('receiptPackageName');
  if (pkgEl) pkgEl.textContent = receipt.packageName || 'ต่อคอร์สเรียน DBO';

  const amtEl = document.getElementById('receiptAmount') || document.getElementById('receiptAmountText');
  if (amtEl) amtEl.textContent = `${Number(receipt.amount || 0).toLocaleString()} บาท`;

  const imgWrapper = document.getElementById('receiptSlipImageWrapper');
  const imgPreview = document.getElementById('receiptSlipPreviewImg') || document.getElementById('receiptSlipThumb');
  if (imgPreview && receipt.slipImage) {
    imgPreview.src = receipt.slipImage;
    imgPreview.classList.remove('hidden');
    if (imgWrapper) imgWrapper.classList.remove('hidden');
  } else {
    if (imgWrapper) imgWrapper.classList.add('hidden');
  }

  modal.classList.remove('hidden');
  if (typeof lucide !== 'undefined') lucide.createIcons();
}

function closeSlipSubmissionReceiptModal() {
  document.getElementById('slipReceiptConfirmationModal')?.classList.add('hidden');
}

