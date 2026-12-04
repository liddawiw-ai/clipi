const english={
  'قص ومزج الموسيقى':'Trim and mix music','بداية الموسيقى':'Music start','نهاية الموسيقى':'Music end',
  'مستوى الموسيقى':'Music volume','الصوت الأصلي':'Original audio','تطبيق مزج الموسيقى':'Apply audio mix',
  'تعذّر تحميل الأغنية أو الفيديو':'Could not load music or video','تعذّر قراءة الأغنية':'Could not read the song',
  'تعذّر مزج الموسيقى':'Could not mix the soundtrack',
  'اختر بداية ونهاية صالحتين للموسيقى':'Choose a valid start and end for the music',
  'حرّك إصبعين لتغيير حجم الشعر':'Pinch to resize the hair',
  'فلاتر الكاميرا':'Camera filters','الإضاءة':'Brightness',
  'درجة التأثير':'Effect intensity','تعذّرت معاينة الفلتر':'Could not preview filter','جارٍ تجهيز الفلتر…':'Loading filter…',
  'المتصفح لا يدعم حفظ الفلتر على هذا الفيديو':'This video cannot be processed on this device',
  'المتصفح لا يدعم حفظ الفلتر مع صوت هذا الفيديو':'This video and its audio cannot be processed on this device',
  'لم يظهر وجه يمكن تطبيق الفلتر عليه':'No face was found for this filter',
  'الرجوع':'Back','صور':'Photo','فيديو':'Video','تبديل الكاميرا':'Flip camera','التقاط صورة':'Take photo',
  'بدء التسجيل':'Record','إيقاف التسجيل':'Stop recording','تطبيق الفلتر':'Apply filter','إعادة التصوير':'Retake',
  'جارٍ تجهيز المقطع…':'Processing…','تعذّر فتح الكاميرا':'Could not open camera',
  'تعذّر تسجيل الفيديو':'Could not record video','تعذّر تعديل الوسائط':'Could not process media',
  'تعذّرت قراءة الصورة':'Could not read image','حجم الصور كبير جدًا':'Image is too large',
  'اختر فيديو حجمه حتى ٥٠ ميغابايت':'Choose a video up to 50 MB',
  'أقصى مدة للفيديو ثلاث دقائق. قصّر المقطع ثم حاول مجددًا.':'The video limit is three minutes',
  'هذا الجهاز لا يدعم تسجيل الفيديو بالفلاتر':'This device does not support recording with filters',
  'كتم الميكروفون':'Mute microphone','تشغيل الميكروفون':'Unmute microphone',
};
export const locale=new URLSearchParams(location.search).get('lang')==='ar'?'ar':'en';
export const ui=label=>locale==='ar'?label:english[label]||label;
