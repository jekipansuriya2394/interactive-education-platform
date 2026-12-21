// Admin Panel LocalStorage state management and sync utility

import { contactData } from '../data/contactData';
import { statsData } from '../data/statsData';
import { featuresData } from '../data/featuresData';
import { coursesData } from '../data/coursesData';
import { getFirebaseUrl } from './firebaseConfig';
import { commitContent } from '../services/gitSyncService';

// ─── Lightweight IndexedDB Engine (Unlimited quota for high-res photos) ───
const IDB_NAME = 'noble_education_db';
const IDB_VERSION = 1;
const IDB_STORE = 'admin_data';

function openIDB() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      return reject(new Error('IndexedDB not supported'));
    }
    const request = indexedDB.open(IDB_NAME, IDB_VERSION);
    request.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    request.onsuccess = (e) => resolve(e.target.result);
    request.onerror = (e) => reject(e.target.error);
  });
}

export async function idbGet(key) {
  try {
    const db = await openIDB();
    return new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(key);
      req.onsuccess = () => resolve(req.result !== undefined ? req.result : null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function idbSet(key, value) {
  try {
    const db = await openIDB();
    return new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      const req = store.put(value, key);
      req.onsuccess = () => resolve(true);
      req.onerror = () => resolve(false);
    });
  } catch {
    return false;
  }
}

export async function idbGetAll() {
  try {
    const db = await openIDB();
    return new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.openCursor();
      const all = {};
      req.onsuccess = (e) => {
        const cursor = e.target.result;
        if (cursor) {
          all[cursor.key] = cursor.value;
          cursor.continue();
        } else {
          resolve(all);
        }
      };
      req.onerror = () => resolve({});
    });
  } catch {
    return {};
  }
}

const PREFIX = 'noble_admin_';

const DEFAULTS = {
  blogPosts: [
    {
      author: "Noble Education",
      authorAvatar: "",
      category: "Events",
      content: `<p>Noble Education recently hosted our grand Annual Student Felicitation & Academic Excellence Celebration in Vadodara. We are immensely proud to recognize the stellar achievements of our students across 10th & 12th Board examinations, GUJCET, and DDCET entrance exams.</p>

<div class="blog-video-wrap">
  <iframe src="https://www.youtube.com/embed/2Vv-BfVoq4g" title="Annual Felicitation Celebrations" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>
</div>
<p class="text-sm text-center text-slate-500 italic mt-2">Watch the highlights of our Annual Felicitation & Award Ceremony</p>

<h2>Celebrating Academic Champions</h2>
<p>Our top rankers were awarded mementos, certificates of merit, and scholarship grants by our distinguished guests and faculty. The dedication shown by our students throughout the rigorous academic year is an inspiration to all upcoming batches.</p>

<figure class="blog-figure blog-figure-center">
  <img src="/images/gallery-event-students.jpg" alt="Noble Education Toppers Group Photo" />
  <figcaption>Noble Education academic achievers celebrating their results with teachers</figcaption>
</figure>

<h2>Moments from the Event</h2>
<p>From the auspicious inaugural lamp-lighting ceremony to inspiring speeches delivered by student representatives and dignitaries, the day was filled with energy, pride, and motivation.</p>

<div class="blog-gallery-grid blog-gallery-grid-3">
  <figure class="blog-figure">
    <img src="/images/gallery-event-lamp.jpg" alt="Inaugural Lamp Lighting" />
    <figcaption>Traditional Lamp Lighting</figcaption>
  </figure>
  <figure class="blog-figure">
    <img src="/images/gallery-event-speech.jpg" alt="Student Podium Speech" />
    <figcaption>Student Speech at Podium</figcaption>
  </figure>
  <figure class="blog-figure">
    <img src="/images/gallery-event-dance.jpg" alt="Cultural Performance" />
    <figcaption>Cultural Stage Performances</figcaption>
  </figure>
</div>

<div class="blog-callout blog-callout-tip">
  <strong>Admissions Open:</strong> Enrollments for 10th, 11th/12th Science, and DDCET engineering batches are now open. Visit our Waghodia Road campus (Above Bank of India) or call 9104206999 to book your seat!
</div>`,
      excerpt: "Relive the inspiring moments, topper awards, and celebrations from Noble Education's Annual Student Felicitation Ceremony.",
      featuredImage: "/images/gallery-event-students.jpg",
      publishedAt: "2026-09-04T09:03:32.542Z",
      readTimeMinutes: 4,
      seo: { metaDescription: "Annual Student Felicitation Ceremony & Toppers Celebration at Noble Education Vadodara", metaTitle: "Annual Student Felicitation & Award Ceremony - Noble Education" },
      slug: "annual-student-felicitation-ceremony",
      status: "published",
      title: "Annual Student Felicitation & Excellence Celebration",
      updatedAt: "2026-09-04T09:03:32.542Z"
    },
    {
      author: "Noble Education",
      authorAvatar: "",
      category: "Education Tips",
      content: "<p>Welcome to the official Noble Education blog. Stay tuned for expert academic coaching tips, board examination guides, DDCET and NEET/JEE preparation strategies, and career counseling updates for Vadodara students.</p>",
      excerpt: "Expert academic guidance, exam tips, and career counseling updates from Noble Education Vadodara.",
      featuredImage: "/images/bg-gallery-hero.png",
      publishedAt: "2026-09-01T09:03:32.542Z",
      readTimeMinutes: 3,
      seo: { metaDescription: "Noble Education Blog - Guidance, Tips and Updates", metaTitle: "Noble Education Blog" },
      slug: "welcome-to-noble-education-blog",
      status: "published",
      title: "Welcome to Noble Education Blog",
      updatedAt: "2026-09-01T09:03:32.542Z"
    }
  ],
  siteLogo: null,
  announcements: [

    { emoji: "🚀", text: "11th Science Admission Open for 2026 Batch" },
    { emoji: "🔥", text: "JEE & NEET 2-Year Integrated Batches Started" },
    { emoji: "🎓", text: "Scholarship Exam Registration is now Open" },
    { emoji: "⚡", text: "Diploma Engineering & DDCET Classes Commenced" },
    { emoji: "📍", text: "Visit Waghodia Road Campus (Above Bank of India) or Call 9104206999" }
  ],
  results: [
      {
          "name": "Deep Rohit",
          "score": "AIR 947 (Cat.)",
          "exam": "JEE Advanced 2026",
          "branch": "IIT Admission",
          "status": "Category AIR 947",
          "school": "Noble Education & Heaven Vidyalaya",
          "image": "/images/results/deep-rohit.jpg"
      },
      {
          "name": "Jay Soni",
          "score": "99.45 PR",
          "exam": "12th Board / GUJCET / JEE",
          "branch": "GUJCET 109/120 · JEE 96.34 PR",
          "status": "A1-Grade Topper",
          "school": "Noble Education, Vadodara",
          "image": "/images/results/jay-soni.jpg"
      },
      {
          "name": "Swayam Rana",
          "score": "99.12 PR",
          "exam": "12th Board / GUJCET / JEE",
          "branch": "GUJCET 107/120 · JEE 99.10 PR",
          "status": "A1-Grade Topper",
          "school": "Noble Education, Vadodara",
          "image": "/images/results/swayam-rana.jpg"
      },
      {
          "name": "Mahi Shah",
          "score": "MBBS Selected",
          "exam": "NEET UG",
          "branch": "Medical Stream",
          "status": "MBBS Admission",
          "school": "Noble Education, Vadodara",
          "image": "/images/results/mahi-shah.jpg"
      },
      {
          "name": "Gaurav Damor",
          "score": "NIT Selected",
          "exam": "JEE Main",
          "branch": "Engineering Stream",
          "status": "NIT Admission",
          "school": "Noble Education, Vadodara",
          "image": "/images/results/gaurav-damor.jpg"
      },
      {
          "name": "Sahil Patel",
          "score": "97.57 PR · NIT",
          "exam": "HSC Board & JEE Main",
          "branch": "12th Science + NIT",
          "status": "NIT Admission",
          "school": "Noble Education, Vadodara",
          "image": "/images/results/sahil-patel.jpg"
      },
      {
          "name": "Diya Sharma",
          "score": "99.63 PR",
          "exam": "HSC Board (12th Science)",
          "branch": "12th Science Topper",
          "status": "A1-Grade Performer",
          "school": "Noble Education, Vadodara",
          "image": "/images/results/diya-sharma.jpg"
      },
      {
          "name": "Harvi Pancholi",
          "score": "98.00 PR",
          "exam": "HSC Board (12th Science)",
          "branch": "12th Science Topper",
          "status": "Outstanding Score",
          "school": "Noble Education, Vadodara",
          "image": "/images/results/harvi-pancholi.jpg"
      },
      {
          "name": "Krishna Parmar",
          "score": "97.49 PR",
          "exam": "HSC Board (12th Science)",
          "branch": "12th Science Topper",
          "status": "Outstanding Score",
          "school": "Noble Education, Vadodara",
          "image": "/images/results/krishna-parmar.jpg"
      },
      {
          "name": "Simran",
          "score": "97.41 PR",
          "exam": "HSC Board (12th Science)",
          "branch": "12th Science Topper",
          "status": "Outstanding Score",
          "school": "Noble Education, Vadodara",
          "image": "/images/results/simran.jpg"
      },
      {
          "name": "Krish Rohit",
          "score": "97.31 PR",
          "exam": "HSC Board (12th Science)",
          "branch": "12th Science Topper",
          "status": "Outstanding Score",
          "school": "Noble Education, Vadodara",
          "image": "/images/results/krish-rohit.jpg"
      },
      {
          "name": "Darsh Patel",
          "score": "97.31 PR",
          "exam": "HSC Board (12th Science)",
          "branch": "12th Science Topper",
          "status": "Outstanding Score",
          "school": "Noble Education, Vadodara",
          "image": "/images/results/darsh-patel.jpg"
      },
      {
          "name": "Luvkesh Mittal",
          "score": "95.83 PR",
          "exam": "HSC Board (12th Science)",
          "branch": "12th Science Topper",
          "status": "Distinction",
          "school": "Noble Education, Vadodara",
          "image": "/images/results/luvkesh-mittal.jpg"
      },
      {
          "name": "Khushbu Kathalaya",
          "score": "95.63 PR",
          "exam": "HSC Board (12th Science)",
          "branch": "12th Science Topper",
          "status": "Distinction",
          "school": "Noble Education, Vadodara",
          "image": "/images/results/khushbu-kathalaya.jpg"
      },
      {
          "name": "Tirth Bhatt",
          "score": "95.08 PR",
          "exam": "HSC Board (12th Science)",
          "branch": "12th Science Topper",
          "status": "Distinction",
          "school": "Noble Education, Vadodara",
          "image": "/images/results/tirth-bhatt.jpg"
      },
      {
          "name": "Malav Panchal",
          "score": "91.92 PR",
          "exam": "HSC Board (12th Science)",
          "branch": "12th Science Topper",
          "status": "First Class",
          "school": "Noble Education, Vadodara",
          "image": "/images/results/malav-panchal.jpg"
      },
      {
          "name": "Nasreen Hathiwala",
          "score": "90.96 PR",
          "exam": "HSC Board (12th Science)",
          "branch": "12th Science Topper",
          "status": "First Class",
          "school": "Noble Education, Vadodara",
          "image": "/images/results/nasreen-hathiwala.jpg"
      },
      {
          "name": "Shital Kumavat",
          "score": "99.60 PR",
          "exam": "SSC Board (Std 10th)",
          "branch": "10th Standard A1 Topper",
          "status": "A1-Grade Performer",
          "school": "Noble Education, Vadodara",
          "image": "/images/results/shital-kumavat.jpg"
      },
      {
          "name": "Jiya Patel",
          "score": "99.53 PR",
          "exam": "SSC Board (Std 10th)",
          "branch": "10th Standard A1 Topper",
          "status": "A1-Grade Performer",
          "school": "Noble Education, Vadodara",
          "image": "/images/results/jiya-patel.jpg"
      },
      {
          "name": "Prachi Parmar",
          "score": "99.22 PR",
          "exam": "SSC Board (Std 10th)",
          "branch": "10th Standard A1 Topper",
          "status": "A1-Grade Performer",
          "school": "Noble Education, Vadodara",
          "image": "/images/results/prachi-parmar.jpg"
      },
      {
          "name": "Rohit Lohar",
          "score": "98.82 PR",
          "exam": "SSC Board (Std 10th)",
          "branch": "10th Standard A1 Topper",
          "status": "A1-Grade Performer",
          "school": "Noble Education, Vadodara",
          "image": "/images/results/rohit-lohar.jpg"
      },
      {
          "name": "Pratiksha Pandey",
          "score": "97.52 PR",
          "exam": "SSC Board (Std 10th)",
          "branch": "10th Standard A1 Topper",
          "status": "A1-Grade Performer",
          "school": "Noble Education, Vadodara",
          "image": "/images/results/pratiksha-pandey.jpg"
      },
      {
          "name": "Jethi Suthar",
          "score": "97.27 PR",
          "exam": "SSC Board (Std 10th)",
          "branch": "10th Standard A1 Topper",
          "status": "A1-Grade Performer",
          "school": "Noble Education, Vadodara",
          "image": "/images/results/jethi-suthar.jpg"
      },
      {
          "name": "Dhairya Darji",
          "score": "97.14 PR",
          "exam": "SSC Board (Std 10th)",
          "branch": "10th Standard A1 Topper",
          "status": "A1-Grade Performer",
          "school": "Noble Education, Vadodara",
          "image": "/images/results/dhairya-darji.jpg"
      },
      {
          "name": "Lakshya",
          "score": "96.76 PR",
          "exam": "SSC Board (Std 10th)",
          "branch": "10th Standard A1 Topper",
          "status": "A1-Grade Performer",
          "school": "Noble Education, Vadodara",
          "image": "/images/results/lakshya.jpg"
      },
      {
          "name": "Het Thakkar",
          "score": "96.76 PR",
          "exam": "SSC Board (Std 10th)",
          "branch": "10th Standard A1 Topper",
          "status": "A1-Grade Performer",
          "school": "Noble Education, Vadodara",
          "image": "/images/results/het-thakkar.jpg"
      },
      {
          "name": "Srushti Patel",
          "score": "96.34 PR",
          "exam": "SSC Board (Std 10th)",
          "branch": "10th Standard A2 Achiever",
          "status": "A2-Grade Achiever",
          "school": "Noble Education, Vadodara",
          "image": "/images/results/srushti-patel.jpg"
      },
      {
          "name": "Aditya Vyas",
          "score": "96.07 PR",
          "exam": "SSC Board (Std 10th)",
          "branch": "10th Standard A2 Achiever",
          "status": "A2-Grade Achiever",
          "school": "Noble Education, Vadodara",
          "image": "/images/results/aditya-vyas.jpg"
      },
      {
          "name": "Ansh Shah",
          "score": "95.79 PR",
          "exam": "SSC Board (Std 10th)",
          "branch": "10th Standard A2 Achiever",
          "status": "A2-Grade Achiever",
          "school": "Noble Education, Vadodara",
          "image": "/images/results/ansh-shah.jpg"
      },
      {
          "name": "Srushti Barad",
          "score": "95.49 PR",
          "exam": "SSC Board (Std 10th)",
          "branch": "10th Standard A2 Achiever",
          "status": "A2-Grade Achiever",
          "school": "Noble Education, Vadodara",
          "image": "/images/results/srushti-barad.jpg"
      },
      {
          "name": "Krish Tanti",
          "score": "95.39 PR",
          "exam": "SSC Board (Std 10th)",
          "branch": "10th Standard A2 Achiever",
          "status": "A2-Grade Achiever",
          "school": "Noble Education, Vadodara",
          "image": "/images/results/krish-tanti.jpg"
      },
      {
          "name": "Sheetal Rajput",
          "score": "95.18 PR",
          "exam": "SSC Board (Std 10th)",
          "branch": "10th Standard A2 Achiever",
          "status": "A2-Grade Achiever",
          "school": "Noble Education, Vadodara",
          "image": "/images/results/sheetal-rajput.jpg"
      },
      {
          "name": "Dax Shah",
          "score": "95.08 PR",
          "exam": "SSC Board (Std 10th)",
          "branch": "10th Standard A2 Achiever",
          "status": "A2-Grade Achiever",
          "school": "Noble Education, Vadodara",
          "image": "/images/results/dax-shah.jpg"
      },
      {
          "name": "Chesha Ghetia",
          "score": "95.03 PR",
          "exam": "SSC Board (Std 10th)",
          "branch": "10th Standard A2 Achiever",
          "status": "A2-Grade Achiever",
          "school": "Noble Education, Vadodara",
          "image": "/images/results/chesha-ghetia.jpg"
      },
      {
          "name": "Nandini Pamar",
          "score": "94.87 PR",
          "exam": "SSC Board (Std 10th)",
          "branch": "10th Standard A2 Achiever",
          "status": "A2-Grade Achiever",
          "school": "Noble Education, Vadodara",
          "image": "/images/results/nandini-pamar.jpg"
      },
      {
          "name": "Shikha Shah",
          "score": "94.02 PR",
          "exam": "SSC Board (Std 10th)",
          "branch": "10th Standard A2 Achiever",
          "status": "A2-Grade Achiever",
          "school": "Noble Education, Vadodara",
          "image": "/images/results/shikha-shah.jpg"
      },
      {
          "name": "Jyoti Kumavat",
          "score": "93.91 PR",
          "exam": "SSC Board (Std 10th)",
          "branch": "10th Standard A2 Achiever",
          "status": "A2-Grade Achiever",
          "school": "Noble Education, Vadodara",
          "image": "/images/results/jyoti-kumavat.jpg"
      },
      {
          "name": "Khushi Taak",
          "score": "93.70 PR",
          "exam": "SSC Board (Std 10th)",
          "branch": "10th Standard A2 Achiever",
          "status": "A2-Grade Achiever",
          "school": "Noble Education, Vadodara",
          "image": "/images/results/khushi-taak.jpg"
      },
      {
          "name": "Dhruviba Solanki",
          "score": "93.58 PR",
          "exam": "SSC Board (Std 10th)",
          "branch": "10th Standard A2 Achiever",
          "status": "A2-Grade Achiever",
          "school": "Noble Education, Vadodara",
          "image": "/images/results/dhruviba-solanki.jpg"
      },
      {
          "name": "Harshit Borat",
          "score": "93.28 PR",
          "exam": "SSC Board (Std 10th)",
          "branch": "10th Standard A2 Achiever",
          "status": "A2-Grade Achiever",
          "school": "Noble Education, Vadodara",
          "image": "/images/results/harshit-borat.jpg"
      },
      {
          "name": "Dhruvi Vanadariya",
          "score": "93.06 PR",
          "exam": "SSC Board (Std 10th)",
          "branch": "10th Standard A2 Achiever",
          "status": "A2-Grade Achiever",
          "school": "Noble Education, Vadodara",
          "image": "/images/results/dhruvi-vanadariya.jpg"
      },
      {
          "name": "Stuti Vaidya",
          "score": "92.93 PR",
          "exam": "SSC Board (Std 10th)",
          "branch": "10th Standard A2 Achiever",
          "status": "A2-Grade Achiever",
          "school": "Noble Education, Vadodara",
          "image": "/images/results/stuti-vaidya.jpg"
      },
      {
          "name": "Diya Upadhyay",
          "score": "92.89 PR",
          "exam": "SSC Board (Std 10th)",
          "branch": "10th Standard A2 Achiever",
          "status": "A2-Grade Achiever",
          "school": "Noble Education, Vadodara",
          "image": "/images/results/diya-upadhyay.jpg"
      },
      {
          "name": "Krushika Bariya",
          "score": "92.89 PR",
          "exam": "SSC Board (Std 10th)",
          "branch": "10th Standard A2 Achiever",
          "status": "A2-Grade Achiever",
          "school": "Noble Education, Vadodara",
          "image": "/images/results/krushika-bariya.jpg"
      },
      {
          "name": "Shruti Patel",
          "score": "92.04 PR",
          "exam": "SSC Board (Std 10th)",
          "branch": "10th Standard A2 Achiever",
          "status": "A2-Grade Achiever",
          "school": "Noble Education, Vadodara",
          "image": "/images/results/shruti-patel.jpg"
      },
      {
          "name": "Janvi Bhatiya",
          "score": "91.25 PR",
          "exam": "SSC Board (Std 10th)",
          "branch": "10th Standard A2 Achiever",
          "status": "A2-Grade Achiever",
          "school": "Noble Education, Vadodara",
          "image": "/images/results/janvi-bhatiya.jpg"
      },
      {
          "name": "Reman Dhank",
          "score": "90.67 PR",
          "exam": "SSC Board (Std 10th)",
          "branch": "10th Standard A2 Achiever",
          "status": "A2-Grade Achiever",
          "school": "Noble Education, Vadodara",
          "image": "/images/results/reman-dhank.jpg"
      },
      {
          "name": "Yaksh Patel",
          "score": "90.48 PR",
          "exam": "SSC Board (Std 10th)",
          "branch": "10th Standard A2 Achiever",
          "status": "A2-Grade Achiever",
          "school": "Noble Education, Vadodara",
          "image": "/images/results/yaksh-patel.jpg"
      },
      {
          "name": "Aryan Abhangi",
          "score": "90.48 PR",
          "exam": "SSC Board (Std 10th)",
          "branch": "10th Standard A2 Achiever",
          "status": "A2-Grade Achiever",
          "school": "Noble Education, Vadodara",
          "image": "/images/results/aryan-abhangi.jpg"
      },
      {
          "name": "Hetraj Solanki",
          "score": "89.86 PR",
          "exam": "SSC Board (Std 10th)",
          "branch": "10th Standard A2 Achiever",
          "status": "A2-Grade Achiever",
          "school": "Noble Education, Vadodara",
          "image": "/images/results/hetraj-solanki.jpg"
      },
      {
          "name": "Janvi Raval",
          "score": "89.06 PR",
          "exam": "SSC Board (Std 10th)",
          "branch": "10th Standard A2 Achiever",
          "status": "A2-Grade Achiever",
          "school": "Noble Education, Vadodara",
          "image": "/images/results/janvi-raval.jpg"
      },
      {
          "name": "Vanshit Panchal",
          "score": "88.44 PR",
          "exam": "SSC Board (Std 10th)",
          "branch": "10th Standard A2 Achiever",
          "status": "A2-Grade Achiever",
          "school": "Noble Education, Vadodara",
          "image": "/images/results/vanshit-panchal.jpg"
      },
      {
          "name": "Khushi Pawar",
          "score": "87.80 PR",
          "exam": "SSC Board (Std 10th)",
          "branch": "10th Standard A2 Achiever",
          "status": "A2-Grade Achiever",
          "school": "Noble Education, Vadodara",
          "image": "/images/results/khushi-pawar.jpg"
      },
      {
          "name": "Hansika Shekhawat",
          "score": "86.60 PR",
          "exam": "SSC Board (Std 10th)",
          "branch": "10th Standard A2 Achiever",
          "status": "A2-Grade Achiever",
          "school": "Noble Education, Vadodara",
          "image": "/images/results/hansika-shekhawat.jpg"
      },
      {
          "name": "Divyanshi Bhadoriya",
          "score": "86.30 PR",
          "exam": "SSC Board (Std 10th)",
          "branch": "10th Standard A2 Achiever",
          "status": "A2-Grade Achiever",
          "school": "Noble Education, Vadodara",
          "image": "/images/results/divyanshi-bhadoriya.jpg"
      },
      {
          "name": "Komal Jat",
          "score": "86.30 PR",
          "exam": "SSC Board (Std 10th)",
          "branch": "10th Standard A2 Achiever",
          "status": "A2-Grade Achiever",
          "school": "Noble Education, Vadodara",
          "image": "/images/results/komal-jat.jpg"
      },
      {
          "name": "Divy Tandel",
          "score": "Gold Medal",
          "exam": "IMO / SOF Olympiad",
          "branch": "Olympiad Winner",
          "status": "Gold Medal Winner",
          "school": "Noble Education, Vadodara",
          "image": "/images/results/divy-tandel.jpg"
      },
      {
          "name": "Bhavya Chaudhary",
          "score": "Gold Medal",
          "exam": "IMO / SOF Olympiad",
          "branch": "Olympiad Winner",
          "status": "Gold Medal Winner",
          "school": "Noble Education, Vadodara",
          "image": "/images/results/bhavya-chaudhary.jpg"
      },
      {
          "name": "Reyansh Barot",
          "score": "Gold Medal",
          "exam": "IMO / SOF Olympiad",
          "branch": "Olympiad Winner",
          "status": "Gold Medal Winner",
          "school": "Noble Education, Vadodara",
          "image": "/images/results/reyansh-barot.jpg"
      },
      {
          "name": "Jinal Kher",
          "score": "Gold Medal",
          "exam": "IMO / SOF Olympiad",
          "branch": "Olympiad Winner",
          "status": "Gold Medal Winner",
          "school": "Noble Education, Vadodara",
          "image": "/images/results/jinal-kher.jpg"
      },
      {
          "name": "Gurdit Singh",
          "score": "Gold Medal",
          "exam": "IMO / SOF Olympiad",
          "branch": "Olympiad Winner",
          "status": "Gold Medal Winner",
          "school": "Noble Education, Vadodara",
          "image": "/images/results/gurdit-singh.jpg"
      },
      {
          "name": "Patil Rajvardhan",
          "score": "Gold Medal",
          "exam": "IMO / SOF Olympiad",
          "branch": "Olympiad Winner",
          "status": "Gold Medal Winner",
          "school": "Noble Education, Vadodara",
          "image": "/images/results/patil-rajvardhan.jpg"
      },
      {
          "name": "Vishnu Rajpurohit",
          "score": "Gold Medal",
          "exam": "IMO / SOF Olympiad",
          "branch": "Olympiad Winner",
          "status": "Gold Medal Winner",
          "school": "Noble Education, Vadodara",
          "image": "/images/results/vishnu-rajpurohit.jpg"
      },
      {
          "name": "Aaditya Agrawal",
          "score": "Gold Medal",
          "exam": "IMO / SOF Olympiad",
          "branch": "Olympiad Winner",
          "status": "Gold Medal Winner",
          "school": "Noble Education, Vadodara",
          "image": "/images/results/aaditya-agrawal.jpg"
      },
      {
          "name": "D2D Merit Topper",
          "score": "Rank 1",
          "exam": "DDCET Entrance",
          "branch": "All Gujarat Merit",
          "status": "State 1st Ranker",
          "school": "Noble Engineering, Vadodara",
          "image": "/images/results/ddcet-rank1.jpg"
      },
      {
          "name": "Rehan Rangrej",
          "score": "Rank 190",
          "exam": "DDCET Entrance",
          "branch": "All Gujarat Merit",
          "status": "Top Merit Ranker",
          "school": "Noble Engineering, Vadodara",
          "image": "/images/results/rehan-rangrej.jpg"
      },
      {
          "name": "Aditya Soni",
          "score": "Rank 490",
          "exam": "DDCET Entrance",
          "branch": "All Gujarat Merit",
          "status": "Top Merit Ranker",
          "school": "Noble Engineering, Vadodara",
          "image": "/images/results/aditya-soni.jpg"
      },
      {
          "name": "Parth Chaudhary",
          "score": "Rank 582",
          "exam": "DDCET Entrance",
          "branch": "All Gujarat Merit",
          "status": "Merit Ranker",
          "school": "Noble Engineering, Vadodara",
          "image": "/images/results/parth-chaudhary.jpg"
      },
      {
          "name": "Manish Prajapati",
          "score": "Placed · Godrej",
          "exam": "Diploma Placement",
          "branch": "Engineering Placement",
          "status": "Selected at Godrej",
          "school": "Noble Engineering, Vadodara",
          "image": "/images/results/manish-prajapati.jpg"
      },
      {
          "name": "Parth Shah",
          "score": "Placed · Godrej",
          "exam": "Diploma Placement",
          "branch": "Engineering Placement",
          "status": "Selected at Godrej",
          "school": "Noble Engineering, Vadodara",
          "image": "/images/results/parth-shah.jpg"
      },
      {
          "name": "Meet More",
          "score": "Placed · ESSAR",
          "exam": "Diploma Placement",
          "branch": "Engineering Placement",
          "status": "Selected at ESSAR",
          "school": "Noble Engineering, Vadodara",
          "image": "/images/results/meet-more.jpg"
      },
      {
          "name": "Shrushti Shah",
          "score": "9.33 SPI",
          "exam": "Diploma Engineering",
          "branch": "Computer Engineering",
          "status": "GTU Top Scorer",
          "school": "Noble Engineering, Vadodara",
          "image": "/images/results/shrushti-shah.jpg"
      },
      {
          "name": "Machhi Dev",
          "score": "9.30 SPI",
          "exam": "Diploma Engineering",
          "branch": "Computer Engineering",
          "status": "GTU Top Scorer",
          "school": "Noble Engineering, Vadodara",
          "image": "/images/results/machhi-dev.jpg"
      },
      {
          "name": "Jalpit Bhatt",
          "score": "9.14 SPI",
          "exam": "Diploma Engineering",
          "branch": "Computer Engineering",
          "status": "GTU Top Scorer",
          "school": "Noble Engineering, Vadodara",
          "image": "/images/results/jalpit-bhatt.jpg"
      },
      {
          "name": "Gothgaste Jawal",
          "score": "8.75 SPI",
          "exam": "Diploma Engineering",
          "branch": "Chemical Engineering",
          "status": "GTU Top Scorer",
          "school": "Noble Engineering, Vadodara",
          "image": "/images/results/gothgaste-jawal.jpg"
      },
      {
          "name": "Prince Rana",
          "score": "8.22 SPI",
          "exam": "Diploma Engineering",
          "branch": "Chemical Engineering",
          "status": "GTU Top Scorer",
          "school": "Noble Engineering, Vadodara",
          "image": "/images/results/prince-rana.jpg"
      },
      {
          "name": "Sufiyan Memon",
          "score": "8.13 SPI",
          "exam": "Diploma Engineering",
          "branch": "Computer Engineering",
          "status": "GTU Top Scorer",
          "school": "Noble Engineering, Vadodara",
          "image": "/images/results/sufiyan-memon.jpg"
      },
      {
          "name": "Shivam Patel",
          "score": "8.22 SPI",
          "exam": "Diploma Engineering",
          "branch": "Chemical Engineering",
          "status": "GTU Top Scorer",
          "school": "Noble Engineering, Vadodara",
          "image": "/images/results/shivam-patel.jpg"
      },
      {
          "name": "Karunesh Patel",
          "score": "JEE 96.38 · GUJCET 96.38",
          "exam": "12th Science & JEE",
          "branch": "NIT Surat · Boards 96.45 PR",
          "status": "NIT Surat Selected",
          "school": "BHS ONGC · Manjalpur Branch",
          "image": "/images/results/karunesh-patel.jpg"
      },
      {
          "name": "Harshvardhan Sate",
          "score": "JEE 91.86 · GUJCET 90.56",
          "exam": "12th Science & JEE",
          "branch": "GEC Dahod Computer Engg.",
          "status": "Engineering Admission",
          "school": "Ambe · Manjalpur Branch",
          "image": "/images/results/harshvardhan-sate.jpg"
      },
      {
          "name": "Samarth Parekh",
          "score": "GUJCET 96.17 PR",
          "exam": "GUJCET & Board",
          "branch": "DDU - IT",
          "status": "DDU IT Selected",
          "school": "Shreyas · Manjalpur Branch",
          "image": "/images/results/samarth-parekh.jpg"
      },
      {
          "name": "Jansi Bhatt",
          "score": "96.00 PR",
          "exam": "HSC Board (12th Science)",
          "branch": "12th Science",
          "status": "School Topper",
          "school": "Auxilium · Manjalpur Branch",
          "image": "/images/results/jansi-bhatt.jpg"
      },
      {
          "name": "IJ Starry Esther",
          "score": "95.00 PR",
          "exam": "HSC Board (12th Science)",
          "branch": "12th Science",
          "status": "School Topper",
          "school": "Auxilium · Manjalpur Branch",
          "image": "/images/results/ij-starry-esther.jpg"
      },
      {
          "name": "Smit Chawda",
          "score": "1st in School",
          "exam": "12th Science",
          "branch": "Don Bosco 1st",
          "status": "School Topper",
          "school": "Don Bosco · Manjalpur Branch",
          "image": "/images/results/smit-chawda.jpg"
      },
      {
          "name": "Vraj Panchal",
          "score": "1st in School",
          "exam": "12th Science",
          "branch": "GPS 1st",
          "status": "School Topper",
          "school": "GPS · Manjalpur Branch",
          "image": "/images/results/vraj-panchal.jpg"
      },
      {
          "name": "Nupur Patel",
          "score": "1st in School",
          "exam": "12th Science",
          "branch": "Uma 1st",
          "status": "School Topper",
          "school": "Uma · Manjalpur Branch",
          "image": "/images/results/nupur-patel.jpg"
      },
      {
          "name": "Mrunali Mistry",
          "score": "1st in School",
          "exam": "12th Science",
          "branch": "BHS 1st",
          "status": "School Topper",
          "school": "BHS · Manjalpur Branch",
          "image": "/images/results/mrunali-mistry.jpg"
      },
      {
          "name": "Dr. Kesha Vaghani",
          "score": "Present Doctor",
          "exam": "NEET UG Alumni",
          "branch": "Medical",
          "status": "Medical Doctor",
          "school": "Auxilium - 2nd · Manjalpur",
          "image": "/images/results/kesha-vaghani.jpg"
      },
      {
          "name": "Dr. Rutvi Nakum",
          "score": "Present Doctor",
          "exam": "NEET UG Alumni",
          "branch": "Medical",
          "status": "Medical Doctor",
          "school": "Shreyas - 3rd · Manjalpur",
          "image": "/images/results/rutvi-nakum.jpg"
      },
      {
          "name": "Karandeep",
          "score": "JEE Qualified",
          "exam": "JEE Main",
          "branch": "11-12 Science",
          "status": "JEE-Main Qualified",
          "school": "Manjalpur Branch, Vadodara",
          "image": "/images/results/karandeep.jpg"
      },
      {
          "name": "Shivam",
          "score": "JEE Qualified",
          "exam": "JEE Main",
          "branch": "11-12 Science",
          "status": "JEE-Main Qualified",
          "school": "Manjalpur Branch, Vadodara",
          "image": "/images/results/shivam.jpg"
      },
      {
          "name": "Bhavin",
          "score": "JEE Qualified",
          "exam": "JEE Main",
          "branch": "11-12 Science",
          "status": "JEE-Main Qualified",
          "school": "Manjalpur Branch, Vadodara",
          "image": "/images/results/bhavin.jpg"
      },
      {
          "name": "Abhishek",
          "score": "JEE Qualified",
          "exam": "JEE Main",
          "branch": "11-12 Science",
          "status": "JEE-Main Qualified",
          "school": "Manjalpur Branch, Vadodara",
          "image": "/images/results/abhishek.jpg"
      },
      {
          "name": "Divyesh",
          "score": "JEE Qualified",
          "exam": "JEE Main",
          "branch": "11-12 Science",
          "status": "JEE-Main Qualified",
          "school": "Manjalpur Branch, Vadodara",
          "image": "/images/results/divyesh.jpg"
      },
      {
          "name": "Rushab",
          "score": "JEE Qualified",
          "exam": "JEE Main",
          "branch": "11-12 Science",
          "status": "JEE-Main Qualified",
          "school": "Manjalpur Branch, Vadodara",
          "image": "/images/results/rushab.jpg"
      },
      {
          "name": "Aditya",
          "score": "JEE Qualified",
          "exam": "JEE Main",
          "branch": "11-12 Science",
          "status": "JEE-Main Qualified",
          "school": "Manjalpur Branch, Vadodara",
          "image": "/images/results/aditya-manjalpur.jpg"
      },
      {
          "name": "Deep",
          "score": "JEE Qualified",
          "exam": "JEE Main",
          "branch": "11-12 Science",
          "status": "JEE-Main Qualified",
          "school": "Manjalpur Branch, Vadodara",
          "image": "/images/results/deep-manjalpur.jpg"
      }
  ],
  gallery: [
    {
      title: "Noble Education Campus Tour (Official Video)",
      category: "Videos",
      mediaType: "video",
      videoUrl: "/images/campus-tour.mp4",
      image: "",
      aspectRatio: "16/9"
    },
    {
      title: "Campus Tour & Interactive Smart Classrooms",
      category: "Videos",
      mediaType: "video",
      videoUrl: "https://www.youtube.com/watch?v=3JZ_D3ELwOQ",
      image: "https://img.youtube.com/vi/3JZ_D3ELwOQ/hqdefault.jpg"
    },
    {
      title: "Student Felicitation & Annual Celebrations",
      category: "Videos",
      mediaType: "video",
      videoUrl: "https://www.youtube.com/watch?v=2Vv-BfVoq4g",
      image: "https://img.youtube.com/vi/2Vv-BfVoq4g/hqdefault.jpg"
    },
    { title: "Smart Learning Interactive Boards", category: "Classrooms", image: "/images/bg-gallery-hero.png" },
    { title: "Parent Counseling Career Seminar", category: "Seminars", image: "/images/bg-about-hero.png" },
    { title: "Mock Exam Practice Hall", category: "Activities", image: "/images/bg-results-hero.png" },
    { title: "DDCET Preparation Class Orientation", category: "Seminars", image: "/images/bg-contact-hero.png" },
    { title: "Science Lab Experiments Orientation", category: "Activities", image: "/images/bg-courses-hero.png" },
    { title: "ACPC Online Choice Filling Workshop", category: "Seminars", image: "/images/bg-admission-hero.png" },
    { title: "Event Welcome Reception Desk", category: "Events", image: "/images/gallery-event-welcome.jpg" },
    { title: "Student Felicitation Ceremony", category: "Events", image: "/images/gallery-event-student1.jpg" },
    { title: "Class Toppers Celebration Group", category: "Events", image: "/images/gallery-event-students.jpg" },
    { title: "Academic Achiever Portrait", category: "Events", image: "/images/gallery-event-student2.jpg" },
    { title: "Parent & Student Audience Hall", category: "Events", image: "/images/gallery-event-audience.jpg" },
    { title: "VIP Dignitaries & Guests", category: "Events", image: "/images/gallery-event-vips.jpg" },
    { title: "Inaugural Lamp Lighting Ceremony", category: "Events", image: "/images/gallery-event-lamp.jpg" },
    { title: "Felicitation Group Photo (Boys)", category: "Events", image: "/images/gallery-event-boys.jpg" },
    { title: "Felicitation Group Photo (Girls)", category: "Events", image: "/images/gallery-event-girls.jpg" },
    { title: "VIP Felicitation & Award Stage", category: "Events", image: "/images/gallery-event-felicitation.jpg" },
    { title: "Staff Coordinator Recognition", category: "Events", image: "/images/gallery-event-felicitation-staff.jpg" },
    { title: "Topper Felicitation (Saree)", category: "Events", image: "/images/gallery-event-felicitation-girl1.jpg" },
    { title: "Student Podium Speech", category: "Events", image: "/images/gallery-event-speech.jpg" },
    { title: "Students Stage Dance Performance", category: "Events", image: "/images/gallery-event-dance.jpg" },
    { title: "Topper Felicitation (Dress)", category: "Events", image: "/images/gallery-event-felicitation-girl2.jpg" }
  ],
  galleryEvents: [
    {
      id: "evt-felicitation-2026",
      name: "Annual Student Felicitation & Award Ceremony",
      date: "2026-08-15",
      category: "Events",
      coverImage: "/images/gallery-event-students.jpg",
      description: "Grand annual celebration honoring SSC, HSC, GUJCET & DDCET top academic rankers and award winners.",
      photos: [
        { id: "ge1", title: "Event Welcome Reception Desk", image: "/images/gallery-event-welcome.jpg" },
        { id: "ge2", title: "Inaugural Lamp Lighting Ceremony", image: "/images/gallery-event-lamp.jpg" },
        { id: "ge3", title: "VIP Dignitaries & Guests on Stage", image: "/images/gallery-event-vips.jpg" },
        { id: "ge4", title: "Parent & Student Audience Hall", image: "/images/gallery-event-audience.jpg" },
        { id: "ge5", title: "Student Felicitation Ceremony", image: "/images/gallery-event-student1.jpg" },
        { id: "ge6", title: "Class Toppers Celebration Group", image: "/images/gallery-event-students.jpg" },
        { id: "ge7", title: "Academic Achiever Portrait", image: "/images/gallery-event-student2.jpg" },
        { id: "ge8", title: "Felicitation Group Photo (Boys)", image: "/images/gallery-event-boys.jpg" },
        { id: "ge9", title: "Felicitation Group Photo (Girls)", image: "/images/gallery-event-girls.jpg" },
        { id: "ge10", title: "VIP Felicitation & Award Stage", image: "/images/gallery-event-felicitation.jpg" },
        { id: "ge11", title: "Staff Coordinator Recognition", image: "/images/gallery-event-felicitation-staff.jpg" },
        { id: "ge12", title: "Topper Felicitation (Saree)", image: "/images/gallery-event-felicitation-girl1.jpg" },
        { id: "ge13", title: "Student Podium Speech", image: "/images/gallery-event-speech.jpg" },
        { id: "ge14", title: "Students Stage Dance Performance", image: "/images/gallery-event-dance.jpg" },
        { id: "ge15", title: "Topper Felicitation (Dress)", image: "/images/gallery-event-felicitation-girl2.jpg" }
      ]
    },
    {
      id: "evt-orientation-2026",
      name: "DDCET & Degree Engineering Orientation Seminar",
      date: "2026-07-10",
      category: "Seminars",
      coverImage: "/images/bg-contact-hero.png",
      description: "Comprehensive guidance on Gujarat engineering admissions, syllabus breakdown, and entrance strategy.",
      photos: [
        { id: "ge16", title: "Parent Counseling Career Seminar", image: "/images/bg-about-hero.png" },
        { id: "ge17", title: "DDCET Preparation Class Orientation", image: "/images/bg-contact-hero.png" },
        { id: "ge18", title: "ACPC Online Choice Filling Workshop", image: "/images/bg-admission-hero.png" }
      ]
    }
  ],
  founders: [
    {
      id: "fnd1",
      name: "Dwarkesh Bhatt",
      role: "Founder & Trustee",
      qualification: "Founder & Academic Director",
      experience: "19+ Years Academic Mentorship",
      image: "/images/faculty/cofounder-dwarkesh-bhatt.jpg",
      bio: "Visionary Founder & Trustee leading Noble Education's concept-driven coaching philosophy and academic excellence. Over 19 years dedicated to mentoring students across secondary boards, GUJCET, NEET/JEE, and engineering entrance examinations in Vadodara.",
      quote: "True education is not just about scoring marks, but about unlocking confidence, strong foundations, and lifelong career potential in every learner.",
      badges: ["Founder & Trustee", "Academic Strategy", "Board & Entrance Mentorship"]
    },
    {
      id: "fnd2",
      name: "Deval Patel",
      role: "Managing Trustee",
      qualification: "Managing Trustee & Senior Educational Mentor",
      experience: "19+ Years Leadership",
      image: "/images/faculty/founder-deval-patel.jpg",
      bio: "Managing Trustee steering institutional vision, student counseling, and academic discipline across Noble Education campuses. Committed to ensuring every learner benefits from personal mentorship, rigorous practice mocks, and direct pathways to top colleges.",
      quote: "Our mission is to replace rote memorization with deep conceptual clarity, daily discipline, and personal mentorship for every student.",
      badges: ["Managing Trustee", "Institutional Leadership", "Student Counseling"]
    }
  ],
  testimonials: [
    {
      name: "Rohan Patel",
      program: "DDCET Course",
      stars: 5,
      quote: "Noble Education provided the exact roadmap I needed for DDCET. The mock test series and engineering syllabus support helped me secure direct second-year degree admission in my dream branch."
    },
    {
      name: "Sneha Shah",
      program: "12th Science (PCM)",
      stars: 5,
      quote: "The teachers here simplify complex physics and maths equations like no other. Personal attention and doubt-solving desks after classes are truly exceptional."
    },
    {
      name: "Aman Verma",
      program: "Diploma IT Engineering",
      stars: 5,
      quote: "Balancing coding projects, practicals, and university exams was tough until I joined Noble. Their subject coaching and practical support made it look easy!"
    },
    {
      name: "Pooja Mehta",
      program: "Parent (10th Standard)",
      stars: 5,
      quote: "We were very confused about branch and stream choices after 10th. The detailed career counseling session here cleared all our worries. Truly a trusted institute."
    },
    {
      name: "Jayesh Parmar",
      program: "NEET Medical Prep",
      stars: 5,
      quote: "Noble's intensive question practice sessions and constant revision schedule helped boost my confidence for competitive tests. High-quality study material!"
    },
    {
      name: "Dhairya Darji",
      program: "10th Board (97.14 PR)",
      stars: 5,
      quote: "The mock exam series before board exams helped me manage time perfectly during final exams. Royal School partner batch faculty support was amazing!"
    },
    {
      name: "Bhavik Suthar",
      program: "JEE Mains (98.6 PR)",
      stars: 5,
      quote: "Short tricks for Physics and Chemistry numericals saved crucial minutes in JEE Mains. Top guidance and study atmosphere!"
    },
    {
      name: "Nidhi Solanki",
      program: "Parent (12th Science)",
      stars: 5,
      quote: "Noble Education provides weekly progress updates to parents. Regular unit tests and transparent guidance gave us 100% peace of mind."
    },
    {
      name: "Karan Trivedi",
      program: "DDCET Computer Branch",
      stars: 5,
      quote: "Secured Top 50 DDCET rank thanks to formula sheets, marathon revision sessions, and dedicated engineering test series!"
    },
    {
      name: "Megha Joshi",
      program: "Std 10 Board A1 Grade",
      stars: 5,
      quote: "Personal mentor feedback helped me identify weak chapters early. I went from 75% in preliminaries to A1 Grade in final SSC boards!"
    }
  ],
  stats: statsData,
  features: featuresData,
  contactInfo: contactData,
  courses: coursesData,
  popupConfig: {
    enabled: true,
    autoSlide: true,
    interval: 4000,
    popupScalePercent: 100,
    link: '#inquiry-form',
    images: [
      { id: '1', url: '/images/jagannath_rath_yatra.jpg', title: 'Admissions Open 2026 Batch', link: '#inquiry-form', sizePercent: 100 },
      { id: '2', url: '/images/shital-result.png', title: 'Record Breaking 99.60 PR in SSC Board', link: '/results', sizePercent: 100 }
    ]
  },
  pageImages: {
    homeInfrastructure: [
      { id: "hi1", title: "Institute Campus Premises", category: "Premises", image: "/images/hero-classroom.png", desc: "State-of-the-art coaching facilities on Waghodia Road" },
      { id: "hi2", title: "Dedicated Study & Doubt Desks", category: "Faculty", image: "/images/hero-counseling.png", desc: "1-on-1 personal guidance and doubt resolution" },
      { id: "hi3", title: "Interactive Board Setup", category: "Technology", image: "/images/bg-gallery-hero.png", desc: "Modern visual learning tools for maximum retention" }
    ],
    homeClassrooms: [
      { id: "hc1", title: "School Foundation Classroom (8th-10th)", category: "School", image: "/images/hero-classroom.png", desc: "Interactive board coaching for Std 8 to 10" },
      { id: "hc2", title: "11th & 12th Science Theory & Lab Desk", category: "Science", image: "/images/bg-courses-hero.png", desc: "Comprehensive Physics, Chemistry & Biology coaching" },
      { id: "hc3", title: "NEET & JEE Competitive Batch Hall", category: "Competitive", image: "/images/bg-results-hero.png", desc: "Rigorous test series and PYQ practice halls" },
      { id: "hc4", title: "Diploma & Degree Engineering Tutorials", category: "Engineering", image: "/images/hero-engineering.png", desc: "Semester subject coaching & GTU exam guidance" }
    ],
    homeHighlights: [
      { id: "hh1", title: "Class Toppers Celebration", category: "Events", image: "/images/gallery-event-students.jpg", desc: "Celebrating academic toppers in Vadodara" },
      { id: "hh2", title: "Student Speech at Podium", category: "Seminars", image: "/images/gallery-event-speech.jpg", desc: "Orientation & student speeches" },
      { id: "hh3", title: "Memento Stage Felicitation", category: "Events", image: "/images/gallery-event-felicitation.jpg", desc: "Annual award felicitation ceremony" },
      { id: "hh4", title: "Event Entrance Welcome Desk", category: "Campus", image: "/images/gallery-event-welcome.jpg", desc: "Waghodia Road campus event welcome" }
    ],
    home: [
      { id: "h1", title: "Class Toppers Celebration", category: "Events", image: "/images/gallery-event-students.jpg", desc: "Celebrating academic toppers in Vadodara" },
      { id: "h2", title: "Student Speech at Podium", category: "Seminars", image: "/images/gallery-event-speech.jpg", desc: "Orientation & student speeches" },
      { id: "h3", title: "Memento Stage Felicitation", category: "Events", image: "/images/gallery-event-felicitation.jpg", desc: "Annual award felicitation ceremony" },
      { id: "h4", title: "Event Entrance Welcome Desk", category: "Campus", image: "/images/gallery-event-welcome.jpg", desc: "Waghodia Road campus event welcome" }
    ],
    about: [
      { id: "a1", title: "Institute Campus Premises", category: "Premises", image: "/images/hero-classroom.png", desc: "State-of-the-art coaching facilities on Waghodia Road" },
      { id: "a2", title: "Dedicated Study & Doubt Desks", category: "Faculty", image: "/images/hero-counseling.png", desc: "1-on-1 personal guidance and doubt resolution" },
      { id: "a3", title: "Interactive Board Setup", category: "Technology", image: "/images/bg-gallery-hero.png", desc: "Modern visual learning tools for maximum retention" }
    ],
    courses: [
      { id: "c1", title: "School Foundation Classroom (8th-10th)", category: "School", image: "/images/hero-classroom.png", desc: "Interactive board coaching for Std 8 to 10" },
      { id: "c2", title: "11th & 12th Science Theory & Lab Desk", category: "Science", image: "/images/bg-courses-hero.png", desc: "Comprehensive Physics, Chemistry & Biology coaching" },
      { id: "c3", title: "NEET & JEE Competitive Batch Hall", category: "Competitive", image: "/images/neet_repeater_banner.jpg", desc: "Rigorous test series and PYQ practice halls" },
      { id: "c4", title: "Diploma & Degree Engineering Tutorials", category: "Engineering", image: "/images/hero-engineering.png", desc: "Semester subject coaching & GTU exam guidance" }
    ],
    admission: [
      { id: "ad1", title: "1-on-1 Career Stream Counseling Desk", category: "Counseling", image: "/images/hero-counseling.png", desc: "Personalized stream guidance for Std 10 & 12 students" },
      { id: "ad2", title: "ACPC Online Choice Filling Workshop", category: "Registration", image: "/images/bg-admission-hero.png", desc: "Step-by-step assistance for engineering college admissions" },
      { id: "ad3", title: "Parent Information & Guidance Sessions", category: "Seminars", image: "/images/bg-about-hero.png", desc: "Clear roadmap updates for parents and guardians" }
    ],
    studentCorner: [
      { id: "sc1", title: "Quiet Self-Study Lounge & Revision Desk", category: "Study", image: "/images/bg-student-hero.png", desc: "Dedicated space for daily revision and practice" },
      { id: "sc2", title: "Weekly Mock Test Examination Hall", category: "Exams", image: "/images/bg-results-hero.png", desc: "Simulated exam hall environment for time management" },
      { id: "sc3", title: "Question Bank & Study Notes Library", category: "Resources", image: "/images/jee_mains_pyq_banner.jpg", desc: "Access 10+ years of previous year solved questions" }
    ],
    contact: [
      { id: "ct1", title: "Waghodia Road Main Reception Desk", category: "Campus", image: "/images/gallery-event-welcome.jpg", desc: "Above Bank of India, Waghodia Road, Vadodara" },
      { id: "ct2", title: "Counseling & Help Desk Office", category: "Helpline", image: "/images/bg-contact-hero.png", desc: "Call 9104206999 for instant admission inquiries" }
    ]
  },
  videoLectures: [
    {
      id: "1",
      title: "Std 12 Biology - Apomixis & Polyembryony (Part 5)",
      youtubeUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      category: "Std 12 Biology",
      description: "In-depth concept explanation of seed development without fertilization & polyembryony for NEET 2026."
    },
    {
      id: "2",
      title: "NEET & JEE Physics - Laws of Motion PYQ Revision",
      youtubeUrl: "https://www.youtube.com/watch?v=3JZ_D3ELwOQ",
      category: "NEET/JEE Physics",
      description: "Solve top 20 previous year questions with short tricks and speed formulas."
    },
    {
      id: "3",
      title: "Class 10 Board Exam Science & Maths Strategy",
      youtubeUrl: "https://www.youtube.com/watch?v=2Vv-BfVoq4g",
      category: "Class 10 Board",
      description: "Complete chapter-wise weightage analysis and high-scoring study roadmap."
    }
  ],
  heroBanners: [
    {
      id: "hb1",
      title: "SSC Board 2025 Toppers",
      highlightWord: "SSC Board 2025",
      subtitle: "Record-Breaking 99.60 PR in Vadodara",
      desc: "Our student Shital Kumavat secures A1-grade with 99.60 Percentile Rank. Noble Education delivers top board ranks consistently.",
      image: "/images/bg-results-banner.png",
      cardImage: "/images/shital-result.png",
      buttonText: "Book Free Counselling",
      buttonLink: "#inquiry-form"
    },
    {
      id: "hb2",
      title: "Admissions Open 2026-27",
      highlightWord: "Admissions Open",
      subtitle: "Std 8th to 12th Science (GSEB / CBSE)",
      desc: "Enroll in Vadodara's elite concept-based coaching. Expert faculty, personal attention, and rigorous test series to secure top board ranks.",
      image: "/images/hero-counseling.png",
      buttonText: "Book Free Counselling",
      buttonLink: "#inquiry-form"
    },
    {
      id: "hb3",
      title: "NEET & JEE Intensive Batches",
      highlightWord: "NEET & JEE",
      subtitle: "Dedicated Competitive Exam Preparation",
      desc: "Comprehensive study material, chapter-wise mock tests, and personalized doubt sessions by top competitive faculties.",
      image: "/images/hero-classroom.png",
      buttonText: "Book Free Counselling",
      buttonLink: "#inquiry-form"
    },
    {
      id: "hb4",
      title: "Diploma & Degree Engineering Coaching",
      highlightWord: "Engineering",
      subtitle: "GTU Semester & Competitive Entrance Prep",
      desc: "Expert engineering faculties guiding students with subject concept mastery and high scoring techniques.",
      image: "/images/hero-engineering.png",
      buttonText: "Book Free Counselling",
      buttonLink: "#inquiry-form"
    }
  ],
  partnerSchools: [
    {
      id: "ps1",
      name: "Royal School",
      medium: "English Medium",
      standards: "Standards 8th, 9th, 10th, 11th and 12th Science",
      address: "Kamla Nagar Lake Road, Ajwa Road, Vadodara",
      mapUrl: "https://maps.app.goo.gl/zbwa45FgrFd8PBdE8",
      contact: "96382 56222",
      image: "https://images.unsplash.com/photo-1580582932707-520aed937b7b?w=600&auto=format&fit=crop&q=80",
      description: "Premier integrated English Medium partner offering complete 8th to 12th Science preparation."
    },
    {
      id: "ps2",
      name: "Raghukul Vidyalay",
      medium: "Gujarati Medium",
      standards: "Standards 8th, 9th and 10th",
      address: "Opposite Balaji Township, New VIP Road, Vadodara",
      mapUrl: "https://maps.google.com/?q=Raghukul+Vidyalay+Opposite+Balaji+Township+New+VIP+Road+Vadodara",
      contact: "96382 56246",
      image: "https://images.unsplash.com/photo-1562774053-701939374585?w=600&auto=format&fit=crop&q=80",
      description: "Dedicated Gujarati Medium school foundation coaching for secondary board toppers."
    },
    {
      id: "ps3",
      name: "New Heaven Vidyalaya",
      medium: "Gujarati Medium",
      standards: "Standards 11th and 12th Science",
      address: "Vrundavan Char Rasta, Waghodia Road, Vadodara",
      mapUrl: "https://maps.google.com/?q=New+Heaven+Vidyalay+Vrundavan+Char+Rasta+Waghodia+Road+Vadodara",
      contact: "91042 06555",
      image: "https://images.unsplash.com/photo-1541829070764-84a7d30dd3f3?w=600&auto=format&fit=crop&q=80",
      description: "Specialized 11th & 12th Science Gujarati Medium board, GUJCET and NEET integrated coaching campus."
    }
  ],
  schoolPhotos: [
    { id: "sp1", schoolName: "Royal School", title: "Royal School Main Campus Premises", category: "Premises", image: "https://images.unsplash.com/photo-1580582932707-520aed937b7b?w=600&auto=format&fit=crop&q=80", desc: "Main campus premises on Kamla Nagar Lake Road" },
    { id: "sp2", schoolName: "Royal School", title: "Smart Interactive Learning Classrooms", category: "Classrooms", image: "/images/bg-gallery-hero.png", desc: "Digital visual learning setup for maximum retention" },
    { id: "sp3", schoolName: "Royal School", title: "Dedicated Doubt & Self Study Lounge", category: "Classrooms", image: "/images/hero-counseling.png", desc: "1-on-1 daily personal doubt resolution desks" },
    { id: "sp4", schoolName: "Royal School", title: "Royal School Academic Toppers Felicitation", category: "Events", image: "/images/gallery-event-students.jpg", desc: "Celebrating 10th & 12th board rankers" },

    { id: "sp5", schoolName: "Raghukul Vidyalay", title: "Raghukul Vidyalay Campus Building", category: "Premises", image: "https://images.unsplash.com/photo-1562774053-701939374585?w=600&auto=format&fit=crop&q=80", desc: "Gujarati Medium 8th to 10th standard campus premises" },
    { id: "sp6", schoolName: "Raghukul Vidyalay", title: "Interactive Board Classroom Coaching", category: "Classrooms", image: "/images/hero-classroom.png", desc: "Foundation concept learning for Std 8, 9 & 10" },
    { id: "sp7", schoolName: "Raghukul Vidyalay", title: "Parent Career Guidance & Counseling Seminar", category: "Seminars", image: "/images/bg-about-hero.png", desc: "Board exam preparation roadmap for parents" },

    { id: "sp8", schoolName: "New Heaven Vidyalaya", title: "New Heaven Vidyalaya Campus Premises", category: "Premises", image: "https://images.unsplash.com/photo-1541829070764-84a7d30dd3f3?w=600&auto=format&fit=crop&q=80", desc: "Gujarati Medium 11th & 12th Science campus premises" },
    { id: "sp9", schoolName: "New Heaven Vidyalaya", title: "Physics & Chemistry Practical Laboratory Desk", category: "Classrooms", image: "/images/bg-courses-hero.png", desc: "Equipped practical desks for GSEB 11th & 12th Science" },
    { id: "sp10", schoolName: "New Heaven Vidyalaya", title: "GUJCET & NEET Practice Test Hall", category: "Classrooms", image: "/images/bg-results-hero.png", desc: "Simulated exam hall practice for competitive students" }
  ],
  instagramConfig: {
    enabled: true,
    handle: 'nobleeducation_official',
    profileUrl: 'https://instagram.com/nobleeducation_official',
    syncMethod: 'webhook', // 'webhook' | 'graph_api' | 'feed_url'
    graphApiToken: '',
    feedUrl: '',
    autoSyncOnVisit: true,
    lastSyncedAt: null,
    postsSynced: 0,
    webhookSecret: 'noble_ig_sync_2026'
  }
};

export const adminData = {
  // runtime sync control
  syncEnabled: true,
  _lastSyncSuccess: 0,
  _lastFetchSuccess: 0,
  // ─── Role-Based Authentication & User Management ──────────────────
  getUsers() {
    try {
      const usersStr = localStorage.getItem(PREFIX + 'users');
      if (usersStr) {
        const parsed = JSON.parse(usersStr);
        if (Array.isArray(parsed) && parsed.length > 0) {
          // Auto-migrate default admin credentials to new requested email/password
          let updated = false;
          const migrated = parsed.map(u => {
            if (u.id === '1' || u.role === 'superadmin' || u.username === 'admin') {
              if (u.username !== 'nobleedudigital@gmail.com' || u.password !== 'Noble2026@') {
                updated = true;
                return {
                  ...u,
                  username: 'nobleedudigital@gmail.com',
                  password: 'Noble2026@'
                };
              }
            }
            return u;
          });
          if (updated) {
            localStorage.setItem(PREFIX + 'users', JSON.stringify(migrated));
            this.syncKeyToServer('users', migrated).catch(() => {});
          }
          return migrated;
        }
      }
    } catch (e) {
      console.error('Error loading users', e);
    }
    // Default superadmin user
    const defaultUsers = [
      {
        id: '1',
        username: 'nobleedudigital@gmail.com',
        password: 'Noble2026@',
        role: 'superadmin',
        permissions: [
          'dashboard', 'announcements', 'results', 'gallery', 
          'testimonials', 'courses', 'stats', 'features', 
          'contactInfo', 'inquiries', 'settings', 'popup',
          'videos', 'pagePhotos'
        ]
      },
      {
        id: '1784639129255',
        username: 'manshi123',
        password: '123',
        role: 'staff',
        permissions: ['dashboard', 'inquiries:view']
      }
    ];
    localStorage.setItem(PREFIX + 'users', JSON.stringify(defaultUsers));
    this.syncKeyToServer('users', defaultUsers).catch(() => {});
    return defaultUsers;
  },


  saveUsers(users) {
    return this.setData('users', users);
  },

  isLoggedIn() {
    try {
      if (sessionStorage.getItem(PREFIX + 'session') !== 'true') return false;
      const expireTimeStr = sessionStorage.getItem(PREFIX + 'session_expire');
      if (expireTimeStr) {
        const expireTime = parseInt(expireTimeStr, 10);
        if (isNaN(expireTime) || Date.now() > expireTime) {
          this.logout();
          return false;
        }
      }
      const user = this.getCurrentUser();
      return !!user;
    } catch (e) {
      return false;
    }
  },

  getSessionRemainingSeconds() {
    try {
      if (sessionStorage.getItem(PREFIX + 'session') !== 'true') return 0;
      const expireTimeStr = sessionStorage.getItem(PREFIX + 'session_expire');
      if (!expireTimeStr) return 0;
      const expireTime = parseInt(expireTimeStr, 10);
      if (isNaN(expireTime)) return 0;
      const remaining = Math.max(0, Math.floor((expireTime - Date.now()) / 1000));
      if (remaining === 0) {
        this.logout();
      }
      return remaining;
    } catch (e) {
      return 0;
    }
  },

  extendSession() {
    try {
      const newExpire = Date.now() + 30 * 60 * 1000;
      sessionStorage.setItem(PREFIX + 'session_expire', newExpire.toString());
      return true;
    } catch {}
    return false;
  },

  getCurrentUser() {
    try {
      const userStr = sessionStorage.getItem(PREFIX + 'currentUser');
      if (userStr) {
        const user = JSON.parse(userStr);
        if (user && user.username) return user;
      }
    } catch {}
    return null;
  },


  login(username, password) {
    try {
      const users = this.getUsers();
      const input = (username || '').trim().toLowerCase();
      const cleanDigits = input.replace(/[\s\-\+\(\)]/g, '');
      const user = users.find(
        u => u && u.username && (
          u.username.toLowerCase() === input ||
          (input === 'admin' && (u.username === 'nobleedudigital@gmail.com' || u.role === 'superadmin')) ||
          ((cleanDigits === '9638256246' || cleanDigits === '919638256246' || cleanDigits === '9104206999' || cleanDigits === '919104206999') && (u.username === 'nobleedudigital@gmail.com' || u.role === 'superadmin'))
        ) && u.password === password
      );
      if (user) {
        const expireTime = Date.now() + 30 * 60 * 1000;
        sessionStorage.setItem(PREFIX + 'session', 'true');
        sessionStorage.setItem(PREFIX + 'session_expire', expireTime.toString());
        sessionStorage.setItem(PREFIX + 'currentUser', JSON.stringify(user));
        return { success: true, user };
      }
    } catch (e) {}
    return { success: false, error: 'Invalid username or password' };
  },

  logout() {
    try {
      sessionStorage.removeItem(PREFIX + 'session');
      sessionStorage.removeItem(PREFIX + 'session_expire');
      sessionStorage.removeItem(PREFIX + 'currentUser');
    } catch {}
    // Also clear any stale localStorage session data
    try {
      localStorage.removeItem(PREFIX + 'session');
      localStorage.removeItem(PREFIX + 'session_expire');
      localStorage.removeItem(PREFIX + 'currentUser');
    } catch {}
  },


  hasPermission(permission, action = 'view') {
    try {
      const user = this.getCurrentUser();
      if (!user) return false;
      if (user.role === 'superadmin') return true;
      
      const perms = Array.isArray(user.permissions) ? user.permissions : [];
      if (permission === 'allPhotos') {
        const photoKeys = ['allPhotos', 'schoolPhotos', 'gallery', 'pagePhotos', 'heroBanners', 'popup'];
        return photoKeys.some(k => perms.includes(k) || perms.includes(`${k}:view`));
      }

      if (permission === 'engineering') {
        return perms.includes('engineering') || perms.includes('courses') || perms.includes('engineering:view');
      }
      
      if (perms.includes(permission)) return true;
      const key = `${permission}:${action}`;
      return perms.includes(key);
    } catch {
      return false;
    }
  },

  async updateUserPassword(userId, newPassword) {
    try {
      const users = this.getUsers();
      let updated = false;
      const newUsers = users.map(u => {
        if (String(u.id) === String(userId) || u.role === 'superadmin' || u.username === 'nobleedudigital@gmail.com') {
          updated = true;
          return { ...u, password: newPassword };
        }
        return u;
      });

      if (!updated && newUsers.length > 0) {
        newUsers[0].password = newPassword;
      }

      this.saveUsers(newUsers);
      await this.syncKeyToServer('users', newUsers);

      const currentUser = this.getCurrentUser();
      if (currentUser) {
        currentUser.password = newPassword;
        sessionStorage.setItem(PREFIX + 'currentUser', JSON.stringify(currentUser));
      }
      return true;
    } catch (e) {
      console.error('Failed to update user password', e);
      return false;
    }
  },

  // Key operations
  getAllKeys() {
    return Object.keys(DEFAULTS);
  },

  // Sync control helpers
  getSyncEnabled() {
    try {
      const stored = localStorage.getItem(PREFIX + 'syncEnabled');
      if (stored !== null) return JSON.parse(stored);
    } catch {}
    return this.syncEnabled;
  },

  setSyncEnabled(value) {
    try {
      this.syncEnabled = !!value;
      localStorage.setItem(PREFIX + 'syncEnabled', JSON.stringify(this.syncEnabled));
    } catch {}
  },

  getLastSyncTime() { return this._lastSyncSuccess || 0; },
  getLastFetchTime() { return this._lastFetchSuccess || 0; },

  getSyncApiUrls() {
    const firebaseUrl = getFirebaseUrl();
    const urls = [];
    if (firebaseUrl && firebaseUrl.trim()) {
      urls.push(`${firebaseUrl}/data.json`);
    }
    if (typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
      const base = window.location.pathname.startsWith('/interactive-education-platform') ? '/interactive-education-platform' : '';
      urls.push(`${base}/api/sync-data`);
    }
    return urls;
  },

  // Force operations (return promises)
  async forceSync() { try { return await this.syncToServer(); } catch { return false; } },
  async forceFetch() { try { return await this.fetchFromServer(); } catch { return null; } },

  _memoryCache: {},

  getData(key) {
    if (this._memoryCache && this._memoryCache[key] !== undefined) {
      return this._memoryCache[key];
    }
    try {
      const data = localStorage.getItem(PREFIX + key);
      if (data !== null) {
        const parsed = JSON.parse(data);
        if (key === 'partnerSchools' && Array.isArray(parsed) && parsed.length > 0) {
          const defaults = DEFAULTS.partnerSchools || [];
          return parsed.map((item, idx) => {
            const def = defaults[idx] || {};
            const isRoyal = (item?.name === 'Royal School' || def?.name === 'Royal School');
            const rawMap = typeof item?.mapUrl === 'string' ? item.mapUrl : (def.mapUrl || '');
            const mapUrl = (isRoyal && (!rawMap || rawMap.includes('Royal+School+Kamla+Nagar') || rawMap.includes('share.google')))
              ? 'https://maps.app.goo.gl/zbwa45FgrFd8PBdE8'
              : rawMap;
            const rawImg = typeof item?.image === 'string' ? item.image : (item?.image?.image || def?.image || '');
            return {
              ...def,
              ...item,
              image: rawImg,
              mapUrl,
              address: item?.address || def.address || 'Waghodia Road, Vadodara',
              medium: item?.medium || def.medium || 'English Medium',
              contact: item?.contact || def.contact || '91042 06999',
            };
          });
        }
        if (key === 'founders' && Array.isArray(parsed) && parsed.length > 0) {
          const defaults = DEFAULTS.founders || [];
          return parsed.map((item, idx) => {
            const def = defaults[idx] || {};
            const name = item?.name || def?.name || '';
            const isDwarkesh = name.toLowerCase().includes('dwarkesh');
            const isDeval = name.toLowerCase().includes('deval');
            const role = isDwarkesh 
              ? 'Founder & Trustee' 
              : (isDeval ? 'Managing Trustee' : (item?.role || def?.role || 'Trustee'));
            const rawImg = typeof item?.image === 'string' ? item.image : (item?.image?.image || '');
            const image = isDwarkesh
              ? (rawImg && !rawImg.includes('founder-deval-patel') ? rawImg : '/images/faculty/cofounder-dwarkesh-bhatt.jpg')
              : (isDeval ? (rawImg && !rawImg.includes('cofounder-dwarkesh-bhatt') ? rawImg : '/images/faculty/founder-deval-patel.jpg') : (rawImg || def?.image));
            return {
              ...def,
              ...item,
              role,
              image,
              name: name || (isDwarkesh ? 'Dwarkesh Bhatt' : 'Deval Patel')
            };
          });
        }
        return parsed;
      }
    } catch (e) {
      console.error(`Error loading data for ${key}`, e);
      try { localStorage.removeItem(PREFIX + key); } catch {}
    }
    return DEFAULTS[key] !== undefined ? DEFAULTS[key] : [];
  },

  _syncListeners: new Set(),
  _lastKnownHashes: {},
  _isPollingActive: false,
  _globalPollTimer: null,
  _storageListenerBound: false,

  _initHashes() {
    if (!this._lastKnownHashes || Object.keys(this._lastKnownHashes).length === 0) {
      this._lastKnownHashes = {};
      try {
        const allKeys = [
          ...Object.keys(DEFAULTS),
          'siteLogo', 'announcements', 'results', 'gallery', 'testimonials',
          'stats', 'features', 'contactInfo', 'courses', 'users', 'popupConfig',
          'videoLectures', 'pageImages', 'heroBanners', 'partnerSchools', 'schoolPhotos',
          'blogPosts', 'seoConfig', 'galleryEvents'
        ];
        allKeys.forEach(k => {
          const localVal = typeof localStorage !== 'undefined' ? localStorage.getItem(PREFIX + k) : null;
          if (localVal) {
            this._lastKnownHashes[k] = localVal;
          } else if (DEFAULTS[k] !== undefined) {
            this._lastKnownHashes[k] = JSON.stringify(DEFAULTS[k]);
          }
        });
      } catch {}
    }
  },

  subscribe(key, callback) {
    if (typeof callback !== 'function') return () => {};
    this._initHashes();
    const listener = { key: key || null, callback };
    this._syncListeners.add(listener);

    // Ensure single shared background poller is running
    this._ensureGlobalPoller();

    return () => {
      this._syncListeners.delete(listener);
    };
  },

  notifySubscribers(key, value) {
    try {
      window.dispatchEvent(new CustomEvent('noble_admin_data_change', { detail: { key, value } }));
    } catch {}

    if (this._syncListeners && this._syncListeners.size > 0) {
      this._syncListeners.forEach(listener => {
        try {
          if (!listener.key || listener.key === key) {
            listener.callback(value, key);
          }
        } catch (e) {
          console.error('[adminData] Listener callback error:', e);
        }
      });
    }
  },

  setData(key, value) {
    if (!this._memoryCache) this._memoryCache = {};
    this._memoryCache[key] = value;

    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(value));
    } catch (e) {
      console.warn(`[adminData] localStorage write skipped for ${key} (quota limit):`, e);
    }

    // Always persist to IndexedDB (virtually unlimited quota for images)
    idbSet(key, value).catch(() => {});

    try {
      this.notifySubscribers(key, value);
    } catch {}

    // 1. Instantly push this specific section to local server & cloud database
    this.syncKeyToServer(key, value).catch(err => {
      console.error(`[adminData] Error syncing ${key} to server:`, err);
    });

    // 2. Commit & push changes to Git Repository via Worker API (non-blocking)
    try {
      commitContent(`content/${key}.json`, value, `chore(cms): update ${key} content`).catch(() => {});
    } catch (e) {}
    return true;
  },

  async setDataAsync(key, value) {
    if (!this._memoryCache) this._memoryCache = {};
    this._memoryCache[key] = value;

    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(value));
    } catch (e) {
      console.warn(`[adminData] localStorage write skipped for ${key} (quota limit):`, e);
    }

    // Always persist to IndexedDB (virtually unlimited quota for images)
    await idbSet(key, value);

    try {
      this.notifySubscribers(key, value);
    } catch {}

    // Instantly push this specific section to local server & cloud database
    const syncOk = await this.syncKeyToServer(key, value);

    // Commit & push changes to Git Repository via Worker API (non-blocking)
    try {
      commitContent(`content/${key}.json`, value, `chore(cms): update ${key} content`).catch(() => {});
    } catch (e) {}

    return syncOk;
  },

  resetData(key) {
    if (DEFAULTS[key] !== undefined) {
      this.setData(key, DEFAULTS[key]);
    }
  },

  // ─── Real-Time Cloud & Local Network Synchronisation Engine ──────────────────────────
  _lastSyncTime: 0,
  _lastFetchAttempt: 0,
  minSyncInterval: 2000,

  async syncKeyToServer(key, value) {
    if (!this.getSyncEnabled()) return false;
    let anyOk = false;

    // 1. Instantly sync to local Vite server if running locally
    if (typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
      try {
        const base = window.location.pathname.startsWith('/interactive-education-platform') ? '/interactive-education-platform' : '';
        const res = await fetch(`${base}/api/sync-data`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ [key]: value })
        });
        if (res.ok) {
          anyOk = true;
          this._lastSyncSuccess = Date.now();
        }
      } catch (e) {
        console.warn(`[LocalSync] Error saving ${key} to local dev server:`, e);
      }
    }

    // 2. Sync to Firebase Cloud if configured (skip if unreachable in this session)
    const firebaseUrl = getFirebaseUrl();
    if (firebaseUrl && firebaseUrl.trim() && !this._firebaseUnreachable) {
      try {
        const url = `${firebaseUrl}/data/${key}.json`;
        const res = await fetch(url, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(value)
        });
        if (res.ok) {
          this._lastSyncSuccess = Date.now();
          anyOk = true;
        } else {
          console.warn(`[CloudSync] HTTP ${res.status} saving "${key}".`);
        }
      } catch {
        this._firebaseUnreachable = true;
        if (!anyOk) {
          console.warn(`[CloudSync] Firebase unreachable for "${key}", using local/GitHub sync.`);
        }
      }
    }

    return anyOk;
  },

  async fetchKeyFromServer(key) {
    if (!this.getSyncEnabled()) return null;
    const firebaseUrl = getFirebaseUrl();
    if (!firebaseUrl) return null;

    try {
      const url = `${firebaseUrl}/data/${key}.json?_t=${Date.now()}`;
      const res = await fetch(url, {
        cache: 'no-store'
      });
      if (res.ok) {
        const json = await res.json();
        if (json !== null && json !== undefined) {
          const jsonStr = JSON.stringify(json);
          if (this._lastKnownHashes && this._lastKnownHashes[key] === jsonStr) {
            return json;
          }
          if (!this._lastKnownHashes) this._lastKnownHashes = {};
          this._lastKnownHashes[key] = jsonStr;
          if (!this._memoryCache) this._memoryCache = {};
          this._memoryCache[key] = json;
          try {
            localStorage.setItem(PREFIX + key, jsonStr);
          } catch {}
          try {
            this.notifySubscribers(key, json);
          } catch {}
          return json;
        }
      }
    } catch (e) {
      console.warn(`[adminData] Error fetching ${key} from server:`, e);
    }
    return null;
  },

  async syncToServer() {
    try {
      if (!this.getSyncEnabled()) return;
      const now = Date.now();
      this._lastSyncTime = now;

      const allKeys = Array.from(new Set([
        ...Object.keys(DEFAULTS),
        'siteLogo', 'announcements', 'results', 'gallery', 'testimonials',
        'stats', 'features', 'contactInfo', 'courses', 'users', 'popupConfig',
        'videoLectures', 'pageImages', 'heroBanners', 'partnerSchools', 'schoolPhotos',
        'blogPosts', 'seoConfig', 'galleryEvents'
      ]));

      const payload = {};
      allKeys.forEach(k => {
        if (this._memoryCache && this._memoryCache[k] !== undefined) {
          payload[k] = this._memoryCache[k];
        } else {
          const val = localStorage.getItem(PREFIX + k);
          if (val !== null) {
            try {
              payload[k] = JSON.parse(val);
            } catch {
              payload[k] = val;
            }
          } else if (DEFAULTS[k] !== undefined) {
            payload[k] = DEFAULTS[k];
          }
        }
      });

      const urls = this.getSyncApiUrls();
      for (const url of urls) {
        try {
          const response = await fetch(url, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
          if (response.ok) {
            this._lastSyncSuccess = Date.now();
            return true;
          }
        } catch (e) {}
      }
    } catch (e) {}
    return false;
  },

  async fetchFromServer() {
    try {
      if (!this.getSyncEnabled()) return null;
      const now = Date.now();
      this._lastFetchAttempt = now;

      const urls = this.getSyncApiUrls();
      for (const url of urls) {
        try {
          const sep = url.includes('?') ? '&' : '?';
          const freshUrl = `${url}${sep}_t=${now}`;
          const res = await fetch(freshUrl, {
            cache: 'no-store'
          });
          if (res.ok) {
            this._lastFetchSuccess = Date.now();
            const json = await res.json();
            return json;
          }
        } catch (e) {}
      }
      return null;
    } catch {
      return null;
    }
  },

  async syncFromServer() {
    const data = await this.fetchFromServer();
    if (data && typeof data === 'object' && Object.keys(data).length > 0) {
      let changed = false;
      const allKeys = Array.from(new Set([
        ...Object.keys(DEFAULTS),
        'siteLogo', 'announcements', 'results', 'gallery', 'testimonials',
        'stats', 'features', 'contactInfo', 'courses', 'users', 'popupConfig',
        'videoLectures', 'pageImages', 'heroBanners', 'partnerSchools', 'schoolPhotos',
        'blogPosts', 'seoConfig', 'galleryEvents'
      ]));

      if (!this._lastKnownHashes) this._lastKnownHashes = {};
      if (!this._memoryCache) this._memoryCache = {};

      allKeys.forEach(k => {
        const serverVal = data[k];
        if (serverVal !== undefined) {
          const serverValStr = typeof serverVal === 'string' ? serverVal : JSON.stringify(serverVal);

          // If the server data matches our last known hash, do not notify!
          if (this._lastKnownHashes[k] === serverValStr) {
            return;
          }

          this._lastKnownHashes[k] = serverValStr;

          // Always sync to memory cache
          try {
            this._memoryCache[k] = typeof serverVal === 'string' ? JSON.parse(serverVal) : serverVal;
          } catch {
            this._memoryCache[k] = serverVal;
          }

          // Persist to IndexedDB
          idbSet(k, this._memoryCache[k]).catch(() => {});

          try {
            localStorage.setItem(PREFIX + k, serverValStr);
          } catch (e) {
            // Ignore quota limit, memory cache and IndexedDB have the fresh data
          }

          try {
            this.notifySubscribers(k, this._memoryCache[k]);
          } catch {}
          changed = true;
        }
      });
      return changed;
    }
    return false;
  },

  _ensureGlobalPoller() {
    if (this._isPollingActive) return;
    this._isPollingActive = true;

    // Cross-tab storage listener
    if (typeof window !== 'undefined' && !this._storageListenerBound) {
      this._storageListenerBound = true;
      window.addEventListener('storage', (e) => {
        if (!e.key || e.key.startsWith(PREFIX)) {
          const changedKey = e.key ? e.key.replace(PREFIX, '') : null;
          this.notifySubscribers(changedKey);
        }
      });
    }

    const self = this;
    const runPoll = async () => {
      if (!self._isPollingActive) return;
      if (typeof document !== 'undefined' && document.hidden) {
        // Tab is backgrounded, check in 45 seconds
        self._globalPollTimer = setTimeout(runPoll, 45000);
        return;
      }
      try {
        await self.syncFromServer();
      } catch (err) {}

      // Relaxed, calm background sync every 30 seconds
      const nextDelay = 30000 + Math.floor(Math.random() * 5000);
      self._globalPollTimer = setTimeout(runPoll, nextDelay);
    };

    // Initial sync after 3 seconds so page load is instant
    self._globalPollTimer = setTimeout(runPoll, 3000);
  },

  initSync(onUpdate) {
    return this.subscribe(null, onUpdate);
  },

  // Import / Export backup utilities
  exportAll() {
    const data = {};
    Object.keys(DEFAULTS).forEach(key => {
      data[key] = this.getData(key);
    });
    return JSON.stringify(data, null, 2);
  },

  importAll(jsonString) {
    try {
      const parsed = JSON.parse(jsonString);
      Object.keys(DEFAULTS).forEach(key => {
        if (parsed[key] !== undefined) {
          this.setData(key, parsed[key]);
        }
      });
      return true;
    } catch (e) {
      console.error("Failed to parse import JSON", e);
      return false;
    }
  }
};

// ─── Preload from IndexedDB on startup (loads base64 images into memory) ───
if (typeof window !== 'undefined') {
  idbGetAll().then((all) => {
    if (all && typeof all === 'object' && Object.keys(all).length > 0) {
      let anyChanged = false;
      Object.entries(all).forEach(([k, v]) => {
        if (v !== undefined && v !== null) {
          if (!adminData._memoryCache) adminData._memoryCache = {};
          if (adminData._memoryCache[k] === undefined) {
            adminData._memoryCache[k] = v;
            anyChanged = true;
          }
        }
      });
      if (anyChanged) {
        adminData.notifySubscribers(null);
      }
    }
  }).catch(() => {});
}
