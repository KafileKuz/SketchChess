import { useEffect, useState } from 'react'

export type Lang = 'en' | 'th' | 'ja' | 'zh' | 'ko' | 'es'

export const LANGS: { code: Lang; label: string }[] = [
  { code: 'en', label: 'EN' },
  { code: 'th', label: 'ไทย' },
  { code: 'ja', label: '日本語' },
  { code: 'zh', label: '中文' },
  { code: 'ko', label: '한국어' },
  { code: 'es', label: 'ES' },
]

type Entry = { en: string; th: string; ja?: string; zh?: string; ko?: string; es?: string }

const DICT = {
  // Nav & Footer
  nav_home: { en: 'Home', th: 'หน้าหลัก', ja: 'ホーム', zh: '首页', ko: '홈', es: 'Inicio' },
  nav_bot: { en: 'Play Bot', th: 'เล่นกับบอท', ja: 'ボット対戦', zh: '人机对战', ko: '봇 대전', es: 'Jugar Bot' },
  nav_puzzle: { en: 'Puzzles', th: 'Puzzle Bot', ja: '詰将棋', zh: '战术题', ko: '퍼즐', es: 'Problemas' },
  nav_online: { en: 'Online', th: 'ออนไลน์', ja: 'オンライン', zh: '在线对战', ko: '온라인', es: 'En línea' },
  nav_live: { en: 'Live', th: 'ไลฟ์สด', ja: 'ライブ', zh: '直播', ko: '라이브', es: 'En vivo' },
  nav_analysis: { en: 'Game Review', th: 'รีวิวเกม', ja: '棋譜解析', zh: '复盘分析', ko: '게임 리뷰', es: 'Revisión' },
  nav_learn: { en: 'Learn', th: 'ฝึกสอน & กฎ', ja: '学ぶ', zh: '教程', ko: '배우기', es: 'Aprender' },
  nav_shop: { en: 'Shop', th: 'ร้านค้า', ja: 'ショップ', zh: '商店', ko: '상점', es: 'Tienda' },
  nav_leaderboard: { en: 'Ranks', th: 'อันดับ', ja: '順位', zh: '排行', ko: '순위', es: 'Ranking' },
  nav_premium: { en: 'Premium', th: 'พรีเมียม', ja: 'プレミアム', zh: '会员充值', ko: '프리미엄', es: 'Premium' },
  nav_settings: { en: 'Settings', th: 'ตั้งค่า', ja: '設定', zh: '设置', ko: '설정', es: 'Ajustes' },
  signin_guest: { en: 'Sign In', th: 'เข้าสู่ระบบ', ja: 'ログイン', zh: '登录', ko: '로그인', es: 'Iniciar sesión' },
  footer: {
    en: 'SketchChess · Craftical Studio · powered by Stockfish 19 (GPLv3)',
    th: 'SketchChess · ผลงานโดย Craftical Studio · ขับเคลื่อนด้วย Stockfish 19 (GPLv3)',
    ja: 'SketchChess · Craftical Studio · Stockfish 19 搭載',
    zh: 'SketchChess · Craftical Studio · Stockfish 19 驱动',
    ko: 'SketchChess · Craftical Studio · Stockfish 19 기반',
    es: 'SketchChess · Craftical Studio · con Stockfish 19',
  },

  // Home
  hero_title_1: { en: 'Chess,', th: 'หมากรุกที่', ja: '手描きの', zh: '手绘墨线', ko: '손으로 그린', es: 'Ajedrez,' },
  hero_title_2: { en: 'Hand-Inked', th: 'วาดด้วยมือ', ja: 'チェス世界', zh: '国际象棋', ko: '체스 스튜디오', es: 'Dibujado a mano' },
  hero_desc: {
    en: 'SketchChess is a cream-paper, ink-drawn chess studio. Play Bullet, Blitz, or Rapid with Opening Book detection, Paper-Rip captures & checkmate cutscenes.',
    th: 'SketchChess คือกระดานหมากรุกลายเส้นหมึกบนกระดาษครีม เล่นได้ทั้ง Bullet, Blitz, Rapid พร้อมสูตรเปิดเกม (Book), เอฟเฟกต์ฉีกกระดาษ และคัตซีนเช็คเมทสุดเท่',
    ja: 'クリーム紙とインク線のチェススタジオ。Bullet・Blitz・Rapid、定跡判定、ペーパーリップ演出を搭載。',
    zh: 'SketchChess 是一款手绘奶油纸风格象棋应用，支持超快棋、开局库识别与撕纸绝杀过场动画。',
    ko: '크림 종이와 잉크 펜 스타일 체스. 불릿/블리츠/래피드, 오프닝 북, 페이퍼 립 연출을 즐겨보세요.',
    es: 'Estudio de ajedrez dibujado en tinta y papel crema. Juega Bullet, Blitz o Rapid con libro de aperturas y efectos al rasgar papel.',
  },
  hero_play: { en: 'Play vs Bot', th: 'เริ่มเล่นเลย', ja: '対局する', zh: '开始对战', ko: '봇과 대국', es: 'Jugar vs Bot' },
  hero_puzzles: { en: 'Try Puzzles', th: 'ลองโจทย์ Puzzle', ja: 'パズルを解く', zh: '挑战战术题', ko: '퍼즐 풀기', es: 'Probar Problemas' },
  card_bot_t: { en: 'Play vs Bot', th: 'เล่นกับบอท', ja: 'ボット対戦', zh: '人机对战', ko: '봇 대전', es: 'Jugar vs Bot' },
  card_bot_d: { en: '8 levels from Sketch Novice to full-power Stockfish 19', th: '8 ระดับ ตั้งแต่ลูกเจี๊ยบหมึกถึง Stockfish 19 เต็มกำลัง', ja: '初心者からStockfish 19本気まで8段階', zh: '8个等级，从新手到满血 Stockfish 19', ko: '입문부터 Stockfish 19까지 8단계', es: '8 niveles hasta Stockfish 19 al máximo' },
  card_puzzle_t: { en: 'Puzzle Bot', th: 'Puzzle Bot', ja: 'パズルボット', zh: '战术谜题', ko: '퍼즐 봇', es: 'Puzzle Bot' },
  card_puzzle_d: { en: 'Chess.com-style tactical puzzles with opponent blunder replay & live Stockfish generator', th: 'โจทย์แท็กติกสไตล์ Chess.com เดินตาพลาดให้ดูก่อน พร้อมบอทสร้างโจทย์สด' },
  card_online_t: { en: 'Play Online', th: 'เล่นออนไลน์', ja: 'オンライン', zh: '在线对战', ko: '온라인 대전', es: 'Jugar en línea' },
  card_online_d: { en: 'Create a room, share a 6-digit code, and play live with friends', th: 'สร้างห้อง แชร์รหัสห้อง 6 หลัก เล่นกับเพื่อนทันที' },
  card_local_t: { en: 'Pass & Play', th: '2 คนเครื่องเดียว', ja: '2人対戦', zh: '双人同屏', ko: '2인 대전', es: 'Pasar y jugar' },
  card_local_d: { en: 'Two players face-to-face on the same board', th: 'นั่งเล่นกับเพื่อนบนจอเดียวกัน' },
  card_analysis_t: { en: 'Game Review', th: 'รีวิวเกม', ja: '棋譜解析', zh: '复盘分析', ko: '게임 리뷰', es: 'Revisión' },
  card_analysis_d: { en: 'Full evaluation graph, move accuracy & Brilliant-to-Blunder breakdown', th: 'ให้คะแนนทุกตา Brilliant ถึง Blunder พร้อมกราฟความได้เปรียบ' },
  card_learn_t: { en: 'Learn & Effects', th: 'ฝึกสอน & ลูกเล่น', ja: 'レッスン・演出', zh: '教程与特效', ko: '학습 및 효과', es: 'Aprender y Efectos' },
  card_learn_d: { en: 'Interactive playable lessons, piece effects & scoring rules', th: 'โหมดสอนเล่นจริง เอฟเฟกต์หมาก มีม และกฎให้คะแนน' },
  card_shop_t: { en: 'Ink Shop', th: 'ร้านค้าเอฟเฟกต์', ja: 'ショップ', zh: '特效商店', ko: '상점', es: 'Tienda de Tinta' },
  card_shop_d: { en: 'Spend Ink Coins on 36 Paper-Rip, Capture & Move Outline styles', th: 'ใช้เหรียญหมึกซื้อเอฟเฟกต์เช็คเมท กินหมาก และเส้นขอบ 36 แบบ' },

  // Play & Controls
  white_to_move: { en: 'White to move', th: 'ตาขาวเดิน', ja: '白の手番', zh: '白方走棋', ko: '백 차례', es: 'Juegan blancas' },
  black_to_move: { en: 'Black to move', th: 'ตาดำเดิน', ja: '黒の手番', zh: '黑方走棋', ko: '흑 차례', es: 'Juegan negras' },
  in_check: { en: ' — Check!', th: ' — โดนรุก!', ja: ' — 王手！', zh: ' — 将军！', ko: ' — 체크!', es: ' — ¡Jaque!' },
  checkmate_w: { en: 'Checkmate! White wins', th: 'รุกจน! ขาวชนะ', ja: '詰み！白の勝ち', zh: '将杀！白方胜', ko: '체크메이트! 백 승리', es: '¡Jaque mate! Ganan blancas' },
  checkmate_b: { en: 'Checkmate! Black wins', th: 'รุกจน! ดำชนะ', ja: '詰み！黒の勝ち', zh: '将杀！黑方胜', ko: '체크메이트! 흑 승리', es: '¡Jaque mate! Ganan negras' },
  stalemate: { en: 'Stalemate (Draw)', th: 'อับ (เสมอ)' },
  draw_rep: { en: 'Draw (Threefold Repetition)', th: 'เสมอ (ซ้ำ 3 ครั้ง)' },
  draw_insuf: { en: 'Draw (Insufficient Material)', th: 'เสมอ (หมากไม่พอ)' },
  draw_50: { en: 'Draw (50-move rule)', th: 'เสมอ (กฎ 50 ตา)' },
  timeout_title: { en: 'Time Out!', th: 'หมดเวลา!', ja: '時間切れ！', zh: '超时！', ko: '시간 초과!', es: '¡Tiempo agotado!' },
  bot_level: { en: 'Bot Level', th: 'ระดับบอท', ja: 'ボット強さ', zh: '电脑等级', ko: '봇 레벨', es: 'Nivel del Bot' },
  play_white: { en: 'Play White', th: 'เล่นขาว', ja: '白で指す', zh: '执白', ko: '백으로 플레이', es: 'Jugar Blancas' },
  play_black: { en: 'Play Black', th: 'เล่นดำ', ja: '黒で指す', zh: '执黑', ko: '흑으로 플레이', es: 'Jugar Negras' },
  flip: { en: 'Flip', th: 'พลิก', ja: '反転', zh: '翻转', ko: '뒤집기', es: 'Girar' },
  undo: { en: 'Undo', th: 'ย้อน', ja: '待った', zh: '悔棋', ko: '무르기', es: 'Deshacer' },
  new_game: { en: 'New Game', th: 'เริ่มใหม่', ja: '新規対局', zh: '新对局', ko: '새 게임', es: 'Nueva partida' },
  resign: { en: 'Resign', th: 'ยอมแพ้', ja: '投了', zh: '认输', ko: '기권', es: 'Rendirse' },
  settings: { en: 'Settings', th: 'ตั้งค่า', ja: '設定', zh: '设置', ko: '설정', es: 'Ajustes' },
  set_premove: { en: 'Premove', th: 'Premove (เดินล่วงหน้า)', ja: 'プリムーブ', zh: '预走棋 (Premove)', ko: '프리무브', es: 'Premove' },
  set_coach: { en: 'Move Quality Badges + Square Tint', th: 'ป้ายคุณภาพตาเดิน + สีช่อง', ja: '手の評価バッジ', zh: '走法质量徽章', ko: '수 평가 배지', es: 'Insignias de jugada' },
  set_fx: { en: 'Piece Effects (Fork, Sniper, Paper Rip...)', th: 'ลูกเล่นหมาก (Fork, Sniper, ฉีกกระดาษ...)', ja: '手描きエフェクト', zh: '手绘特效', ko: '손그림 이펙트', es: 'Efectos visuales' },
  set_sound: { en: 'Sound Effects', th: 'เสียงเอฟเฟกต์', ja: '効果音', zh: '音效', ko: '효과음', es: 'Sonido' },
  set_anim: { en: 'Animation Speed', th: 'ความเร็วแอนิเมชัน', ja: 'アニメ速度', zh: '动画速度', ko: '애니메이션 속도', es: 'Velocidad' },
  hint_controls: { en: 'Right-drag = Arrows (Shift green · Ctrl yellow · Alt blue) · Right-click = Circle · Knights draw L', th: 'คลิกขวาลาก = ลูกศร (Shift เขียว · Ctrl เหลือง · Alt น้ำเงิน) · คลิกขวาช่องเดียว = วงกลม · ม้าเป็นตัว L' },
  you: { en: 'You', th: 'คุณ', ja: 'あなた', zh: '你', ko: '나', es: 'Tú' },
  analyze_game: { en: 'Game Review', th: 'รีวิวเกม', ja: '棋譜解析', zh: '复盘分析', ko: '게임 리뷰', es: 'Revisión' },

  // Game Over Modal
  win_title: { en: 'You Won!', th: 'ชนะแล้ว!', ja: '勝利！', zh: '获胜！', ko: '승리!', es: '¡Ganaste!' },
  loss_title: { en: 'You Lost', th: 'แพ้แล้ว', ja: '敗北', zh: '落败', ko: '패배', es: 'Perdiste' },
  draw_title: { en: 'Draw!', th: 'เสมอ!', ja: '引き分け', zh: '和棋', ko: '무승부', es: '¡Tablas!' },
  white_wins: { en: 'White Wins!', th: 'ขาวชนะ!', ja: '白の勝ち！', zh: '白方胜！', ko: '백 승리!', es: '¡Ganan blancas!' },
  black_wins: { en: 'Black Wins!', th: 'ดำชนะ!', ja: '黒の勝ち！', zh: '黑方胜！', ko: '흑 승리!', es: '¡Ganan negras!' },
  earned_coins: { en: 'Earned', th: 'ได้รับ' },
  ink_coins: { en: 'Ink Coins', th: 'เหรียญหมึก', ja: 'インクコイン', zh: '墨水币', ko: '잉크 코인', es: 'Monedas' },
  analyze_detail: { en: 'Game Review', th: 'รีวิวเกม', ja: '棋譜解析', zh: '复盘分析', ko: '게임 리뷰', es: 'Revisión' },
  rematch: { en: 'Rematch', th: 'เล่นอีกครั้ง', ja: '再戦', zh: '再战一局', ko: '재대결', es: 'Revancha' },
  view_board: { en: 'View Board', th: 'ดูบอร์ดต่อ', ja: '盤面を見る', zh: '查看棋盘', ko: '보드 보기', es: 'Ver tablero' },

  // Puzzles
  pz_curated: { en: 'Curated (Instant)', th: 'โจทย์คัดสรร (ทันที)' },
  pz_bot: { en: 'Live Stockfish Bot', th: 'บอทสร้างสด' },
  pz_player_bank: { en: 'Saved Blunders', th: 'โจทย์จากเกมจริง' },
  pz_rating: { en: 'Rating', th: 'เรตติ้ง', ja: 'レート', zh: '积分', ko: '레이팅', es: 'Elo' },
  pz_streak: { en: 'Streak', th: 'สตรีค' },
  pz_best: { en: 'Best', th: 'สูงสุด' },
  pz_opp_blunder: { en: 'Watch opponent’s move…', th: 'ดูตาเดินพลาดของคู่แข่ง…' },
  pz_find_w: { en: 'White to move — Find the winning tactic!', th: 'ขาวเดิน — หาตาเดินชนะให้เจอ!' },
  pz_find_b: { en: 'Black to move — Find the winning tactic!', th: 'ดำเดิน — หาตาเดินชนะให้เจอ!' },
  pz_ok: { en: 'Correct! Keep going…', th: 'ถูกต้อง! เดินต่อเลย…' },
  pz_fail: { en: 'Not quite — try another move', th: 'ยังไม่ใช่นะ ลองตาอื่นดู' },
  pz_done: { en: 'Puzzle Solved! (+15 Ink Coins)', th: 'แก้โจทย์สำเร็จ! (+15 เหรียญหมึก)' },
  pz_done_help: { en: 'Puzzle Complete (with hint)', th: 'จบโจทย์ (ใช้ตัวช่วย)' },
  pz_theme: { en: 'Theme', th: 'ธีม' },
  pz_hint: { en: 'Hint', th: 'คำใบ้' },
  pz_solution: { en: 'Solution', th: 'เฉลย' },
  pz_next: { en: 'Next Puzzle', th: 'โจทย์ถัดไป' },
  pz_hard: { en: 'Hard Mode (3-move combos, deeper search)', th: 'โหมดยาก (โจทย์ยาว 3 ตา, คิดลึกขึ้น)' },
  pz_note: { en: 'Every curated puzzle replays the opponent’s mistake first so you see the threat. Any saved blunders from Game Review also enter your puzzle bank!', th: 'ทุกโจทย์จะเดินตาพลาดของคู่แข่งให้ดูก่อนเหมือน Chess.com และตา Blunder จาก Game Review จะถูกเก็บเป็นโจทย์ฝึกซ้อมด้วย' },

  // Shop
  shop_title: { en: 'SketchChess Ink Shop', th: 'ร้านค้าเอฟเฟกต์ SketchChess', ja: 'インクショップ', zh: '墨水特效商店', ko: '잉크 상점', es: 'Tienda de Tinta' },
  shop_how: { en: 'Earn Ink Coins: Win +50 · Draw +20 · Finish +10 · Brilliant +15 · Puzzle +15 · Lesson +25', th: 'วิธีหาเหรียญหมึก: ชนะ +50 · เสมอ +20 · เล่นจบ +10 · Brilliant +15 · Puzzle +15 · ผ่านบทเรียน +25' },
  shop_preview: { en: 'Effect Preview', th: 'ตัวอย่างเอฟเฟกต์' },
  shop_replay: { en: 'Replay Effect', th: 'เล่นซ้ำ' },
  shop_btn_preview: { en: 'Preview', th: 'ดูตัวอย่าง' },
  shop_btn_buy: { en: 'Buy', th: 'ซื้อ' },
  shop_btn_equip: { en: 'Equip', th: 'ใช้งาน' },
  shop_btn_equipped: { en: 'Equipped', th: 'กำลังใช้อยู่' },
  shop_btn_unlocked: { en: 'Unlocked', th: 'ปลดล็อกแล้ว' },
  shop_cat_finisher: { en: 'Checkmate Finisher', th: 'เอฟเฟกต์เช็คเมท' },
  shop_cat_meme: { en: 'Meme Pack', th: 'แพ็กมีม' },

  // Auth & Profile
  auth_title: { en: 'Sign In to SketchChess', th: 'เข้าสู่ระบบ SketchChess', ja: 'SketchChess にログイン', zh: '登录 SketchChess', ko: 'SketchChess 로그인', es: 'Inicia sesión en SketchChess' },
  auth_signup_title: { en: 'Create SketchChess Account', th: 'สมัครสมาชิก SketchChess', ja: '新規アカウント作成', zh: '注册 SketchChess 账号', ko: 'SketchChess 회원가입', es: 'Crear cuenta SketchChess' },
  auth_profile: { en: 'Player Profile', th: 'โปรไฟล์ผู้เล่น', ja: 'プロフィール', zh: '个人资料', ko: '프로필', es: 'Perfil' },
  auth_guest: { en: 'Guest', th: 'Guest' },
  auth_login: { en: 'Sign In', th: 'เข้าสู่ระบบ', ja: 'ログイン', zh: '登录', ko: '로그인', es: 'Iniciar sesión' },
  auth_signup: { en: 'Sign Up', th: 'สมัครสมาชิก', ja: '新規登録', zh: '注册', ko: '회원가입', es: 'Registrarse' },
  auth_nickname: { en: 'Nickname (optional)', th: 'ชื่อเล่น (ไม่ใส่ก็ได้)' },
  auth_displayname: { en: 'Display Name', th: 'ชื่อที่แสดงในกระดาน' },
  auth_email: { en: 'Email', th: 'อีเมล' },
  auth_password: { en: 'Password', th: 'รหัสผ่าน' },
  auth_go_guest: { en: 'Play as Guest Now', th: 'เข้าเล่นแบบ Guest ทันที', ja: 'ゲストで遊ぶ', zh: '以游客身份试玩', ko: '게스트로 시작', es: 'Jugar como invitado' },
  auth_guest_badge: { en: 'Guest Account (temporary session)', th: 'บัญชี Guest (เล่นชั่วคราว)' },
  auth_guest_tip: { en: 'Playing as Guest — Sign out and create an email account anytime to save your profile across devices.', th: 'กำลังเล่นแบบ Guest — หากต้องการบันทึกบัญชีข้ามเครื่อง สามารถออกจากระบบแล้วสมัครสมาชิกด้วยอีเมลได้' },
  auth_signout: { en: 'Sign Out', th: 'ออกจากระบบ', ja: 'ログアウト', zh: '退出登录', ko: '로그아웃', es: 'Cerrar sesión' },
  auth_close: { en: 'Close', th: 'ปิด' },

  // Online
  on_title: { en: 'Play Online with Friends', th: 'เล่นออนไลน์กับเพื่อน' },
  on_create: { en: 'Create Room & Invite Link', th: 'สร้างห้อง & รับลิงก์ชวนเพื่อน' },
  on_join: { en: 'Join Friend’s Room', th: 'เข้าร่วมห้องเพื่อน' },
  on_enter: { en: 'Join Room', th: 'เข้าห้อง' },
  on_copy: { en: 'Copy Invite Link', th: 'คัดลอกลิงก์ชวนเพื่อน' },
  on_copied: { en: 'Link Copied!', th: 'คัดลอกลิงก์แล้ว!' },
  on_back: { en: 'Back to Lobby', th: 'กลับล็อบบี้' },

  // Analysis / Game Review
  an_title: { en: 'Game Review', th: 'รีวิวเกม' },
  an_accuracy: { en: 'Accuracy', th: 'ความแม่นยำ' },
  an_white: { en: 'White', th: 'ขาว' },
  an_black: { en: 'Black', th: 'ดำ' },
  an_best: { en: 'Best move', th: 'ตาที่ดีที่สุด' },
  an_line: { en: 'Stockfish line', th: 'แผนของ Stockfish' },
  an_paste: { en: 'Paste PGN to Analyze', th: 'วาง PGN เพื่อวิเคราะห์' },
  an_btn: { en: 'Analyze', th: 'วิเคราะห์' },

  // Learn
  learn_tab_lessons: { en: 'Interactive Lessons', th: 'โหมดฝึกสอน (เล่นจริง)' },
  learn_tab_fx: { en: 'Effects, Memes & Rules', th: 'ลูกเล่น มีม & กฎให้คะแนน' },
  learn_hint: { en: 'Hint', th: 'คำใบ้' },
  learn_retry: { en: 'Reset', th: 'ลองใหม่' },
  learn_next: { en: 'Next Lesson', th: 'บทถัดไป' },
} as const satisfies Record<string, Entry>

export type Key = keyof typeof DICT

const KEY = 'paper.lang'
const VALID: Lang[] = ['en', 'th', 'ja', 'zh', 'ko', 'es']
let currentLang: Lang = (() => {
  try {
    const v = localStorage.getItem(KEY) as Lang
    return VALID.includes(v) ? v : 'en'
  } catch { return 'en' }
})()

const subs = new Set<() => void>()
export const getLang = (): Lang => currentLang
export const setLang = (l: Lang) => {
  currentLang = l
  localStorage.setItem(KEY, l)
  subs.forEach((f) => f())
}
export const t = (k: Key, lang: Lang = currentLang): string => {
  const row: Entry = DICT[k]
  return row[lang] ?? row.en
}

export function useLang() {
  const [, tick] = useState(0)
  useEffect(() => {
    const f = () => tick((x) => x + 1)
    subs.add(f)
    return () => { subs.delete(f) }
  }, [])
  return { lang: currentLang, setLang, t: (k: Key) => t(k, currentLang) }
}
