// Fixed, non-external sticker identifiers. The fallback is visible to older clients.
export const chatStickers=Object.freeze({happy:'😊',love:'😍',laugh:'😂',wow:'😮',sad:'😢',cool:'😎',party:'🎉',thumb:'👍'});
export const validSticker=id=>typeof id==='string'&&Object.hasOwn(chatStickers,id);
export const stickerText=(text,id)=>text|| (validSticker(id)?chatStickers[id]:'');
export const stickerCaption=(text,id)=>validSticker(id)&&text===chatStickers[id]?'':text;
export const chatEmoji=['😀','😊','😂','🤣','😍','🥰','😘','😎','🤩','🥳','😮','😢','😭','😡','🤔','😴','🙏','👏','🙌','👍','👎','🤝','💪','❤️','💛','💙','💜','💕','💔','🔥','✨','🎉','🎂','🌹','🌟','💯'];
export const appendEmoji=(text,emoji,max)=>chatEmoji.includes(emoji)&&text.length+emoji.length<=max?text+emoji:text;
export const quickChatPayload=(kind,value)=>kind==='emoji'&&chatEmoji.includes(value)?{text:value,stickerId:null}:kind==='sticker'&&validSticker(value)?{text:'',stickerId:value}:null;
const copy={
 ar:['تعابير','ملصقات','إغلاق','حذف الملصق'],en:['Emoji','Stickers','Close','Remove sticker'],
 'zh-Hans':['表情','贴纸','关闭','删除贴纸'],'zh-Hant':['表情','貼圖','關閉','移除貼圖'],
 es:['Emojis','Pegatinas','Cerrar','Quitar pegatina'],fr:['Émojis','Autocollants','Fermer','Retirer'],
 de:['Emojis','Sticker','Schließen','Sticker entfernen'],pt:['Emojis','Figurinhas','Fechar','Remover'],
 it:['Emoji','Adesivi','Chiudi','Rimuovi adesivo'],tr:['Emojiler','Çıkartmalar','Kapat','Çıkartmayı kaldır'],
 ru:['Эмодзи','Стикеры','Закрыть','Удалить стикер'],uk:['Емодзі','Наліпки','Закрити','Видалити наліпку'],
 pl:['Emoji','Naklejki','Zamknij','Usuń naklejkę'],nl:['Emoji','Stickers','Sluiten','Sticker verwijderen'],
 fa:['شکلک‌ها','استیکرها','بستن','حذف استیکر'],ur:['ایموجی','اسٹیکرز','بند کریں','اسٹیکر ہٹائیں'],
 he:['אימוג׳י','מדבקות','סגירה','הסרת מדבקה'],hi:['इमोजी','स्टिकर','बंद करें','स्टिकर हटाएँ'],
 bn:['ইমোজি','স্টিকার','বন্ধ করুন','স্টিকার সরান'],ta:['எமோஜி','ஸ்டிக்கர்கள்','மூடு','ஸ்டிக்கரை அகற்று'],
 id:['Emoji','Stiker','Tutup','Hapus stiker'],ms:['Emoji','Pelekat','Tutup','Buang pelekat'],
 fil:['Emoji','Sticker','Isara','Alisin ang sticker'],vi:['Biểu tượng','Nhãn dán','Đóng','Xóa nhãn dán'],
 th:['อีโมจิ','สติกเกอร์','ปิด','ลบสติกเกอร์'],ja:['絵文字','スタンプ','閉じる','スタンプを削除'],
 ko:['이모지','스티커','닫기','스티커 삭제'],sw:['Emoji','Vibandiko','Funga','Ondoa kibandiko'],
 el:['Emoji','Αυτοκόλλητα','Κλείσιμο','Αφαίρεση'],ro:['Emoji','Autocolante','Închide','Elimină autocolantul']};
export const stickerLabels=code=>copy[code]||copy.en;
