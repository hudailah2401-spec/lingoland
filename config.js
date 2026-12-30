// ใส่ค่าจาก Supabase: Project Settings > API  (ใช้ anon public key เท่านั้น ห้ามใส่ service_role)
window.SUPABASE_URL = "https://falvbvjfagtujvwwwcsb.supabase.co";
window.SUPABASE_ANON_KEY = "sb_publishable_j5m1RJ4XqZe7Ns_OL_pFQw_veIXhmvt";

// ตั้งเป็น true หลังวางไฟล์ assets/audio/lobby-bgm.mp4 / battle-bgm.mp3 (false = เพลงสังเคราะห์ ไม่เกิด 404)
window.LINGO_BGM_FILES = { lobby: true, battle: false };
