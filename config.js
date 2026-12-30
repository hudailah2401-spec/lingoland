// ใส่ค่าจาก Supabase: Project Settings > API  (ใช้ anon public key เท่านั้น ห้ามใส่ service_role)
window.SUPABASE_URL = "";
window.SUPABASE_ANON_KEY = "";

// ตั้งเป็น true หลังวางไฟล์ assets/audio/lobby-bgm.mp4 / battle-bgm.mp3 (false = เพลงสังเคราะห์ ไม่เกิด 404)
window.LINGO_BGM_FILES = { lobby: true, battle: false };
