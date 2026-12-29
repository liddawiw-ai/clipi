// Short-video terminology must be localized directly, not by literal machine
// translation (e.g. "feed" means a video timeline, never animal feed).
import {extendedGuestRows} from './extended-locales.mjs';
const keys=['ابدأ البث','لك','أتابعهم','تفضيلات الفيديوهات','اكتشاف الفيديوهات','تشغيل الصوت','كتم الصوت','مشاركة الفيديو','مشاركة','تسوّق','عرض الملف الشخصي','التنقل داخل الفيديو','استئناف الفيديو','إيقاف الفيديو مؤقتًا','صاحب المقطع'];
const rows={
 ...extendedGuestRows,
 ar:'ابدأ البث|لك|أتابعهم|تفضيلات الفيديوهات|اكتشاف الفيديوهات|تشغيل الصوت|كتم الصوت|مشاركة الفيديو|مشاركة|تسوّق|عرض الملف الشخصي|التنقل داخل الفيديو|استئناف الفيديو|إيقاف الفيديو مؤقتًا|صاحب المقطع',
 en:'Go Live|For You|Following|Feed preferences|Discover videos|Turn sound on|Mute sound|Share video|Share|Shop|View profile|Seek video|Resume video|Pause video|Creator',
 es:'En directo|Para ti|Siguiendo|Preferencias del feed|Descubrir vídeos|Activar sonido|Silenciar|Compartir vídeo|Compartir|Tienda|Ver perfil|Avanzar vídeo|Reanudar vídeo|Pausar vídeo|Creador',
 fr:'En direct|Pour vous|Abonnements|Préférences du fil|Découvrir des vidéos|Activer le son|Couper le son|Partager la vidéo|Partager|Boutique|Voir le profil|Parcourir la vidéo|Reprendre la vidéo|Mettre en pause|Créateur',
 de:'Live gehen|Für dich|Gefolgt|Feed-Einstellungen|Videos entdecken|Ton einschalten|Stummschalten|Video teilen|Teilen|Shop|Profil ansehen|Video durchsuchen|Video fortsetzen|Video pausieren|Ersteller',
 pt:'Ao vivo|Para você|Seguindo|Preferências do feed|Descobrir vídeos|Ativar som|Silenciar|Compartilhar vídeo|Compartilhar|Loja|Ver perfil|Avançar vídeo|Retomar vídeo|Pausar vídeo|Criador',
 it:'Vai in diretta|Per te|Seguiti|Preferenze del feed|Scopri video|Attiva audio|Disattiva audio|Condividi video|Condividi|Negozio|Visualizza profilo|Scorri video|Riprendi video|Metti in pausa|Creator',
 tr:'Canlı yayın|Sana özel|Takip edilenler|Akış tercihleri|Videoları keşfet|Sesi aç|Sesi kapat|Videoyu paylaş|Paylaş|Mağaza|Profili görüntüle|Videoda ilerle|Videoyu sürdür|Videoyu duraklat|İçerik üreticisi',
 ru:'В эфир|Для вас|Подписки|Настройки ленты|Найти видео|Включить звук|Выключить звук|Поделиться видео|Поделиться|Магазин|Открыть профиль|Перемотка видео|Продолжить видео|Пауза|Автор',
 uk:'В ефір|Для вас|Підписки|Налаштування стрічки|Знайти відео|Увімкнути звук|Вимкнути звук|Поділитися відео|Поділитися|Магазин|Переглянути профіль|Прокрутка відео|Продовжити відео|Призупинити відео|Автор',
 pl:'Na żywo|Dla Ciebie|Obserwowani|Ustawienia kanału|Odkrywaj filmy|Włącz dźwięk|Wycisz|Udostępnij film|Udostępnij|Sklep|Wyświetl profil|Przewiń film|Wznów film|Wstrzymaj film|Twórca',
 nl:'Ga live|Voor jou|Volgend|Feedvoorkeuren|Ontdek video’s|Geluid aan|Geluid uit|Video delen|Delen|Winkel|Profiel bekijken|Video doorspoelen|Video hervatten|Video pauzeren|Maker',
 fa:'پخش زنده|برای شما|دنبال‌شده‌ها|تنظیمات فید|کشف ویدیوها|روشن کردن صدا|بی‌صدا کردن|اشتراک‌گذاری ویدیو|اشتراک‌گذاری|فروشگاه|دیدن نمایه|جابه‌جایی در ویدیو|ادامهٔ ویدیو|مکث ویدیو|سازنده',
 ur:'لائیو جائیں|آپ کے لیے|زیرِ پیروی|فیڈ کی ترجیحات|ویڈیوز دریافت کریں|آواز آن کریں|آواز بند کریں|ویڈیو شیئر کریں|شیئر کریں|دکان|پروفائل دیکھیں|ویڈیو آگے پیچھے کریں|ویڈیو دوبارہ چلائیں|ویڈیو روکیں|تخلیق کار',
 he:'שידור חי|בשבילך|במעקב|העדפות הפיד|גילוי סרטונים|הפעל צליל|השתק|שתף סרטון|שתף|חנות|הצג פרופיל|דילוג בסרטון|המשך סרטון|השהה סרטון|יוצר',
 hi:'लाइव जाएँ|आपके लिए|फ़ॉलो किए गए|फ़ीड प्राथमिकताएँ|वीडियो खोजें|आवाज़ चालू करें|म्यूट करें|वीडियो शेयर करें|शेयर|दुकान|प्रोफ़ाइल देखें|वीडियो आगे-पीछे करें|वीडियो जारी रखें|वीडियो रोकें|निर्माता',
 bn:'লাইভ যান|আপনার জন্য|অনুসরণ করছেন|ফিডের পছন্দ|ভিডিও আবিষ্কার|শব্দ চালু করুন|শব্দ বন্ধ করুন|ভিডিও শেয়ার করুন|শেয়ার|দোকান|প্রোফাইল দেখুন|ভিডিও এগিয়ে নিন|ভিডিও আবার চালান|ভিডিও বিরতি|নির্মাতা',
 ta:'நேரலை|உங்களுக்காக|பின்தொடர்பவை|ஃபீட் விருப்பங்கள்|வீடியோக்களைக் கண்டறி|ஒலியை இயக்கு|ஒலியை நிறுத்து|வீடியோ பகிர்|பகிர்|கடை|சுயவிவரம் பார்|வீடியோவை நகர்த்து|வீடியோவைத் தொடர்|வீடியோவை இடைநிறுத்து|படைப்பாளர்',
 id:'Mulai live|Untuk Anda|Mengikuti|Preferensi feed|Temukan video|Nyalakan suara|Bisukan|Bagikan video|Bagikan|Toko|Lihat profil|Geser video|Lanjutkan video|Jeda video|Kreator',
 ms:'Siaran langsung|Untuk anda|Diikuti|Keutamaan suapan video|Temui video|Hidupkan bunyi|Senyapkan|Kongsi video|Kongsi|Kedai|Lihat profil|Laras video|Sambung video|Jeda video|Pencipta',
 fil:'Mag-live|Para sa iyo|Sinusundan|Mga kagustuhan sa feed|Tumuklas ng video|I-on ang tunog|I-mute|Ibahagi ang video|Ibahagi|Tindahan|Tingnan ang profile|Iusog ang video|Ipagpatuloy ang video|I-pause ang video|Tagalikha',
 vi:'Phát trực tiếp|Dành cho bạn|Đang theo dõi|Tùy chọn bảng tin|Khám phá video|Bật âm thanh|Tắt âm thanh|Chia sẻ video|Chia sẻ|Cửa hàng|Xem hồ sơ|Tua video|Tiếp tục video|Tạm dừng video|Nhà sáng tạo',
 th:'เริ่มไลฟ์|สำหรับคุณ|กำลังติดตาม|การตั้งค่าฟีด|ค้นพบวิดีโอ|เปิดเสียง|ปิดเสียง|แชร์วิดีโอ|แชร์|ร้านค้า|ดูโปรไฟล์|เลื่อนวิดีโอ|เล่นต่อ|หยุดชั่วคราว|ครีเอเตอร์',
 'zh-Hans':'开始直播|推荐|关注|视频推荐设置|发现视频|开启声音|静音|分享视频|分享|商城|查看个人主页|视频进度|继续播放|暂停播放|创作者',
 'zh-Hant':'開始直播|推薦|追蹤|影片推薦設定|探索影片|開啟聲音|靜音|分享影片|分享|商城|查看個人主頁|影片進度|繼續播放|暫停播放|創作者',
 ja:'ライブ配信|おすすめ|フォロー中|フィード設定|動画を探す|音声オン|ミュート|動画を共有|共有|ショップ|プロフィールを見る|動画のシーク|再生を再開|一時停止|クリエイター',
 ko:'라이브 시작|추천|팔로잉|피드 설정|동영상 탐색|소리 켜기|음소거|동영상 공유|공유|상점|프로필 보기|동영상 탐색 바|재생 계속|일시 정지|크리에이터',
 sw:'Anza mubashara|Kwa ajili yako|Unaowafuata|Mapendeleo ya mlisho|Gundua video|Washa sauti|Nyamazisha|Shiriki video|Shiriki|Duka|Angalia wasifu|Sogeza video|Endeleza video|Sitisha video|Muumba',
 el:'Ζωντανή μετάδοση|Για εσάς|Ακολουθείτε|Προτιμήσεις ροής|Ανακαλύψτε βίντεο|Ενεργοποίηση ήχου|Σίγαση|Κοινοποίηση βίντεο|Κοινοποίηση|Κατάστημα|Προβολή προφίλ|Μετάβαση στο βίντεο|Συνέχιση βίντεο|Παύση βίντεο|Δημιουργός',
 ro:'Intră live|Pentru tine|Urmăriți|Preferințe flux video|Descoperă videoclipuri|Pornește sunetul|Dezactivează sunetul|Distribuie videoclipul|Distribuie|Magazin|Vezi profilul|Derulează videoclipul|Continuă videoclipul|Pauză video|Creator'
};
export const guestCopy=Object.fromEntries(Object.entries(rows).map(([locale,values])=>[locale,Object.fromEntries(keys.map((k,i)=>[k,values.split('|')[i]]))]));
export const guestText=(locale,key)=>guestCopy[locale]?.[key]??null;
