// كل بيانات الدعوة هنا. غيّر الكلام اللي بين علامات التنصيص بس.
window.INVITE = {
  bride: "Layla",
  groom: "Adam",
  dateISO: "2027-12-18T18:00:00+02:00",   // للعد التنازلي
  dateLine: "Saturday · 18 December 2027",
  parents: null,                          // مثلاً ["عيلة العروسة", "عيلة العريس"]
  venue: "Snowdrop Manor",
  city: "New Cairo, Egypt",
  mapUrl: "https://www.google.com/maps/search/?api=1&query=New+Cairo%2C+Egypt",
  mapEmbed: "https://www.google.com/maps?q=New+Cairo,+Egypt&z=12&hl=en&output=embed",
  replyBy: "Kindly let us know if you can come",
  ar: {                                   // نفس البيانات بالعربي
    bride: "ليلى",
    groom: "آدم",
    dateLine: "السبت · ١٨ ديسمبر ٢٠٢٧",
    venue: "قصر زهرة الثلج",
    city: "القاهرة الجديدة، مصر",
    mapEmbed: "https://www.google.com/maps?q=New+Cairo,+Egypt&z=12&hl=ar&output=embed",
    replyBy: "نرجو إبلاغنا بحضوركم"
  },
  startLang: "en",                        // لغة أول فتحة: "en" أو "ar"
  introVideo: "assets/intro.mp4",         // فيديو فتح الستارة
  rsvpEndpoint: null                      // لينك استقبال الردود
};
