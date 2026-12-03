export const sections = {
  about: ["About Alderwick", "অল্ডারউইক পরিচিতি", "Meet the university and explore its approach to learning.", "বিশ্ববিদ্যালয় ও এর শিক্ষাদর্শ সম্পর্কে জানুন।", "campus"],
  admissions: ["Admissions", "ভর্তি", "Start with a pathway, then find the information you need to apply.", "আপনার শিক্ষাপথ বেছে নিন এবং আবেদনের তথ্য জানুন।", "campus"],
  academics: ["Academics", "শিক্ষা কার্যক্রম", "Explore programs, faculties and departments across the university.", "বিশ্ববিদ্যালয়ের প্রোগ্রাম, অনুষদ ও বিভাগগুলো দেখুন।", "library"],
  research: ["Research & innovation", "গবেষণা ও উদ্ভাবন", "Discover research centers, journals and opportunities for academic exchange.", "গবেষণা কেন্দ্র, সাময়িকী ও জ্ঞান বিনিময়ের সুযোগ জানুন।", "lab"],
  "campus-life": ["Campus life", "ক্যাম্পাস জীবন", "Find your spaces and communities beyond the classroom.", "শ্রেণিকক্ষের বাইরে আপনার পছন্দের স্থান ও সংগঠন খুঁজুন।", "community"],
  news: ["University news", "বিশ্ববিদ্যালয় সংবাদ", "Stories from the studios, labs and shared spaces of Alderwick.", "অল্ডারউইকের স্টুডিও, গবেষণাগার ও ক্যাম্পাসের গল্প।", "community"],
  notices: ["Notice board", "নোটিশ বোর্ড", "Read academic notices, admissions announcements and campus updates.", "শিক্ষা, ভর্তি ও ক্যাম্পাসের বিজ্ঞপ্তি পড়ুন।", "library"],
  events: ["University events", "বিশ্ববিদ্যালয় অনুষ্ঠান", "Explore open days, research forums and student-led gatherings.", "ওপেন ডে, গবেষণা ফোরাম ও শিক্ষার্থীদের আয়োজন দেখুন।", "campus"],
  contact: ["Contact & support", "যোগাযোগ ও সহায়তা", "Find the right service for admissions and portal access.", "ভর্তি ও পোর্টাল ব্যবহারের জন্য প্রয়োজনীয় সেবা খুঁজুন।", "campus"],
  leadership: ["University leadership", "বিশ্ববিদ্যালয় নেতৃত্ব", "Explore university governance and the Vice-Chancellor’s message.", "বিশ্ববিদ্যালয়ের পরিচালনা ও উপাচার্যের বার্তা জানুন।", "library"],
  alumni: ["Alumni", "প্রাক্তন শিক্ষার্থী", "Follow graduate stories beyond the university.", "বিশ্ববিদ্যালয়ের পরবর্তী জীবনে প্রাক্তন শিক্ষার্থীদের গল্প পড়ুন।", "community"],
  international: ["International collaboration", "আন্তর্জাতিক সহযোগিতা", "Discover ways to learn and conduct research across borders.", "আন্তর্জাতিক শিক্ষা ও গবেষণা সহযোগিতার পথগুলো জানুন।", "lab"],
  galleries: ["Campus galleries", "ক্যাম্পাস গ্যালারি", "See the campus in pictures and take a self-guided visual tour.", "ছবিতে ক্যাম্পাস দেখুন ও ভার্চুয়াল ভ্রমণ করুন।", "campus"],
  administration: ["University administration", "বিশ্ববিদ্যালয় প্রশাসন", "Find institutional divisions, office responsibilities and contacts.", "বিশ্ববিদ্যালয়ের বিভাগ, তাদের দায়িত্ব ও যোগাযোগের তথ্য দেখুন।", "courtyard"],
  iqac: ["Institutional quality assurance", "প্রাতিষ্ঠানিক মান নিশ্চিতকরণ", "Browse quality assurance guidance, documentation and review activities.", "মান নিশ্চিতকরণের নির্দেশনা, নথি ও পর্যালোচনা কার্যক্রম দেখুন।", "library"],
  library: ["Central library", "কেন্দ্রীয় গ্রন্থাগার", "Search the catalogue, explore collections and find library services.", "ক্যাটালগ খুঁজুন, সংগ্রহ ও গ্রন্থাগার সেবা দেখুন।", "library"],
  careers: ["Careers and recruitment", "কর্মজীবন ও নিয়োগ", "Explore academic and administrative opportunities and submit an application.", "একাডেমিক ও প্রশাসনিক চাকরির সুযোগ দেখুন ও আবেদন করুন।", "community"],
  transport: ["Transport", "পরিবহন", "Find bus routes, timetables and guidance for getting to campus.", "বাসের রুট, সময়সূচি ও ক্যাম্পাসে আসার নির্দেশনা দেখুন।", "courtyard"],
  services: ["Public services", "জনসেবা", "Verify a certificate, explore campus maps and find website information.", "সনদ যাচাই করুন, ক্যাম্পাস মানচিত্র ও ওয়েবসাইটের তথ্য দেখুন।", "campus"],
} as const;

export type SectionKey = keyof typeof sections;
export function isSection(value: string): value is SectionKey {
  return Object.hasOwn(sections, value);
}

