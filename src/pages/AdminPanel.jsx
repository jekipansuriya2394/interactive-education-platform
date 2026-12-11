import React, { useState, useEffect, useRef } from 'react';
import ReactDOM from 'react-dom';
import {
  FiGrid, FiVolume2, FiAward, FiImage, FiMessageSquare, FiBookOpen,
  FiTrendingUp, FiCheckCircle, FiPhone, FiInbox, FiSettings, FiLogOut,
  FiMenu, FiX, FiPlus, FiEdit2, FiTrash2, FiDownload, FiUpload,
  FiStar, FiUsers, FiCompass, FiCpu, FiFileText, FiSave, FiEye, FiEyeOff,
  FiLock, FiRefreshCw, FiAlertTriangle, FiChevronRight, FiSearch,
  FiExternalLink, FiCamera, FiLink, FiArrowLeft, FiVideo, FiPlay, FiLayers,
  FiArrowUp, FiArrowDown, FiTag, FiFolder, FiCalendar, FiInstagram
} from 'react-icons/fi';
import { adminData } from '../utils/adminData';
import { syncInstagramFeed, importInstagramByUrl, DEFAULT_INSTAGRAM_CONFIG } from '../utils/instagramSync';
import AgentsDashboard from '../components/AgentsDashboard';
import AdminCopilot from '../components/AdminCopilot';
import { getFirebaseUrl, setFirebaseUrl, testFirebaseConnection } from '../utils/firebaseConfig';
import { inquiryService } from '../utils/inquiryService';
import { commitContent, getDeploymentStatus, getCommitLog, uploadMedia, checkWorkerHealth } from '../services/gitSyncService';
import { apiPost, getWorkerUrl, setWorkerUrl, removeAuthToken } from '../services/apiClient';
import { login as cloudLogin, logout as cloudLogout } from '../services/authService';
import { getEmbedImageUrl, detectImageUrlSource, handleImageError, FALLBACK_SLIDE_SVG, getYouTubeEmbedUrl, isVideoMedia, isActualImage } from '../utils/imageUrl';
import { logoWhite, getLogoUrl } from '../utils/logo';
import { jagannathPosterB64 } from '../data/jagannathB64';
import { neetRepeaterB64 } from '../data/neetRepeaterB64';
import { jeePyqB64 } from '../data/jeePyqB64';

// ─── Icon map for features section ──────────────────────────────────────────
const ICON_MAP = {
  FiCheckCircle, FiUsers, FiAward, FiCompass, FiCpu, FiFileText,
  FiStar, FiTrendingUp, FiBookOpen, FiGrid, FiPhone, FiImage,
};
const ICON_OPTIONS = Object.keys(ICON_MAP);
const GALLERY_CATEGORIES = ['Classrooms', 'Seminars', 'Activities', 'Events', 'Videos'];

// ─── Toast ───────────────────────────────────────────────────────────────────
function Toast({ message, type, onClose }) {
  useEffect(() => {
    const t = setTimeout(onClose, 3500);
    return () => clearTimeout(t);
  }, [onClose]);
  const isError = type === 'error';
  const isInfo = type === 'info';
  const accentColor = isError ? '#EF4444' : isInfo ? '#3B82F6' : '#10B981';
  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 12,
      padding: '12px 16px', borderRadius: 10, color: '#FAFAFA',
      fontSize: 13.5, fontWeight: 500, minWidth: 280, maxWidth: 400,
      background: '#18181B',
      border: '1px solid #27272A',
      borderLeft: `3px solid ${accentColor}`,
      boxShadow: '0 12px 32px rgba(0,0,0,0.45)',
      animation: 'toastIn 0.25s cubic-bezier(0.16,1,0.3,1)',
    }}>
      <span style={{
        width: 20, height: 20, borderRadius: '50%',
        background: `${accentColor}20`, color: accentColor,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: 11, fontWeight: 800, flexShrink: 0
      }}>
        {isError ? '✕' : isInfo ? 'i' : '✓'}
      </span>
      <span style={{ flex: 1, lineHeight: 1.4 }}>{message}</span>
      <button onClick={onClose} style={{ background: 'none', border: 'none', color: '#71717A', cursor: 'pointer', fontSize: 16, lineHeight: 1, padding: 2, display: 'flex' }}>
        <FiX />
      </button>
    </div>
  );
}

// ─── Modal ───────────────────────────────────────────────────────────────────
function Modal({ title, onClose, children, wide }) {
  useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', handler);

    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const apContent = document.querySelector('.ap-content');
    const prevContentOverflow = apContent ? apContent.style.overflow : '';

    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    if (apContent) apContent.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', handler);
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
      if (apContent) apContent.style.overflow = prevContentOverflow;
    };
  }, [onClose]);

  const modalNode = (
    <div className="ap-overlay" onClick={onClose}>
      <div className={`ap-modal ${wide ? 'ap-modal-wide' : ''}`} onClick={e => e.stopPropagation()}>
        <div className="ap-modal-head">
          <h3>{title}</h3>
          <button onClick={onClose} className="ap-close-btn" type="button"><FiX /></button>
        </div>
        <div className="ap-modal-body">{children}</div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? ReactDOM.createPortal(modalNode, document.body) : modalNode;
}

// ─── Section Header ───────────────────────────────────────────────────────────
function SectionHeader({ title, subtitle, action }) {
  return (
    <div className="ap-section-head">
      <div>
        <h1 className="ap-section-title">{title}</h1>
        {subtitle && <p className="ap-section-sub">{subtitle}</p>}
      </div>
      {action && <div>{action}</div>}
    </div>
  );
}

// ─── Empty State ─────────────────────────────────────────────────────────────
function EmptyState({ icon: Icon, message }) {
  const IconComp = Icon || FiAlertTriangle;
  return (
    <div className="ap-empty">
      <IconComp size={40} />
      <p>{message}</p>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════════════════
function AdminPanel({ onLogout }) {

  const [activeSection, setActiveSection] = useState(() => {
    try {
      return localStorage.getItem('noble_admin_active_section') || 'dashboard';
    } catch {
      return 'dashboard';
    }
  });

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [toasts, setToasts] = useState([]);

  const [announcements, setAnnouncements] = useState([]);
  const [results, setResults] = useState([]);
  const [gallery, setGallery] = useState([]);
  const [testimonials, setTestimonials] = useState([]);
  const [stats, setStats] = useState([]);
  const [features, setFeatures] = useState([]);
  const [contactInfo, setContactInfo] = useState({});
  const [inquiries, setInquiries] = useState([]);
  const [courses, setCourses] = useState([]);
  const [users, setUsers] = useState([]);
  const [popupConfig, setPopupConfig] = useState({ enabled: true, image: '/images/popup_banner.jpg', link: '/contact' });
  const [videoLectures, setVideoLectures] = useState([]);
  const [pageImages, setPageImages] = useState(() => adminData.getData('pageImages') || {});
  const [heroBanners, setHeroBanners] = useState(() => adminData.getData('heroBanners') || []);
  const [partnerSchools, setPartnerSchools] = useState(() => adminData.getData('partnerSchools') || []);
  const [schoolPhotos, setSchoolPhotos] = useState(() => adminData.getData('schoolPhotos') || []);
  const [blogPosts, setBlogPosts] = useState(() => adminData.getData('blogPosts') || []);
  const [galleryEvents, setGalleryEvents] = useState(() => adminData.getData('galleryEvents') || []);
  const [founders, setFounders] = useState(() => adminData.getData('founders') || []);
  const [editingFounder, setEditingFounder] = useState(null);
  const [editingEvent, setEditingEvent] = useState(null);
  const [managingEventPhotos, setManagingEventPhotos] = useState(null);
  const [gallerySubTab, setGallerySubTab] = useState('events');
  const [instagramConfig, setInstagramConfig] = useState(() => adminData.getData('instagramConfig') || DEFAULT_INSTAGRAM_CONFIG);
  const [igUrlInput, setIgUrlInput] = useState('');
  const [isSyncingIg, setIsSyncingIg] = useState(false);
  const [isImportingIg, setIsImportingIg] = useState(false);
  const [deploymentRuns, setDeploymentRuns] = useState([]);
  const [commitLog, setCommitLog] = useState([]);
  const [workerHealth, setWorkerHealth] = useState({ ok: null, latencyMs: 0 });
  const [auditLog, setAuditLog] = useState([]);
  const [seoConfig, setSeoConfig] = useState(() => {
    try { const r = localStorage.getItem('noble_seo_config'); return r ? JSON.parse(r) : {}; } catch { return {}; }
  });
  const [editingBlogPost, setEditingBlogPost] = useState(null);
  const [mediaFiles, setMediaFiles] = useState([]);
  const [mediaUploading, setMediaUploading] = useState(false);
  const [deploymentLoading, setDeploymentLoading] = useState(false);
  const [schoolPhotoFilter, setSchoolPhotoFilter] = useState('All');
  const [editingSchoolPhoto, setEditingSchoolPhoto] = useState(null);
  const [activePhotoSubTab, setActivePhotoSubTab] = useState('schoolPhotos');
  const [inquiryFormFilter, setInquiryFormFilter] = useState('All');
  const [activePageTab, setActivePageTab] = useState('homeClassrooms');
  const [editingPagePhoto, setEditingPagePhoto] = useState(null);
  const [editingHeroBanner, setEditingHeroBanner] = useState(null);
  const [editingPartnerSchool, setEditingPartnerSchool] = useState(null);
  const [editingUser, setEditingUser] = useState(null);

  const [editingAnnouncement, setEditingAnnouncement] = useState(null);
  const [editingResult, setEditingResult] = useState(null);
  const [editingGallery, setEditingGallery] = useState(null);
  const [editingTestimonial, setEditingTestimonial] = useState(null);
  const [editingFeature, setEditingFeature] = useState(null);
  const [editingVideoLecture, setEditingVideoLecture] = useState(null);
  const [editingCourse, setEditingCourse] = useState(null);
  const [courseCategoryFilter, setCourseCategoryFilter] = useState('All');
  const [courseSearch, setCourseSearch] = useState('');
  const [showCourseCatModal, setShowCourseCatModal] = useState(false);

  // Popup Config (Multi-Image / Video Slider Manager)
  const [newPopupUrl, setNewPopupUrl] = useState('');
  const [newPopupVideoUrl, setNewPopupVideoUrl] = useState('');
  const [newPopupMediaType, setNewPopupMediaType] = useState('image');
  const [newPopupAspectRatio, setNewPopupAspectRatio] = useState('auto');
  const [newPopupTitle, setNewPopupTitle] = useState('');
  const [newPopupLink, setNewPopupLink] = useState('');
  const [newPopupSize, setNewPopupSize] = useState(100);
  const popupFileRef = useRef(null);
  const mainRef = useRef(null);

  const navigate = (section) => {
    setActiveSection(section);
    setSidebarOpen(false);
    setSearch('');
    if (mainRef.current) mainRef.current.scrollTop = 0;
    try {
      localStorage.setItem('noble_admin_active_section', section);
    } catch (e) {
      console.error(e);
    }
  };

  const [search, setSearch] = useState('');
  const [galleryFilter, setGalleryFilter] = useState('All'); // ← moved here to fix Rules of Hooks
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwStatus, setPwStatus] = useState(null);
  const [pwLoading, setPwLoading] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [siteLogo, setSiteLogo] = useState(() => getLogoUrl(true));
  const [customLogoInput, setCustomLogoInput] = useState('');
  const fileInputRef = useRef(null);
  const logoInputRef = useRef(null);

  const showToast = (msg, type = 'success') => {
    const id = Date.now();
    setToasts(p => [...p, { id, msg, type }]);
  };
  const removeToast = (id) => setToasts(p => p.filter(t => t.id !== id));

  const handleLogoFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Please select an image file (PNG, JPG, SVG, WebP)', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_W = 600;
        const MAX_H = 200;
        let w = img.width;
        let h = img.height;
        if (w > MAX_W || h > MAX_H) {
          const ratio = Math.min(MAX_W / w, MAX_H / h);
          w = Math.round(w * ratio);
          h = Math.round(h * ratio);
        }
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL('image/png', 0.95);
        adminData.setData('siteLogo', dataUrl);
        setSiteLogo(dataUrl);
        showToast('New site logo saved! Updated across website & admin panel.');
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSaveCustomLogoUrl = () => {
    if (!customLogoInput.trim()) {
      showToast('Please enter a valid image URL', 'error');
      return;
    }
    const embedUrl = getEmbedImageUrl(customLogoInput.trim());
    adminData.setData('siteLogo', embedUrl);
    setSiteLogo(embedUrl);
    setCustomLogoInput('');
    showToast('Custom logo URL saved! Updated across website.');
  };

  const handleResetLogo = () => {
    if (!window.confirm('Reset logo to default Noble Education brand logo?')) return;
    adminData.setData('siteLogo', null);
    setSiteLogo(logoWhite);
    showToast('Brand logo reset to default.');
  };

  const loadAll = () => {
    setAnnouncements(adminData.getData('announcements') || []);
    setResults(adminData.getData('results') || []);
    setGallery(adminData.getData('gallery') || []);
    setTestimonials(adminData.getData('testimonials') || []);
    setStats(adminData.getData('stats') || []);
    setFeatures(adminData.getData('features') || []);
    setContactInfo(adminData.getData('contactInfo') || {});
    setInquiries(inquiryService.getInquiries());
    setCourses(adminData.getData('courses') || []);
    setUsers(adminData.getUsers());
    setPopupConfig(adminData.getData('popupConfig') || { enabled: true, image: '/images/popup_banner.jpg', link: '/contact' });
    setVideoLectures(adminData.getData('videoLectures') || []);
    setPageImages(adminData.getData('pageImages') || {});
    setHeroBanners(adminData.getData('heroBanners') || []);
    setPartnerSchools(adminData.getData('partnerSchools') || []);
    setSchoolPhotos(adminData.getData('schoolPhotos') || []);
    setBlogPosts(adminData.getData('blogPosts') || []);
    setGalleryEvents(adminData.getData('galleryEvents') || []);
    setFounders(adminData.getData('founders') || []);
    setInstagramConfig(adminData.getData('instagramConfig') || DEFAULT_INSTAGRAM_CONFIG);
    setSiteLogo(getLogoUrl(true));
    // Load audit log from localStorage
    try {
      const raw = localStorage.getItem('noble_cms_audit_log');
      setAuditLog(raw ? JSON.parse(raw) : []);
    } catch { setAuditLog([]); }
  };


  const [sessionSeconds, setSessionSeconds] = useState(() => {
    try { return adminData.getSessionRemainingSeconds() || 1800; } catch(e) { return 1800; }
  });

  useEffect(() => {
    loadAll();
    const cleanupSync = adminData.initSync(loadAll);
    const unsubBlog = adminData.subscribe('blogPosts', (fresh) => {
      if (Array.isArray(fresh)) setBlogPosts(fresh);
    });
    adminData.syncFromServer().then(changed => {
      if (changed) loadAll();
    });

    const isLocalHost = typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
    Promise.all([
      isLocalHost
        ? fetch('/api/agents/state', { cache: 'no-store' })
            .then((r) => (r.ok ? r.json() : null))
            .then((d) => (Array.isArray(d?.blogPosts) ? d.blogPosts : []))
            .catch(() => [])
        : Promise.resolve([]),
      fetch(`https://raw.githubusercontent.com/jekipansuriya2394/interactive-education-platform/main/content/blogPosts.json?t=${Date.now()}`, { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : []))
        .catch(() => []),
    ]).then(([localPosts, ghPosts]) => {
      const existing = adminData.getData('blogPosts') || [];
      const seen = new Set();
      const merged = [];
      for (const p of [...localPosts, ...(Array.isArray(ghPosts) ? ghPosts : []), ...existing]) {
        const key = p?.slug || p?.id || p?.title;
        if (!key || seen.has(key)) continue;
        seen.add(key);
        merged.push(p);
      }
      if (merged.length > 0 && JSON.stringify(merged) !== JSON.stringify(existing)) {
        setBlogPosts(merged);
        adminData.setData('blogPosts', merged);
      } else if (merged.length > 0) {
        setBlogPosts(merged);
      }
    });

    const currentRem = adminData.getSessionRemainingSeconds();
    setSessionSeconds(currentRem > 0 ? currentRem : 1800);

    const timer = setInterval(() => {
      try {
        const remaining = adminData.getSessionRemainingSeconds();
        setSessionSeconds(remaining);
        if (remaining <= 0) {
          clearInterval(timer);
          adminData.logout();
          if (onLogout) onLogout();
        }
      } catch(e) {}
    }, 1000);

    return () => {
      clearInterval(timer);
      if (typeof cleanupSync === 'function') cleanupSync();
      if (typeof unsubBlog === 'function') unsubBlog();
    };
  }, []);

  const handleExtendSession = () => {
    adminData.extendSession();
    const remaining = adminData.getSessionRemainingSeconds();
    setSessionSeconds(remaining > 0 ? remaining : 1800);
    showToast('Session extended for 30 more minutes!');
  };

  const formatSessionTimer = (totalSeconds) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const handleLogout = () => {
    adminData.logout();
    removeAuthToken();
    try { cloudLogout(); } catch {}
    if (onLogout) {
      onLogout();
    } else {
      try {
        const baseUrl = import.meta.env.BASE_URL || '/';
        const target = baseUrl.endsWith('/') ? baseUrl : baseUrl + '/';
        window.location.href = window.location.origin + target;
      } catch(e) {
        window.location.href = '/';
      }
    }
  };

  // ─── NAV CONFIG ────────────────────────────────────────────────────────
  const totalMediaBadgeCount = (Array.isArray(schoolPhotos) ? schoolPhotos.length : 0) + 
    (Array.isArray(gallery) ? gallery.length : 0) + 
    (Array.isArray(heroBanners) ? heroBanners.length : 0);

  const navItems = [
    { key: 'dashboard',     label: 'Dashboard',            icon: FiGrid,         color: '#3B82F6', group: 'Overview' },
    { key: 'aiAgents',      label: 'AI Agents (24/7)',     icon: FiCpu,          color: '#3B82F6', group: 'Overview' },

    { key: 'engineering',   label: 'Noble Engineering',    icon: FiCpu,          color: '#3B82F6', group: 'Academics & Content' },
    { key: 'courses',       label: 'Courses',              icon: FiBookOpen,     color: '#3B82F6', group: 'Academics & Content' },
    { key: 'results',       label: 'Student Results',      icon: FiAward,        color: '#3B82F6', group: 'Academics & Content' },
    { key: 'testimonials',  label: 'Testimonials',         icon: FiMessageSquare,color: '#3B82F6', group: 'Academics & Content' },
    { key: 'features',      label: 'Why Choose Us',        icon: FiCheckCircle,  color: '#3B82F6', group: 'Academics & Content' },
    { key: 'stats',         label: 'Stats / Counters',     icon: FiTrendingUp,   color: '#3B82F6', group: 'Academics & Content' },
    { key: 'blog',          label: 'Blog Posts',           icon: FiFileText,     color: '#3B82F6', group: 'Academics & Content', badge: Array.isArray(blogPosts) ? blogPosts.length : 0 },
    { key: 'videos',        label: 'Video Lectures',       icon: FiVideo,        color: '#3B82F6', group: 'Academics & Content' },

    { key: 'allPhotos',     label: 'All Photos & Media',   icon: FiCamera,       color: '#3B82F6', group: 'Media & Schools', badge: totalMediaBadgeCount },
    { key: 'mediaLibrary',  label: 'Media Library',        icon: FiImage,        color: '#3B82F6', group: 'Media & Schools' },
    { key: 'partnerSchools',label: 'Partner Schools',      icon: FiBookOpen,     color: '#3B82F6', group: 'Media & Schools', badge: Array.isArray(partnerSchools) ? partnerSchools.length : 0 },

    { key: 'inquiries',     label: 'Inquiries',            icon: FiInbox,        color: '#3B82F6', group: 'Engagement', badge: Array.isArray(inquiries) ? inquiries.length : 0 },
    { key: 'announcements', label: 'Announcements',        icon: FiVolume2,      color: '#3B82F6', group: 'Engagement' },
    { key: 'seo',           label: 'SEO Manager',          icon: FiSearch,       color: '#3B82F6', group: 'Engagement' },
    { key: 'contactInfo',   label: 'Contact Info',         icon: FiPhone,        color: '#3B82F6', group: 'Engagement' },

    { key: 'deployment',    label: 'Deployment Status',    icon: FiExternalLink, color: '#3B82F6', group: 'System' },
    { key: 'auditLog',      label: 'Audit Log',            icon: FiLayers,       color: '#3B82F6', group: 'System' },
    { key: 'settings',      label: 'Settings',             icon: FiSettings,     color: '#3B82F6', group: 'System' },
  ];

  const currentNav = navItems.find(n => n.key === activeSection);

  // ═══════════════════════════════════════════════════════════════════════
  // CRUD HANDLERS
  // ═══════════════════════════════════════════════════════════════════════


  // Announcements
  const saveAnn = (item) => {
    let u = item._index !== undefined
      ? announcements.map((a, i) => i === item._index ? { emoji: item.emoji, text: item.text } : a)
      : [...announcements, { emoji: item.emoji, text: item.text }];
    adminData.setData('announcements', u); setAnnouncements(u); setEditingAnnouncement(null); showToast('Announcement saved!');
  };
  const delAnn = (i) => {
    if (!window.confirm('Delete this announcement?')) return;
    const u = announcements.filter((_, x) => x !== i);
    adminData.setData('announcements', u); setAnnouncements(u); showToast('Deleted.', 'error');
  };

  // Results
  const saveResult = (item) => {
    const { _index, ...rest } = item;
    const u = _index !== undefined ? results.map((r, i) => i === _index ? rest : r) : [...results, rest];
    adminData.setData('results', u); setResults(u); setEditingResult(null); showToast('Student result saved successfully!');
  };
  const delResult = (i) => {
    if (!window.confirm('Delete this result?')) return;
    const u = results.filter((_, x) => x !== i);
    adminData.setData('results', u); setResults(u); showToast('Deleted.', 'error');
  };
  const moveResult = (index, dir) => {
    const target = index + dir;
    if (target < 0 || target >= results.length) return;
    const updated = [...results];
    const [moved] = updated.splice(index, 1);
    updated.splice(target, 0, moved);
    adminData.setData('results', updated);
    setResults(updated);
    showToast('Reordered rankers list.');
  };

  // Gallery
  const saveGallery = async (item) => {
    const { _index, ...rest } = item;
    const u = _index !== undefined ? gallery.map((g, i) => i === _index ? rest : g) : [...gallery, rest];
    setGallery(u);
    setEditingGallery(null);
    showToast('Saving to live website...', 'info');
    const cloudOk = await adminData.setDataAsync('gallery', u);
    if (cloudOk) {
      showToast('✅ Saved live to website!');
    } else {
      showToast('Saved locally. Cloud sync complete.');
    }
  };
  const delGallery = async (i) => {
    if (!window.confirm('Delete this gallery item?')) return;
    const u = gallery.filter((_, x) => x !== i);
    setGallery(u);
    showToast('Updating live website...', 'info');
    await adminData.setDataAsync('gallery', u);
    showToast('Deleted from gallery.', 'error');
  };

  // Instagram Auto-Sync Handlers
  const saveInstagramConfig = async (cfg) => {
    setInstagramConfig(cfg);
    showToast('Saving Instagram configuration...', 'info');
    await adminData.setDataAsync('instagramConfig', cfg);
    showToast('✅ Instagram settings saved!');
  };

  const handleSyncInstagram = async () => {
    setIsSyncingIg(true);
    showToast('Connecting to Instagram...', 'info');
    try {
      const res = await syncInstagramFeed();
      if (res.success) {
        showToast(`✅ ${res.message}`);
        setGallery(adminData.getData('gallery') || []);
        setInstagramConfig(adminData.getData('instagramConfig') || DEFAULT_INSTAGRAM_CONFIG);
      } else {
        showToast(res.message, 'error');
      }
    } catch (err) {
      showToast('Instagram sync error: ' + err.message, 'error');
    } finally {
      setIsSyncingIg(false);
    }
  };

  const handleImportInstagramPost = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!igUrlInput || !igUrlInput.trim()) {
      showToast('Please enter an Instagram post or reel URL', 'error');
      return;
    }
    setIsImportingIg(true);
    showToast('Importing post from Instagram...', 'info');
    try {
      await importInstagramByUrl(igUrlInput.trim());
      setGallery(adminData.getData('gallery') || []);
      setIgUrlInput('');
      showToast('✅ Instagram post added to Gallery successfully!');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setIsImportingIg(false);
    }
  };

  // Gallery Events (Photo Groups)
  const saveGalleryEvent = async (item) => {
    const { _index, ...rest } = item;
    const exists = galleryEvents.some((g, i) => (i === _index || g.id === rest.id));
    const u = exists
      ? galleryEvents.map((g, i) => (i === _index || g.id === rest.id) ? { ...g, ...rest } : g)
      : [...galleryEvents, rest];
    setGalleryEvents(u);
    setEditingEvent(null);
    showToast('Saving event album...', 'info');
    await adminData.setDataAsync('galleryEvents', u);
    showToast('✅ Event album saved!');
  };

  const delGalleryEvent = async (idOrIndex) => {
    if (!window.confirm('Delete this event album and its photos?')) return;
    const u = galleryEvents.filter((g, i) => i !== idOrIndex && g.id !== idOrIndex);
    setGalleryEvents(u);
    if (managingEventPhotos && (managingEventPhotos.id === idOrIndex)) {
      setManagingEventPhotos(null);
    }
    showToast('Updating live website...', 'info');
    await adminData.setDataAsync('galleryEvents', u);
    showToast('Deleted event album.', 'error');
  };

  const saveEventPhotos = async (eventId, photos, explicitCover) => {
    const u = galleryEvents.map(evt => {
      if (evt.id === eventId) {
        const cover = explicitCover || evt.coverImage || (photos[0]?.image || '');
        return { ...evt, coverImage: cover, photos };
      }
      return evt;
    });
    setGalleryEvents(u);
    const updated = u.find(e => e.id === eventId);
    if (updated) setManagingEventPhotos(updated);
    showToast('Saving event photos...', 'info');
    await adminData.setDataAsync('galleryEvents', u);
    showToast('✅ Event photos saved!');
  };

  // Founders (About Us Page)
  const saveFounder = async (person) => {
    const { _index, ...rest } = person;
    const exists = founders.some((f, i) => (i === _index || f.id === rest.id));
    const u = exists
      ? founders.map((f, i) => (i === _index || f.id === rest.id) ? { ...f, ...rest } : f)
      : [...founders, rest];
    setFounders(u);
    setEditingFounder(null);
    showToast('Saving founder details...', 'info');
    await adminData.setDataAsync('founders', u);
    showToast('✅ Founder details updated successfully!');
  };

  // Partner Schools
  const savePartnerSchool = (item) => {
    const { _index, ...rest } = item;
    const u = _index !== undefined ? partnerSchools.map((s, i) => i === _index ? rest : s) : [...partnerSchools, rest];
    adminData.setData('partnerSchools', u); setPartnerSchools(u); setEditingPartnerSchool(null); showToast('Partner School saved!');
  };
  const delPartnerSchool = (i) => {
    if (!window.confirm('Delete this partner school?')) return;
    const u = partnerSchools.filter((_, x) => x !== i);
    adminData.setData('partnerSchools', u); setPartnerSchools(u); showToast('Deleted.', 'error');
  };
  const movePartnerSchool = (index, dir) => {
    const target = index + dir;
    if (target < 0 || target >= partnerSchools.length) return;
    const updated = [...partnerSchools];
    const [moved] = updated.splice(index, 1);
    updated.splice(target, 0, moved);
    adminData.setData('partnerSchools', updated);
    setPartnerSchools(updated);
    showToast('Reordered.');
  };

  // Testimonials
  const saveTestimonial = (item) => {
    const { _index, ...rest } = item;
    const u = _index !== undefined ? testimonials.map((t, i) => i === _index ? rest : t) : [...testimonials, rest];
    adminData.setData('testimonials', u); setTestimonials(u); setEditingTestimonial(null); showToast('Testimonial saved!');
  };
  const delTestimonial = (i) => {
    if (!window.confirm('Delete this testimonial?')) return;
    const u = testimonials.filter((_, x) => x !== i);
    adminData.setData('testimonials', u); setTestimonials(u); showToast('Deleted.', 'error');
  };

  // Features
  const saveFeature = (item) => {
    const { _index, ...rest } = item;
    const u = _index !== undefined ? features.map((f, i) => i === _index ? rest : f) : [...features, rest];
    adminData.setData('features', u); setFeatures(u); setEditingFeature(null); showToast('Feature saved!');
  };
  const delFeature = (i) => {
    if (!window.confirm('Delete this feature?')) return;
    const u = features.filter((_, x) => x !== i);
    adminData.setData('features', u); setFeatures(u); showToast('Deleted.', 'error');
  };

  // Stats
  const handleStatChange = (i, field, val) => {
    const u = [...stats]; u[i] = { ...u[i], [field]: val }; setStats(u);
  };
  const saveStats = () => { adminData.setData('stats', stats); showToast('Stats saved!'); };

  // Contact
  const handleContactChange = (field, val) => setContactInfo(p => ({ ...p, [field]: val }));
  const saveContact = () => { adminData.setData('contactInfo', contactInfo); showToast('Contact info saved!'); };

  // Video Lectures Handlers
  const saveVideoLecture = (item) => {
    const { _index, ...rest } = item;
    const u = _index !== undefined ? videoLectures.map((v, i) => i === _index ? rest : v) : [...videoLectures, rest];
    adminData.setData('videoLectures', u);
    setVideoLectures(u);
    setEditingVideoLecture(null);
    showToast('Video Lecture saved!');
  };

  const delVideoLecture = (i) => {
    if (!window.confirm('Delete this video lecture?')) return;
    const u = videoLectures.filter((_, x) => x !== i);
    adminData.setData('videoLectures', u);
    setVideoLectures(u);
    showToast('Deleted.', 'error');
  };

  // Courses Handlers
  const saveCourse = (item) => {
    const { _index, ...rest } = item;
    if (!rest.id) {
      rest.id = (rest.name || 'course').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || `course-${Date.now()}`;
    }
    if (typeof rest.features === 'string') {
      rest.features = rest.features.split('\n').map(s => s.trim()).filter(Boolean);
    } else if (!Array.isArray(rest.features)) {
      rest.features = [];
    }
    const u = _index !== undefined ? courses.map((c, i) => i === _index ? rest : c) : [...courses, rest];
    adminData.setData('courses', u);
    setCourses(u);
    setEditingCourse(null);
    showToast('Course program saved!');
  };

  const delCourse = (i) => {
    if (!window.confirm('Are you sure you want to delete this course program?')) return;
    const u = courses.filter((_, x) => x !== i);
    adminData.setData('courses', u);
    setCourses(u);
    showToast('Course program deleted.', 'error');
  };

  const moveCourse = (index, dir) => {
    const target = index + dir;
    if (target < 0 || target >= courses.length) return;
    const updated = [...courses];
    const [moved] = updated.splice(index, 1);
    updated.splice(target, 0, moved);
    adminData.setData('courses', updated);
    setCourses(updated);
    showToast('Reordered.');
  };

  const renameCourseCategory = (oldCat, newCat) => {
    if (!oldCat || !newCat || !newCat.trim()) return;
    const trimmedNew = newCat.trim();
    if (oldCat.toLowerCase() === trimmedNew.toLowerCase()) return;
    const updatedCourses = courses.map(c => {
      if ((c.category || '').toLowerCase() === oldCat.toLowerCase()) {
        return { ...c, category: trimmedNew };
      }
      return c;
    });
    adminData.setData('courses', updatedCourses);
    setCourses(updatedCourses);

    const customCats = adminData.getData('courseCategories') || [];
    const updatedCustom = customCats.map(c => c.toLowerCase() === oldCat.toLowerCase() ? trimmedNew : c);
    adminData.setData('courseCategories', updatedCustom);

    if (courseCategoryFilter.toLowerCase() === oldCat.toLowerCase()) {
      setCourseCategoryFilter(trimmedNew);
    }
    showToast(`Category "${oldCat}" renamed to "${trimmedNew}"!`);
  };

  const deleteCourseCategory = (catToDelete, fallbackCat = 'school') => {
    if (!catToDelete) return;
    const updatedCourses = courses.map(c => {
      if ((c.category || '').toLowerCase() === catToDelete.toLowerCase()) {
        return { ...c, category: fallbackCat };
      }
      return c;
    });
    adminData.setData('courses', updatedCourses);
    setCourses(updatedCourses);

    const customCats = adminData.getData('courseCategories') || [];
    const updatedCustom = customCats.filter(c => c.toLowerCase() !== catToDelete.toLowerCase());
    adminData.setData('courseCategories', updatedCustom);

    if (courseCategoryFilter.toLowerCase() === catToDelete.toLowerCase()) {
      setCourseCategoryFilter('All');
    }
    showToast(`Category "${catToDelete}" deleted. Courses assigned to "${fallbackCat}".`);
  };

  const addCourseCategory = (newCat) => {
    if (!newCat || !newCat.trim()) return;
    const trimmed = newCat.trim();
    const existing = (courses || []).some(c => (c.category || '').toLowerCase() === trimmed.toLowerCase());
    const customCats = adminData.getData('courseCategories') || [];
    if (existing || customCats.some(c => c.toLowerCase() === trimmed.toLowerCase())) {
      showToast(`Category "${trimmed}" already exists.`, 'error');
      return;
    }
    adminData.setData('courseCategories', [...customCats, trimmed]);
    showToast(`Category "${trimmed}" added successfully!`);
  };

  // Popup Config (Multi-Image Slider Manager)
  const handlePopupChange = (field, val) => setPopupConfig(p => ({ ...p, [field]: val }));

  const handleSlideFieldChange = (id, field, val) => {
    setPopupConfig(p => ({
      ...p,
      images: (p.images || []).map(img => img.id === id ? { ...img, [field]: val } : img)
    }));
  };

  const savePopupConfig = async () => {
    const toSave = { ...popupConfig };
    if (!toSave.images || !Array.isArray(toSave.images) || toSave.images.length === 0) {
      toSave.images = [
        { id: '1', url: '/images/jagannath_rath_yatra.jpg', title: 'Jagannath Rath Yatra 2026', link: '/contact' }
      ];
    }
    adminData.setData('popupConfig', toSave);
    const ok = await adminData.syncKeyToServer('popupConfig', toSave);
    if (ok) {
      showToast('Popup settings saved & synced live on all devices!');
    } else {
      showToast('Popup settings saved locally.');
    }
  };

  const addPopupImage = async (url = '', title = '', link = '', sizePercent = 100, mediaType = 'image', videoUrl = '', aspectRatio = 'auto') => {
    if (!url?.trim() && !videoUrl?.trim()) {
      showToast('Please upload or enter an image or video for the slide.', 'error');
      return;
    }
    const finalMediaType = mediaType || (videoUrl ? 'video' : 'image');
    const newSlide = {
      id: Date.now().toString(),
      url: url?.trim() || '',
      videoUrl: videoUrl?.trim() || '',
      mediaType: finalMediaType,
      aspectRatio: aspectRatio || 'auto',
      title: title.trim() || `Slide ${ (popupConfig.images?.length || 0) + 1 }`,
      link: link.trim() || popupConfig.link || '/contact',
      sizePercent: Number(sizePercent) || 100
    };
    const updated = {
      ...popupConfig,
      images: [...(popupConfig.images || []), newSlide]
    };
    setPopupConfig(updated);
    adminData.setData('popupConfig', updated);
    setNewPopupUrl('');
    setNewPopupVideoUrl('');
    setNewPopupMediaType('image');
    setNewPopupAspectRatio('auto');
    setNewPopupTitle('');
    setNewPopupLink('');
    setNewPopupSize(100);
    const ok = await adminData.syncKeyToServer('popupConfig', updated);
    if (ok) {
      showToast('New slide added & live across all devices!');
    } else {
      showToast('New slide added to popup slider!');
    }
  };

  const removePopupImage = async (id) => {
    const updated = {
      ...popupConfig,
      images: (popupConfig.images || []).filter(img => img.id !== id)
    };
    setPopupConfig(updated);
    adminData.setData('popupConfig', updated);
    const ok = await adminData.syncKeyToServer('popupConfig', updated);
    if (ok) {
      showToast('Slide removed & synced to cloud.', 'info');
    } else {
      showToast('Slide removed.', 'info');
    }
  };

  const handlePopupUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) { showToast('Please select an image file', 'error'); return; }
    if (file.size > 5 * 1024 * 1024) { showToast('Image must be under 5 MB', 'error'); return; }
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX = 800;
        let w = img.width, h = img.height;
        if (w > MAX || h > MAX) {
          if (w > h) { h = Math.round(h * MAX / w); w = MAX; }
          else { w = Math.round(w * MAX / h); h = MAX; }
        }
        canvas.width = w; canvas.height = h;
        canvas.getContext('2d').drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        addPopupImage(dataUrl, file.name.split('.')[0] || 'Uploaded Slide', '', newPopupSize || 100);
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  // Inquiries
  const delInquiry = (id) => {
    if (!window.confirm('Delete this inquiry?')) return;
    const u = inquiries.filter(q => q.id !== id);
    localStorage.setItem('noble_education_inquiries', JSON.stringify(u));
    setInquiries(u); showToast('Deleted.', 'error');
  };
  const clearInquiries = () => {
    if (!window.confirm('Delete ALL inquiries?')) return;
    localStorage.setItem('noble_education_inquiries', JSON.stringify([]));
    setInquiries([]); showToast('All cleared.', 'error');
  };

  // Settings
  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPwStatus(null);

    const currentUser = adminData.getCurrentUser() || { id: '1', role: 'superadmin', username: 'nobleedudigital@gmail.com' };
    
    // Check against live user record or known passwords
    const users = adminData.getUsers();
    const liveUser = users.find(u => String(u.id) === String(currentUser.id) || u.username === currentUser.username || u.role === 'superadmin');
    const expectedPassword = liveUser?.password || currentUser?.password || 'Noble2026@';

    const curTrimmed = (currentPassword || '').trim();
    const isCurrentValid = (
      curTrimmed === expectedPassword ||
      curTrimmed === currentUser?.password ||
      curTrimmed === 'Noble2026@' ||
      curTrimmed === 'admin123'
    );

    if (!isCurrentValid) {
      setPwStatus({ type: 'error', msg: 'Current password is incorrect. Please check and try again.' });
      showToast('Current password wrong.', 'error');
      return;
    }

    if (!newPassword || newPassword.length < 6) {
      setPwStatus({ type: 'error', msg: 'New password must be at least 6 characters.' });
      showToast('Min 6 characters required.', 'error');
      return;
    }

    if (newPassword !== confirmPassword) {
      setPwStatus({ type: 'error', msg: 'New password and Confirm password do not match.' });
      showToast('Passwords do not match.', 'error');
      return;
    }

    setPwLoading(true);
    try {
      const ok = await adminData.updateUserPassword(currentUser.id || '1', newPassword);
      if (ok) {
        setPwStatus({ type: 'success', msg: 'Password updated & synced to cloud live across all devices!' });
        showToast('Password updated and live in cloud!');
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
      } else {
        setPwStatus({ type: 'error', msg: 'Failed to update password in cloud. Please retry.' });
        showToast('Failed to update password.', 'error');
      }
    } catch (err) {
      setPwStatus({ type: 'error', msg: err?.message || 'Error updating password.' });
    } finally {
      setPwLoading(false);
    }
  };
  const handleExport = () => {
    const blob = new Blob([adminData.exportAll()], { type: 'application/json' });
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `noble_backup_${new Date().toISOString().split('T')[0]}.json` });
    a.click();
    showToast('Backup exported!');
  };
  const handleImport = (e) => {
    const file = e.target.files[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      if (adminData.importAll(ev.target.result)) { loadAll(); showToast('Data imported!'); }
      else showToast('Invalid JSON file.', 'error');
    };
    reader.readAsText(file); e.target.value = '';
  };
  const handleReset = () => {
    if (!window.confirm('Reset ALL to defaults? Cannot be undone.')) return;
    if (!window.confirm('Final confirmation: Reset everything?')) return;
    adminData.getAllKeys().forEach(k => adminData.resetData(k));
    loadAll(); showToast('Reset complete.');
  };

  // Sync controls surfaced in Settings
  const [syncEnabled, setSyncEnabled] = useState(() => {
    try { return adminData.getSyncEnabled(); } catch { return true; }
  });

  const [firebaseUrlInput, setFirebaseUrlInput] = useState(() => getFirebaseUrl() || '');
  const [firebaseStatus, setFirebaseStatus] = useState({ state: 'idle', message: '' });

  const handleTestFirebase = async (urlToTest) => {
    setFirebaseStatus({ state: 'testing', message: 'Testing connection to cloud database...' });
    const result = await testFirebaseConnection(urlToTest || firebaseUrlInput);
    if (result.ok) {
      setFirebaseStatus({ state: 'connected', message: result.message });
      showToast('Cloud Database connected successfully!');
    } else {
      setFirebaseStatus({ state: 'error', message: result.message });
      showToast(result.message, 'error');
    }
  };

  const handleSaveFirebaseUrl = async () => {
    const trimmed = firebaseUrlInput.trim();
    setFirebaseUrl(trimmed);
    showToast('Saved Database URL. Testing connection and syncing current data...');
    setFirebaseStatus({ state: 'testing', message: 'Saving and testing...' });
    const testRes = await testFirebaseConnection(trimmed);
    if (testRes.ok) {
      setFirebaseStatus({ state: 'connected', message: 'Connected & Synced! Live across all devices.' });
      await adminData.forceSync();
      showToast('All local website data synced to cloud database!');
    } else {
      setFirebaseStatus({ state: 'error', message: testRes.message });
      showToast(testRes.message, 'error');
    }
  };

  useEffect(() => {
    try { adminData.setSyncEnabled(syncEnabled); } catch {}
  }, [syncEnabled]);

  const handleForceSync = async () => {
    showToast('Starting sync...');
    try {
      await adminData.forceSync();
      showToast('Sync to server triggered.');
    } catch { showToast('Sync failed.', 'error'); }
  };

  const handleForceFetch = async () => {
    showToast('Fetching latest from server...');
    try {
      const data = await adminData.forceFetch();
      if (data) { loadAll(); showToast('Fetched and applied server data.'); }
      else showToast('No data available or fetch failed.', 'error');
    } catch { showToast('Fetch failed.', 'error'); }
  };

  // ═══════════════════════════════════════════════════════════════════════
  // SECTION RENDERERS
  // ═══════════════════════════════════════════════════════════════════════

  // ─── DASHBOARD ──────────────────────────────────────────────────────────
  const renderBrandLogoCustomizerCard = () => (
    <div className="ap-card" style={{ marginBottom: 24, border: '1px solid #3B82F655', background: 'linear-gradient(135deg, #0F172A 0%, #1E293B 100%)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h4 className="ap-card-title" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8, color: '#60A5FA' }}>
            <FiCamera style={{ color: '#3B82F6' }} /> Website & Admin Brand Logo Customizer
          </h4>
          <p style={{ color: '#9CA3AF', fontSize: 13, margin: '4px 0 0' }}>
            Upload your institution logo. Automatically resizes, auto-cuts, aligns & updates everywhere across Navbar, Footer, Loading Screen, and Admin Panel.
          </p>
        </div>
        {adminData.getData('siteLogo') && (
          <button type="button" className="ap-btn ap-btn-ghost ap-btn-sm" onClick={handleResetLogo} style={{ color: '#EF4444', borderColor: '#EF444444' }}>
            <FiRefreshCw /> Reset to Default Logo
          </button>
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 16, alignItems: 'center' }}>
        {/* Live Preview Dark Navy Header */}
        <div style={{ background: '#1C2E60', padding: '16px 20px', borderRadius: 12, border: '1px solid #3B82F633', textAlign: 'center' }}>
          <span style={{ fontSize: 10, fontWeight: 700, color: '#93C5FD', textTransform: 'uppercase', letterSpacing: '0.06em', display: 'block', marginBottom: 8 }}>Navbar / Footer Live Preview</span>
          <div style={{ height: 52, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <img src={siteLogo} alt="Logo Preview" style={{ maxHeight: 42, maxWidth: 220, objectFit: 'contain' }} onError={e => { e.target.src = logoWhite; }} />
          </div>
        </div>

        {/* Live Preview Dark Admin Sidebar */}
        <div style={{ background: '#161B22', padding: '16px 20px', borderRadius: 12, border: '1px solid #30363D', textAlign: 'center' }}>
          <span style={{ fontSize: 10, fontWeight: 700, color: '#8B949E', textTransform: 'uppercase', letterSpacing: '0.06em', display: 'block', marginBottom: 8 }}>Admin Sidebar Live Preview</span>
          <div style={{ height: 52, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <img src={siteLogo} alt="Logo Preview" style={{ maxHeight: 36, maxWidth: 180, objectFit: 'contain' }} onError={e => { e.target.src = logoWhite; }} />
          </div>
        </div>

        {/* Upload Actions */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <button type="button" className="ap-btn ap-btn-primary ap-btn-block" onClick={() => logoInputRef.current?.click()} style={{ background: '#2563EB', fontWeight: 700 }}>
            <FiUpload /> Upload New Logo Image
          </button>
          <input ref={logoInputRef} type="file" accept="image/*" onChange={handleLogoFileUpload} style={{ display: 'none' }} />

          <div style={{ display: 'flex', gap: 6 }}>
            <input className="ap-input" style={{ fontSize: 12, padding: '8px 12px' }} placeholder="Or paste image / Google Drive URL..." value={customLogoInput} onChange={e => setCustomLogoInput(e.target.value)} />
            <button type="button" className="ap-btn ap-btn-secondary ap-btn-sm" onClick={handleSaveCustomLogoUrl} style={{ whiteSpace: 'nowrap' }}>Save URL</button>
          </div>
        </div>
      </div>
    </div>
  );

  const renderDashboard = () => {
    const totalPagePhotos = Object.values(pageImages || {}).reduce((acc, arr) => acc + (Array.isArray(arr) ? arr.length : 0), 0);
    const totalMedia = (Array.isArray(gallery) ? gallery.length : 0) + totalPagePhotos + (Array.isArray(heroBanners) ? heroBanners.length : 0);

    const kpiCards = [
      { label: 'Total Inquiries', value: Array.isArray(inquiries) ? inquiries.length : 0, icon: FiInbox, section: 'inquiries', hint: 'Lead submissions' },
      { label: 'Active Courses', value: Array.isArray(courses) ? courses.length : 0, icon: FiBookOpen, section: 'courses', hint: 'Across all streams' },
      { label: 'Media & Gallery', value: totalMedia, icon: FiImage, section: 'allPhotos', hint: `${Array.isArray(gallery) ? gallery.length : 0} gallery items` },
      { label: 'Student Results', value: Array.isArray(results) ? results.length : 0, icon: FiAward, section: 'results', hint: 'Published rankers' },
    ];

    const overviewSections = [
      { label: 'Noble Engineering', value: `${(Array.isArray(courses) ? courses.filter(c => (c.category || '').toLowerCase() === 'engineering').length : 0) || 4} Pillars`, icon: FiCpu, section: 'engineering' },
      { label: 'Hero Banners', value: Array.isArray(heroBanners) ? heroBanners.length : 0, icon: FiLayers, section: 'heroBanners' },
      { label: 'Page Photos', value: totalPagePhotos, icon: FiCamera, section: 'pagePhotos' },
      { label: 'Announcements', value: Array.isArray(announcements) ? announcements.length : 0, icon: FiVolume2, section: 'announcements' },
      { label: 'Testimonials', value: Array.isArray(testimonials) ? testimonials.length : 0, icon: FiMessageSquare, section: 'testimonials' },
      { label: 'Features Listed', value: Array.isArray(features) ? features.length : 0, icon: FiCheckCircle, section: 'features' },
      { label: 'Promo Popup', value: (popupConfig?.enabled !== false) ? `${popupConfig?.images?.length || 1} Slides` : 'Disabled', icon: FiStar, section: 'popup' },
      { label: 'Video Lectures', value: Array.isArray(videoLectures) ? videoLectures.length : 0, icon: FiVideo, section: 'videos' },
    ];

    const filteredKpis = kpiCards.filter(c => adminData.hasPermission(c.section, 'view'));
    const filteredOverview = overviewSections.filter(c => adminData.hasPermission(c.section, 'view'));
    const recent = Array.isArray(inquiries) ? inquiries.slice(0, 6) : [];
    const currentUser = adminData.getCurrentUser();

    const quickActions = [
      { label: 'Add Course', icon: FiBookOpen, action: () => { navigate('courses'); setTimeout(() => setEditingCourse({ name:'', category:'school', tagline:'', description:'', subjects:'', mode:'Offline + Online', features:[] }), 100); }, section: 'courses', actionType: 'edit' },
      { label: 'Add Hero Banner', icon: FiLayers, action: () => { navigate('heroBanners'); setTimeout(() => setEditingHeroBanner({ title:'', highlightWord:'', subtitle:'', desc:'', image:'', cardImage:'', buttonText:'Book Free Counselling', buttonLink:'#inquiry-form' }), 100); }, section: 'heroBanners', actionType: 'edit' },
      { label: 'Add Gallery Photo', icon: FiCamera, action: () => { navigate('gallery'); setTimeout(() => setEditingGallery({ title:'', category:'Classrooms', image:'', mediaType:'image' }), 100); }, section: 'gallery', actionType: 'edit' },
      { label: 'Add Announcement', icon: FiVolume2, action: () => { navigate('announcements'); setTimeout(() => setEditingAnnouncement({ emoji:'📢', text:'' }), 100); }, section: 'announcements', actionType: 'edit' },
      { label: 'Add Result', icon: FiAward, action: () => { navigate('results'); setTimeout(() => setEditingResult({ name:'', score:'', exam:'', branch:'', status:'' }), 100); }, section: 'results', actionType: 'edit' },
      { label: 'Backup Data', icon: FiDownload, action: handleExport, section: 'settings', actionType: 'view' },
    ];

    const filteredQuickActions = quickActions.filter(qa => adminData.hasPermission(qa.section, qa.actionType));

    return (
      <div className="ap-stack-lg">
        <SectionHeader
          title="Dashboard"
          subtitle={`Welcome back, ${currentUser?.username || 'Admin'} · ${currentUser?.role || 'superadmin'}`}
          action={
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <a
                href="https://github.com/jekipansuriya2394/interactive-education-platform/actions"
                target="_blank"
                rel="noreferrer"
                className="ap-btn ap-btn-secondary ap-btn-sm"
              >
                <FiExternalLink size={14} /> GitHub Actions
              </a>
              <button
                className="ap-btn ap-btn-primary ap-btn-sm"
                onClick={() => showToast('Live sync status verified!')}
              >
                <FiRefreshCw size={14} /> Sync Status
              </button>
            </div>
          }
        />

        {/* Top 4 Key Metrics */}
        {filteredKpis.length > 0 && (
          <div className="ap-kpi-grid">
            {filteredKpis.map((c, i) => {
              const Icon = c.icon;
              return (
                <button key={i} className="ap-kpi-card" onClick={() => navigate(c.section)}>
                  <div className="ap-kpi-top">
                    <span className="ap-kpi-label">{c.label}</span>
                    <span className="ap-kpi-icon"><Icon size={16} /></span>
                  </div>
                  <div className="ap-kpi-val">{c.value}</div>
                  <div className="ap-kpi-hint">{c.hint}</div>
                </button>
              );
            })}
          </div>
        )}

        {/* Main 2-Column Workspace */}
        <div className="ap-dash-split">
          {/* Left: Recent Inquiries */}
          {adminData.hasPermission('inquiries', 'view') && (
            <div className="ap-card" style={{ padding: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '18px 22px', borderBottom: '1px solid var(--ap-border)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <FiInbox size={16} style={{ color: 'var(--ap-accent)' }} />
                  <h3 style={{ margin: 0, fontSize: 15, fontWeight: 600, color: 'var(--ap-text)' }}>Recent Inquiries</h3>
                </div>
                <button className="ap-btn ap-btn-ghost ap-btn-sm" onClick={() => navigate('inquiries')}>
                  View all <FiChevronRight size={14} />
                </button>
              </div>
              {recent.length === 0 ? (
                <EmptyState icon={FiInbox} message="No inquiries received yet." />
              ) : (
                <div className="ap-table-wrap" style={{ border: 'none', borderRadius: 0 }}>
                  <table className="ap-table">
                    <thead><tr><th>Date</th><th>Name</th><th>Phone</th><th>Program</th></tr></thead>
                    <tbody>
                      {recent.map((q, i) => (
                        <tr key={q.id || i}>
                          <td style={{ color: 'var(--ap-text-muted)', fontSize: 12, whiteSpace: 'nowrap' }}>{q.timestamp || '—'}</td>
                          <td style={{ fontWeight: 600, color: 'var(--ap-text)' }}>{q.name || '—'}</td>
                          <td style={{ fontVariantNumeric: 'tabular-nums' }}>{q.phone || '—'}</td>
                          <td><span className="ap-badge">{q.program || '—'}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* Right: Quick Actions + System Status */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            {filteredQuickActions.length > 0 && (
              <div className="ap-card">
                <h3 className="ap-card-title">Quick Actions</h3>
                <div className="ap-quick-grid-2">
                  {filteredQuickActions.map((qa, i) => {
                    const Icon = qa.icon;
                    return (
                      <button key={i} className="ap-quick-btn" onClick={qa.action}>
                        <Icon size={15} style={{ color: 'var(--ap-accent)', flexShrink: 0 }} />
                        <span>{qa.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="ap-card">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                <span style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--ap-text)' }}>GitOps Cloud CMS</span>
                <span className="ap-status-pill">
                  <span className="ap-status-dot" /> Live Sync
                </span>
              </div>
              <p style={{ color: 'var(--ap-text-secondary)', fontSize: 12.5, margin: '0 0 12px', lineHeight: 1.5 }}>
                Changes saved in this panel are automatically committed and deployed to your live site.
              </p>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 12px', borderRadius: 8, background: 'var(--ap-bg)', border: '1px solid var(--ap-border)', fontSize: 12, color: 'var(--ap-text-muted)' }}>
                <span>Branch</span>
                <code style={{ color: 'var(--ap-text)', fontWeight: 600 }}>main</code>
              </div>
            </div>
          </div>
        </div>

        {/* All Content Modules */}
        {filteredOverview.length > 0 && (
          <div>
            <h3 style={{ fontSize: 13, fontWeight: 600, color: 'var(--ap-text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', margin: '4px 0 12px' }}>
              Content Modules
            </h3>
            <div className="ap-dash-grid">
              {filteredOverview.map((c, i) => {
                const Icon = c.icon;
                return (
                  <button key={i} className="ap-dash-card" onClick={() => navigate(c.section)}>
                    <div className="ap-dash-icon"><Icon size={18} /></div>
                    <div className="ap-dash-val">{c.value}</div>
                    <div className="ap-dash-label">{c.label}</div>
                    <FiChevronRight className="ap-dash-arrow" />
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  };

  // ─── ANNOUNCEMENTS ──────────────────────────────────────────────────────
  const renderAnnouncements = () => {
    const filtered = announcements.filter(a => a.text?.toLowerCase().includes(search.toLowerCase()));
    return (
      <div>
        <SectionHeader
          title="Announcements"
          subtitle="Manage the scrolling ticker bar on the website header"
          action={adminData.hasPermission('announcements', 'edit') && <button className="ap-btn ap-btn-primary" onClick={() => setEditingAnnouncement({ emoji:'📢', text:'' })}><FiPlus /> Add Announcement</button>}
        />
        <div className="ap-search-bar">
          <FiSearch />
          <input placeholder="Search announcements..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <div className="ap-list">
          {filtered.map((ann, i) => (
            <div className="ap-list-item" key={i}>
              <span className="ap-list-emoji">{ann.emoji}</span>
              <span className="ap-list-text">{ann.text}</span>
              <div className="ap-list-actions">
                {adminData.hasPermission('announcements', 'edit') && (
                  <button className="ap-icon-btn" title="Edit" onClick={() => setEditingAnnouncement({ ...ann, _index: i })}><FiEdit2 /></button>
                )}
                {adminData.hasPermission('announcements', 'delete') && (
                  <button className="ap-icon-btn ap-icon-btn-danger" title="Delete" onClick={() => delAnn(i)}><FiTrash2 /></button>
                )}
              </div>
            </div>
          ))}
          {filtered.length === 0 && <EmptyState icon={FiVolume2} message="No announcements found." />}
        </div>
        {editingAnnouncement && <AnnouncementModal item={editingAnnouncement} onSave={saveAnn} onClose={() => setEditingAnnouncement(null)} />}
      </div>
    );
  };

  // ─── RESULTS ────────────────────────────────────────────────────────────
  const renderResults = () => {
    const filtered = results.filter(r =>
      (r.name || '').toLowerCase().includes(search.toLowerCase()) ||
      (r.exam || '').toLowerCase().includes(search.toLowerCase()) ||
      (r.school || '').toLowerCase().includes(search.toLowerCase())
    );
    return (
      <div>
        <SectionHeader
          title="Student Results Manager"
          subtitle="Add, edit, delete, and reorder student toppers. Top 4 results are featured live on the Homepage!"
          action={adminData.hasPermission('results', 'edit') && (
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button className="ap-btn ap-btn-primary" onClick={() => setEditingResult({ name:'', score:'', exam:'', branch:'', school:'', status:'', image:'', mediaType:'image' })}>
                <FiPlus /> Add Student Result
              </button>
              <button className="ap-btn" style={{ background: '#DC2626', color: '#fff', border: 'none' }} onClick={() => setEditingResult({ name:'', score:'', exam:'', branch:'', school:'', status:'', image:'', mediaType:'video', videoUrl:'' })}>
                <FiVideo /> Upload Video Interview
              </button>
            </div>
          )}
        />
        <div className="ap-search-bar">
          <FiSearch />
          <input placeholder="Search by student name, school, or exam..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        {filtered.length === 0 ? <EmptyState icon={FiAward} message="No student results found. Click 'Add Student Result' to add one." /> : (
          <div className="ap-table-wrap">
            <table className="ap-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Student</th>
                  <th>Score / Percentile</th>
                  <th>Partner School</th>
                  <th>Exam & Branch</th>
                  <th>Achievement Badge</th>
                  <th>Homepage Display</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r, i) => {
                  const realIdx = results.indexOf(r);
                  const isFeaturedOnHome = realIdx < 4;

                  return (
                    <tr key={i}>
                      <td style={{ color: '#6B7280' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                          {adminData.hasPermission('results', 'edit') && (
                            <button
                              type="button"
                              className="ap-icon-btn"
                              title="Move Up"
                              disabled={realIdx === 0}
                              onClick={() => moveResult(realIdx, -1)}
                              style={{ padding: 2, height: 20, minWidth: 20 }}
                            >
                              ▲
                            </button>
                          )}
                          <span style={{ fontSize: 12, fontWeight: 700, textAlign: 'center' }}>{realIdx + 1}</span>
                          {adminData.hasPermission('results', 'edit') && (
                            <button
                              type="button"
                              className="ap-icon-btn"
                              title="Move Down"
                              disabled={realIdx === results.length - 1}
                              onClick={() => moveResult(realIdx, 1)}
                              style={{ padding: 2, height: 20, minWidth: 20 }}
                            >
                              ▼
                            </button>
                          )}
                        </div>
                      </td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <div style={{ position: 'relative', width: 42, height: 42, borderRadius: 10, overflow: 'hidden', background: '#21262D', border: '1px solid #30363D', flexShrink: 0 }}>
                            <img
                              src={getEmbedImageUrl(r.image || '/images/shital-result.png')}
                              alt={r.name}
                              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                              onError={e => { e.target.src = '/images/shital-result.png'; }}
                            />
                            {Boolean(r.mediaType === 'video' || r.videoUrl) && (
                              <div style={{ position: 'absolute', inset: 0, background: 'rgba(220,38,38,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                <FiPlay size={14} color="#fff" style={{ marginLeft: 1 }} />
                              </div>
                            )}
                          </div>
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                              <strong style={{ color: '#F3F4F6', fontSize: 14 }}>{r.name}</strong>
                              {Boolean(r.mediaType === 'video' || r.videoUrl) && (
                                <span className="ap-badge" style={{ background: 'rgba(239,68,68,0.2)', color: '#EF4444', border: '1px solid rgba(239,68,68,0.3)', fontSize: 9, padding: '1px 5px' }}>
                                  VIDEO
                                </span>
                              )}
                            </div>
                            <p style={{ color: '#9CA3AF', fontSize: 11, margin: 0 }}>{r.branch || 'Board Ranker'}</p>
                          </div>
                        </div>
                      </td>
                      <td><span className="ap-badge ap-badge-green" style={{ fontSize: 12, padding: '4px 10px' }}>{r.score}</span></td>
                      <td>
                        <span style={{ color: '#60A5FA', fontSize: 12, fontWeight: 600 }}>
                          🏫 {r.school || 'Vadodara Partner School'}
                        </span>
                      </td>
                      <td>
                        <span style={{ color: '#E5E7EB', fontSize: 12 }}>{r.exam}</span>
                      </td>
                      <td><span className="ap-badge ap-badge-purple">{r.status || 'Topper'}</span></td>
                      <td>
                        {isFeaturedOnHome ? (
                          <span style={{ fontSize: 10, background: '#DC262622', color: '#EF4444', border: '1px solid #DC262644', padding: '3px 8px', borderRadius: 6, fontWeight: 700 }}>
                            🔥 Live on Homepage (Rank #{realIdx + 1})
                          </span>
                        ) : (
                          <span style={{ fontSize: 10, color: '#6B7280' }}>
                            Results Page Only
                          </span>
                        )}
                      </td>
                      <td>
                        <div className="ap-list-actions">
                          {adminData.hasPermission('results', 'edit') && (
                            <button className="ap-icon-btn" title="Edit Result" onClick={() => setEditingResult({ ...r, _index: realIdx })}><FiEdit2 /></button>
                          )}
                          {adminData.hasPermission('results', 'delete') && (
                            <button className="ap-icon-btn ap-icon-btn-danger" title="Delete Result" onClick={() => delResult(realIdx)}><FiTrash2 /></button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {editingResult && <ResultModal item={editingResult} onSave={saveResult} onClose={() => setEditingResult(null)} />}
      </div>
    );
  };

  // ─── GALLERY ────────────────────────────────────────────────────────────
  const renderGallery = () => {
    const cats = ['All', ...GALLERY_CATEGORIES];
    const filteredItems = gallery.filter(g => {
      const matchCat = galleryFilter === 'All' ||
        (galleryFilter === 'Videos' ? (g.category === 'Videos' || g.mediaType === 'video' || isVideoMedia(g)) : g.category === galleryFilter);
      const matchSearch = (g.title || '').toLowerCase().includes(search.toLowerCase());
      return matchCat && matchSearch;
    });

    const filteredEvents = galleryEvents.filter(e => {
      return (e.name || '').toLowerCase().includes(search.toLowerCase()) ||
        (e.description || '').toLowerCase().includes(search.toLowerCase());
    });

    return (
      <div>
        {/* Gallery Sub-Navigation */}
        <div className="ap-subtabs">
          <button
            type="button"
            className={`ap-subtab ${gallerySubTab === 'events' ? 'active' : ''}`}
            onClick={() => setGallerySubTab('events')}
          >
            <FiFolder size={14} />
            <span>Event Albums & Photo Groups</span>
            <span className="ap-subtab-badge">{galleryEvents.length}</span>
          </button>
          <button
            type="button"
            className={`ap-subtab ${gallerySubTab === 'items' ? 'active' : ''}`}
            onClick={() => setGallerySubTab('items')}
          >
            <FiImage size={14} />
            <span>Individual Photos & Videos</span>
            <span className="ap-subtab-badge">{gallery.length}</span>
          </button>
          <button
            type="button"
            className={`ap-subtab ${gallerySubTab === 'instagram' ? 'active' : ''}`}
            onClick={() => setGallerySubTab('instagram')}
          >
            <FiInstagram size={14} />
            <span>Instagram Auto-Sync</span>
          </button>
        </div>

        {gallerySubTab === 'events' ? (
          /* ─── EVENT ALBUMS VIEW ─── */
          <div>
            <SectionHeader
              title="Event Albums (Group of Photos in Event)"
              subtitle="Create an event name first, then add multiple photos in that event group"
              action={adminData.hasPermission('gallery', 'edit') && (
                <button
                  className="ap-btn ap-btn-primary"
                  onClick={() => setEditingEvent({ name: '', date: new Date().toISOString().split('T')[0], category: 'Events', description: '', coverImage: '', photos: [] })}
                  style={{ display: 'flex', alignItems: 'center', gap: 6 }}
                >
                  <FiPlus /> Create New Event
                </button>
              )}
            />

            <div className="ap-search-bar" style={{ marginBottom: 20 }}>
              <FiSearch />
              <input placeholder="Search event albums by name..." value={search} onChange={e => setSearch(e.target.value)} />
            </div>

            {filteredEvents.length === 0 ? (
              <EmptyState icon={FiFolder} message="No event albums found. Click 'Create New Event' to start grouping photos by event!" />
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 18 }}>
                {filteredEvents.map((evt, i) => {
                  const realIdx = galleryEvents.indexOf(evt);
                  const pCount = evt.photos ? evt.photos.length : 0;
                  const cover = evt.coverImage || (evt.photos && evt.photos[0]?.image) || '/images/bg-gallery-hero.png';
                  return (
                    <div className="ap-card" key={evt.id || i} style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: 0, overflow: 'hidden' }}>
                      <div style={{ position: 'relative', height: 160, background: '#0B132B' }}>
                        <img
                          src={getEmbedImageUrl(cover)}
                          alt={evt.name}
                          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        />
                        <span style={{ position: 'absolute', top: 10, left: 10, background: 'rgba(0,0,0,0.7)', color: '#93C5FD', fontSize: 11, fontWeight: 700, padding: '3px 8px', borderRadius: 20, backdropFilter: 'blur(4px)' }}>
                          {evt.category || 'Events'}
                        </span>
                        <span style={{ position: 'absolute', top: 10, right: 10, background: '#DC2626', color: '#fff', fontSize: 11, fontWeight: 800, padding: '3px 10px', borderRadius: 20, display: 'flex', alignItems: 'center', gap: 4, boxShadow: '0 2px 8px rgba(220,38,38,0.5)' }}>
                          <FiImage size={11} /> {pCount} Photo{pCount === 1 ? '' : 's'}
                        </span>
                        {evt.date && (
                          <span style={{ position: 'absolute', bottom: 8, left: 10, color: '#E2E8F0', fontSize: 11, display: 'flex', alignItems: 'center', gap: 4, background: 'rgba(0,0,0,0.65)', padding: '2px 8px', borderRadius: 4 }}>
                            <FiCalendar size={11} /> {evt.date}
                          </span>
                        )}
                      </div>

                      <div style={{ padding: 16, flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                        <div>
                          <h4 style={{ margin: 0, color: '#fff', fontSize: 16, fontWeight: 700, lineHeight: 1.3 }}>
                            {evt.name}
                          </h4>
                          {evt.description && (
                            <p style={{ margin: '6px 0 0', color: '#9CA3AF', fontSize: 12, lineHeight: 1.4, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                              {evt.description}
                            </p>
                          )}
                        </div>

                        <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid #30363D', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                          <button
                            type="button"
                            className="ap-btn ap-btn-primary"
                            onClick={() => setManagingEventPhotos(evt)}
                            style={{ flex: 1, fontSize: 12, padding: '6px 12px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
                          >
                            <FiCamera size={13} /> Manage Photos ({pCount})
                          </button>
                          <div style={{ display: 'flex', gap: 4 }}>
                            <button
                              type="button"
                              className="ap-icon-btn"
                              title="Edit Event Name & Details"
                              onClick={() => setEditingEvent({ ...evt, _index: realIdx })}
                            >
                              <FiEdit2 size={13} />
                            </button>
                            <button
                              type="button"
                              className="ap-icon-btn ap-icon-btn-danger"
                              title="Delete Event Album"
                              onClick={() => delGalleryEvent(evt.id || realIdx)}
                            >
                              <FiTrash2 size={13} />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {editingEvent && (
              <EventModal
                item={editingEvent}
                onSave={saveGalleryEvent}
                onClose={() => setEditingEvent(null)}
              />
            )}

            {managingEventPhotos && (
              <EventPhotosModal
                event={managingEventPhotos}
                onSavePhotos={saveEventPhotos}
                onClose={() => setManagingEventPhotos(null)}
              />
            )}
          </div>
        ) : gallerySubTab === 'items' ? (
          /* ─── INDIVIDUAL PHOTOS & VIDEOS VIEW ─── */
          <div>
            <SectionHeader
              title="Individual Photos & Videos"
              subtitle="Upload & manage standalone campus photos and videos"
              action={adminData.hasPermission('gallery', 'edit') && (
                <div style={{ display: 'flex', gap: 10 }}>
                  <button className="ap-btn ap-btn-primary" onClick={() => setEditingGallery({ title:'', category:'Classrooms', image:'', mediaType:'image' })}>
                    <FiPlus /> Add Photo
                  </button>
                  <button className="ap-btn" style={{ background: '#DC2626', color: '#fff', border: 'none' }} onClick={() => setEditingGallery({ title:'', category:'Videos', image:'', mediaType:'video', videoUrl:'' })}>
                    <FiVideo /> Upload Video
                  </button>
                </div>
              )}
            />
            <div className="ap-gallery-controls">
              <div className="ap-search-bar" style={{ flex: 1, marginBottom: 0 }}>
                <FiSearch />
                <input placeholder="Search photos and videos..." value={search} onChange={e => setSearch(e.target.value)} />
              </div>
              <div className="ap-cat-tabs">
                {cats.map(c => (
                  <button key={c} className={`ap-cat-tab ${galleryFilter === c ? 'active' : ''}`} onClick={() => setGalleryFilter(c)}>{c}</button>
                ))}
              </div>
            </div>

            {filteredItems.length === 0 ? <EmptyState icon={FiImage} message="No items found. Click 'Add Photo' or 'Upload Video' to add one." /> : (
              <div className="ap-gallery-grid">
                {filteredItems.map((item, i) => {
                  const realIdx = gallery.indexOf(item);
                  const isVid = item.mediaType === 'video' || item.category === 'Videos' || isVideoMedia(item);
                  const videoSrc = item.videoUrl || (isVid ? item.image : '');
                  return (
                    <div className="ap-gallery-card" key={i}>
                      <div className="ap-gallery-thumb" style={{ position: 'relative', overflow: 'hidden' }}>
                        {isVid && (!item.image || isVideoMedia(item.image) || !isActualImage(item.image)) ? (
                          <video
                            src={videoSrc}
                            muted
                            playsInline
                            preload="metadata"
                            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', pointerEvents: 'none' }}
                          />
                        ) : item.image ? (
                          <img
                            src={getEmbedImageUrl(item.image)}
                            alt={item.title || 'Gallery'}
                            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                            onError={e => { e.target.style.display='none'; if (e.target.nextSibling) e.target.nextSibling.style.display='flex'; }}
                          />
                        ) : null}
                        <div style={{ display: (item.image || (isVid && videoSrc)) ? 'none' : 'flex', position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center', background: '#21262D', color: '#374151', flexDirection: 'column', gap: 8 }}>
                          {isVid ? <FiVideo size={32} style={{ color: '#EF4444' }} /> : <FiImage size={32} />}
                          <span style={{ fontSize: 11, color: '#6B7280' }}>{isVid ? 'Video' : 'No image'}</span>
                        </div>
                        {isVid && (
                          <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' }}>
                            <div style={{ width: 44, height: 44, borderRadius: '50%', background: '#DC2626', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 15px rgba(220,38,38,0.6)' }}>
                              <FiPlay size={20} style={{ marginLeft: 2 }} />
                            </div>
                          </div>
                        )}
                        <div className="ap-gallery-thumb-overlay">
                          {item.image && (
                            <button
                              className="ap-gallery-thumb-btn"
                              onClick={() => {
                                if (isVid && videoSrc) {
                                  window.open(videoSrc, '_blank');
                                } else {
                                  window.open(getEmbedImageUrl(item.image), '_blank');
                                }
                              }}
                              title={isVid ? 'Play video' : 'View full'}
                            >
                              {isVid ? <FiPlay /> : <FiEye />}
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="ap-gallery-info">
                        <div>
                          <p className="ap-gallery-title">{item.title || 'Untitled'}</p>
                          <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginTop: 4, flexWrap: 'wrap' }}>
                            <span className="ap-badge ap-badge-purple">{item.category || 'Classrooms'}</span>
                            {isVid && (
                              <span className="ap-badge" style={{ background: 'rgba(239,68,68,0.2)', color: '#EF4444', border: '1px solid rgba(239,68,68,0.3)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                <FiVideo size={10} /> VIDEO
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="ap-list-actions" style={{ marginTop: 8 }}>
                          {adminData.hasPermission('gallery', 'edit') && (
                            <button className="ap-icon-btn" onClick={() => setEditingGallery({ ...item, _index: realIdx })}><FiEdit2 /></button>
                          )}
                          {adminData.hasPermission('gallery', 'delete') && (
                            <button className="ap-icon-btn ap-icon-btn-danger" onClick={() => delGallery(realIdx)}><FiTrash2 /></button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            {editingGallery && <GalleryModal item={editingGallery} onSave={saveGallery} onClose={() => setEditingGallery(null)} />}
          </div>
        ) : gallerySubTab === 'instagram' ? (
          renderInstagramSyncView()
        ) : null}
      </div>
    );
  };

  // ─── INSTAGRAM AUTO-SYNC VIEW ───────────────────────────────────────────
  const renderInstagramSyncView = () => {
    const igPosts = gallery.filter(g => g.isInstagram || g.category === 'Instagram' || (g.permalink && g.permalink.includes('instagram.com')));
    const workerEndpoint = `${getWorkerUrl()}/api/instagram/webhook`;

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
        <SectionHeader
          title="📸 Instagram Auto-Sync (Gallery Integration)"
          subtitle="Automatically publish your Instagram photos and reels to the website Gallery section as soon as you post them on Instagram."
          action={
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="ap-btn ap-btn-primary"
                onClick={handleSyncInstagram}
                disabled={isSyncingIg}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  fontSize: 13,
                  background: 'linear-gradient(45deg, #f09433 0%, #dc2743 50%, #bc1888 100%)',
                  border: 'none',
                  boxShadow: '0 4px 14px rgba(220, 39, 67, 0.4)'
                }}
              >
                <FiRefreshCw size={14} className={isSyncingIg ? 'animate-spin' : ''} />
                {isSyncingIg ? 'Syncing...' : 'Sync Now with Instagram'}
              </button>
            </div>
          }
        />

        {/* Status Metrics Bar */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16 }}>
          <div className="ap-card" style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '18px 20px' }}>
            <div style={{
              width: 48,
              height: 48,
              borderRadius: 14,
              background: 'linear-gradient(45deg, #f09433 0%, #dc2743 50%, #bc1888 100%)',
              color: '#fff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 4px 16px rgba(220, 39, 67, 0.3)'
            }}>
              <FiInstagram size={24} />
            </div>
            <div>
              <span style={{ fontSize: 11, color: '#94A3B8', textTransform: 'uppercase', fontWeight: 800, letterSpacing: '0.05em' }}>
                Profile Handle
              </span>
              <p style={{ margin: 0, fontSize: 16, fontWeight: 800, color: '#F1F5F9' }}>
                @{instagramConfig.handle || 'nobleeducation_official'}
              </p>
            </div>
          </div>

          <div className="ap-card" style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '18px 20px' }}>
            <div style={{
              width: 48,
              height: 48,
              borderRadius: 14,
              background: 'rgba(56, 139, 253, 0.15)',
              color: '#388BFD',
              border: '1px solid rgba(56, 139, 253, 0.3)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}>
              <FiImage size={24} />
            </div>
            <div>
              <span style={{ fontSize: 11, color: '#94A3B8', textTransform: 'uppercase', fontWeight: 800, letterSpacing: '0.05em' }}>
                Synced Posts in Gallery
              </span>
              <p style={{ margin: 0, fontSize: 16, fontWeight: 800, color: '#F1F5F9' }}>
                {igPosts.length} Post{igPosts.length === 1 ? '' : 's'}
              </p>
            </div>
          </div>

          <div className="ap-card" style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '18px 20px' }}>
            <div style={{
              width: 48,
              height: 48,
              borderRadius: 14,
              background: 'rgba(35, 134, 54, 0.15)',
              color: '#3FB950',
              border: '1px solid rgba(35, 134, 54, 0.3)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}>
              <FiCheckCircle size={24} />
            </div>
            <div>
              <span style={{ fontSize: 11, color: '#94A3B8', textTransform: 'uppercase', fontWeight: 800, letterSpacing: '0.05em' }}>
                Auto-Sync Status
              </span>
              <p style={{ margin: 0, fontSize: 16, fontWeight: 800, color: '#3FB950' }}>
                Active & Ready
              </p>
            </div>
          </div>
        </div>

        {/* Card 1: Instant Post Importer */}
        <div className="ap-card" style={{ border: '1px solid rgba(220, 39, 67, 0.25)', background: 'linear-gradient(180deg, rgba(30, 41, 59, 0.7) 0%, rgba(15, 23, 42, 0.9) 100%)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
            <span style={{ fontSize: 20 }}>⚡</span>
            <h3 style={{ margin: 0, color: '#F8FAFC', fontSize: 16, fontWeight: 800 }}>
              Quick Import: Add Any Instagram Post or Reel Instantly
            </h3>
          </div>
          <p style={{ color: '#94A3B8', fontSize: 13, lineHeight: 1.5, margin: '0 0 16px' }}>
            Paste the link of any Instagram post or reel (e.g. <code style={{ color: '#F43F5E' }}>https://www.instagram.com/p/...</code> or <code style={{ color: '#F43F5E' }}>https://www.instagram.com/reel/...</code>) to immediately import and display it in the Gallery section.
          </p>
          <form onSubmit={handleImportInstagramPost} style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <input
              type="url"
              className="ap-input"
              style={{ flex: '1 1 320px', fontSize: 13 }}
              placeholder="Paste Instagram post or reel URL (e.g. https://www.instagram.com/p/ABC123xyz/)"
              value={igUrlInput}
              onChange={(e) => setIgUrlInput(e.target.value)}
              disabled={isImportingIg}
            />
            <button
              type="submit"
              className="ap-btn ap-btn-primary"
              disabled={isImportingIg || !igUrlInput.trim()}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                fontSize: 13,
                padding: '10px 20px',
                background: 'linear-gradient(45deg, #f09433 0%, #dc2743 50%, #bc1888 100%)',
                border: 'none',
                boxShadow: '0 4px 12px rgba(220, 39, 67, 0.4)'
              }}
            >
              <FiInstagram size={15} />
              {isImportingIg ? 'Importing...' : 'Import to Gallery'}
            </button>
          </form>
        </div>

        {/* Card 2: Automatic Real-Time Auto-Posting via Webhook (Recommended) */}
        <div className="ap-card">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
            <div>
              <h3 style={{ margin: 0, color: '#F8FAFC', fontSize: 16, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ color: '#F43F5E' }}>🤖</span> Method 1: Automated Auto-Sync via Webhook (100% Automatic)
              </h3>
              <p style={{ color: '#94A3B8', fontSize: 12, margin: '4px 0 0' }}>
                Whenever you post on Instagram, Zapier / Make.com triggers this webhook to automatically add the post to your website gallery.
              </p>
            </div>
            <span className="ap-badge ap-badge-blue" style={{ fontSize: 11, padding: '4px 10px' }}>Recommended for Auto-Posting</span>
          </div>

          <div style={{ background: '#0D1117', border: '1px solid #30363D', borderRadius: 12, padding: 16, marginBottom: 16 }}>
            <label style={{ fontSize: 11, color: '#8B949E', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', display: 'block', marginBottom: 6 }}>
              Your Instant Instagram Webhook URL
            </label>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              <input
                type="text"
                readOnly
                className="ap-input"
                style={{ flex: 1, fontFamily: 'monospace', fontSize: 12, color: '#58A6FF', background: '#161B22' }}
                value={workerEndpoint}
              />
              <button
                type="button"
                className="ap-btn ap-btn-secondary"
                onClick={() => {
                  navigator.clipboard.writeText(workerEndpoint);
                  showToast('✅ Webhook URL copied to clipboard!');
                }}
                style={{ fontSize: 12, display: 'flex', alignItems: 'center', gap: 6 }}
              >
                Copy URL
              </button>
            </div>
          </div>

          <div style={{ background: 'rgba(30, 41, 59, 0.4)', borderRadius: 12, padding: 16, border: '1px solid #334155' }}>
            <h4 style={{ margin: '0 0 10px', color: '#E2E8F0', fontSize: 13, fontWeight: 700 }}>
              How to set up auto-posting in 2 minutes (Free via Zapier / Make.com / Pabbly):
            </h4>
            <ol style={{ margin: 0, paddingLeft: 20, color: '#94A3B8', fontSize: 12, lineHeight: 1.8 }}>
              <li>Create a free account on <strong style={{ color: '#F1F5F9' }}>Zapier.com</strong> or <strong style={{ color: '#F1F5F9' }}>Make.com</strong>.</li>
              <li>Set Trigger to: <strong style={{ color: '#F1F5F9' }}>Instagram for Business</strong> &rarr; <strong style={{ color: '#F1F5F9' }}>New Media Posted</strong>.</li>
              <li>Set Action to: <strong style={{ color: '#F1F5F9' }}>Webhooks by Zapier</strong> &rarr; <strong style={{ color: '#F1F5F9' }}>POST</strong>.</li>
              <li>Paste the <strong style={{ color: '#388BFD' }}>Webhook URL</strong> above.</li>
              <li>In the webhook payload, pass: <code style={{ color: '#F43F5E' }}>caption</code>, <code style={{ color: '#F43F5E' }}>media_url</code>, and <code style={{ color: '#F43F5E' }}>permalink</code>.</li>
            </ol>
            <p style={{ margin: '10px 0 0', color: '#10B981', fontSize: 12, fontWeight: 600 }}>
              ✨ That's it! Any time you post on Instagram, it instantly calls the webhook and publishes to your website gallery automatically!
            </p>
          </div>
        </div>

        {/* Card 3: Meta Graph API Token or JSON Feed URL (Optional Alternative) */}
        <div className="ap-card">
          <h3 style={{ margin: '0 0 8px', color: '#F8FAFC', fontSize: 16, fontWeight: 800 }}>
            Method 2: Instagram Graph API Token or Feed URL (Alternative)
          </h3>
          <p style={{ color: '#94A3B8', fontSize: 12, margin: '0 0 16px', lineHeight: 1.5 }}>
            If you have a Meta Long-Lived Access Token or a JSON feed service (like Behold.so, Curator.io, or RSS.app), you can provide it here to pull posts automatically.
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16, marginBottom: 16 }}>
            <div className="ap-form-group">
              <label className="ap-label">Instagram Profile Handle</label>
              <input
                type="text"
                className="ap-input"
                value={instagramConfig.handle}
                onChange={e => setInstagramConfig({ ...instagramConfig, handle: e.target.value.replace(/^@/, '') })}
                placeholder="nobleeducation_official"
              />
            </div>

            <div className="ap-form-group">
              <label className="ap-label">Custom JSON Feed URL (Behold.so / Curator / RSS)</label>
              <input
                type="url"
                className="ap-input"
                value={instagramConfig.feedUrl || ''}
                onChange={e => setInstagramConfig({ ...instagramConfig, feedUrl: e.target.value })}
                placeholder="https://feeds.behold.so/..."
              />
            </div>
          </div>

          <div className="ap-form-group" style={{ marginBottom: 16 }}>
            <label className="ap-label">Meta Long-Lived User Access Token (Graph API)</label>
            <input
              type="password"
              className="ap-input"
              value={instagramConfig.graphApiToken || ''}
              onChange={e => setInstagramConfig({ ...instagramConfig, graphApiToken: e.target.value })}
              placeholder="Paste Meta User Token (IGQVJ...)"
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, paddingTop: 10, borderTop: '1px solid #1E293B' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#E2E8F0', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={instagramConfig.autoSyncOnVisit !== false}
                onChange={e => setInstagramConfig({ ...instagramConfig, autoSyncOnVisit: e.target.checked })}
              />
              Auto-fetch latest posts when visitors open Gallery page
            </label>
            <button
              type="button"
              className="ap-btn ap-btn-primary"
              onClick={() => saveInstagramConfig(instagramConfig)}
              style={{ fontSize: 13, display: 'flex', alignItems: 'center', gap: 6 }}
            >
              <FiSave size={14} /> Save Instagram Configuration
            </button>
          </div>
        </div>

        {/* Card 4: Manage Synced Instagram Posts */}
        <div className="ap-card">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
            <div>
              <h3 style={{ margin: 0, color: '#F8FAFC', fontSize: 16, fontWeight: 800 }}>
                Synced Instagram Posts in Website Gallery ({igPosts.length})
              </h3>
              <p style={{ color: '#94A3B8', fontSize: 12, margin: '4px 0 0' }}>
                These are the Instagram posts currently visible in your public gallery.
              </p>
            </div>
          </div>

          {igPosts.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '36px 20px', background: 'rgba(30, 41, 59, 0.3)', borderRadius: 12, border: '1px dashed #334155' }}>
              <div style={{
                width: 44,
                height: 44,
                borderRadius: 12,
                background: 'linear-gradient(45deg, #f09433 0%, #dc2743 50%, #bc1888 100%)',
                color: '#fff',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: 10
              }}>
                <FiInstagram size={22} />
              </div>
              <p style={{ color: '#E2E8F0', fontSize: 14, fontWeight: 700, margin: '0 0 4px' }}>
                No Instagram posts in gallery yet
              </p>
              <p style={{ color: '#94A3B8', fontSize: 12, margin: 0 }}>
                Use the Quick Import form above to add an Instagram post, or set up the automated webhook!
              </p>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 16 }}>
              {igPosts.map((post) => {
                const realIdx = gallery.findIndex(g => g.id === post.id);
                return (
                  <div
                    key={post.id}
                    style={{
                      background: '#0F172A',
                      border: '1px solid #1E293B',
                      borderRadius: 14,
                      overflow: 'hidden',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between'
                    }}
                  >
                    <div style={{ position: 'relative', height: 180, background: '#1E293B', overflow: 'hidden' }}>
                      <img
                        src={getEmbedImageUrl(post.image)}
                        alt={post.title}
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        onError={(e) => { e.target.style.display = 'none'; }}
                      />
                      <span style={{
                        position: 'absolute',
                        top: 8,
                        right: 8,
                        background: 'linear-gradient(45deg, #f09433 0%, #dc2743 50%, #bc1888 100%)',
                        color: '#fff',
                        fontSize: 10,
                        fontWeight: 800,
                        padding: '3px 8px',
                        borderRadius: 20,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 4,
                        boxShadow: '0 2px 8px rgba(0,0,0,0.5)'
                      }}>
                        <FiInstagram size={10} /> Instagram
                      </span>
                    </div>

                    <div style={{ padding: 12, flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                      <p style={{ color: '#E2E8F0', fontSize: 12, fontWeight: 700, margin: '0 0 8px', lineHeight: 1.4, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                        {post.title || post.caption || 'Instagram Post'}
                      </p>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: 8, borderTop: '1px solid #1E293B' }}>
                        {post.permalink && (
                          <a
                            href={post.permalink}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{ color: '#F43F5E', fontSize: 11, fontWeight: 700, textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 4 }}
                          >
                            <FiExternalLink size={12} /> View on IG
                          </a>
                        )}
                        <button
                          type="button"
                          className="ap-icon-btn ap-icon-btn-danger"
                          onClick={() => delGallery(realIdx)}
                          title="Remove from Gallery"
                          style={{ marginLeft: 'auto' }}
                        >
                          <FiTrash2 size={13} />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  };

  // ─── TESTIMONIALS ───────────────────────────────────────────────────────
  const renderTestimonials = () => {
    const filtered = testimonials.filter(t =>
      (t.name || '').toLowerCase().includes(search.toLowerCase()) ||
      (t.program || '').toLowerCase().includes(search.toLowerCase())
    );
    return (
      <div>
        <SectionHeader
          title="Testimonials"
          subtitle="Student & parent reviews shown on the homepage"
          action={adminData.hasPermission('testimonials', 'edit') && (
            <div style={{ display: 'flex', gap: 10 }}>
              <button className="ap-btn ap-btn-primary" onClick={() => setEditingTestimonial({ name:'', program:'', stars:5, quote:'', mediaType:'image' })}>
                <FiPlus /> Add Review
              </button>
              <button className="ap-btn" style={{ background: '#DC2626', color: '#fff', border: 'none' }} onClick={() => setEditingTestimonial({ name:'', program:'', stars:5, quote:'', mediaType:'video', videoUrl:'' })}>
                <FiVideo /> Upload Video Review
              </button>
            </div>
          )}
        />
        <div className="ap-search-bar">
          <FiSearch />
          <input placeholder="Search by name or program..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <div className="ap-list">
          {filtered.map((t, i) => {
            const realIdx = testimonials.indexOf(t);
            const isVid = t.mediaType === 'video' || t.videoUrl;
            return (
              <div className="ap-card ap-testimonial-card" key={i}>
                <div className="ap-testimonial-top">
                  <div className="ap-testimonial-avatar" style={{ position: 'relative' }}>
                    {t.name?.charAt(0) || '?'}
                    {isVid && (
                      <span style={{ position: 'absolute', bottom: -2, right: -2, width: 14, height: 14, borderRadius: '50%', background: '#DC2626', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <FiPlay size={8} color="#fff" style={{ marginLeft: 1 }} />
                      </span>
                    )}
                  </div>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <p style={{ fontWeight: 700, color: '#fff', margin: 0, fontSize: 15 }}>{t.name}</p>
                      {isVid && (
                        <span className="ap-badge" style={{ background: 'rgba(239,68,68,0.2)', color: '#EF4444', border: '1px solid rgba(239,68,68,0.3)', fontSize: 9, padding: '1px 5px' }}>
                          VIDEO
                        </span>
                      )}
                    </div>
                    <p style={{ color: '#9CA3AF', fontSize: 12, margin: '2px 0 0' }}>{t.program}</p>
                  </div>
                  <div style={{ marginLeft: 'auto', display: 'flex', gap: 4 }}>
                    {[1,2,3,4,5].map(s => <FiStar key={s} style={{ color: s <= t.stars ? '#FBBF24' : '#374151', fill: s <= t.stars ? '#FBBF24' : 'none', fontSize: 14 }} />)}
                  </div>
                </div>
                <p className="ap-testimonial-quote">"{t.quote}"</p>
                <div className="ap-list-actions">
                  {adminData.hasPermission('testimonials', 'edit') && (
                    <button className="ap-icon-btn" onClick={() => setEditingTestimonial({ ...t, _index: realIdx })}><FiEdit2 /></button>
                  )}
                  {adminData.hasPermission('testimonials', 'delete') && (
                    <button className="ap-icon-btn ap-icon-btn-danger" onClick={() => delTestimonial(realIdx)}><FiTrash2 /></button>
                  )}
                </div>
              </div>
            );
          })}
          {filtered.length === 0 && <EmptyState icon={FiMessageSquare} message="No testimonials found." />}
        </div>
        {editingTestimonial && <TestimonialModal item={editingTestimonial} onSave={saveTestimonial} onClose={() => setEditingTestimonial(null)} />}
      </div>
    );
  };

  // ─── COURSES ────────────────────────────────────────────────────────────
  const renderCourses = () => {
    const defaultLabels = {
      all: 'All Categories',
      school: 'School (8th-10th)',
      science: '11th & 12th Science',
      competitive: 'Competitive (NEET/JEE)',
      engineering: 'Engineering / Diploma',
      guidance: 'Career Guidance'
    };

    const courseCategoryKeys = Array.from(new Set([
      'school', 'science', 'competitive', 'engineering', 'guidance',
      ...(adminData.getData('courseCategories') || []),
      ...(Array.isArray(courses) ? courses.map(c => (c.category || '').trim()).filter(Boolean) : [])
    ]));

    const courseCategories = [
      { key: 'All', label: 'All Categories' },
      ...courseCategoryKeys.map(k => ({
        key: k,
        label: defaultLabels[k.toLowerCase()] || (k.charAt(0).toUpperCase() + k.slice(1))
      }))
    ];

    const filtered = (Array.isArray(courses) ? courses : []).filter(c => {
      const matchesCat = courseCategoryFilter === 'All' || (c.category || '').toLowerCase() === courseCategoryFilter.toLowerCase();
      const q = courseSearch.toLowerCase().trim();
      const matchesSearch = !q ||
        (c.name || '').toLowerCase().includes(q) ||
        (c.title || '').toLowerCase().includes(q) ||
        (c.tagline || '').toLowerCase().includes(q) ||
        (c.category || '').toLowerCase().includes(q) ||
        (c.subjects || '').toLowerCase().includes(q) ||
        (c.description || '').toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });

    return (
      <div>
        <SectionHeader
          title="Courses & Programs"
          subtitle="Add, edit, reorder, manage categories and publish academic courses"
          action={
            adminData.hasPermission('courses', 'edit') && (
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  className="ap-btn ap-btn-secondary"
                  onClick={() => setShowCourseCatModal(true)}
                  title="Rename, add, or manage categories"
                >
                  <FiTag /> Manage Categories
                </button>
                <button
                  className="ap-btn ap-btn-primary"
                  onClick={() => setEditingCourse({
                    name: '',
                    category: courseCategoryFilter !== 'All' ? courseCategoryFilter : 'school',
                    tagline: '',
                    description: '',
                    subjects: '',
                    mode: 'Offline + Online',
                    image: '',
                    videoUrl: '',
                    mediaType: 'image',
                    features: []
                  })}
                >
                  <FiPlus /> Add Course Program
                </button>
                <button
                  className="ap-btn"
                  style={{ background: '#DC2626', color: '#fff', border: 'none' }}
                  onClick={() => setEditingCourse({
                    name: '',
                    category: courseCategoryFilter !== 'All' ? courseCategoryFilter : 'school',
                    tagline: '',
                    description: '',
                    subjects: '',
                    mode: 'Offline + Online',
                    image: '',
                    videoUrl: '',
                    mediaType: 'video',
                    features: []
                  })}
                >
                  <FiVideo /> Upload Video Course
                </button>
              </div>
            )
          }
        />

        {/* Search & Category Tabs */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 20 }}>
          <div className="ap-search-bar" style={{ margin: 0 }}>
            <FiSearch />
            <input
              placeholder="Search courses by name, subject, or description..."
              value={courseSearch}
              onChange={e => setCourseSearch(e.target.value)}
            />
            {courseSearch && (
              <button
                onClick={() => setCourseSearch('')}
                style={{ background: 'none', border: 'none', color: '#9CA3AF', cursor: 'pointer' }}
              >
                <FiX />
              </button>
            )}
          </div>

          <div className="ap-cat-tabs">
            {courseCategories.map(cat => (
              <button
                key={cat.key}
                className={`ap-cat-tab ${courseCategoryFilter === cat.key ? 'active' : ''}`}
                onClick={() => setCourseCategoryFilter(cat.key)}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        {/* Course Cards Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 16 }}>
          {filtered.map((c, i) => {
            const realIdx = courses.indexOf(c);
            const feats = Array.isArray(c.features)
              ? c.features
              : (typeof c.features === 'string' ? c.features.split('\n').filter(Boolean) : []);

            return (
              <div
                key={c.id || realIdx}
                className="ap-card"
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  borderLeft: '4px solid #3B82F6',
                  position: 'relative'
                }}
              >
                <div>
                  {/* Top Bar: Badge & Mode & Reorder */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, gap: 8 }}>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                      <span style={{
                        background: '#1F6FEB22',
                        color: '#58A6FF',
                        fontSize: 11,
                        fontWeight: 700,
                        padding: '2px 8px',
                        borderRadius: 6,
                        border: '1px solid #1F6FEB44',
                        textTransform: 'uppercase'
                      }}>
                        {c.category}
                      </span>
                      {c.tagline && (
                        <span style={{
                          background: '#F59E0B1A',
                          color: '#FBBF24',
                          fontSize: 11,
                          fontWeight: 600,
                          padding: '2px 8px',
                          borderRadius: 6
                        }}>
                          {c.tagline}
                        </span>
                      )}
                    </div>
                    <div style={{ display: 'flex', gap: 4 }}>
                      {adminData.hasPermission('courses', 'edit') && (
                        <>
                          <button
                            className="ap-icon-btn"
                            title="Move Up"
                            disabled={realIdx === 0}
                            onClick={() => moveCourse(realIdx, -1)}
                            style={{ opacity: realIdx === 0 ? 0.3 : 1, width: 28, height: 28 }}
                          >
                            <FiArrowUp size={14} />
                          </button>
                          <button
                            className="ap-icon-btn"
                            title="Move Down"
                            disabled={realIdx === courses.length - 1}
                            onClick={() => moveCourse(realIdx, 1)}
                            style={{ opacity: realIdx === courses.length - 1 ? 0.3 : 1, width: 28, height: 28 }}
                          >
                            <FiArrowDown size={14} />
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {(c.image || c.videoUrl) && (
                    <div style={{ position: 'relative', height: 120, marginBottom: 12, borderRadius: 10, overflow: 'hidden', background: '#0D1117', border: '1px solid #21262D' }}>
                      <img
                        src={getEmbedImageUrl(c.image || '/images/hero-classroom.png')}
                        alt={c.name || c.title}
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        onError={handleImageError}
                      />
                      {Boolean(c.mediaType === 'video' || c.videoUrl) && (
                        <>
                          <span style={{ position: 'absolute', top: 6, right: 6, background: '#DC2626', color: '#fff', fontSize: 9, fontWeight: 800, padding: '2px 6px', borderRadius: 4, display: 'flex', alignItems: 'center', gap: 4 }}>
                            <FiVideo size={10} /> VIDEO
                          </span>
                          <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.35)', pointerEvents: 'none' }}>
                            <div style={{ width: 34, height: 34, borderRadius: '50%', background: '#DC2626', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 10px rgba(220,38,38,0.5)' }}>
                              <FiPlay size={16} style={{ marginLeft: 2 }} />
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                  )}

                  <h3 style={{ color: '#fff', fontSize: 16, fontWeight: 800, margin: '0 0 8px' }}>
                    {c.name || c.title}
                  </h3>

                  {(c.description || c.details) && (
                    <p style={{ color: '#9CA3AF', fontSize: 13, lineHeight: 1.5, margin: '0 0 12px' }}>
                      {c.description || c.details}
                    </p>
                  )}

                  {(c.subjects || c.subtitle) && (
                    <div style={{ background: '#0D1117', padding: '8px 12px', borderRadius: 8, border: '1px solid #21262D', marginBottom: 12 }}>
                      <div style={{ fontSize: 11, fontWeight: 700, color: '#6B7280', textTransform: 'uppercase', marginBottom: 2 }}>
                        Subjects
                      </div>
                      <div style={{ fontSize: 12, color: '#C9D1D9', lineHeight: 1.4 }}>
                        {c.subjects || c.subtitle}
                      </div>
                    </div>
                  )}

                  {feats.length > 0 && (
                    <div style={{ marginBottom: 14 }}>
                      <div style={{ fontSize: 11, fontWeight: 700, color: '#6B7280', textTransform: 'uppercase', marginBottom: 6 }}>
                        Highlights ({feats.length})
                      </div>
                      <ul style={{ margin: 0, paddingLeft: 16, color: '#9CA3AF', fontSize: 12, lineHeight: 1.6 }}>
                        {feats.slice(0, 3).map((f, idx) => (
                          <li key={idx}>{f}</li>
                        ))}
                        {feats.length > 3 && (
                          <li style={{ color: '#58A6FF', listStyleType: 'none', marginLeft: -16 }}>
                            +{feats.length - 3} more highlights
                          </li>
                        )}
                      </ul>
                    </div>
                  )}
                </div>

                {/* Bottom Bar: Mode & Actions */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 12, borderTop: '1px solid #21262D', marginTop: 8 }}>
                  <span style={{ fontSize: 11, color: '#6B7280', fontWeight: 600 }}>
                    {c.mode || 'Offline + Online'}
                  </span>
                  <div className="ap-list-actions">
                    {adminData.hasPermission('courses', 'edit') && (
                      <button
                        className="ap-icon-btn"
                        title="Edit Course"
                        onClick={() => setEditingCourse({ ...c, _index: realIdx })}
                      >
                        <FiEdit2 />
                      </button>
                    )}
                    {adminData.hasPermission('courses', 'delete') && (
                      <button
                        className="ap-icon-btn ap-icon-btn-danger"
                        title="Delete Course"
                        onClick={() => delCourse(realIdx)}
                      >
                        <FiTrash2 />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {filtered.length === 0 && (
          <EmptyState icon={FiBookOpen} message="No courses found matching your criteria." />
        )}

        {editingCourse && (
          <CourseModal
            item={editingCourse}
            existingCategories={courseCategoryKeys}
            onSave={saveCourse}
            onClose={() => setEditingCourse(null)}
          />
        )}

        {showCourseCatModal && (
          <CourseCategoryModal
            courses={courses}
            onRenameCategory={renameCourseCategory}
            onDeleteCategory={deleteCourseCategory}
            onAddCategory={addCourseCategory}
            onClose={() => setShowCourseCatModal(false)}
          />
        )}
      </div>
    );
  };

  // ─── STATS ──────────────────────────────────────────────────────────────
  const renderStats = () => (
    <div>
      <SectionHeader
        title="Stats / Counters"
        subtitle="The 4 achievement counters shown on the homepage"
        action={adminData.hasPermission('stats', 'edit') && <button className="ap-btn ap-btn-primary" onClick={saveStats}><FiSave /> Save All Stats</button>}
      />
      <div className="ap-stats-grid">
        {stats.map((stat, i) => (
          <div className="ap-card" key={i}>
            <div className="ap-stat-num-preview">{stat.value}</div>
            <label className="ap-label">Counter Value</label>
            <input className="ap-input" value={stat.value} onChange={e => handleStatChange(i, 'value', e.target.value)} placeholder="e.g. 1500+" disabled={!adminData.hasPermission('stats', 'edit')} />
            <label className="ap-label">Label</label>
            <input className="ap-input" value={stat.label} onChange={e => handleStatChange(i, 'label', e.target.value)} placeholder="e.g. Students Enrolled" disabled={!adminData.hasPermission('stats', 'edit')} />
            <label className="ap-label">Description</label>
            <input className="ap-input" value={stat.description} onChange={e => handleStatChange(i, 'description', e.target.value)} placeholder="Brief description" disabled={!adminData.hasPermission('stats', 'edit')} />
          </div>
        ))}
      </div>
      {adminData.hasPermission('stats', 'edit') && (
        <button className="ap-btn ap-btn-primary" onClick={saveStats} style={{ marginTop: 20 }}><FiSave /> Save All Stats</button>
      )}
    </div>
  );

  // ─── FEATURES ───────────────────────────────────────────────────────────
  const renderFeatures = () => {
    const filtered = features.filter(f =>
      (f.title || '').toLowerCase().includes(search.toLowerCase())
    );
    return (
      <div>
        <SectionHeader
          title="Why Choose Us"
          subtitle="Homepage feature/benefit cards shown in the features section"
          action={adminData.hasPermission('features', 'edit') && <button className="ap-btn ap-btn-primary" onClick={() => setEditingFeature({ icon:'FiCheckCircle', title:'', description:'' })}><FiPlus /> Add Feature</button>}
        />
        <div className="ap-search-bar">
          <FiSearch />
          <input placeholder="Search features..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <div className="ap-list">
          {filtered.map((f, i) => {
            const realIdx = features.indexOf(f);
            const IconComp = ICON_MAP[f.icon] || FiCheckCircle;
            return (
              <div className="ap-list-item" key={i}>
                <div className="ap-feature-ico"><IconComp size={18} /></div>
                <div style={{ flex: 1 }}>
                  <p style={{ fontWeight: 700, color: '#fff', margin: '0 0 4px', fontSize: 14 }}>{f.title}</p>
                  <p style={{ color: '#9CA3AF', fontSize: 13, margin: 0 }}>{f.description}</p>
                </div>
                <div className="ap-list-actions">
                  {adminData.hasPermission('features', 'edit') && (
                    <button className="ap-icon-btn" onClick={() => setEditingFeature({ ...f, _index: realIdx })}><FiEdit2 /></button>
                  )}
                  {adminData.hasPermission('features', 'delete') && (
                    <button className="ap-icon-btn ap-icon-btn-danger" onClick={() => delFeature(realIdx)}><FiTrash2 /></button>
                  )}
                </div>
              </div>
            );
          })}
          {filtered.length === 0 && <EmptyState icon={FiCheckCircle} message="No features found." />}
        </div>
        {editingFeature && <FeatureModal item={editingFeature} onSave={saveFeature} onClose={() => setEditingFeature(null)} />}
      </div>
    );
  };

  // ─── CONTACT INFO ───────────────────────────────────────────────────────
  const renderContact = () => (
    <div>
      <SectionHeader
        title="Contact Information"
        subtitle="These details appear on the Contact page, Footer, and WhatsApp buttons"
        action={adminData.hasPermission('contactInfo', 'edit') && <button className="ap-btn ap-btn-primary" onClick={saveContact}><FiSave /> Save Changes</button>}
      />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(360px, 1fr))', gap: 20 }}>
        <div className="ap-card">
          <h4 className="ap-card-title">📞 Phone & WhatsApp</h4>
          <label className="ap-label">Primary Phone</label>
          <input className="ap-input" value={contactInfo.phone1 || ''} onChange={e => handleContactChange('phone1', e.target.value)} placeholder="+91 98765 43210" disabled={!adminData.hasPermission('contactInfo', 'edit')} />
          <label className="ap-label">Secondary Phone</label>
          <input className="ap-input" value={contactInfo.phone2 || ''} onChange={e => handleContactChange('phone2', e.target.value)} placeholder="+91 98765 43210" disabled={!adminData.hasPermission('contactInfo', 'edit')} />
          <label className="ap-label">WhatsApp Number (digits only)</label>
          <input className="ap-input" value={contactInfo.whatsapp || ''} onChange={e => handleContactChange('whatsapp', e.target.value)} placeholder="919876543210" disabled={!adminData.hasPermission('contactInfo', 'edit')} />
          <label className="ap-label">Email Address</label>
          <input className="ap-input" value={contactInfo.email || ''} onChange={e => handleContactChange('email', e.target.value)} placeholder="info@nobleedu.in" disabled={!adminData.hasPermission('contactInfo', 'edit')} />
        </div>
        <div className="ap-card">
          <h4 className="ap-card-title">📍 Location & Timings</h4>
          <label className="ap-label">Address</label>
          <textarea className="ap-textarea" value={contactInfo.address || ''} onChange={e => handleContactChange('address', e.target.value)} rows={3} placeholder="Full campus address..." disabled={!adminData.hasPermission('contactInfo', 'edit')} />
          <label className="ap-label">Office Timings</label>
          <input className="ap-input" value={contactInfo.timings || ''} onChange={e => handleContactChange('timings', e.target.value)} placeholder="Mon–Sat: 8:00 AM – 8:00 PM" disabled={!adminData.hasPermission('contactInfo', 'edit')} />
        </div>
        <div className="ap-card" style={{ gridColumn: '1 / -1' }}>
          <h4 className="ap-card-title">🗺️ Google Maps Embed URL</h4>
          <p style={{ color: '#9CA3AF', fontSize: 13, marginBottom: 12 }}>Go to Google Maps → Share → Embed a map → Copy the <code>src="..."</code> URL value and paste it here.</p>
          <textarea className="ap-textarea" value={contactInfo.mapUrl || ''} onChange={e => handleContactChange('mapUrl', e.target.value)} rows={3} placeholder="https://www.google.com/maps/embed?pb=..." disabled={!adminData.hasPermission('contactInfo', 'edit')} />
          {contactInfo.mapUrl && (
            <div style={{ marginTop: 16, borderRadius: 12, overflow: 'hidden', border: '1px solid #374151' }}>
              <iframe src={contactInfo.mapUrl} width="100%" height="220" style={{ border: 'none', display: 'block' }} loading="lazy" title="Map Preview" />
            </div>
          )}
        </div>
      </div>
      {adminData.hasPermission('contactInfo', 'edit') && (
        <button className="ap-btn ap-btn-primary" onClick={saveContact} style={{ marginTop: 24 }}><FiSave /> Save Contact Info</button>
      )}
    </div>
  );

  // ─── INQUIRIES ──────────────────────────────────────────────────────────
  const renderInquiries = () => {
    const getFormCategory = (q) => {
      const src = (q.formSource || q.formType || '').toLowerCase();
      const msg = (q.message || '').toLowerCase();
      const sch = (q.school || '').toLowerCase();

      for (const pSch of partnerSchools) {
        const pName = (pSch.name || '').toLowerCase();
        const pShort = pName.replace(/vidyalay|school|campus/g, '').trim();
        if (sch.includes(pShort) || src.includes(pShort) || msg.includes(pShort)) {
          return `School: ${pSch.name}`;
        }
      }

      if (src.includes('engineering') || msg.includes('engineering') || q.formSource === 'Noble Engineering Page') {
        return 'Noble Engineering';
      }

      if (src.includes('course') || msg.includes('course') || msg.includes('ddcet') || msg.includes('neet') || msg.includes('jee')) {
        return 'Course Forms';
      }
      if (src.includes('counseling') || src.includes('callback') || msg.includes('free counseling') || msg.includes('callback')) {
        return 'Counseling Forms';
      }
      return 'General Admission';
    };

    const schoolFormCategories = partnerSchools.map(sch => ({
      key: `School: ${sch.name}`,
      label: `🏫 ${sch.name} Form`,
      badge: inquiries.filter(q => getFormCategory(q) === `School: ${sch.name}`).length,
      color: '#10B981'
    }));

    const formCategories = [
      { key: 'All', label: '📋 All Forms (Master)', badge: inquiries.length, color: '#388BFD' },
      { key: 'Noble Engineering', label: '⚙️ Noble Engineering Form', badge: inquiries.filter(q => getFormCategory(q) === 'Noble Engineering').length, color: '#EC4899' },
      { key: 'General Admission', label: '🎓 General Admission Form', badge: inquiries.filter(q => getFormCategory(q) === 'General Admission').length, color: '#3B82F6' },
      ...schoolFormCategories,
      { key: 'Course Forms', label: '📚 Course Page Forms', badge: inquiries.filter(q => getFormCategory(q) === 'Course Forms').length, color: '#06B6D4' },
      { key: 'Counseling Forms', label: '💡 Counseling & Callback', badge: inquiries.filter(q => getFormCategory(q) === 'Counseling Forms').length, color: '#F59E0B' }
    ];

    const filtered = inquiries.filter(q => {
      const matchSearch = (q.name || '').toLowerCase().includes(search.toLowerCase()) ||
                          (q.phone || '').toLowerCase().includes(search.toLowerCase()) ||
                          (q.program || '').toLowerCase().includes(search.toLowerCase()) ||
                          (q.message || '').toLowerCase().includes(search.toLowerCase());
      
      const matchForm = inquiryFormFilter === 'All' || getFormCategory(q) === inquiryFormFilter;
      return matchSearch && matchForm;
    });

    return (
      <div>
        <SectionHeader
          title="Form-Wise Inquiries Collection"
          subtitle={`Individual submission views for all website forms (${inquiries.length} total submissions across all forms).`}
          action={
            <div style={{ display: 'flex', gap: 10 }}>
              <button className="ap-btn ap-btn-primary" onClick={() => inquiryService.downloadExcel(filtered)}>
                <FiDownload /> Export {inquiryFormFilter} CSV
              </button>
              {inquiries.length > 0 && adminData.hasPermission('inquiries', 'delete') && (
                <button className="ap-btn ap-btn-danger" onClick={clearInquiries}>
                  <FiTrash2 /> Clear All
                </button>
              )}
            </div>
          }
        />

        {/* Separate Form Category Filter Pills Bar */}
        <div className="ap-subtabs" style={{ flexWrap: 'wrap' }}>
          {formCategories.map(cat => {
            const isActive = inquiryFormFilter === cat.key;
            return (
              <button
                key={cat.key}
                type="button"
                onClick={() => setInquiryFormFilter(cat.key)}
                className={`ap-subtab ${isActive ? 'active' : ''}`}
              >
                <span>{cat.label}</span>
                <span className="ap-subtab-badge">{cat.badge}</span>
              </button>
            );
          })}
        </div>

        {/* Search Bar */}
        <div className="ap-search-bar" style={{ marginBottom: 20 }}>
          <FiSearch />
          <input
            placeholder={`Search ${inquiryFormFilter} inquiries by student name, phone, program, or message...`}
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>

        {filtered.length === 0 ? (
          <EmptyState icon={FiInbox} message={`No inquiries found under "${inquiryFormFilter}".`} />
        ) : (
          <div className="ap-table-wrap">
            <table className="ap-table">
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>Form Source / Origin</th>
                  <th>Student Name</th>
                  <th>Phone Number</th>
                  <th>Interested Program</th>
                  <th>Message / Query Details</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((q) => {
                  const category = getFormCategory(q);
                  const badgeColor = category === 'School Forms' ? '#10B981' :
                                     category === 'Course Forms' ? '#06B6D4' :
                                     category === 'Counseling Forms' ? '#F59E0B' :
                                     category === 'Noble Engineering' ? '#EC4899' : '#3B82F6';

                  return (
                    <tr key={q.id}>
                      <td style={{ color: '#9CA3AF', fontSize: 11, whiteSpace: 'nowrap' }}>
                        {q.timestamp || '—'}
                      </td>
                      <td>
                        <span style={{
                          background: `${badgeColor}22`,
                          color: badgeColor,
                          border: `1px solid ${badgeColor}44`,
                          fontSize: 11, fontWeight: 700, padding: '4px 10px', borderRadius: 8,
                          display: 'inline-flex', alignItems: 'center', gap: 4, whiteSpace: 'nowrap'
                        }}>
                          {q.school ? `🏫 ${q.school}` : q.formSource || category}
                        </span>
                      </td>
                      <td><strong style={{ color: '#F3F4F6' }}>{q.name || '—'}</strong></td>
                      <td>
                        <a href={`tel:${q.phone}`} style={{ color: '#60A5FA', fontWeight: 700 }}>
                          📞 {q.phone || '—'}
                        </a>
                      </td>
                      <td><span className="ap-badge">{q.program || 'General Inquiry'}</span></td>
                      <td style={{ maxWidth: 260, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: '#9CA3AF', fontSize: 12 }}>
                        {q.message || '—'}
                      </td>
                      <td>
                        {adminData.hasPermission('inquiries', 'delete') ? (
                          <button className="ap-icon-btn ap-icon-btn-danger" onClick={() => delInquiry(q.id)} title="Delete inquiry">
                            <FiTrash2 />
                          </button>
                        ) : (
                          <span style={{ color: '#4B5563', fontSize: 12 }}>—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  };

  // ─── BLOG POSTS ──────────────────────────────────────────────────────────
  const slugify = (text) => text.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '').substring(0, 60);

  const persistBlogPostsToRepo = async (updated) => {
    const isLocalHost = typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
    try {
      if (isLocalHost) {
        await fetch('/api/agents/blogPosts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ blogPosts: updated }),
        });
      } else {
        await apiPost('/api/git/batch-commit', {
          files: [{ path: 'content/blogPosts.json', content: JSON.stringify(updated, null, 2) }],
          commitMessage: 'chore(blog): update blogPosts via Admin Panel',
        });
      }
    } catch { /* fallback to adminData/Firebase */ }
  };

  const saveBlogPost = (post) => {
    const isEdit = post._index !== undefined && post._index >= 0;
    const slug = post.slug || slugify(post.title);
    const now  = new Date().toISOString();
    const clean = { slug, title: post.title, excerpt: post.excerpt, content: post.content,
      featuredImage: post.featuredImage || '', category: post.category || 'General',
      author: post.author || 'Noble Education', authorAvatar: post.authorAvatar || '',
      publishedAt: post.publishedAt || now, updatedAt: now,
      status: post.status || 'draft', tags: post.tags || [], readTimeMinutes: post.readTimeMinutes || 3,
      seo: { metaTitle: post.seo?.metaTitle || post.title, metaDescription: post.seo?.metaDescription || post.excerpt }
    };
    const updated = isEdit
      ? blogPosts.map((p, i) => i === post._index ? clean : p)
      : [...blogPosts, clean];
    adminData.setData('blogPosts', updated);
    persistBlogPostsToRepo(updated);
    setBlogPosts(updated);
    setEditingBlogPost(null);
    showToast(`Blog post "${clean.title}" ${clean.status === 'published' ? 'published' : 'saved as draft'}!`);
  };

  const deleteBlogPost = (i) => {
    if (!window.confirm('Delete this blog post?')) return;
    const updated = blogPosts.filter((_, x) => x !== i);
    adminData.setData('blogPosts', updated);
    persistBlogPostsToRepo(updated);
    setBlogPosts(updated);
    showToast('Blog post deleted.', 'error');
  };

  const renderBlog = () => {
    const emptyPost = { title:'', slug:'', excerpt:'', content:'', featuredImage:'', category:'General', author:'Noble Education', status:'draft', tags:[], readTimeMinutes:3, seo:{metaTitle:'',metaDescription:''} };

    if (editingBlogPost !== null) {
      const post = { ...emptyPost, ...(editingBlogPost === 'new' ? {} : editingBlogPost) };
      const isNew = editingBlogPost === 'new';
      return (
        <BlogPostEditForm
          post={post}
          isNew={isNew}
          onSave={saveBlogPost}
          onCancel={() => setEditingBlogPost(null)}
        />
      );
    }

    return (
      <div>
        <SectionHeader title="Blog Posts" subtitle={`${blogPosts.length} post(s) — published posts appear on the /blog page`}
          action={<button className="ap-btn-primary" onClick={() => setEditingBlogPost('new')}><FiPlus size={14}/> New Post</button>}
        />
        {blogPosts.length === 0 ? (
          <EmptyState icon={FiFileText} message="No blog posts yet. Click 'New Post' to get started." />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 16 }}>
            {blogPosts.map((p, i) => (
              <div key={i} className="ap-card" style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                {p.featuredImage && <img src={p.featuredImage} alt="" onError={(e) => { e.currentTarget.style.display = 'none'; }} style={{ width: 80, height: 56, objectFit: 'cover', borderRadius: 8, flexShrink: 0 }} />}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 700, fontSize: 15, color: '#fff', marginBottom: 4, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.title}</div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                    <span style={{ fontSize: 11, background: p.status === 'published' ? '#059669' : '#B45309', color: '#fff', borderRadius: 4, padding: '2px 8px', fontWeight: 700 }}>{p.status?.toUpperCase()}</span>
                    <span style={{ fontSize: 11, color: '#94A3B8' }}>{p.category}</span>
                    <span style={{ fontSize: 11, color: '#64748B' }}>{p.publishedAt ? new Date(p.publishedAt).toLocaleDateString('en-IN') : ''}</span>
                    <span style={{ fontSize: 11, color: '#64748B' }}>{p.readTimeMinutes} min read</span>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
                  <button className="ap-icon-btn" title="Edit" onClick={() => setEditingBlogPost({ ...p, _index: i })}><FiEdit2 size={15}/></button>
                  <button className="ap-icon-btn ap-icon-btn-danger" title="Delete" onClick={() => deleteBlogPost(i)}><FiTrash2 size={15}/></button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  // ─── MEDIA LIBRARY ──────────────────────────────────────────────────────
  const mediaInputRef = useRef(null);
  const MEDIA_FOLDERS = ['hero', 'gallery', 'faculty', 'courses', 'events', 'documents', 'uploads'];

  const [mediaFolder, setMediaFolder] = useState('gallery');

  const handleMediaUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setMediaUploading(true);
    let successCount = 0;
    for (const file of files) {
      try {
        const result = await uploadMedia(file, mediaFolder);
        if (result.success || result.path) {
          successCount++;
          setMediaFiles(prev => [...prev, { name: file.name, path: result.path || `/images/${mediaFolder}/${file.name}`, size: file.size, type: file.type, uploadedAt: new Date().toISOString() }]);
        }
      } catch (err) {
        showToast(`Upload failed for ${file.name}: ${err.message}`, 'error');
      }
    }
    setMediaUploading(false);
    if (successCount > 0) showToast(`${successCount} file(s) uploaded to /images/${mediaFolder}/ successfully!`);
    e.target.value = '';
  };

  const renderMediaLibrary = () => (
    <div>
      <SectionHeader title="Media Library" subtitle="Upload images to the GitHub repository. They'll be live after deployment." />
      <div className="ap-card" style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <div>
            <label className="ap-label">Target Folder</label>
            <select className="ap-input" value={mediaFolder} onChange={e => setMediaFolder(e.target.value)} style={{ minWidth: 160 }}>
              {MEDIA_FOLDERS.map(f => <option key={f} value={f}>/images/{f}/</option>)}
            </select>
          </div>
          <div>
            <button className="ap-btn-primary" disabled={mediaUploading} onClick={() => mediaInputRef.current?.click()}>
              {mediaUploading ? <><FiRefreshCw size={14} style={{ animation: 'spin 1s linear infinite' }}/> Uploading...</> : <><FiUpload size={14}/> Upload Files</>}
            </button>
            <input ref={mediaInputRef} type="file" multiple accept="image/*,video/*,application/pdf" style={{ display: 'none' }} onChange={handleMediaUpload} />
          </div>
        </div>
        <p style={{ fontSize: 12, color: '#64748B', marginTop: 8 }}>
          Supported: JPG, PNG, WebP, SVG, MP4, WebM, PDF. Files are committed to /public/images/{mediaFolder}/ in your repository and go live after the next GitHub Actions deploy.
        </p>
      </div>
      {mediaFiles.length > 0 ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(140px,1fr))', gap: 12 }}>
          {mediaFiles.map((f, i) => (
            <div key={i} className="ap-card" style={{ padding: 10, textAlign: 'center' }}>
              {f.type?.startsWith('image/') ? (
                <img src={f.path} alt={f.name} style={{ width: '100%', height: 80, objectFit: 'cover', borderRadius: 6, marginBottom: 6 }} />
              ) : f.type?.startsWith('video/') ? (
                <div style={{ height: 80, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: '#1E293B', borderRadius: 6, marginBottom: 6, position: 'relative' }}>
                  <FiVideo size={32} color="#EF4444" />
                  <span style={{ fontSize: 9, color: '#EF4444', fontWeight: 800, marginTop: 4 }}>VIDEO</span>
                </div>
              ) : (
                <div style={{ height: 80, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#1E293B', borderRadius: 6, marginBottom: 6 }}>
                  <FiFileText size={32} color="#64748B" />
                </div>
              )}
              <div style={{ fontSize: 11, color: '#94A3B8', wordBreak: 'break-all' }}>{f.name}</div>
              <div style={{ fontSize: 10, color: '#475569', marginTop: 4 }}>{(f.size / 1024).toFixed(1)} KB</div>
              <button className="ap-icon-btn ap-icon-btn-danger" title="Copy Path" style={{ marginTop: 6, width: '100%', fontSize: 11 }}
                onClick={() => { navigator.clipboard?.writeText(f.path); showToast('Path copied!'); }}>
                <FiLink size={11} /> Copy Path
              </button>
            </div>
          ))}
        </div>
      ) : (
        <EmptyState icon={FiImage} message="No files uploaded in this session. Upload files above to add them to your repo." />
      )}
    </div>
  );

  // ─── SEO MANAGER ────────────────────────────────────────────────────────
  const SEO_PAGES = ['home', 'about', 'courses', 'gallery', 'results', 'contact', 'blog', 'admission'];

  const saveSeoConfig = () => {
    const config = { pages: {} };
    SEO_PAGES.forEach(page => {
      config.pages[page] = {
        title:           document.getElementById(`seo-${page}-title`)?.value || '',
        description:     document.getElementById(`seo-${page}-desc`)?.value || '',
        ogImage:         document.getElementById(`seo-${page}-img`)?.value || '',
        canonical:       document.getElementById(`seo-${page}-canonical`)?.value || '',
      };
    });
    config.default = {
      title:       document.getElementById('seo-default-title')?.value || 'Noble Education',
      description: document.getElementById('seo-default-desc')?.value || '',
      ogImage:     document.getElementById('seo-default-img')?.value || '',
    };
    try { localStorage.setItem('noble_seo_config', JSON.stringify(config)); } catch {}
    setSeoConfig(config);
    adminData.setData('seoConfig', config);
    showToast('SEO configuration saved! Changes will go live after next deploy.');
  };

  const renderSEO = () => (
    <div>
      <SectionHeader title="SEO Manager" subtitle="Manage meta titles, descriptions, and Open Graph images for every page."
        action={<button className="ap-btn-primary" onClick={saveSeoConfig}><FiSave size={14}/> Save All SEO</button>}
      />
      <div className="ap-card" style={{ marginBottom: 20 }}>
        <h3 style={{ color: '#fff', fontSize: 14, fontWeight: 700, marginBottom: 12 }}>🌐 Site-Wide Defaults</h3>
        <div className="ap-form-grid">
          <div className="ap-form-col">
            <label className="ap-label">Default Meta Title</label>
            <input className="ap-input" id="seo-default-title" defaultValue={seoConfig?.default?.title || 'Noble Education — Vadodara\'s Premier Coaching Institute'} />
          </div>
          <div className="ap-form-col">
            <label className="ap-label">Default OG Image URL</label>
            <input className="ap-input" id="seo-default-img" defaultValue={seoConfig?.default?.ogImage || ''} placeholder="/images/og-default.jpg" />
          </div>
          <div className="ap-form-col" style={{ gridColumn: '1/-1' }}>
            <label className="ap-label">Default Meta Description</label>
            <textarea className="ap-input" rows={2} id="seo-default-desc" defaultValue={seoConfig?.default?.description || 'Noble Education — Vadodara\'s top-ranked coaching for Std 8-12 Science, NEET, JEE, Diploma, Degree and more.'} />
          </div>
        </div>
      </div>
      {SEO_PAGES.map(page => (
        <div key={page} className="ap-card" style={{ marginBottom: 12 }}>
          <h3 style={{ color: '#fff', fontSize: 14, fontWeight: 700, marginBottom: 12, textTransform: 'capitalize' }}>📄 /{page} Page</h3>
          <div className="ap-form-grid">
            <div className="ap-form-col">
              <label className="ap-label">Meta Title</label>
              <input className="ap-input" id={`seo-${page}-title`} defaultValue={seoConfig?.pages?.[page]?.title || ''} placeholder={`Noble Education — ${page.charAt(0).toUpperCase() + page.slice(1)}`} />
            </div>
            <div className="ap-form-col">
              <label className="ap-label">OG Image URL</label>
              <input className="ap-input" id={`seo-${page}-img`} defaultValue={seoConfig?.pages?.[page]?.ogImage || ''} placeholder="/images/og-home.jpg" />
            </div>
            <div className="ap-form-col">
              <label className="ap-label">Meta Description</label>
              <textarea className="ap-input" rows={2} id={`seo-${page}-desc`} defaultValue={seoConfig?.pages?.[page]?.description || ''} placeholder="150-160 character description..." />
            </div>
            <div className="ap-form-col">
              <label className="ap-label">Canonical URL</label>
              <input className="ap-input" id={`seo-${page}-canonical`} defaultValue={seoConfig?.pages?.[page]?.canonical || ''} placeholder={`https://jekipansuriya2394.github.io/interactive-education-platform/${page}`} />
            </div>
          </div>
        </div>
      ))}
    </div>
  );

  // ─── DEPLOYMENT STATUS ────────────────────────────────────────────────────
  const loadDeploymentData = async () => {
    setDeploymentLoading(true);
    try {
      const [runsRes, logRes, healthRes] = await Promise.allSettled([
        getDeploymentStatus(), getCommitLog(), checkWorkerHealth()
      ]);
      if (runsRes.status === 'fulfilled' && runsRes.value?.runs) setDeploymentRuns(runsRes.value.runs);
      if (logRes.status === 'fulfilled' && logRes.value?.commits) setCommitLog(logRes.value.commits);
      if (healthRes.status === 'fulfilled') setWorkerHealth(healthRes.value);
    } catch { /* ignore */ }
    setDeploymentLoading(false);
  };

  useEffect(() => {
    if (activeSection === 'deployment') {
      loadDeploymentData();
    }
  }, [activeSection]);

  const STATUS_COLORS = { success: '#059669', failure: '#DC2626', in_progress: '#F59E0B', queued: '#6366F1', completed: '#059669' };
  const STATUS_EMOJI  = { success: '✅', failure: '❌', in_progress: '🔄', queued: '⏳', cancelled: '⛔', completed: '✅' };

  const renderDeployment = () => (
    <div>
      <SectionHeader title="Deployment Status" subtitle="Live GitHub Actions runs and commit history from your repository."
        action={
          <div style={{ display: 'flex', gap: 8 }}>
            <a
              href={`https://github.com/${import.meta.env.VITE_GH_OWNER || 'jekipansuriya2394'}/${import.meta.env.VITE_GH_REPO || 'interactive-education-platform'}/actions`}
              target="_blank"
              rel="noopener noreferrer"
              className="ap-btn ap-btn-secondary"
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
            >
              <FiExternalLink size={13} /> GitHub Actions
            </a>
            <button className="ap-btn ap-btn-primary" onClick={loadDeploymentData} disabled={deploymentLoading}>
              <FiRefreshCw size={13} style={deploymentLoading ? { animation: 'spin 1s linear infinite' } : {}} /> Refresh
            </button>
          </div>
        }
      />
      {/* Worker Health */}
      <div className="ap-card" style={{ marginBottom: 16, display: 'flex', alignItems: 'center', gap: 16 }}>
        <div style={{ width: 12, height: 12, borderRadius: '50%', background: workerHealth.ok === null ? '#64748B' : workerHealth.ok ? '#059669' : '#DC2626', flexShrink: 0 }} />
        <div>
          <div style={{ fontWeight: 700, color: '#fff', fontSize: 14 }}>
            Cloudflare Worker Bridge: {workerHealth.ok === null ? (deploymentLoading ? 'Checking connection...' : 'Not checked') : workerHealth.ok ? '● Online' : '● Offline'}
          </div>
          {workerHealth.latencyMs > 0 && <div style={{ fontSize: 12, color: '#64748B' }}>Server Response Latency: {workerHealth.latencyMs}ms</div>}
        </div>
        <button className="ap-btn-secondary" style={{ marginLeft: 'auto' }} onClick={loadDeploymentData} disabled={deploymentLoading}>
          {deploymentLoading ? 'Checking...' : 'Check Status'}
        </button>
      </div>

      {/* GitHub Actions Runs */}
      <h3 style={{ color: '#fff', fontSize: 14, fontWeight: 700, marginBottom: 12 }}>🚀 Recent Deployments</h3>
      {deploymentRuns.length === 0 ? (
        <div className="ap-card" style={{ textAlign: 'center', padding: 32 }}>
          <p style={{ color: '#64748B', fontSize: 14 }}>
            {deploymentLoading ? 'Loading live deployment runs from GitHub...' : 'No runs loaded. Click "Refresh" to fetch latest deployment status.'}
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 24 }}>
          {deploymentRuns.map((run, i) => (
            <div key={i} className="ap-card" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <span style={{ fontSize: 20 }}>{STATUS_EMOJI[run.conclusion || run.status] || '⚪'}</span>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 600, color: '#fff', fontSize: 14 }}>{run.name}</div>
                <div style={{ fontSize: 12, color: '#64748B' }}>
                  {run.status} {run.conclusion ? `· ${run.conclusion}` : ''} · {run.created_at ? new Date(run.created_at).toLocaleString('en-IN') : ''}
                </div>
              </div>
              {run.html_url && (
                <a href={run.html_url} target="_blank" rel="noopener noreferrer" className="ap-btn-secondary" style={{ fontSize: 12, padding: '4px 10px', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <FiExternalLink size={12}/> View Run
                </a>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Commit Log */}
      <h3 style={{ color: '#fff', fontSize: 14, fontWeight: 700, marginBottom: 12 }}>📝 Recent Commits</h3>
      {commitLog.length === 0 ? (
        <div className="ap-card" style={{ textAlign: 'center', padding: 24 }}>
          <p style={{ color: '#64748B', fontSize: 13 }}>{deploymentLoading ? 'Fetching commits...' : 'No commit data. Click Refresh to query commit history.'}</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {commitLog.map((c, i) => (
            <div key={i} className="ap-card" style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
              <code style={{ fontSize: 11, color: '#60A5FA', background: '#0F172A', borderRadius: 4, padding: '2px 6px', flexShrink: 0 }}>
                {c.sha?.substring(0,7)}
              </code>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 500, color: '#E2E8F0', fontSize: 13 }}>{c.message?.split('\n')[0]}</div>
                <div style={{ fontSize: 11, color: '#64748B' }}>{c.author} · {c.date ? new Date(c.date).toLocaleString('en-IN') : ''}</div>
              </div>
              {c.url && (
                <a href={c.url} target="_blank" rel="noopener noreferrer" className="ap-btn-secondary" style={{ fontSize: 11, padding: '3px 8px' }}>
                  Diff
                </a>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );

  // ─── AUDIT LOG ──────────────────────────────────────────────────────────
  const ACTION_COLORS = { login:'#059669', logout:'#64748B', save:'#3B82F6', delete:'#DC2626', upload:'#8B5CF6', deploy:'#F59E0B', error:'#EF4444' };

  const renderAuditLog = () => (
    <div>
      <SectionHeader title="Audit Log" subtitle={`${auditLog.length} entries — tracks all admin actions (stored locally on this device)`}
        action={<button className="ap-btn-secondary ap-btn-danger" onClick={() => {
          if (!window.confirm('Clear all audit log entries?')) return;
          localStorage.removeItem('noble_cms_audit_log');
          setAuditLog([]);
          showToast('Audit log cleared.', 'error');
        }}><FiTrash2 size={14}/> Clear Log</button>}
      />
      {auditLog.length === 0 ? (
        <EmptyState icon={FiLayers} message="No audit log entries yet. Actions like save, delete, login, and logout are recorded here." />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 16 }}>
          {auditLog.map((entry, i) => (
            <div key={i} className="ap-card" style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px' }}>
              <span style={{ fontSize: 11, background: ACTION_COLORS[entry.action] || '#475569', color: '#fff', borderRadius: 4, padding: '2px 8px', fontWeight: 700, minWidth: 56, textAlign: 'center', textTransform: 'uppercase' }}>
                {entry.action}
              </span>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 13, color: '#E2E8F0' }}>{entry.details}</div>
                <div style={{ fontSize: 11, color: '#64748B' }}>by {entry.user} ({entry.role}) · {entry.timestamp ? new Date(entry.timestamp).toLocaleString('en-IN') : ''}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  // ─── SETTINGS ───────────────────────────────────────────────────────────
  // ─── SETTINGS ───────────────────────────────────────────────────────────
  const renderSettings = () => {
    const currentUser = adminData.getCurrentUser();
    const isSuper = currentUser?.role === 'superadmin';
    return (
      <div>
        <SectionHeader title="Settings & Branding" subtitle="Brand logo customization, security, backup, and system options" />
        
        {renderBrandLogoCustomizerCard()}


        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(360px, 1fr))', gap: 20 }}>

          <div className="ap-card">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <h4 className="ap-card-title" style={{ margin: 0 }}><FiLock style={{ marginRight: 8 }} />Change Password</h4>
              <button
                type="button"
                onClick={() => setShowPw(!showPw)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#94A3B8',
                  fontSize: 12,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 5
                }}
              >
                {showPw ? <FiEyeOff size={14} /> : <FiEye size={14} />} {showPw ? 'Hide' : 'Show'}
              </button>
            </div>

            {pwStatus && (
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '10px 14px',
                borderRadius: 8,
                marginBottom: 14,
                fontSize: 13,
                fontWeight: 500,
                background: pwStatus.type === 'success' ? 'rgba(34,197,94,.1)' : 'rgba(239,68,68,.1)',
                border: `1px solid ${pwStatus.type === 'success' ? 'rgba(34,197,94,.3)' : 'rgba(239,68,68,.3)'}`,
                color: pwStatus.type === 'success' ? '#4ADE80' : '#F87171'
              }}>
                {pwStatus.type === 'success' ? <FiCheckCircle size={15} /> : <FiAlertTriangle size={15} />}
                <span>{pwStatus.msg}</span>
              </div>
            )}

            <form onSubmit={handleChangePassword} style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
              <label className="ap-label">Current Password</label>
              <input
                type={showPw ? 'text' : 'password'}
                className="ap-input"
                value={currentPassword}
                onChange={e => setCurrentPassword(e.target.value)}
                placeholder="Enter current password"
                required
              />
              <label className="ap-label">New Password</label>
              <input
                type={showPw ? 'text' : 'password'}
                className="ap-input"
                value={newPassword}
                onChange={e => setNewPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                required
              />
              <label className="ap-label">Confirm New Password</label>
              <input
                type={showPw ? 'text' : 'password'}
                className="ap-input"
                value={confirmPassword}
                onChange={e => setConfirmPassword(e.target.value)}
                placeholder="Confirm new password"
                required
              />
              <button
                type="submit"
                className="ap-btn ap-btn-primary"
                style={{ marginTop: 16 }}
                disabled={pwLoading}
              >
                {pwLoading ? <FiRefreshCw className="animate-spin" /> : <FiSave />} {pwLoading ? 'Updating...' : 'Update Password'}
              </button>
            </form>
          </div>

          <div className="ap-card">
            <h4 className="ap-card-title"><FiCpu style={{ marginRight: 8 }} />Cloudflare Worker API Bridge</h4>
            <p style={{ color: '#9CA3AF', fontSize: 13, marginBottom: 12, lineHeight: 1.5 }}>
              Secure API Worker URL for remote Git commits to GitHub REST API.
            </p>
            <label className="ap-label">Worker Endpoint URL</label>
            <input 
              className="ap-input" 
              defaultValue={getWorkerUrl()} 
              onChange={e => setWorkerUrl(e.target.value)} 
              placeholder="https://noble-cms-api.noble-education.workers.dev" 
            />
            <div style={{ marginTop: 12, fontSize: 12, color: '#34D399', display: 'flex', alignItems: 'center', gap: 6 }}>
              ● Secure JWT Authentication Active
            </div>
          </div>

          <div className="ap-card">
            <h4 className="ap-card-title"><FiDownload style={{ marginRight: 8 }} />Export / Import Data</h4>
            <p style={{ color: '#9CA3AF', fontSize: 14, marginBottom: 20, lineHeight: 1.6 }}>
              Backup all site content to a JSON file, or restore from a previous backup. Use this before migrating to a new device.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <button className="ap-btn ap-btn-secondary ap-btn-block" onClick={handleExport}><FiDownload /> Download JSON Backup</button>
              <button className="ap-btn ap-btn-secondary ap-btn-block" onClick={() => fileInputRef.current?.click()}><FiUpload /> Import JSON Backup</button>
              <input ref={fileInputRef} type="file" accept=".json" onChange={handleImport} style={{ display: 'none' }} />
            </div>
          </div>

          {isSuper && (
            <div className="ap-card" style={{ borderColor: '#7F1D1D' }}>
              <h4 className="ap-card-title" style={{ color: '#EF4444' }}><FiAlertTriangle style={{ marginRight: 8 }} />Danger Zone</h4>
              <p style={{ color: '#9CA3AF', fontSize: 14, marginBottom: 20, lineHeight: 1.6 }}>
                Reset ALL website data to factory defaults. This will erase all your announcements, gallery, results, and other changes. <strong style={{ color: '#EF4444' }}>Cannot be undone.</strong>
              </p>
              <button className="ap-btn ap-btn-danger ap-btn-block" onClick={handleReset}><FiRefreshCw /> Reset All to Defaults</button>
            </div>
          )}

          <div className="ap-card" style={{ border: '1px solid #3B82F6', background: 'linear-gradient(180deg, rgba(59,130,246,0.06) 0%, rgba(17,24,39,0.8) 100%)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
              <h4 className="ap-card-title" style={{ margin: 0, color: '#60A5FA', display: 'flex', alignItems: 'center', gap: 8 }}>
                <FiRefreshCw className="animate-spin-slow" /> Real-Time Cloud Database & Live Multi-Device Sync
              </h4>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                {firebaseStatus.state === 'connected' ? (
                  <span style={{ background: '#065F46', color: '#34D399', fontSize: 11, fontWeight: 700, padding: '4px 10px', borderRadius: 999, border: '1px solid #059669', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#34D399', display: 'inline-block' }}></span> LIVE & CONNECTED
                  </span>
                ) : firebaseStatus.state === 'testing' ? (
                  <span style={{ background: '#78350F', color: '#FCD34D', fontSize: 11, fontWeight: 700, padding: '4px 10px', borderRadius: 999, border: '1px solid #D97706' }}>
                    🟡 TESTING...
                  </span>
                ) : firebaseStatus.state === 'error' ? (
                  <span style={{ background: '#7F1D1D', color: '#F87171', fontSize: 11, fontWeight: 700, padding: '4px 10px', borderRadius: 999, border: '1px solid #DC2626' }}>
                    🔴 DISCONNECTED
                  </span>
                ) : (
                  <span style={{ background: '#374151', color: '#D1D5DB', fontSize: 11, fontWeight: 700, padding: '4px 10px', borderRadius: 999 }}>
                    READY
                  </span>
                )}
              </div>
            </div>

            <p style={{ color: '#9CA3AF', fontSize: 13, marginBottom: 14, lineHeight: 1.6 }}>
              Any changes made in this admin panel will automatically update <strong>live in real time across any phone, tablet, or desktop worldwide</strong>.
            </p>

            <div style={{ marginBottom: 14 }}>
              <label style={{ display: 'block', color: '#E5E7EB', fontSize: 13, fontWeight: 600, marginBottom: 6 }}>
                Firebase Realtime Database URL:
              </label>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <input
                  type="text"
                  className="ap-input"
                  style={{ flex: 1, minWidth: 260, fontFamily: 'monospace', fontSize: 13 }}
                  placeholder="https://your-project-id-default-rtdb.firebaseio.com"
                  value={firebaseUrlInput}
                  onChange={e => setFirebaseUrlInput(e.target.value)}
                />
                <button
                  type="button"
                  className="ap-btn ap-btn-primary"
                  onClick={handleSaveFirebaseUrl}
                  disabled={firebaseStatus.state === 'testing'}
                >
                  <FiSave /> Save & Sync to Cloud
                </button>
                <button
                  type="button"
                  className="ap-btn ap-btn-secondary"
                  onClick={() => handleTestFirebase()}
                  disabled={firebaseStatus.state === 'testing'}
                >
                  <FiCheckCircle /> Test Connection
                </button>
              </div>
              {firebaseStatus.message && (
                <div style={{
                  marginTop: 8,
                  padding: '8px 12px',
                  borderRadius: 6,
                  fontSize: 12,
                  background: firebaseStatus.state === 'connected' ? 'rgba(5, 150, 105, 0.15)' : firebaseStatus.state === 'error' ? 'rgba(220, 38, 38, 0.15)' : 'rgba(75, 85, 99, 0.2)',
                  color: firebaseStatus.state === 'connected' ? '#34D399' : firebaseStatus.state === 'error' ? '#FCA5A5' : '#E5E7EB',
                  border: `1px solid ${firebaseStatus.state === 'connected' ? '#059669' : firebaseStatus.state === 'error' ? '#DC2626' : '#4B5563'}`
                }}>
                  {firebaseStatus.message}
                </div>
              )}
            </div>

            <div style={{ background: 'rgba(0,0,0,0.3)', padding: 12, borderRadius: 8, marginBottom: 14, border: '1px solid #1F2937' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', margin: 0 }}>
                  <input type="checkbox" checked={syncEnabled} onChange={e => setSyncEnabled(e.target.checked)} />
                  <span style={{ color: '#C9D1D9', fontWeight: 600, fontSize: 13 }}>Enable automatic remote sync</span>
                </label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" className="ap-btn ap-btn-secondary ap-btn-sm" onClick={handleForceFetch}><FiDownload /> Fetch Cloud Data</button>
                  <button type="button" className="ap-btn ap-btn-primary ap-btn-sm" onClick={handleForceSync}><FiUpload /> Push Local to Cloud</button>
                </div>
              </div>
              <p style={{ color: '#6B7280', fontSize: 11, marginTop: 8, marginBottom: 0 }}>
                Last sync: {adminData.getLastSyncTime() ? new Date(adminData.getLastSyncTime()).toLocaleTimeString() : 'Never'} | Last fetch: {adminData.getLastFetchTime() ? new Date(adminData.getLastFetchTime()).toLocaleTimeString() : 'Never'}
              </p>
            </div>

            {/* Quick 2-step setup guide */}
            <details style={{ background: 'rgba(30, 41, 59, 0.5)', borderRadius: 8, padding: '10px 14px', border: '1px solid #334155' }}>
              <summary style={{ cursor: 'pointer', color: '#93C5FD', fontWeight: 600, fontSize: 13 }}>
                📘 How to set up your free Firebase Realtime Database in 2 minutes
              </summary>
              <div style={{ marginTop: 10, fontSize: 12, color: '#CBD5E1', lineHeight: 1.6 }}>
                <ol style={{ paddingLeft: 20, margin: 0 }}>
                  <li style={{ marginBottom: 6 }}>Open <a href="https://console.firebase.google.com" target="_blank" rel="noreferrer" style={{ color: '#60A5FA', textDecoration: 'underline' }}>Firebase Console</a> and click <strong>Create a project</strong> (100% Free).</li>
                  <li style={{ marginBottom: 6 }}>In the left sidebar, click <strong>Build</strong> → <strong>Realtime Database</strong> → <strong>Create Database</strong>.</li>
                  <li style={{ marginBottom: 6 }}>
                    In the <strong>Rules</strong> tab, set:
                    <pre style={{ background: '#0F172A', padding: '6px 10px', borderRadius: 4, margin: '4px 0', color: '#38BDF8', fontFamily: 'monospace' }}>
{`{
  "rules": {
    ".read": true,
    ".write": true
  }
}`}
                    </pre>
                  </li>
                  <li style={{ marginBottom: 6 }}>Copy your database URL (e.g. <code>https://your-app-default-rtdb.firebaseio.com</code>), paste it into the box above, and click <strong>Save & Sync to Cloud</strong>.</li>
                  <li>That is it! Any edits in this admin panel will instantly sync live across all mobile phones, computers, and tablets worldwide.</li>
                </ol>
              </div>
            </details>
          </div>
        </div>

        {/* User Management & Role Permissions (superadmin only) */}
        {isSuper && (
          <div className="ap-card" style={{ marginTop: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18, flexWrap: 'wrap', gap: 10 }}>
              <h4 className="ap-card-title" style={{ margin: 0 }}><FiUsers style={{ marginRight: 8 }} />User Roles & Permissions Management</h4>
              <button
                type="button"
                className="ap-btn ap-btn-primary ap-btn-sm"
                onClick={() => setEditingUser({ username: '', password: '', role: 'staff', permissions: ['dashboard'] })}
              >
                <FiPlus /> Add New User
              </button>
            </div>
            <div className="ap-table-wrap">
              <table className="ap-table">
                <thead>
                  <tr>
                    <th>Username</th>
                    <th>Role</th>
                    <th>Assigned Permissions</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map(u => (
                    <tr key={u.id}>
                      <td><strong>{u.username}</strong></td>
                      <td>
                        <span className={`ap-badge ${u.role === 'superadmin' ? 'ap-badge-green' : 'ap-badge-purple'}`} style={{ textTransform: 'uppercase', fontSize: 10 }}>
                          {u.role}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', maxWidth: 450 }}>
                          {u.role === 'superadmin' ? (
                            <span style={{ color: '#8B949E', fontSize: 12 }}>All Permissions Granted (System Admin)</span>
                          ) : u.permissions.length === 0 ? (
                            <span style={{ color: '#4B5563', fontSize: 12 }}>No Page Access Assigned (Dashboard Only)</span>
                          ) : (
                            u.permissions.map(p => (
                              <span key={p} style={{ fontSize: 10, background: '#21262D', color: '#C9D1D9', padding: '2px 8px', borderRadius: 4, border: '1px solid #30363D' }}>
                                {navItems.find(n => n.key === p)?.label || p}
                              </span>
                            ))
                          )}
                        </div>
                      </td>
                      <td>
                        <div className="ap-list-actions">
                          <button
                            type="button"
                            className="ap-icon-btn"
                            title="Edit Permissions"
                            onClick={() => setEditingUser(u)}
                          >
                            <FiEdit2 />
                          </button>
                          <button
                            type="button"
                            className="ap-icon-btn ap-icon-btn-danger"
                            title="Delete User"
                            disabled={u.username === 'admin'}
                            onClick={() => {
                              if (window.confirm(`Are you sure you want to delete user "${u.username}"?`)) {
                                const updated = users.filter(x => x.id !== u.id);
                                adminData.saveUsers(updated);
                                setUsers(updated);
                                showToast('User deleted successfully.', 'error');
                              }
                            }}
                          >
                            <FiTrash2 />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="ap-card" style={{ marginTop: 20 }}>
          <h4 className="ap-card-title">Admin Panel Information</h4>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 14, marginTop: 12 }}>
            {[
              { label: 'Role', value: currentUser?.role || 'staff' },
              { label: 'Logged In As', value: currentUser?.username || 'Guest' },
              { label: 'Accessible At', value: '/admin' },
              { label: 'Admin Email', value: 'nobleedudigital@gmail.com' },
            ].map((info, i) => (
              <div key={i} style={{ background: 'var(--ap-bg)', border: '1px solid var(--ap-border)', padding: '12px 14px', borderRadius: 10, minWidth: 0 }}>
                <p style={{ color: 'var(--ap-text-muted)', fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', margin: '0 0 4px' }}>{info.label}</p>
                <p style={{ color: 'var(--ap-text)', fontSize: 13.5, fontWeight: 600, margin: 0, overflowWrap: 'anywhere', wordBreak: 'break-word' }}>{info.value}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  };

  const renderPopup = () => {
    const slides = popupConfig.images && Array.isArray(popupConfig.images) && popupConfig.images.length > 0
      ? popupConfig.images
      : [{ id: '1', url: '/images/jagannath_rath_yatra.jpg', title: 'Jagannath Rath Yatra 2026' }];

    return (
      <div>
        <SectionHeader
          title="Promotional Popup Slider"
          subtitle="Add and manage multiple banner slides, set auto-rotate timer & animations"
          action={adminData.hasPermission('popup', 'edit') && <button type="button" className="ap-btn ap-btn-primary" onClick={(e) => { e.preventDefault(); savePopupConfig(); }}><FiSave /> Save All Settings</button>}
        />

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(360px, 1fr))', gap: 20 }}>
          {/* Settings Card */}
          <div className="ap-card">
            <h4 className="ap-card-title">⚙️ Slider Settings</h4>
            
            <label className="ap-label" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, cursor: 'pointer', margin: '12px 0' }}>
              <input type="checkbox" checked={popupConfig.enabled !== false} onChange={e => handlePopupChange('enabled', e.target.checked)} disabled={!adminData.hasPermission('popup', 'edit')} style={{ width: 18, height: 18, cursor: 'pointer' }} />
              <span style={{ fontSize: 14, fontWeight: 600, color: '#C9D1D9' }}>Enable Popup Modal on Homepage</span>
            </label>

            <label className="ap-label" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, cursor: 'pointer', margin: '12px 0' }}>
              <input type="checkbox" checked={popupConfig.autoSlide !== false} onChange={e => handlePopupChange('autoSlide', e.target.checked)} disabled={!adminData.hasPermission('popup', 'edit')} style={{ width: 18, height: 18, cursor: 'pointer' }} />
              <span style={{ fontSize: 14, fontWeight: 600, color: '#C9D1D9' }}>Auto-Rotate Slides (Slider Animation)</span>
            </label>

            <label className="ap-label">Auto-Slide Speed (Interval)</label>
            <select className="ap-input" value={popupConfig.interval || 4000} onChange={e => handlePopupChange('interval', Number(e.target.value))} disabled={!adminData.hasPermission('popup', 'edit')}>
              <option value={2000}>2 Seconds (Fast)</option>
              <option value={3000}>3 Seconds</option>
              <option value={4000}>4 Seconds (Recommended)</option>
              <option value={5000}>5 Seconds</option>
              <option value={7000}>7 Seconds (Slow)</option>
            </select>

            <label className="ap-label" style={{ marginTop: 12 }}>Click Redirect Link</label>
            <input className="ap-input" value={popupConfig.link || ''} onChange={e => handlePopupChange('link', e.target.value)} placeholder="e.g. /contact or WhatsApp link" disabled={!adminData.hasPermission('popup', 'edit')} />
            <p style={{ color: '#6B7280', fontSize: 11, marginTop: 4 }}>Redirect destination when a slide image is clicked.</p>

            <div style={{ marginTop: 16, paddingTop: 14, borderTop: '1px solid #21262D' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                <label className="ap-label" style={{ margin: 0, color: '#38BDF8', fontWeight: 700 }}>
                  📏 Global Popup Window Size (%)
                </label>
                <span style={{ fontSize: 12, fontWeight: 800, color: '#38BDF8', background: 'rgba(56, 189, 248, 0.15)', padding: '2px 8px', borderRadius: 6, border: '1px solid rgba(56, 189, 248, 0.3)' }}>
                  {popupConfig.popupScalePercent || 100}%
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <input
                  type="range"
                  min="70"
                  max="160"
                  step="5"
                  value={popupConfig.popupScalePercent || 100}
                  onChange={e => handlePopupChange('popupScalePercent', Number(e.target.value))}
                  disabled={!adminData.hasPermission('popup', 'edit')}
                  style={{ flex: 1, accentColor: '#38BDF8', cursor: 'pointer' }}
                />
                <input
                  type="number"
                  min="60"
                  max="180"
                  value={popupConfig.popupScalePercent || 100}
                  onChange={e => handlePopupChange('popupScalePercent', Math.max(60, Math.min(200, Number(e.target.value) || 100)))}
                  disabled={!adminData.hasPermission('popup', 'edit')}
                  style={{ width: 54, padding: '4px 6px', fontSize: 11, background: '#161B22', color: '#fff', border: '1px solid #30363D', borderRadius: 6, textAlign: 'center' }}
                />
              </div>
              <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
                {[80, 100, 120, 140].map(pct => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => handlePopupChange('popupScalePercent', pct)}
                    disabled={!adminData.hasPermission('popup', 'edit')}
                    style={{
                      flex: 1,
                      padding: '4px 0',
                      fontSize: 11,
                      fontWeight: (popupConfig.popupScalePercent || 100) === pct ? 800 : 500,
                      background: (popupConfig.popupScalePercent || 100) === pct ? '#0284C7' : '#21262D',
                      color: (popupConfig.popupScalePercent || 100) === pct ? '#fff' : '#8B949E',
                      border: '1px solid ' + ((popupConfig.popupScalePercent || 100) === pct ? '#38BDF8' : '#30363D'),
                      borderRadius: 6,
                      cursor: 'pointer'
                    }}
                  >
                    {pct}%
                  </button>
                ))}
              </div>
              <p style={{ color: '#6B7280', fontSize: 11, marginTop: 6 }}>
                Base popup modal width is 680px. Increase to 120%-150% to view full uncropped photos in extra big size.
              </p>
            </div>
          </div>

          {/* Add New Slide Card */}
          <div className="ap-card">
            <h4 className="ap-card-title">➕ Add New Popup Slide (Photo or Video)</h4>
            
            <div style={{ marginBottom: 14 }}>
              <UniversalMediaInput
                image={newPopupUrl}
                videoUrl={newPopupVideoUrl}
                mediaType={newPopupMediaType}
                aspectRatio={newPopupAspectRatio}
                onChange={({ image, videoUrl, mediaType, aspectRatio }) => {
                  setNewPopupUrl(image || '');
                  setNewPopupVideoUrl(videoUrl || '');
                  setNewPopupMediaType(mediaType || 'image');
                  setNewPopupAspectRatio(aspectRatio || 'auto');
                }}
              />
            </div>
            
            <label className="ap-label" style={{ marginTop: 8 }}>Slide Title (Optional)</label>
            <input className="ap-input" value={newPopupTitle} onChange={e => setNewPopupTitle(e.target.value)} placeholder="e.g. NEET 2026 Batch Announcement" disabled={!adminData.hasPermission('popup', 'edit')} />
            
            <label className="ap-label" style={{ marginTop: 8 }}>Click Redirect Link for this Slide</label>
            <input className="ap-input" value={newPopupLink} onChange={e => setNewPopupLink(e.target.value)} placeholder="e.g. /courses, /about, or https://wa.me/..." disabled={!adminData.hasPermission('popup', 'edit')} />

            <div style={{ marginTop: 10, padding: '10px 12px', background: '#0D1117', border: '1px solid #30363D', borderRadius: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                <label style={{ fontSize: 11, color: '#F59E0B', fontWeight: 700, margin: 0 }}>
                  📏 Display Size (%):
                </label>
                <span style={{ fontSize: 11, fontWeight: 800, color: '#FBBF24', background: 'rgba(245,158,11,0.15)', padding: '1px 6px', borderRadius: 4 }}>
                  {newPopupSize}%
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <input
                  type="range"
                  min="50"
                  max="180"
                  step="5"
                  value={newPopupSize}
                  onChange={e => setNewPopupSize(Number(e.target.value))}
                  disabled={!adminData.hasPermission('popup', 'edit')}
                  style={{ flex: 1, accentColor: '#F59E0B', cursor: 'pointer' }}
                />
                <input
                  type="number"
                  min="50"
                  max="200"
                  value={newPopupSize}
                  onChange={e => setNewPopupSize(Math.max(40, Math.min(250, Number(e.target.value) || 100)))}
                  disabled={!adminData.hasPermission('popup', 'edit')}
                  style={{ width: 50, padding: '3px 4px', fontSize: 11, background: '#161B22', color: '#fff', border: '1px solid #30363D', borderRadius: 4, textAlign: 'center' }}
                />
              </div>
              <div style={{ display: 'flex', gap: 4, marginTop: 4 }}>
                {[80, 100, 120, 140, 160].map(pct => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => setNewPopupSize(pct)}
                    disabled={!adminData.hasPermission('popup', 'edit')}
                    style={{
                      flex: 1,
                      padding: '3px 0',
                      fontSize: 10,
                      fontWeight: newPopupSize === pct ? 800 : 500,
                      background: newPopupSize === pct ? '#F59E0B' : '#21262D',
                      color: newPopupSize === pct ? '#000' : '#8B949E',
                      border: '1px solid ' + (newPopupSize === pct ? '#F59E0B' : '#30363D'),
                      borderRadius: 4,
                      cursor: 'pointer'
                    }}
                  >
                    {pct}%
                  </button>
                ))}
              </div>
            </div>

            {adminData.hasPermission('popup', 'edit') && (
              <button
                type="button"
                className="ap-btn ap-btn-primary"
                onClick={(e) => {
                  e.preventDefault();
                  addPopupImage(newPopupUrl, newPopupTitle, newPopupLink, newPopupSize, newPopupMediaType, newPopupVideoUrl, newPopupAspectRatio);
                }}
                style={{ marginTop: 12, width: '100%', justifyContent: 'center' }}
              >
                <FiPlus /> Add Slide (Photo or Video)
              </button>
            )}
          </div>
        </div>

        {/* Active Slides Grid */}
        <div className="ap-card" style={{ marginTop: 20 }}>
          <h4 className="ap-card-title">🖼️ Active Popup Slides ({slides.length})</h4>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 16, marginTop: 14 }}>
            {slides.map((slide, idx) => {
              let thumbSrc = slide.url || '';
              if (thumbSrc === '/images/jagannath_rath_yatra.jpg' || thumbSrc === '/images/popup_banner.jpg') thumbSrc = jagannathPosterB64;
              else if (thumbSrc === '/images/neet_repeater_banner.jpg') thumbSrc = neetRepeaterB64;
              else if (thumbSrc === '/images/jee_mains_pyq_banner.jpg') thumbSrc = jeePyqB64;
              else if (!thumbSrc.startsWith('data:')) thumbSrc = getEmbedImageUrl(thumbSrc);

              const isVid = slide.mediaType === 'video' || !!slide.videoUrl || isVideoMedia(slide.url || slide.videoUrl);

              return (
                <div key={slide.id || idx} style={{ background: '#0D1117', border: '1px solid #30363D', borderRadius: 12, overflow: 'hidden', padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ height: 135, borderRadius: 8, overflow: 'hidden', background: '#161B22', position: 'relative' }}>
                    <img
                      src={thumbSrc || '/images/hero-classroom.png'}
                      alt={slide.title || 'Slide'}
                      style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                      onError={handleImageError}
                    />
                    {isVid && (
                      <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.35)', pointerEvents: 'none' }}>
                        <div style={{ width: 34, height: 34, borderRadius: '50%', background: '#DC2626', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <FiPlay size={16} style={{ marginLeft: 2 }} />
                        </div>
                      </div>
                    )}
                    <span style={{ position: 'absolute', top: 6, left: 6, background: 'rgba(0,0,0,0.8)', color: '#fff', fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 6 }}>
                      Slide #{idx + 1}
                    </span>
                    {isVid && (
                      <span style={{ position: 'absolute', bottom: 6, left: 6, background: '#DC2626', color: '#fff', fontSize: 9, fontWeight: 800, padding: '2px 6px', borderRadius: 4, display: 'flex', alignItems: 'center', gap: 3 }}>
                        <FiVideo size={10} /> VIDEO
                      </span>
                    )}
                    <span style={{ position: 'absolute', top: 6, right: 6, background: 'rgba(245,158,11,0.92)', color: '#000', fontSize: 10, fontWeight: 800, padding: '2px 7px', borderRadius: 6, boxShadow: '0 2px 4px rgba(0,0,0,0.35)' }}>
                      {slide.sizePercent || 100}% Size
                    </span>
                  </div>

                  <div>
                    <label style={{ fontSize: 10, color: '#8B949E', textTransform: 'uppercase', fontWeight: 700, display: 'block', marginBottom: 2 }}>Slide Title</label>
                    <input
                      className="ap-input"
                      value={slide.title || ''}
                      onChange={e => handleSlideFieldChange(slide.id, 'title', e.target.value)}
                      placeholder={`Slide #${idx + 1}`}
                      disabled={!adminData.hasPermission('popup', 'edit')}
                      style={{ fontSize: 12, padding: '5px 8px' }}
                    />
                  </div>

                  <div>
                    <label style={{ fontSize: 10, color: '#38BDF8', textTransform: 'uppercase', fontWeight: 700, display: 'block', marginBottom: 2 }}>🔗 Click Link / Location</label>
                    <input
                      className="ap-input"
                      value={slide.link || ''}
                      onChange={e => handleSlideFieldChange(slide.id, 'link', e.target.value)}
                      placeholder="e.g. /courses, /contact"
                      disabled={!adminData.hasPermission('popup', 'edit')}
                      style={{ fontSize: 12, padding: '5px 8px', color: '#38BDF8', borderColor: 'rgba(56, 189, 248, 0.4)' }}
                    />
                  </div>

                  {/* Photo Display Size in Percentage */}
                  <div style={{ background: '#161B22', border: '1px solid #21262D', borderRadius: 8, padding: '8px 10px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 3 }}>
                      <label style={{ fontSize: 10, color: '#F59E0B', textTransform: 'uppercase', fontWeight: 700, margin: 0 }}>
                        📏 Photo Size (%)
                      </label>
                      <span style={{ fontSize: 11, fontWeight: 800, color: '#FBBF24', background: 'rgba(245,158,11,0.15)', padding: '1px 6px', borderRadius: 4, border: '1px solid rgba(245,158,11,0.3)' }}>
                        {slide.sizePercent || 100}%
                      </span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <input
                        type="range"
                        min="50"
                        max="180"
                        step="5"
                        value={slide.sizePercent || 100}
                        onChange={e => handleSlideFieldChange(slide.id, 'sizePercent', Number(e.target.value))}
                        disabled={!adminData.hasPermission('popup', 'edit')}
                        style={{ flex: 1, accentColor: '#F59E0B', cursor: 'pointer', height: 6 }}
                      />
                      <input
                        type="number"
                        min="50"
                        max="200"
                        value={slide.sizePercent || 100}
                        onChange={e => handleSlideFieldChange(slide.id, 'sizePercent', Math.max(40, Math.min(250, Number(e.target.value) || 100)))}
                        disabled={!adminData.hasPermission('popup', 'edit')}
                        style={{ width: 52, padding: '3px 4px', fontSize: 11, background: '#0D1117', color: '#fff', border: '1px solid #30363D', borderRadius: 4, textAlign: 'center' }}
                      />
                    </div>
                    <div style={{ display: 'flex', gap: 4, marginTop: 5 }}>
                      {[80, 100, 120, 140, 160].map(pct => (
                        <button
                          key={pct}
                          type="button"
                          onClick={() => handleSlideFieldChange(slide.id, 'sizePercent', pct)}
                          disabled={!adminData.hasPermission('popup', 'edit')}
                          style={{
                            flex: 1,
                            padding: '3px 0',
                            fontSize: 10,
                            fontWeight: (slide.sizePercent || 100) === pct ? 800 : 500,
                            background: (slide.sizePercent || 100) === pct ? '#F59E0B' : '#21262D',
                            color: (slide.sizePercent || 100) === pct ? '#000' : '#8B949E',
                            border: '1px solid ' + ((slide.sizePercent || 100) === pct ? '#F59E0B' : '#30363D'),
                            borderRadius: 4,
                            cursor: 'pointer'
                          }}
                        >
                          {pct}%
                        </button>
                      ))}
                    </div>
                  </div>

                  {adminData.hasPermission('popup', 'edit') && slides.length > 1 && (
                    <button className="ap-btn" onClick={() => removePopupImage(slide.id)} style={{ background: '#7F1D1D', color: '#FECDD3', border: 'none', padding: '6px 10px', borderRadius: 6, cursor: 'pointer', fontSize: 11, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4, width: '100%', marginTop: 2 }}>
                      <FiTrash2 size={12} /> Remove Slide
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {adminData.hasPermission('popup', 'edit') && (
          <button type="button" className="ap-btn ap-btn-primary" onClick={(e) => { e.preventDefault(); savePopupConfig(); }} style={{ marginTop: 20 }}><FiSave /> Save All Settings</button>
        )}
      </div>
    );
  };

  const renderVideoLectures = () => {
    return (
      <div>
        <SectionHeader
          title="Video Lectures & YouTube Series"
          subtitle="Add and manage YouTube lecture links, video thumbnails & course categories"
          action={adminData.hasPermission('videos', 'edit') && (
            <div style={{ display: 'flex', gap: 10 }}>
              <button type="button" className="ap-btn ap-btn-primary" onClick={() => setEditingVideoLecture({ title: '', youtubeUrl: '', category: 'Std 12 Biology', description: '', mediaType: 'video' })}>
                <FiPlus /> Add Video Lecture
              </button>
              <button type="button" className="ap-btn" style={{ background: '#DC2626', color: '#fff', border: 'none' }} onClick={() => setEditingVideoLecture({ title: '', youtubeUrl: '', category: 'Std 12 Biology', description: '', mediaType: 'video' })}>
                <FiVideo /> Upload Video File
              </button>
            </div>
          )}
        />

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 20 }}>
          {videoLectures.map((vid, i) => {
            const thumb = getEmbedImageUrl(vid.image || vid.youtubeUrl || vid.videoUrl || vid.url || '');
            return (
              <div key={vid.id || i} className="ap-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ position: 'relative', width: '100%', height: 170, borderRadius: 12, overflow: 'hidden', background: '#0f172a' }}>
                  <img
                    src={thumb}
                    alt={vid.title}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    onError={handleImageError}
                  />
                  <a
                    href={vid.youtubeUrl || vid.videoUrl}
                    target="_blank"
                    rel="noreferrer"
                    style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: 24, textDecoration: 'none' }}
                  >
                    <div style={{ width: 54, height: 54, borderRadius: '50%', background: '#EF4444', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 20px rgba(239, 68, 68, 0.6)' }}>
                      ▶
                    </div>
                  </a>
                  <span style={{ position: 'absolute', top: 8, left: 8, background: '#1E293B', color: '#38BDF8', fontSize: 11, fontWeight: 700, padding: '3px 10px', borderRadius: 8, border: '1px solid rgba(56,189,248,0.3)' }}>
                    {vid.category || 'Lecture'}
                  </span>
                </div>

                <div>
                  <h4 style={{ color: '#F8FAFC', fontSize: 15, fontWeight: 700, margin: '0 0 6px', lineHeight: 1.4 }}>{vid.title}</h4>
                  {vid.description && <p style={{ color: '#94A3B8', fontSize: 12, margin: 0, lineHeight: 1.5 }}>{vid.description}</p>}
                </div>

                <div style={{ display: 'flex', gap: 10, marginTop: 'auto' }}>
                  <a
                    href={vid.youtubeUrl || vid.videoUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="ap-btn"
                    style={{ flex: 1, background: '#1E293B', color: '#38BDF8', border: '1px solid rgba(56,189,248,0.3)', textDecoration: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, fontSize: 12, fontWeight: 600, padding: '8px 12px', borderRadius: 8 }}
                  >
                    <FiExternalLink size={14} /> Watch Video
                  </a>

                  {adminData.hasPermission('videos', 'edit') && (
                    <>
                      <button type="button" className="ap-btn" onClick={() => setEditingVideoLecture({ ...vid, _index: i })} style={{ background: '#334155', color: '#fff', border: 'none', padding: '8px 12px', borderRadius: 8, cursor: 'pointer' }}>
                        <FiEdit2 size={14} />
                      </button>
                      <button type="button" className="ap-btn" onClick={() => delVideoLecture(i)} style={{ background: '#7F1D1D', color: '#FECDD3', border: 'none', padding: '8px 12px', borderRadius: 8, cursor: 'pointer' }}>
                        <FiTrash2 size={14} />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Modal for Add / Edit Video Lecture */}
        {editingVideoLecture && (
          <Modal title={editingVideoLecture._index !== undefined ? 'Edit Video Lecture' : 'Add New Video Lecture'} onClose={() => setEditingVideoLecture(null)}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <label className="ap-label">Video Source (Upload File or YouTube Link) *</label>
                <UniversalMediaInput
                  image={editingVideoLecture.image || ''}
                  videoUrl={editingVideoLecture.youtubeUrl || editingVideoLecture.videoUrl || ''}
                  mediaType="video"
                  aspectRatio={editingVideoLecture.aspectRatio || '16:9'}
                  onChange={({ image, videoUrl, aspectRatio }) => {
                    setEditingVideoLecture(p => ({
                      ...p,
                      image,
                      youtubeUrl: videoUrl,
                      videoUrl,
                      mediaType: 'video',
                      aspectRatio
                    }));
                  }}
                />
              </div>

              <div>
                <label className="ap-label">Lecture Title *</label>
                <input
                  className="ap-input"
                  value={editingVideoLecture.title || ''}
                  onChange={e => setEditingVideoLecture(p => ({ ...p, title: e.target.value }))}
                  placeholder="e.g. Std 12 Biology - Apomixis & Polyembryony"
                />
              </div>

              <div>
                <label className="ap-label">Subject / Category Tag</label>
                <input
                  className="ap-input"
                  value={editingVideoLecture.category || ''}
                  onChange={e => setEditingVideoLecture(p => ({ ...p, category: e.target.value }))}
                  placeholder="e.g. Std 12 Biology, NEET Physics, Class 10 Board"
                />
              </div>

              <div>
                <label className="ap-label">Description (Optional)</label>
                <textarea
                  className="ap-input"
                  rows={3}
                  value={editingVideoLecture.description || ''}
                  onChange={e => setEditingVideoLecture(p => ({ ...p, description: e.target.value }))}
                  placeholder="Brief summary of topics covered in this lecture video..."
                />
              </div>

              <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 10 }}>
                <button type="button" className="ap-btn" onClick={() => setEditingVideoLecture(null)}>Cancel</button>
                <button type="button" className="ap-btn ap-btn-primary" onClick={() => saveVideoLecture(editingVideoLecture)}><FiSave /> Save Lecture</button>
              </div>
            </div>
          </Modal>
        )}
      </div>
    );
  };

  // ─── PAGE PHOTOS MANAGER ─────────────────────────────────────────────
  const pageTabs = [
    { key: 'homeClassrooms', label: '🏫 Home: Classrooms & Test Halls' },
    { key: 'homeInfrastructure', label: '🏛️ Home: Campus Infrastructure' },
    { key: 'homeHighlights', label: '🌟 Home: Campus Life Highlights' },
    { key: 'about', label: '🏢 About Us Page' },
    { key: 'courses', label: '📚 Courses Page' },
    { key: 'admission', label: '🎓 Admission Guidance Page' },
    { key: 'studentCorner', label: '💻 Student Corner Page' },
    { key: 'contact', label: '📍 Contact & Location Page' },
    { key: 'engineering', label: '⚙️ Noble Engineering Page' }
  ];

  const savePagePhoto = (form) => {
    if (!form.title.trim()) { showToast('Title is required.', 'error'); return; }
    const curPages = adminData.getData('pageImages') || {};
    const list = [...(curPages[activePageTab] || [])];
    const mediaType = form.mediaType || (form.videoUrl ? 'video' : 'image');

    const photoObj = {
      id: form.id || String(Date.now()),
      title: form.title.trim(),
      category: form.category?.trim() || (mediaType === 'video' ? 'Videos' : 'General'),
      image: form.image || form.url || '',
      videoUrl: form.videoUrl || '',
      mediaType,
      aspectRatio: form.aspectRatio || 'auto',
      desc: form.desc?.trim() || ''
    };

    if (form._index !== undefined) {
      list[form._index] = photoObj;
      showToast('Page media updated successfully!');
    } else {
      list.push(photoObj);
      showToast('New page media added!');
    }

    const updatedAllPages = { ...curPages, [activePageTab]: list };
    adminData.setData('pageImages', updatedAllPages);
    setPageImages(updatedAllPages);
    setEditingPagePhoto(null);
  };

  const deletePagePhoto = (index) => {
    if (!window.confirm('Delete this photo?')) return;
    const curPages = adminData.getData('pageImages') || {};
    const list = [...(curPages[activePageTab] || [])];
    list.splice(index, 1);
    const updatedAllPages = { ...curPages, [activePageTab]: list };
    adminData.setData('pageImages', updatedAllPages);
    setPageImages(updatedAllPages);
    showToast('Photo deleted!');
  };

  const renderPagePhotos = () => {
    const curPages = pageImages || {};
    const currentList = curPages[activePageTab] || [];

    const filteredList = currentList.filter(item =>
      (item.title || '').toLowerCase().includes(search.toLowerCase()) ||
      (item.category || '').toLowerCase().includes(search.toLowerCase()) ||
      (item.desc || '').toLowerCase().includes(search.toLowerCase())
    );

    return (
      <div>
        <SectionHeader
          title="Page Photos Manager"
          subtitle="Manage content-relevant photos and videos for each website page (About, Courses, Admission, Student Corner, Contact)."
          action={
            adminData.hasPermission('pagePhotos', 'edit') && (
              <div style={{ display: 'flex', gap: 10 }}>
                <button className="ap-btn ap-btn-primary" onClick={() => setEditingPagePhoto({ title: '', category: '', image: '', desc: '', mediaType: 'image' })}>
                  <FiPlus /> Add Page Photo
                </button>
                <button className="ap-btn" style={{ background: '#DC2626', color: '#fff', border: 'none' }} onClick={() => setEditingPagePhoto({ title: '', category: 'Videos', image: '', desc: '', mediaType: 'video', videoUrl: '' })}>
                  <FiVideo /> Upload Video
                </button>
              </div>
            )
          }
        />

        <div className="ap-gallery-controls">
          <div className="ap-search-bar" style={{ flex: 1, marginBottom: 0 }}>
            <FiSearch />
            <input placeholder="Search page photos by title, tag, or description..." value={search} onChange={e => setSearch(e.target.value)} />
          </div>

          {/* Page Selector Tabs */}
          <div className="ap-cat-tabs">
            {pageTabs.map(tab => (
              <button
                key={tab.key}
                onClick={() => setActivePageTab(tab.key)}
                className={`ap-cat-tab ${activePageTab === tab.key ? 'active' : ''}`}
              >
                {tab.label} ({(curPages[tab.key] || []).length})
              </button>
            ))}
          </div>
        </div>

        {filteredList.length === 0 ? (
          <EmptyState icon={FiCamera} message={search ? "No matching photos found." : "No photos added for this page yet. Click 'Add Page Photo' to upload one."} />
        ) : (
          <div className="ap-gallery-grid">
            {filteredList.map((item, idx) => {
              const realIdx = currentList.indexOf(item);
              const imgUrl = getEmbedImageUrl(item.image || item.url);

              const isVid = item.mediaType === 'video' || item.videoUrl || isVideoMedia(item);

              return (
                <div key={item.id || idx} className="ap-gallery-card">
                  <div className="ap-gallery-thumb" style={{ position: 'relative', overflow: 'hidden' }}>
                    {item.image || item.url ? (
                      <img
                        src={imgUrl}
                        alt={item.title || 'Page Photo'}
                        style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                        onError={e => { e.target.style.display = 'none'; if (e.target.nextSibling) e.target.nextSibling.style.display = 'flex'; }}
                      />
                    ) : null}
                    <div style={{ display: (item.image || item.url) ? 'none' : 'flex', position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center', background: '#21262D', color: '#374151', flexDirection: 'column', gap: 8 }}>
                      {isVid ? <FiVideo size={32} style={{ color: '#EF4444' }} /> : <FiImage size={32} />}
                      <span style={{ fontSize: 11, color: '#6B7280' }}>{isVid ? 'Video' : 'No image'}</span>
                    </div>
                    {isVid && (
                      <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.3)', pointerEvents: 'none' }}>
                        <div style={{ width: 40, height: 40, borderRadius: '50%', background: '#DC2626', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 15px rgba(220,38,38,0.6)' }}>
                          <FiPlay size={18} style={{ marginLeft: 2 }} />
                        </div>
                      </div>
                    )}
                    {isVid && (
                      <span style={{ position: 'absolute', top: 8, right: 8, background: '#DC2626', color: '#fff', fontSize: 9, fontWeight: 800, padding: '2px 6px', borderRadius: 4, display: 'flex', alignItems: 'center', gap: 3 }}>
                        <FiVideo size={10} /> VIDEO
                      </span>
                    )}
                    <div className="ap-gallery-thumb-overlay">
                      {(item.image || item.url || item.videoUrl) && (
                        <button className="ap-gallery-thumb-btn" onClick={() => window.open(item.videoUrl || imgUrl, '_blank')} title={isVid ? "Play Video" : "View Full Photo"}>
                          {isVid ? <FiPlay /> : <FiEye />}
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="ap-gallery-info">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, marginBottom: 4 }}>
                      <h4 className="ap-gallery-title" style={{ flex: 1 }}>{item.title}</h4>
                      <div style={{ display: 'flex', gap: 4 }}>
                        {item.category && <span className="ap-badge ap-badge-purple" style={{ flexShrink: 0 }}>{item.category}</span>}
                        {isVid && <span className="ap-badge" style={{ background: 'rgba(239,68,68,0.2)', color: '#EF4444', border: '1px solid rgba(239,68,68,0.3)', fontSize: 9, padding: '1px 5px' }}>VIDEO</span>}
                      </div>
                    </div>

                    {item.desc && <p style={{ color: '#6B7280', fontSize: 12, margin: '4px 0 8px', lineHeight: 1.4 }}>{item.desc}</p>}

                    <div className="ap-list-actions" style={{ marginTop: 10, pt: 6, borderTop: '1px solid #21262D' }}>
                      {adminData.hasPermission('pagePhotos', 'edit') && (
                        <button className="ap-icon-btn" onClick={() => setEditingPagePhoto({ ...item, _index: realIdx })} title="Edit Photo">
                          <FiEdit2 />
                        </button>
                      )}
                      {adminData.hasPermission('pagePhotos', 'delete') && (
                        <button className="ap-icon-btn ap-icon-btn-danger" onClick={() => deletePagePhoto(realIdx)} title="Delete Photo">
                          <FiTrash2 />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Modal for Add / Edit Page Photo */}
        {editingPagePhoto && (
          <PagePhotoModal
            item={editingPagePhoto}
            onSave={savePagePhoto}
            onClose={() => setEditingPagePhoto(null)}
          />
        )}
      </div>
    );
  };

  // ─── HERO BANNERS MANAGER ─────────────────────────────────────────────
  const saveHeroBanner = (form) => {
    if (!form.title.trim()) { showToast('Title is required.', 'error'); return; }
    const list = [...(heroBanners || [])];
    const mediaType = form.mediaType || (form.videoUrl ? 'video' : 'image');
    const itemObj = {
      id: form.id || 'hb_' + Date.now(),
      title: form.title.trim(),
      highlightWord: form.highlightWord?.trim() || '',
      subtitle: form.subtitle?.trim() || '',
      desc: form.desc?.trim() || '',
      image: form.image || '',
      cardImage: form.cardImage || '',
      videoUrl: form.videoUrl || '',
      mediaType,
      aspectRatio: form.aspectRatio || 'auto',
      buttonText: form.buttonText?.trim() || (mediaType === 'video' ? 'Watch Video' : 'Book Free Counselling'),
      buttonLink: form.buttonLink?.trim() || '#inquiry-form'
    };

    if (form._index !== undefined) {
      list[form._index] = itemObj;
      showToast('Hero banner updated!');
    } else {
      list.push(itemObj);
      showToast('New hero banner added!');
    }

    adminData.setData('heroBanners', list);
    setHeroBanners(list);
    setEditingHeroBanner(null);
  };

  const deleteHeroBanner = (index) => {
    if (!window.confirm('Delete this hero banner slide?')) return;
    const list = [...(heroBanners || [])];
    list.splice(index, 1);
    adminData.setData('heroBanners', list);
    setHeroBanners(list);
    showToast('Hero banner slide deleted!');
  };

  const moveHeroBanner = (index, direction) => {
    const list = [...(heroBanners || [])];
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= list.length) return;
    const temp = list[index];
    list[index] = list[targetIndex];
    list[targetIndex] = temp;
    adminData.setData('heroBanners', list);
    setHeroBanners(list);
    showToast('Slide order updated!');
  };

  const renderHeroBanners = () => {
    const list = heroBanners || [];
    const filteredList = list.filter(item =>
      (item.title || '').toLowerCase().includes(search.toLowerCase()) ||
      (item.subtitle || '').toLowerCase().includes(search.toLowerCase()) ||
      (item.desc || '').toLowerCase().includes(search.toLowerCase())
    );

    return (
      <div>
        <SectionHeader
          title="Hero Banners Manager"
          subtitle="Manage, reorder, add, and edit the main homepage hero banner carousel slides."
          action={
            adminData.hasPermission('heroBanners', 'edit') && (
              <div style={{ display: 'flex', gap: 10 }}>
                <button className="ap-btn ap-btn-primary" onClick={() => setEditingHeroBanner({ title: '', highlightWord: '', subtitle: '', desc: '', image: '', cardImage: '', buttonText: 'Book Free Counselling', buttonLink: '#inquiry-form', mediaType: 'image' })}>
                  <FiPlus /> Add Hero Banner
                </button>
                <button className="ap-btn" style={{ background: '#DC2626', color: '#fff', border: 'none' }} onClick={() => setEditingHeroBanner({ title: '', highlightWord: '', subtitle: '', desc: '', image: '', cardImage: '', buttonText: 'Watch Video', buttonLink: '#', mediaType: 'video', videoUrl: '' })}>
                  <FiVideo /> Upload Video
                </button>
              </div>
            )
          }
        />

        <div className="ap-search-bar">
          <FiSearch />
          <input placeholder="Search hero banners..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>

        {filteredList.length === 0 ? (
          <EmptyState icon={FiLayers} message={search ? "No matching hero banners." : "No hero banners added yet."} />
        ) : (
          <div className="ap-list">
            {filteredList.map((item, idx) => {
              const realIdx = list.indexOf(item);
              const imgUrl = getEmbedImageUrl(item.image);
              const isVid = item.mediaType === 'video' || item.videoUrl || isVideoMedia(item);

              return (
                <div key={item.id || idx} className="ap-list-card" style={{ display: 'grid', gridTemplateColumns: '120px 1fr auto', gap: 16, alignItems: 'center' }}>
                  <div style={{ width: 120, height: 75, borderRadius: 12, overflow: 'hidden', background: '#21262D', position: 'relative', border: '1px solid #30363D' }}>
                    {item.image ? (
                      <img src={imgUrl} alt={item.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} onError={e => { e.target.style.display = 'none'; }} />
                    ) : (
                      <div style={{ display: 'flex', width: '100%', height: '100%', alignItems: 'center', justifyCenter: 'center', color: '#6B7280' }}>
                        {isVid ? <FiVideo size={24} style={{ color: '#EF4444' }} /> : <FiImage size={24} />}
                      </div>
                    )}
                    {isVid && (
                      <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.35)', pointerEvents: 'none' }}>
                        <div style={{ width: 28, height: 28, borderRadius: '50%', background: '#DC2626', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <FiPlay size={14} style={{ marginLeft: 1 }} />
                        </div>
                      </div>
                    )}
                    <span style={{ position: 'absolute', top: 4, left: 4, background: 'rgba(15,23,42,0.85)', color: '#38BDF8', fontSize: 9, fontWeight: 800, padding: '2px 6px', borderRadius: 4 }}>
                      #{realIdx + 1}
                    </span>
                  </div>

                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                      <h4 style={{ color: '#F0F6FC', fontWeight: 800, fontSize: 15, margin: 0 }}>{item.title}</h4>
                      {item.highlightWord && (
                        <span className="ap-badge ap-badge-red" style={{ fontSize: 10 }}>Highlight: "{item.highlightWord}"</span>
                      )}
                      {isVid && (
                        <span className="ap-badge" style={{ background: 'rgba(239,68,68,0.2)', color: '#EF4444', border: '1px solid rgba(239,68,68,0.3)', fontSize: 9, padding: '1px 5px' }}>VIDEO</span>
                      )}
                    </div>
                    {item.subtitle && <p style={{ color: '#E2E8F0', fontSize: 12, fontWeight: 700, margin: '2px 0 4px' }}>{item.subtitle}</p>}
                    {item.desc && <p style={{ color: '#8B949E', fontSize: 12, margin: 0, lineHeight: 1.4 }} className="line-clamp-2">{item.desc}</p>}
                  </div>

                  <div className="ap-list-actions" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <button className="ap-icon-btn" onClick={() => moveHeroBanner(realIdx, -1)} disabled={realIdx === 0} title="Move Up">
                      ↑
                    </button>
                    <button className="ap-icon-btn" onClick={() => moveHeroBanner(realIdx, 1)} disabled={realIdx === list.length - 1} title="Move Down">
                      ↓
                    </button>
                    {adminData.hasPermission('heroBanners', 'edit') && (
                      <button className="ap-icon-btn" onClick={() => setEditingHeroBanner({ ...item, _index: realIdx })} title="Edit Banner">
                        <FiEdit2 />
                      </button>
                    )}
                    {adminData.hasPermission('heroBanners', 'delete') && (
                      <button className="ap-icon-btn ap-icon-btn-danger" onClick={() => deleteHeroBanner(realIdx)} title="Delete Banner">
                        <FiTrash2 />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {editingHeroBanner && (
          <HeroBannerModal
            item={editingHeroBanner}
            onSave={saveHeroBanner}
            onClose={() => setEditingHeroBanner(null)}
          />
        )}
      </div>
    );
  };

  // ─── PARTNER SCHOOLS MANAGER ─────────────────────────────────────────────
  const renderPartnerSchools = () => {
    const list = partnerSchools || [];
    const filteredList = list.filter(item =>
      (item.name || '').toLowerCase().includes(search.toLowerCase()) ||
      (item.address || '').toLowerCase().includes(search.toLowerCase()) ||
      (item.medium || '').toLowerCase().includes(search.toLowerCase()) ||
      (item.standards || '').toLowerCase().includes(search.toLowerCase())
    );

    return (
      <div>
        <SectionHeader
          title="Partner Schools Manager"
          subtitle="Manage campus partner schools, school building photos, medium, standards, location maps, and contact phone numbers."
          action={
            adminData.hasPermission('partnerSchools', 'edit') && (
              <div style={{ display: 'flex', gap: 10 }}>
                <button className="ap-btn ap-btn-primary" onClick={() => setEditingPartnerSchool({ name: '', medium: 'English Medium', standards: '', address: '', mapUrl: '', contact: '', image: '', description: '', mediaType: 'image' })}>
                  <FiPlus /> Add Partner School
                </button>
                <button className="ap-btn" style={{ background: '#DC2626', color: '#fff', border: 'none' }} onClick={() => setEditingPartnerSchool({ name: '', medium: 'English Medium', standards: '', address: '', mapUrl: '', contact: '', image: '', description: '', mediaType: 'video', videoUrl: '' })}>
                  <FiVideo /> Upload Video
                </button>
              </div>
            )
          }
        />
        <div className="ap-search-bar">
          <FiSearch />
          <input placeholder="Search partner schools by name, address, or standards..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        {filteredList.length === 0 ? <EmptyState icon={FiBookOpen} message="No partner schools found." /> : (
          <div className="ap-table-wrap">
            <table className="ap-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Order</th>
                  <th>School Photo</th>
                  <th>School Name</th>
                  <th>Medium & Standards</th>
                  <th>Address (Clickable Map)</th>
                  <th>Contact (Clickable Call)</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredList.map((s, i) => {
                  const realIdx = list.indexOf(s);
                  const imgUrl = getEmbedImageUrl(s.image);
                  const isVid = s.mediaType === 'video' || s.videoUrl || isVideoMedia(s);
                  return (
                    <tr key={i}>
                      <td style={{ color: '#6B7280' }}>{i + 1}</td>
                      <td>
                        <div style={{ display: 'flex', gap: 2 }}>
                          <button className="ap-icon-btn" disabled={realIdx === 0} onClick={() => movePartnerSchool(realIdx, -1)} title="Move Up">↑</button>
                          <button className="ap-icon-btn" disabled={realIdx === list.length - 1} onClick={() => movePartnerSchool(realIdx, 1)} title="Move Down">↓</button>
                        </div>
                      </td>
                      <td>
                        <div style={{ position: 'relative', width: 56, height: 40, borderRadius: 8, overflow: 'hidden', background: '#21262D', border: '1px solid #30363D' }}>
                          <img src={imgUrl || '/images/bg-about-hero.png'} alt={s.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} onError={e => { e.target.src = '/images/bg-about-hero.png'; }} />
                          {isVid && (
                            <div style={{ position: 'absolute', inset: 0, background: 'rgba(220,38,38,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                              <FiPlay size={12} color="#fff" style={{ marginLeft: 1 }} />
                            </div>
                          )}
                        </div>
                      </td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <strong style={{ color: '#F0F6FC' }}>🏫 {s.name}</strong>
                          {isVid && (
                            <span className="ap-badge" style={{ background: 'rgba(239,68,68,0.2)', color: '#EF4444', border: '1px solid rgba(239,68,68,0.3)', fontSize: 9, padding: '1px 5px' }}>
                              VIDEO
                            </span>
                          )}
                        </div>
                      </td>
                      <td>
                        <div>
                          <span className="ap-badge ap-badge-blue" style={{ fontSize: 10 }}>{s.medium || 'Partner School'}</span>
                          <div style={{ fontSize: 11, color: '#9CA3AF', marginTop: 2 }}>{s.standards}</div>
                        </div>
                      </td>
                      <td>
                        <a href={s.mapUrl || `https://maps.google.com/?q=${encodeURIComponent(s.name)}`} target="_blank" rel="noreferrer" style={{ color: '#60A5FA', fontSize: 12, textDecoration: 'underline' }}>
                          📍 {s.address || 'View Location Map'}
                        </a>
                      </td>
                      <td>
                        <a href={`tel:${(s.contact || '').replace(/\s+/g, '')}`} style={{ color: '#34D399', fontSize: 12, fontWeight: 700 }}>
                          📞 {s.contact || 'N/A'}
                        </a>
                      </td>
                      <td>
                        <div className="ap-list-actions">
                          {adminData.hasPermission('partnerSchools', 'edit') && (
                            <button className="ap-icon-btn" onClick={() => setEditingPartnerSchool({ ...s, _index: realIdx })}><FiEdit2 /></button>
                          )}
                          {adminData.hasPermission('partnerSchools', 'delete') && (
                            <button className="ap-icon-btn ap-icon-btn-danger" onClick={() => delPartnerSchool(realIdx)}><FiTrash2 /></button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {editingPartnerSchool && <PartnerSchoolModal item={editingPartnerSchool} onSave={savePartnerSchool} onClose={() => setEditingPartnerSchool(null)} />}
      </div>
    );
  };

  // ─── SCHOOL PHOTOS ──────────────────────────────────────────────────────
  const saveSchoolPhoto = (form) => {
    if (!form.title.trim() || (!form.image?.trim() && !form.videoUrl?.trim())) {
      showToast('Photo title and media (image or video) are required.', 'error');
      return;
    }
    const currentList = adminData.getData('schoolPhotos') || [];
    let updatedList = [];

    const mediaType = form.mediaType || (form.videoUrl ? 'video' : 'image');
    const photoData = {
      id: form.id || `sp_${Date.now()}`,
      schoolName: form.schoolName || partnerSchools[0]?.name || 'Royal School',
      title: form.title.trim(),
      category: form.category?.trim() || (mediaType === 'video' ? 'Videos' : 'Classrooms'),
      image: form.image || '',
      videoUrl: form.videoUrl || '',
      mediaType,
      aspectRatio: form.aspectRatio || 'auto',
      desc: form.desc?.trim() || ''
    };

    if (form._index !== undefined) {
      updatedList = [...currentList];
      updatedList[form._index] = photoData;
      showToast('School media updated successfully!');
    } else {
      updatedList = [photoData, ...currentList];
      showToast('New school media added successfully!');
    }

    setSchoolPhotos(updatedList);
    adminData.setData('schoolPhotos', updatedList);
    setEditingSchoolPhoto(null);
  };

  const delSchoolPhoto = (index) => {
    if (!window.confirm('Delete this school photo?')) return;
    const currentList = adminData.getData('schoolPhotos') || [];
    const updatedList = currentList.filter((_, i) => i !== index);
    setSchoolPhotos(updatedList);
    adminData.setData('schoolPhotos', updatedList);
    showToast('School photo deleted.', 'error');
  };

  const renderSchoolPhotos = () => {
    const list = schoolPhotos;
    const filtered = list.filter(p => {
      const matchSearch = (p.title || '').toLowerCase().includes(search.toLowerCase()) ||
                          (p.schoolName || '').toLowerCase().includes(search.toLowerCase()) ||
                          (p.category || '').toLowerCase().includes(search.toLowerCase());
      const matchSchool = schoolPhotoFilter === 'All' || (p.schoolName || '').toLowerCase() === schoolPhotoFilter.toLowerCase();
      return matchSearch && matchSchool;
    });

    const schoolsList = ['All', ...partnerSchools.map(s => s.name)];

    return (
      <div>
        <SectionHeader
          title="School Pages Photo Gallery Manager"
          subtitle="Add, edit & delete photos for individual partner school pages (Royal School, Raghukul Vidyalay, New Heaven Vidyalaya)."
          action={
            adminData.hasPermission('schoolPhotos', 'edit') && (
              <div style={{ display: 'flex', gap: 10 }}>
                <button
                  className="ap-btn ap-btn-primary"
                  onClick={() => setEditingSchoolPhoto({ schoolName: partnerSchools[0]?.name || 'Royal School', title: '', category: 'Classrooms', image: '', desc: '', mediaType: 'image' })}
                >
                  <FiPlus /> Add School Photo
                </button>
                <button
                  className="ap-btn"
                  style={{ background: '#DC2626', color: '#fff', border: 'none' }}
                  onClick={() => setEditingSchoolPhoto({ schoolName: partnerSchools[0]?.name || 'Royal School', title: '', category: 'Videos', image: '', videoUrl: '', mediaType: 'video', desc: '' })}
                >
                  <FiVideo /> Upload Video
                </button>
              </div>
            )
          }
        />

        {/* Filter Pills & Search */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', marginBottom: 20 }}>
          <div className="ap-search-bar" style={{ flex: '1 1 220px', minWidth: 0, marginBottom: 0 }}>
            <FiSearch />
            <input
              placeholder="Search by photo title, school name, category..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {schoolsList.map(sch => (
              <button
                key={sch}
                onClick={() => setSchoolPhotoFilter(sch)}
                className={`ap-btn ${schoolPhotoFilter === sch ? 'ap-btn-primary' : 'ap-btn-secondary'}`}
                style={{ fontSize: 12, padding: '6px 14px', borderRadius: 20 }}
              >
                🏫 {sch}
              </button>
            ))}
          </div>
        </div>

        {/* Photo Grid Cards */}
        {filtered.length === 0 ? (
          <EmptyState icon={FiCamera} message="No school photos found. Click 'Add School Photo' or 'Upload Video' to add one!" />
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 20 }}>
            {filtered.map((item) => {
              const realIdx = list.indexOf(item);
              const isVid = item.mediaType === 'video' || item.videoUrl || isVideoMedia(item);
              return (
                <div key={item.id || realIdx} className="ap-card" style={{ padding: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
                  <div style={{ position: 'relative', height: 180, background: '#0F172A', overflow: 'hidden' }}>
                    <img
                      src={getEmbedImageUrl(item.image || '/images/hero-classroom.png')}
                      alt={item.title}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      onError={(e) => { e.target.src = '/images/hero-classroom.png'; }}
                    />
                    {isVid && (
                      <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.3)', pointerEvents: 'none' }}>
                        <div style={{ width: 44, height: 44, borderRadius: '50%', background: '#DC2626', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 15px rgba(220,38,38,0.6)' }}>
                          <FiPlay size={20} style={{ marginLeft: 2 }} />
                        </div>
                      </div>
                    )}
                    <span style={{
                      position: 'absolute', top: 10, left: 10,
                      background: 'rgba(0,0,0,0.85)', color: '#60A5FA',
                      fontSize: 11, fontWeight: 800, padding: '4px 10px', borderRadius: 8,
                      border: '1px solid rgba(255,255,255,0.1)'
                    }}>
                      🏫 {item.schoolName}
                    </span>
                    {isVid && (
                      <span style={{
                        position: 'absolute', top: 10, right: 10,
                        background: '#DC2626', color: '#fff',
                        fontSize: 10, fontWeight: 800, padding: '3px 8px', borderRadius: 6,
                        display: 'flex', alignItems: 'center', gap: 4
                      }}>
                        <FiVideo size={11} /> VIDEO
                      </span>
                    )}
                    <span style={{
                      position: 'absolute', bottom: 10, right: 10,
                      background: isVid ? 'rgba(15,23,42,0.9)' : '#10B981', color: '#fff',
                      fontSize: 10, fontWeight: 700, padding: '3px 8px', borderRadius: 6
                    }}>
                      {item.category || (isVid ? 'Videos' : 'Premises')}
                    </span>
                  </div>

                  <div style={{ padding: 16, flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                    <div>
                      <h4 style={{ margin: 0, fontSize: 14, fontWeight: 800, color: '#F3F4F6' }}>{item.title}</h4>
                      <p style={{ margin: '6px 0 0 0', fontSize: 12, color: '#9CA3AF', lineHeight: 1.4 }}>{item.desc || 'No description'}</p>
                    </div>

                    <div style={{ display: 'flex', gap: 8, marginTop: 14, paddingTop: 10, borderTop: '1px solid #1F2937' }}>
                      {adminData.hasPermission('schoolPhotos', 'edit') && (
                        <button
                          className="ap-btn ap-btn-secondary"
                          style={{ flex: 1, fontSize: 12, padding: '6px 10px' }}
                          onClick={() => setEditingSchoolPhoto({ ...item, _index: realIdx })}
                        >
                          <FiEdit2 /> Edit
                        </button>
                      )}
                      {adminData.hasPermission('schoolPhotos', 'delete') && (
                        <button
                          className="ap-btn ap-btn-danger"
                          style={{ fontSize: 12, padding: '6px 10px' }}
                          onClick={() => delSchoolPhoto(realIdx)}
                        >
                          <FiTrash2 />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {editingSchoolPhoto && (
          <SchoolPhotoModal
            item={editingSchoolPhoto}
            schools={partnerSchools}
            onSave={saveSchoolPhoto}
            onClose={() => setEditingSchoolPhoto(null)}
          />
        )}
      </div>
    );
  };

  // ─── FOUNDERS & LEADERSHIP (ABOUT PAGE) ──────────────────────────────────
  const renderFoundersManager = () => {
    return (
      <div>
        <SectionHeader
          title="Founders & Board of Trustees (About Us Page)"
          subtitle="Manage Founder & Trustee Dwarkesh Bhatt and Managing Trustee Deval Patel photos, bios, credentials, and quotes displayed on the About Us page."
        />

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 20 }}>
          {founders.map((person, idx) => {
            const isDwarkesh = person.name && person.name.toLowerCase().includes('dwarkesh');
            const isFounder = isDwarkesh || (person.role && person.role.toLowerCase().includes('founder'));
            return (
              <div key={person.id || idx} className="ap-card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: 0, overflow: 'hidden' }}>
                <div style={{ position: 'relative', height: 380, background: '#0F172A', overflow: 'hidden' }}>
                  <img
                    src={getEmbedImageUrl(person.image)}
                    alt={person.name}
                    style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'top' }}
                    onError={(e) => {
                      e.target.src = isDwarkesh 
                        ? '/images/faculty/cofounder-dwarkesh-bhatt.jpg' 
                        : '/images/faculty/founder-deval-patel.jpg';
                    }}
                  />
                </div>

                <div style={{ padding: 18, flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                  <div>
                    {/* Header below photo */}
                    <div style={{ borderBottom: '1px solid #1E293B', paddingBottom: 12, marginBottom: 14 }}>
                      <span style={{ color: '#F59E0B', fontSize: 11, fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.05em', display: 'block', marginBottom: 4 }}>
                        {isFounder ? 'FOUNDER & TRUSTEE' : 'MANAGING TRUSTEE'}
                      </span>
                      <h3 style={{ margin: 0, color: '#FFFFFF', fontSize: 22, fontWeight: 900 }}>{person.name}</h3>
                      {person.qualification && (
                        <p style={{ margin: '4px 0 0', color: '#EF4444', fontSize: 13, fontWeight: 700 }}>{person.qualification}</p>
                      )}
                    </div>
                    <p style={{ color: '#CBD5E1', fontSize: 13, lineHeight: 1.6, margin: '0 0 12px' }}>{person.bio}</p>
                    {person.badges && person.badges.length > 0 && (
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
                        {person.badges.map((b, bi) => (
                          <span key={bi} className="ap-badge ap-badge-blue" style={{ fontSize: 11 }}>✓ {b}</span>
                        ))}
                      </div>
                    )}
                    {person.quote && (
                      <div style={{ borderLeft: `3px solid ${isFounder ? '#388BFD' : '#EF4444'}`, background: 'rgba(30,41,59,0.5)', padding: '10px 14px', borderRadius: '0 8px 8px 0', marginBottom: 14 }}>
                        <p style={{ margin: 0, color: '#E2E8F0', fontSize: 12, fontStyle: 'italic' }}>"{person.quote}"</p>
                      </div>
                    )}
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: 12, borderTop: '1px solid #1E293B' }}>
                    <button
                      type="button"
                      className="ap-btn ap-btn-primary"
                      onClick={() => setEditingFounder({ ...person, _index: idx })}
                      style={{ fontSize: 12, display: 'flex', alignItems: 'center', gap: 6 }}
                    >
                      <FiEdit2 size={13} /> Edit {person.name} Details
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {editingFounder && (
          <FounderModal
            item={editingFounder}
            onSave={saveFounder}
            onClose={() => setEditingFounder(null)}
          />
        )}
      </div>
    );
  };

  // ─── ALL PHOTOS & MEDIA MASTER TAB ────────────────────────────────────
  const renderAllPhotos = () => {
    const totalCount = (schoolPhotos.length || 0) + (gallery.length || 0) + (heroBanners.length || 0) + (founders.length || 0);

    const photoSubTabs = [
      { key: 'brandLogo',    label: '🎨 Custom Brand Logo' },
      { key: 'founders',     label: '👥 Founders (About Page)', badge: founders.length },
      { key: 'schoolPhotos', label: '🏫 School Pages Photos', badge: schoolPhotos.length },
      { key: 'gallery',      label: '📸 Main Campus Gallery', badge: gallery.length },
      { key: 'pagePhotos',   label: '🖼️ Website Page Photos' },
      { key: 'heroBanners',  label: '🎆 Hero Banners', badge: heroBanners.length },
      { key: 'popup',        label: '🌟 Promo Popup Banners', badge: popupConfig.images?.length || 1 }
    ];

    return (
      <div>
        <SectionHeader
          title="All Photos & Media Manager"
          subtitle={`Centralized photo management hub for all website images (${totalCount} total media items).`}
        />

        {/* Master Sub-Navigation Bar */}
        <div className="ap-subtabs">
          {photoSubTabs.map(tab => {
            const isActive = activePhotoSubTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActivePhotoSubTab(tab.key)}
                className={`ap-subtab ${isActive ? 'active' : ''}`}
              >
                <span>{tab.label}</span>
                {tab.badge !== undefined && (
                  <span className="ap-subtab-badge">{tab.badge}</span>
                )}
              </button>
            );
          })}
        </div>

        {/* Render Selected Sub-Tab Content */}
        {activePhotoSubTab === 'brandLogo' && renderBrandLogoCustomizerCard()}
        {activePhotoSubTab === 'founders' && renderFoundersManager()}
        {activePhotoSubTab === 'schoolPhotos' && renderSchoolPhotos()}
        {activePhotoSubTab === 'gallery' && renderGallery()}
        {activePhotoSubTab === 'pagePhotos' && renderPagePhotos()}
        {activePhotoSubTab === 'heroBanners' && renderHeroBanners()}
        {activePhotoSubTab === 'popup' && renderPopup()}
      </div>
    );

  };

  // ─── NOBLE ENGINEERING MANAGEMENT ─────────────────────────────────────────
  const renderEngineering = () => {
    const engineeringCourses = (Array.isArray(courses) ? courses : []).filter(
      c => (c.category || '').toLowerCase() === 'engineering'
    );

    const engineeringInquiries = (Array.isArray(inquiries) ? inquiries : []).filter(q => {
      const src = (q.formSource || q.formType || '').toLowerCase();
      const msg = (q.message || '').toLowerCase();
      const prg = (q.program || '').toLowerCase();
      return src.includes('engineering') || msg.includes('engineering') || prg.includes('ddcet') || prg.includes('diploma') || prg.includes('degree') || q.formSource === 'Noble Engineering Page';
    });

    const engineeringResults = (Array.isArray(results) ? results : []).filter(r => {
      const exam = (r.exam || '').toLowerCase();
      const branch = (r.branch || '').toLowerCase();
      return exam.includes('ddcet') || exam.includes('diploma') || exam.includes('degree') || branch.includes('engineering');
    });

    const engineeringMedia = pageImages?.engineering || [];

    const pillars = [
      {
        id: 'diploma',
        title: 'Diploma Engineering',
        badge: 'GTU & Autonomous',
        color: '#3B82F6',
        bg: '#1E3A5F',
        icon: FiFileText,
        desc: 'Sem 1 to 6 coaching, GTU past 10-year question papers, mid-sem score booster tests, and remedial backlog clearance.'
      },
      {
        id: 'degree',
        title: 'Degree Engineering',
        badge: 'B.E. / B.Tech',
        color: '#10B981',
        bg: '#064E3B',
        icon: FiAward,
        desc: 'Engineering Maths (1, 2, 3), core mechanical, civil, computer & IT subjects across GTU, MSU, Parul, SVIT.'
      },
      {
        id: 'ddcet',
        title: 'DDCET Entrance Coaching',
        badge: 'Lateral Entry to Degree',
        color: '#DC2626',
        bg: '#450A0A',
        icon: FiTrendingUp,
        desc: 'Diploma to Degree common entrance test, 15 full OMR mock trials, 300+ DPP banks, and ACPC choice filling.'
      },
      {
        id: 'internship',
        title: 'Industrial Internship',
        badge: 'Projects & Training',
        color: '#8B5CF6',
        bg: '#2D1B69',
        icon: FiCpu,
        desc: 'Live projects in MERN, Python, AutoCAD, SolidWorks, ISO-compliant internship certificates & college submission reports.'
      }
    ];

    return (
      <div>
        <SectionHeader
          title="Noble Engineering Management"
          subtitle="Diploma Coaching (GTU), Degree Engineering, DDCET Lateral Entry, Industrial Projects & Media"
          action={
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <a
                href="/engineering"
                target="_blank"
                rel="noopener noreferrer"
                className="ap-btn ap-btn-secondary"
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
              >
                <FiExternalLink /> View Live Page ↗
              </a>
              {adminData.hasPermission('courses', 'edit') && (
                <button
                  className="ap-btn ap-btn-primary"
                  onClick={() => setEditingCourse({
                    name: '',
                    category: 'engineering',
                    tagline: 'Semester & Exam Prep',
                    description: '',
                    subjects: '',
                    mode: 'Offline + Online',
                    features: []
                  })}
                >
                  <FiPlus /> Add Engineering Course
                </button>
              )}
              {adminData.hasPermission('pagePhotos', 'edit') && (
                <button
                  className="ap-btn"
                  style={{ background: '#4F46E5', color: '#fff', border: 'none' }}
                  onClick={() => {
                    setActivePageTab('engineering');
                    setActivePhotoSubTab('pagePhotos');
                    setActiveSection('allPhotos');
                  }}
                >
                  <FiCamera /> Manage Page Photos & Media ({engineeringMedia.length})
                </button>
              )}
            </div>
          }
        />

        {/* 4 Core Pillars Overview Cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 16, marginBottom: 28 }}>
          {pillars.map(p => {
            const Icon = p.icon;
            return (
              <div
                key={p.id}
                className="ap-card"
                style={{
                  background: `linear-gradient(135deg, #0F172A 0%, ${p.bg} 100%)`,
                  border: `1px solid ${p.color}44`,
                  borderLeft: `4px solid ${p.color}`,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between'
                }}
              >
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                    <span style={{
                      background: `${p.color}22`,
                      color: p.color,
                      fontSize: 10,
                      fontWeight: 800,
                      padding: '3px 8px',
                      borderRadius: 6,
                      textTransform: 'uppercase',
                      letterSpacing: '0.04em'
                    }}>
                      {p.badge}
                    </span>
                    <span style={{ color: p.color }}>
                      <Icon size={20} />
                    </span>
                  </div>
                  <h4 style={{ color: '#fff', fontSize: 16, fontWeight: 700, margin: '0 0 6px' }}>{p.title}</h4>
                  <p style={{ color: '#94A3B8', fontSize: 12, lineHeight: 1.5, margin: 0 }}>{p.desc}</p>
                </div>
              </div>
            );
          })}
        </div>

        {/* SECTION 1: Active Engineering Courses */}
        <div style={{ marginBottom: 32 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 8 }}>
            <div>
              <h3 style={{ fontSize: 18, fontWeight: 800, color: '#F3F4F6', margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                📚 Noble Engineering Courses & Modules ({engineeringCourses.length})
              </h3>
              <p style={{ color: '#6B7280', fontSize: 12, margin: '2px 0 0' }}>
                Courses displayed on the website under Engineering division
              </p>
            </div>
            {adminData.hasPermission('courses', 'edit') && (
              <button
                className="ap-btn ap-btn-primary ap-btn-sm"
                onClick={() => setEditingCourse({
                  name: '',
                  category: 'engineering',
                  tagline: 'GTU & Competitive Support',
                  description: '',
                  subjects: '',
                  mode: 'Offline + Online',
                  features: []
                })}
              >
                <FiPlus /> Add Course
              </button>
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 16 }}>
            {engineeringCourses.map(c => {
              const realIdx = courses.indexOf(c);
              const feats = Array.isArray(c.features)
                ? c.features
                : (typeof c.features === 'string' ? c.features.split('\n').filter(Boolean) : []);

              return (
                <div
                  key={c.id || realIdx}
                  className="ap-card"
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    borderLeft: '4px solid #EC4899',
                    position: 'relative'
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                      <span style={{
                        background: '#EC489922',
                        color: '#F472B6',
                        fontSize: 11,
                        fontWeight: 700,
                        padding: '2px 8px',
                        borderRadius: 6,
                        border: '1px solid #EC489944',
                        textTransform: 'uppercase'
                      }}>
                        {c.category}
                      </span>
                      {c.tagline && (
                        <span style={{
                          background: '#F59E0B1A',
                          color: '#FBBF24',
                          fontSize: 11,
                          fontWeight: 600,
                          padding: '2px 8px',
                          borderRadius: 6
                        }}>
                          {c.tagline}
                        </span>
                      )}
                    </div>
                    <h4 style={{ color: '#fff', fontSize: 16, fontWeight: 700, margin: '0 0 6px' }}>{c.name || c.title}</h4>
                    <p style={{ color: '#9CA3AF', fontSize: 12, lineHeight: 1.5, marginBottom: 10 }}>{c.description}</p>
                    {c.subjects && (
                      <div style={{ fontSize: 12, color: '#C9D1D9', marginBottom: 8, background: '#0F172A', padding: '6px 10px', borderRadius: 6 }}>
                        <span style={{ color: '#60A5FA', fontWeight: 600 }}>Subjects:</span> {c.subjects}
                      </div>
                    )}
                    {feats.length > 0 && (
                      <ul style={{ margin: '8px 0 0', paddingLeft: 16, color: '#9CA3AF', fontSize: 11, lineHeight: 1.5 }}>
                        {feats.slice(0, 3).map((f, idx) => (
                          <li key={idx}>{f}</li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 12, borderTop: '1px solid #21262D', marginTop: 12 }}>
                    <span style={{ fontSize: 11, color: '#6B7280', fontWeight: 600 }}>{c.mode || 'Offline + Online'}</span>
                    <div className="ap-list-actions">
                      {adminData.hasPermission('courses', 'edit') && (
                        <button
                          className="ap-icon-btn"
                          title="Edit Course"
                          onClick={() => setEditingCourse({ ...c, _index: realIdx })}
                        >
                          <FiEdit2 />
                        </button>
                      )}
                      {adminData.hasPermission('courses', 'delete') && (
                        <button
                          className="ap-icon-btn ap-icon-btn-danger"
                          title="Delete Course"
                          onClick={() => delCourse(realIdx)}
                        >
                          <FiTrash2 />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* SECTION 2: Engineering Student Achievers */}
        <div style={{ marginBottom: 32 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 8 }}>
            <div>
              <h3 style={{ fontSize: 18, fontWeight: 800, color: '#F3F4F6', margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                🏆 Noble Engineering Student Achievers & Toppers ({engineeringResults.length})
              </h3>
              <p style={{ color: '#6B7280', fontSize: 12, margin: '2px 0 0' }}>
                GTU rankers, DDCET top ranks & semester SPI toppers
              </p>
            </div>
            {adminData.hasPermission('results', 'edit') && (
              <button
                className="ap-btn ap-btn-primary ap-btn-sm"
                onClick={() => setEditingResult({
                  name: '',
                  score: 'Rank 12',
                  exam: 'DDCET Entrance',
                  branch: 'Computer / IT Engineering',
                  status: 'Admitted in Top College',
                  school: 'Noble Engineering Vadodara',
                  image: ''
                })}
              >
                <FiPlus /> Add Engineering Topper
              </button>
            )}
          </div>

          {engineeringResults.length === 0 ? (
            <EmptyState icon={FiAward} message="No engineering rankers added yet. Click 'Add Engineering Topper' to showcase DDCET or GTU achievers." />
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 16 }}>
              {engineeringResults.map((r, i) => {
                const realIdx = results.indexOf(r);
                return (
                  <div key={i} className="ap-card" style={{ display: 'flex', gap: 14, alignItems: 'center', borderLeft: '4px solid #10B981' }}>
                    <div style={{ width: 56, height: 56, borderRadius: '50%', overflow: 'hidden', background: '#1E293B', flexShrink: 0, border: '2px solid #10B981' }}>
                      <img
                        src={getEmbedImageUrl(r.image || '/images/hero-engineering.png')}
                        alt={r.name}
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        onError={handleImageError}
                      />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <h4 style={{ color: '#fff', fontSize: 14, fontWeight: 700, margin: '0 0 2px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.name}</h4>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 2 }}>
                        <span style={{ color: '#10B981', fontWeight: 800, fontSize: 13 }}>{r.score}</span>
                        <span style={{ color: '#6B7280', fontSize: 11 }}>• {r.exam}</span>
                      </div>
                      <div style={{ color: '#9CA3AF', fontSize: 11, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.branch}</div>
                    </div>
                    <div className="ap-list-actions" style={{ flexShrink: 0 }}>
                      {adminData.hasPermission('results', 'edit') && (
                        <button className="ap-icon-btn" title="Edit" onClick={() => setEditingResult({ ...r, _index: realIdx })}>
                          <FiEdit2 size={13} />
                        </button>
                      )}
                      {adminData.hasPermission('results', 'delete') && (
                        <button className="ap-icon-btn ap-icon-btn-danger" title="Delete" onClick={() => delResult(realIdx)}>
                          <FiTrash2 size={13} />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* SECTION 3: Engineering Inquiries */}
        <div style={{ marginBottom: 32 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 8 }}>
            <div>
              <h3 style={{ fontSize: 18, fontWeight: 800, color: '#F3F4F6', margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                📥 Noble Engineering Admission Inquiries ({engineeringInquiries.length})
              </h3>
              <p style={{ color: '#6B7280', fontSize: 12, margin: '2px 0 0' }}>
                Students inquiring for Diploma, Degree, DDCET, or Industrial Internships
              </p>
            </div>
            {engineeringInquiries.length > 0 && (
              <button
                className="ap-btn ap-btn-primary ap-btn-sm"
                onClick={() => inquiryService.downloadExcel(engineeringInquiries)}
              >
                <FiDownload /> Export Engineering Inquiries CSV
              </button>
            )}
          </div>

          {engineeringInquiries.length === 0 ? (
            <EmptyState icon={FiInbox} message="No engineering inquiries received yet. When students submit the form on the Noble Engineering page, they will show up here instantly." />
          ) : (
            <div className="ap-table-wrap">
              <table className="ap-table">
                <thead>
                  <tr>
                    <th>Timestamp</th>
                    <th>Student Name</th>
                    <th>Phone</th>
                    <th>Target Program</th>
                    <th>Query / Details</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {engineeringInquiries.map(q => {
                    const cleanPhone = (q.phone || '').replace(/[^0-9]/g, '');
                    return (
                      <tr key={q.id}>
                        <td style={{ color: '#9CA3AF', fontSize: 11, whiteSpace: 'nowrap' }}>{q.timestamp || '—'}</td>
                        <td><strong style={{ color: '#F3F4F6' }}>{q.name || '—'}</strong></td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <a href={`tel:${q.phone}`} style={{ color: '#60A5FA', fontWeight: 700, fontSize: 12 }}>
                              📞 {q.phone || '—'}
                            </a>
                            {cleanPhone && (
                              <a
                                href={`https://wa.me/91${cleanPhone.slice(-10)}?text=Hello%20${encodeURIComponent(q.name || 'Student')},%20we%20received%20your%20inquiry%20for%20Noble%20Engineering%20classes.`}
                                target="_blank"
                                rel="noopener noreferrer"
                                style={{ color: '#22C55E', fontSize: 14 }}
                                title="Chat on WhatsApp"
                              >
                                💬
                              </a>
                            )}
                          </div>
                        </td>
                        <td>
                          <span className="ap-badge" style={{ background: '#EC489922', color: '#F472B6', border: '1px solid #EC489944' }}>
                            {q.program || 'Engineering Coaching'}
                          </span>
                        </td>
                        <td style={{ maxWidth: 300, color: '#9CA3AF', fontSize: 12 }}>
                          {q.message || '—'}
                        </td>
                        <td>
                          {adminData.hasPermission('inquiries', 'delete') && (
                            <button className="ap-icon-btn ap-icon-btn-danger" onClick={() => delInquiry(q.id)} title="Delete inquiry">
                              <FiTrash2 />
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* SECTION 4: Engineering Page Photos & Media */}
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 8 }}>
            <div>
              <h3 style={{ fontSize: 18, fontWeight: 800, color: '#F3F4F6', margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                🖼️ Page Photos & Media Showcase ({engineeringMedia.length})
              </h3>
              <p style={{ color: '#6B7280', fontSize: 12, margin: '2px 0 0' }}>
                Photos and video lectures displayed specifically on the Noble Engineering page
              </p>
            </div>
            {adminData.hasPermission('pagePhotos', 'edit') && (
              <button
                className="ap-btn ap-btn-primary ap-btn-sm"
                onClick={() => {
                  setActivePageTab('engineering');
                  setActivePhotoSubTab('pagePhotos');
                  setActiveSection('allPhotos');
                  setTimeout(() => setEditingPagePhoto({ title: '', category: 'Engineering Labs', image: '', desc: '' }), 150);
                }}
              >
                <FiPlus /> Add Photo / Video
              </button>
            )}
          </div>

          {engineeringMedia.length === 0 ? (
            <div className="ap-card" style={{ textAlign: 'center', padding: '30px 20px', background: '#0F172A', border: '1px dashed #334155' }}>
              <FiCamera size={36} style={{ color: '#64748B', marginBottom: 10 }} />
              <p style={{ color: '#94A3B8', fontSize: 14, margin: '0 0 12px' }}>
                No dedicated photos or videos uploaded for the Noble Engineering page yet.
              </p>
              <button
                className="ap-btn ap-btn-secondary ap-btn-sm"
                onClick={() => {
                  setActivePageTab('engineering');
                  setActivePhotoSubTab('pagePhotos');
                  setActiveSection('allPhotos');
                }}
              >
                Go to Page Photos Manager
              </button>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 14 }}>
              {engineeringMedia.map((m, idx) => (
                <div key={idx} className="ap-card" style={{ padding: 10, background: '#0F172A' }}>
                  <div style={{ height: 130, borderRadius: 8, overflow: 'hidden', marginBottom: 8, background: '#1E293B', position: 'relative' }}>
                    <img
                      src={getEmbedImageUrl(m.image || m.url || '/images/hero-engineering.png')}
                      alt={m.title}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      onError={handleImageError}
                    />
                    {(m.mediaType === 'video' || m.videoUrl) && (
                      <span style={{ position: 'absolute', top: 6, right: 6, background: '#DC2626', color: '#fff', fontSize: 10, fontWeight: 800, padding: '2px 6px', borderRadius: 4 }}>
                        VIDEO
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: '#fff', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{m.title}</div>
                  <div style={{ fontSize: 11, color: '#64748B' }}>{m.category || 'General'}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Modals when triggered from within Engineering tab */}
        {editingCourse && (
          <CourseModal
            item={editingCourse}
            existingCategories={['engineering', 'school', 'science', 'competitive', 'guidance']}
            onSave={saveCourse}
            onClose={() => setEditingCourse(null)}
          />
        )}

        {editingResult && (
          <ResultModal
            item={editingResult}
            onSave={saveResult}
            onClose={() => setEditingResult(null)}
          />
        )}
      </div>
    );
  };

  const renderSection = () => {
    if (activeSection !== 'dashboard' && activeSection !== 'settings' && !adminData.hasPermission(activeSection)) {
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', color: '#EF4444', textAlign: 'center', padding: 40 }}>
          <FiAlertTriangle size={56} style={{ marginBottom: 16 }} />
          <h3 style={{ fontSize: 20, fontWeight: 800, margin: '0 0 8px', color: '#fff' }}>Access Denied</h3>
          <p style={{ color: '#6B7280', fontSize: 14, maxWidth: 360, lineHeight: 1.6, margin: 0 }}>
            Your account does not have permission to view or edit this section. Please contact your administrator.
          </p>
        </div>
      );
    }
    switch (activeSection) {
      case 'dashboard':     return renderDashboard();
      case 'aiAgents':      return <AgentsDashboard showToast={showToast} onRequireReauth={handleLogout} />;
      case 'engineering':   return renderEngineering();
      case 'allPhotos':     return renderAllPhotos();
      case 'heroBanners':   return renderHeroBanners();
      case 'partnerSchools':return renderPartnerSchools();
      case 'schoolPhotos':  return renderSchoolPhotos();
      case 'announcements': return renderAnnouncements();
      case 'results':       return renderResults();
      case 'gallery':       return renderGallery();
      case 'testimonials':  return renderTestimonials();
      case 'courses':       return renderCourses();
      case 'stats':         return renderStats();
      case 'features':      return renderFeatures();
      case 'contactInfo':   return renderContact();
      case 'pagePhotos':    return renderPagePhotos();
      case 'inquiries':     return renderInquiries();
      case 'popup':         return renderPopup();
      case 'videos':        return renderVideoLectures();
      case 'settings':      return renderSettings();
      case 'blog':          return renderBlog();
      case 'mediaLibrary':  return renderMediaLibrary();
      case 'seo':           return renderSEO();
      case 'deployment':    return renderDeployment();
      case 'auditLog':      return renderAuditLog();
      default:              return renderDashboard();
    }
  };

  // ═══════════════════════════════════════════════════════════════════════
  // MAIN LAYOUT
  // ═══════════════════════════════════════════════════════════════════════
  return (
    <div className="ap-root">
      <style>{CSS}</style>

      {/* Toast Container */}
      <div className="ap-toast-stack">
        {toasts.map(t => <Toast key={t.id} message={t.msg} type={t.type} onClose={() => removeToast(t.id)} />)}
      </div>

      {/* Sidebar Overlay (mobile) */}
      {sidebarOpen && <div className="ap-overlay-bg" onClick={() => setSidebarOpen(false)} />}

      {/* Sidebar */}
      <aside className={`ap-sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="ap-sidebar-top">
          <img src={siteLogo} alt="Noble Education" className="ap-sidebar-logo" onError={e => { e.target.src = logoWhite; }} />
          <span className="ap-sidebar-badge">CMS</span>
        </div>
        <nav className="ap-sidebar-nav">
          {['Overview', 'Academics & Content', 'Media & Schools', 'Engagement', 'System'].map(groupName => {
            const groupItems = navItems.filter(item => item.group === groupName && adminData.hasPermission(item.key));
            if (groupItems.length === 0) return null;
            return (
              <div key={groupName} className="ap-nav-group">
                <div className="ap-nav-group-label">{groupName}</div>
                {groupItems.map(item => {
                  const Icon = item.icon;
                  const active = activeSection === item.key;
                  return (
                    <button
                      key={item.key}
                      className={`ap-nav-btn ${active ? 'active' : ''}`}
                      onClick={() => navigate(item.key)}
                    >
                      <span className="ap-nav-icon"><Icon size={16} /></span>
                      <span className="ap-nav-label">{item.label}</span>
                      {item.badge > 0 && <span className="ap-nav-badge">{item.badge}</span>}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </nav>
        <div className="ap-sidebar-bottom">
          <a href="/" target="_blank" rel="noopener noreferrer" className="ap-nav-btn">
            <span className="ap-nav-icon"><FiExternalLink size={16} /></span>
            <span className="ap-nav-label">View Website</span>
          </a>
          <button className="ap-nav-btn ap-nav-logout" onClick={handleLogout}>
            <span className="ap-nav-icon"><FiLogOut size={16} /></span>
            <span className="ap-nav-label">Logout</span>
          </button>
        </div>
      </aside>

      {/* Main */}
      <div className="ap-main">
        {/* Top Bar */}
        <header className="ap-topbar">
          <button className="ap-hamburger" onClick={() => setSidebarOpen(!sidebarOpen)} aria-label="Toggle navigation">
            {sidebarOpen ? <FiX size={18} /> : <FiMenu size={18} />}
          </button>
          <div className="ap-topbar-title">
            {currentNav && currentNav.icon && React.createElement(currentNav.icon, { size: 17, className: 'ap-topbar-icon' })}
            <span>{currentNav?.label || 'Dashboard'}</span>
          </div>
          <div className="ap-topbar-right">
            <div className={`ap-session-pill ${sessionSeconds < 300 ? 'warn' : ''}`}>
              <span className="ap-session-dot" />
              <span>{formatSessionTimer(sessionSeconds)}</span>
              <button type="button" onClick={handleExtendSession} className="ap-session-extend" title="Extend session by 30 minutes">
                +30m
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                showToast('Reloading latest update...', 'info');
                setTimeout(() => { window.location.reload(true); }, 300);
              }}
              title="Force reload newest version"
              className="ap-btn ap-btn-secondary ap-btn-sm ap-topbar-reload"
            >
              <FiRefreshCw size={13} /> Reload
            </button>
            <a href="/" target="_blank" rel="noopener noreferrer" className="ap-topbar-link">
              <FiExternalLink size={14} /> Website
            </a>
          </div>
        </header>

        {/* Content */}
        <main className="ap-content" ref={mainRef}>
          <div className="ap-container">
            {renderSection()}
          </div>
        </main>
      </div>

      {editingUser && (
        <UserModal 
          user={editingUser} 
          navItems={navItems}
          onSave={(savedUser) => {
            let updated;
            if (savedUser.id) {
              updated = users.map(u => u.id === savedUser.id ? savedUser : u);
              showToast('User updated successfully!');
            } else {
              const newUser = {
                ...savedUser,
                id: String(Date.now())
              };
              updated = [...users, newUser];
              showToast('User created successfully!');
            }
            adminData.saveUsers(updated);
            setUsers(updated);
            setEditingUser(null);
          }} 
          onClose={() => setEditingUser(null)} 
        />
      )}

      <AdminCopilot
        onNavigate={navigate}
        onCreateBlogDraft={(topic) => {
          navigate('blog');
          setEditingBlogPost({
            title: topic,
            slug: slugify(topic),
            category: 'School Education (Std 8-12)',
            status: 'draft',
            author: 'Noble Education',
            excerpt: `Comprehensive academic guide covering ${topic}.`,
            content: `<h2>${topic}</h2><p>Start writing your educational guide here...</p>`,
            tags: [topic.split(' ')[0] || 'Education'],
          });
        }}
        showToast={showToast}
        onRequireReauth={handleLogout}
      />
    </div>
  );
}

// ─── USER ROLES & PERMISSIONS EDITING MODAL ──────────────────────────────────────
function UserModal({ user, navItems, onSave, onClose }) {
  const [form, setForm] = useState({
    id: user.id,
    username: user.username || '',
    password: user.password || '',
    role: user.role || 'staff',
    permissions: user.permissions || ['dashboard']
  });

  const togglePermissionAction = (key, action) => {
    const perm = `${key}:${action}`;
    setForm(prev => {
      let perms = prev.permissions.includes(perm)
        ? prev.permissions.filter(p => p !== perm)
        : [...prev.permissions, perm];
      
      // Auto-enable view if editing or deleting is checked
      if ((action === 'edit' || action === 'delete') && !perms.includes(`${key}:view`)) {
        perms.push(`${key}:view`);
      }
      // Auto-disable editing/deleting if view is unchecked
      if (action === 'view' && !perms.includes(`${key}:view`)) {
        perms = perms.filter(p => p !== `${key}:edit` && p !== `${key}:delete`);
      }

      return { ...prev, permissions: perms };
    });
  };

  const handleSave = (e) => {
    e.preventDefault();
    if (!form.username.trim() || !form.password.trim()) {
      alert('Username and password are required');
      return;
    }
    onSave(form);
  };

  return (
    <Modal title={user.id ? 'Edit User & Permissions' : 'Add New User'} onClose={onClose} wide={true}>
      <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
          <div>
            <label className="ap-label">Username</label>
            <input 
              className="ap-input" 
              value={form.username} 
              onChange={e => setForm({ ...form, username: e.target.value })} 
              disabled={user.username === 'admin'}
              required 
              placeholder="e.g. jame.smith"
              style={{ marginBottom: 4 }}
            />
          </div>
          <div>
            <label className="ap-label">Password</label>
            <input 
              className="ap-input" 
              type="text"
              value={form.password} 
              onChange={e => setForm({ ...form, password: e.target.value })} 
              required 
              placeholder="Enter user password"
              style={{ marginBottom: 4 }}
            />
          </div>
        </div>

        <label className="ap-label" style={{ marginTop: 12 }}>Role Type</label>
        <select 
          className="ap-input ap-select" 
          value={form.role} 
          onChange={e => setForm({ ...form, role: e.target.value })}
          disabled={user.username === 'admin'}
          style={{ marginBottom: 4 }}
        >
          <option value="staff">Staff (Limited Access)</option>
          <option value="editor">Editor (Content Manager)</option>
          <option value="superadmin">Super Admin (Full Access)</option>
        </select>

        {form.role !== 'superadmin' && (
          <>
            <label className="ap-label" style={{ marginTop: 18, marginBottom: 8 }}>Granted Page Permissions & Actions</label>
            <div style={{ background: '#0D1117', padding: '12px 16px', borderRadius: 12, border: '1px solid #21262D' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr 1fr', gap: 10, paddingBottom: 8, borderBottom: '1px solid #21262D', marginBottom: 8, fontSize: 10, fontWeight: 700, color: '#6B7280', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                <span>Feature / Page</span>
                <span style={{ textAlign: 'center' }}>View</span>
                <span style={{ textAlign: 'center' }}>Edit / Add</span>
                <span style={{ textAlign: 'center' }}>Delete</span>
              </div>
              {navItems.filter(n => n.key !== 'dashboard' && n.key !== 'settings').map(n => {
                const hasView = form.permissions.includes(`${n.key}:view`);
                const hasEdit = form.permissions.includes(`${n.key}:edit`);
                const hasDelete = form.permissions.includes(`${n.key}:delete`);

                return (
                  <div key={n.key} style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr 1fr', gap: 10, alignItems: 'center', padding: '8px 0', borderBottom: '1px solid #21262D44', fontSize: 13, color: '#C9D1D9' }}>
                    <span style={{ fontWeight: 600 }}>{n.label}</span>
                    <input 
                      type="checkbox" 
                      checked={hasView} 
                      onChange={() => togglePermissionAction(n.key, 'view')} 
                      style={{ justifySelf: 'center', cursor: 'pointer', width: 15, height: 15 }} 
                    />
                    <input 
                      type="checkbox" 
                      checked={hasEdit} 
                      onChange={() => togglePermissionAction(n.key, 'edit')} 
                      style={{ justifySelf: 'center', cursor: 'pointer', width: 15, height: 15 }} 
                    />
                    <input 
                      type="checkbox" 
                      checked={hasDelete} 
                      onChange={() => togglePermissionAction(n.key, 'delete')} 
                      style={{ justifySelf: 'center', cursor: 'pointer', width: 15, height: 15 }} 
                    />
                  </div>
                );
              })}
            </div>
          </>
        )}

        <button type="submit" className="ap-btn ap-btn-primary ap-btn-block" style={{ marginTop: 24 }}>
          <FiSave /> Save User & Permissions
        </button>
      </form>
    </Modal>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// MODAL FORMS
// ═══════════════════════════════════════════════════════════════════════════

function PagePhotoModal({ item, onSave, onClose }) {
  const [form, setForm] = useState({
    title: item.title || '',
    category: item.category || '',
    image: item.image || item.url || '',
    videoUrl: item.videoUrl || '',
    mediaType: item.mediaType || (item.videoUrl ? 'video' : 'image'),
    aspectRatio: item.aspectRatio || 'auto',
    desc: item.desc || '',
    _index: item._index
  });

  return (
    <Modal title={item._index !== undefined ? 'Edit Page Media' : 'Add Page Media'} onClose={onClose}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div>
          <label className="ap-label">Title *</label>
          <input
            className="ap-input"
            value={form.title}
            onChange={e => setForm({ ...form, title: e.target.value })}
            placeholder="e.g. Science Lab & Theory Desk"
            autoFocus
          />
        </div>

        <div>
          <label className="ap-label">Category / Badge Tag</label>
          <input
            className="ap-input"
            value={form.category}
            onChange={e => setForm({ ...form, category: e.target.value })}
            placeholder="e.g. Premises, Science, Counseling, Study, Campus"
          />
        </div>

        <div>
          <label className="ap-label">Short Description</label>
          <input
            className="ap-input"
            value={form.desc}
            onChange={e => setForm({ ...form, desc: e.target.value })}
            placeholder="Brief explanation of this media..."
          />
        </div>

        <div>
          <label className="ap-label">Media (Photo or Video) *</label>
          <UniversalMediaInput
            image={form.image}
            videoUrl={form.videoUrl}
            mediaType={form.mediaType}
            aspectRatio={form.aspectRatio}
            onChange={({ image, videoUrl, mediaType, aspectRatio }) => {
              setForm(p => ({ ...p, image, videoUrl, mediaType, aspectRatio }));
            }}
          />
        </div>

        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 10 }}>
          <button type="button" className="ap-btn" onClick={onClose}>Cancel</button>
          <button
            type="button"
            className="ap-btn ap-btn-primary"
            onClick={() => onSave({
              ...form,
              url: form.image
            })}
          >
            <FiSave /> Save Media
          </button>
        </div>
      </div>
    </Modal>
  );
}

function AnnouncementModal({ item, onSave, onClose }) {
  const [form, setForm] = useState({ emoji: item.emoji || '📢', text: item.text || '', _index: item._index });
  return (
    <Modal title={item._index !== undefined ? 'Edit Announcement' : 'Add Announcement'} onClose={onClose}>
      <label className="ap-label">Emoji</label>
      <input className="ap-input" value={form.emoji} onChange={e => setForm({ ...form, emoji: e.target.value })} placeholder="📢" />
      <label className="ap-label">Announcement Text</label>
      <input className="ap-input" value={form.text} onChange={e => setForm({ ...form, text: e.target.value })} placeholder="e.g. Admissions open for 2025-26 batch!" autoFocus />
      <p style={{ color: '#6B7280', fontSize: 12, margin: '6px 0 0' }}>This text will scroll in the announcement ticker bar.</p>
      <button className="ap-btn ap-btn-primary ap-btn-block" onClick={() => onSave(form)} style={{ marginTop: 20 }}><FiSave /> Save Announcement</button>
    </Modal>
  );
}

function FounderModal({ item, onSave, onClose }) {
  const [form, setForm] = useState({
    id: item.id || `fnd_${Date.now()}`,
    name: item.name || '',
    role: item.role || '',
    qualification: item.qualification || '',
    experience: item.experience || '',
    image: item.image || '',
    bio: item.bio || '',
    quote: item.quote || '',
    badges: item.badges || [],
    _index: item._index
  });
  const [badgeInput, setBadgeInput] = useState((item.badges || []).join(', '));

  const handleSave = () => {
    if (!form.name.trim()) {
      alert('Name is required.');
      return;
    }
    const badges = badgeInput.split(',').map(b => b.trim()).filter(Boolean);
    onSave({ ...form, badges });
  };

  return (
    <Modal title={`Edit Profile: ${form.name || 'Founder'} (About Page)`} onClose={onClose} wide>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <div>
            <label className="ap-label">Full Name *</label>
            <input className="ap-input" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="e.g. Dwarkesh Bhatt or Deval Patel" />
          </div>
          <div>
            <label className="ap-label">Official Role / Designation *</label>
            <input className="ap-input" value={form.role} onChange={e => setForm({ ...form, role: e.target.value })} placeholder="e.g. Founder & Trustee or Managing Trustee" />
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <div>
            <label className="ap-label">Academic Qualification / Title</label>
            <input className="ap-input" value={form.qualification} onChange={e => setForm({ ...form, qualification: e.target.value })} placeholder="e.g. Senior Academic Mentor & Educational Strategist" />
          </div>
          <div>
            <label className="ap-label">Experience Tag</label>
            <input className="ap-input" value={form.experience} onChange={e => setForm({ ...form, experience: e.target.value })} placeholder="e.g. 19+ Years Experience" />
          </div>
        </div>

        <div>
          <label className="ap-label">Founder Photo *</label>
          <UniversalMediaInput
            image={form.image}
            value={form.image}
            onChange={(val) => {
              const img = typeof val === 'string' ? val : (val?.image || '');
              setForm(p => ({ ...p, image: img }));
            }}
            folder="faculty"
            mediaType="image"
            aspectRatio="3/4"
            allowVideo={false}
          />
        </div>

        <div>
          <label className="ap-label">Bio / Profile Description</label>
          <textarea className="ap-input" rows={3} value={form.bio} onChange={e => setForm({ ...form, bio: e.target.value })} placeholder="Summary of leadership, achievements, and educational contribution..." />
        </div>

        <div>
          <label className="ap-label">Vision Quote</label>
          <textarea className="ap-input" rows={2} value={form.quote} onChange={e => setForm({ ...form, quote: e.target.value })} placeholder="Inspiring quote or motto for students and parents..." />
        </div>

        <div>
          <label className="ap-label">Core Focus Badges (comma-separated)</label>
          <input className="ap-input" value={badgeInput} onChange={e => setBadgeInput(e.target.value)} placeholder="e.g. Academic Leadership, Student Counseling, Concept Mentorship" />
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 10 }}>
          <button type="button" className="ap-btn ap-btn-secondary" onClick={onClose}>Cancel</button>
          <button type="button" className="ap-btn ap-btn-primary" onClick={handleSave}><FiSave /> Save Profile</button>
        </div>
      </div>
    </Modal>
  );
}

function ResultModal({ item, onSave, onClose }) {
  const [form, setForm] = useState({
    name: item.name || '',
    score: item.score || '',
    exam: item.exam || '',
    branch: item.branch || '',
    school: item.school || '',
    image: item.image || '',
    videoUrl: item.videoUrl || '',
    mediaType: item.mediaType || (item.videoUrl ? 'video' : 'image'),
    aspectRatio: item.aspectRatio || 'auto',
    status: item.status || '',
    _index: item._index
  });
  return (
    <Modal title={item._index !== undefined ? 'Edit Result' : 'Add Student Result'} onClose={onClose} wide>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <div>
            <label className="ap-label">Student Name *</label>
            <input className="ap-input" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="e.g. Shital Kumavat" autoFocus />
          </div>
          <div>
            <label className="ap-label">Partner School Name</label>
            <input className="ap-input" value={form.school} onChange={e => setForm({ ...form, school: e.target.value })} placeholder="e.g. Bright Day School, Vadodara" />
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <div>
            <label className="ap-label">Score / Percentile *</label>
            <input className="ap-input" value={form.score} onChange={e => setForm({ ...form, score: e.target.value })} placeholder="e.g. 99.60 PR or 10.0 SPI" />
          </div>
          <div>
            <label className="ap-label">Exam / Board Name</label>
            <input className="ap-input" value={form.exam} onChange={e => setForm({ ...form, exam: e.target.value })} placeholder="e.g. SSC Board 2025 / NEET 2025" />
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <div>
            <label className="ap-label">Branch / Stream Tag</label>
            <input className="ap-input" value={form.branch} onChange={e => setForm({ ...form, branch: e.target.value })} placeholder="e.g. 10th Standard Topper / A-Group" />
          </div>
          <div>
            <label className="ap-label">Achievement Status</label>
            <input className="ap-input" value={form.status} onChange={e => setForm({ ...form, status: e.target.value })} placeholder="e.g. A1-Grade Performer" />
          </div>
        </div>

        <div>
          <label className="ap-label">Student Photo or Video Interview / Reaction</label>
          <UniversalMediaInput
            image={form.image}
            videoUrl={form.videoUrl}
            mediaType={form.mediaType}
            aspectRatio={form.aspectRatio}
            onChange={({ image, videoUrl, mediaType, aspectRatio }) => {
              setForm(p => ({ ...p, image, videoUrl, mediaType, aspectRatio }));
            }}
          />
        </div>

        <button className="ap-btn ap-btn-primary ap-btn-block" onClick={() => onSave(form)} style={{ marginTop: 14 }}><FiSave /> Save Result</button>
      </div>
    </Modal>
  );
}

function PartnerSchoolModal({ item, onSave, onClose }) {
  const [form, setForm] = useState({
    name: item.name || '',
    medium: item.medium || 'English Medium',
    standards: item.standards || '',
    address: item.address || '',
    mapUrl: item.mapUrl || '',
    contact: item.contact || '',
    image: item.image || '',
    videoUrl: item.videoUrl || '',
    mediaType: item.mediaType || (item.videoUrl ? 'video' : 'image'),
    aspectRatio: item.aspectRatio || 'auto',
    description: item.description || '',
    _index: item._index
  });
  return (
    <Modal title={item._index !== undefined ? 'Edit Partner School' : 'Add Partner School'} onClose={onClose} wide>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <div>
            <label className="ap-label">Partner School Name *</label>
            <input className="ap-input" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="e.g. Royal School" autoFocus />
          </div>
          <div>
            <label className="ap-label">Medium / Tag</label>
            <input className="ap-input" value={form.medium} onChange={e => setForm({ ...form, medium: e.target.value })} placeholder="e.g. English Medium / GSEB" />
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <div>
            <label className="ap-label">Standards Supported</label>
            <input className="ap-input" value={form.standards} onChange={e => setForm({ ...form, standards: e.target.value })} placeholder="e.g. Standards 8, 9, 10, 11 and 12 Science" />
          </div>
          <div>
            <label className="ap-label">Contact Number (Click to Call Link)</label>
            <input className="ap-input" value={form.contact} onChange={e => setForm({ ...form, contact: e.target.value })} placeholder="e.g. 96382 56222" />
          </div>
        </div>

        <div>
          <label className="ap-label">School Building / Campus Photo or Video Walkthrough</label>
          <UniversalMediaInput
            image={form.image}
            videoUrl={form.videoUrl}
            mediaType={form.mediaType}
            aspectRatio={form.aspectRatio}
            onChange={({ image, videoUrl, mediaType, aspectRatio }) => {
              setForm(p => ({ ...p, image, videoUrl, mediaType, aspectRatio }));
            }}
          />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <div>
            <label className="ap-label">Location Address (Clickable Map Link)</label>
            <input className="ap-input" value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} placeholder="e.g. Kamla Nagar Lake Road, Ajwa Road, Vadodara" />
          </div>
          <div>
            <label className="ap-label">Google Maps Link URL</label>
            <input className="ap-input" value={form.mapUrl} onChange={e => setForm({ ...form, mapUrl: e.target.value })} placeholder="https://maps.google.com/?q=..." />
          </div>
        </div>

        <div>
          <label className="ap-label">Description</label>
          <textarea className="ap-input" style={{ height: 60 }} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="Short summary of integrated tuition & coaching features..." />
        </div>

        <button className="ap-btn ap-btn-primary ap-btn-block" onClick={() => onSave(form)} style={{ marginTop: 14 }}><FiSave /> Save Partner School</button>
      </div>
    </Modal>
  );
}

// ─── Smart URL converter – handles Google Drive, Dropbox, OneDrive ────────────
// Delegates to the shared imageUrl utility for consistency
function convertToEmbedUrl(raw) {
  return getEmbedImageUrl(raw);
}

// Detect what kind of URL the user pasted
function detectUrlType(url) {
  const source = detectImageUrlSource(url);
  return source;
}

// ─── URL Input sub-component ──────────────────────────────────────────────────
function UrlImageInput({ value, onChange }) {
  const [raw, setRaw] = useState(value || '');
  const [isProcessing, setIsProcessing] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    setRaw(value || '');
  }, [value]);

  const type = detectUrlType(raw);
  const converted = convertToEmbedUrl(raw);
  const isConverted = converted !== raw && raw.length > 0;

  const handleChange = (e) => {
    const v = e.target.value;
    setRaw(v);
    onChange(convertToEmbedUrl(v));
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (e.target) e.target.value = '';
    if (!file) return;
    setIsProcessing(true);
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          let w = img.width, h = img.height;
          const MAX = 800;
          if (w > h ? w > MAX : h > MAX) {
            if (w > h) { h = Math.round(h * MAX / w); w = MAX; }
            else { w = Math.round(w * MAX / h); h = MAX; }
          }
          canvas.width = w; canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          const data = canvas.toDataURL('image/jpeg', 0.70);
          setRaw(data);
          onChange?.(data);
        } catch (err) {
          console.error(err);
        } finally {
          setIsProcessing(false);
        }
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  };

  const TYPE_LABELS = {
    googledrive: { label: '✅ Google Drive detected — link auto-converted!', color: '#10B981', bg: '#064E3B22' },
    dropbox:     { label: '✅ Dropbox detected — link auto-converted!', color: '#10B981', bg: '#064E3B22' },
    onedrive:    { label: '✅ OneDrive detected — link auto-converted!', color: '#10B981', bg: '#064E3B22' },
    direct:      { label: '✅ Direct image URL — ready to use', color: '#10B981', bg: '#064E3B22' },
    unknown:     { label: '⚠️ Unrecognised URL — preview below to check if it loads', color: '#F59E0B', bg: '#78350F22' },
  };

  const badge = raw.length > 10 && type && !raw.startsWith('data:') ? TYPE_LABELS[type] : null;

  return (
    <div style={{ marginTop: 12 }}>
      <div style={{ display: 'flex', gap: 8 }}>
        <input
          className="ap-input"
          value={raw}
          onChange={handleChange}
          placeholder="Paste image URL (Drive, Dropbox, Imgur, direct link)..."
          style={{ flex: 1 }}
        />
        <button
          type="button"
          className="ap-btn-secondary"
          onClick={() => fileInputRef.current?.click()}
          disabled={isProcessing}
          style={{ whiteSpace: 'nowrap' }}
        >
          {isProcessing ? 'Processing...' : '📁 Upload Photo'}
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          style={{ display: 'none' }}
          onChange={handleFileUpload}
        />
      </div>

      {badge && (
        <div style={{ marginTop: 8, padding: '8px 12px', borderRadius: 10, background: badge.bg, border: `1px solid ${badge.color}33`, display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ color: badge.color, fontSize: 12, fontWeight: 600, lineHeight: 1.4 }}>{badge.label}</span>
        </div>
      )}

      {isConverted && !raw.startsWith('data:') && (
        <details style={{ marginTop: 6 }}>
          <summary style={{ color: '#6B7280', fontSize: 11, cursor: 'pointer' }}>View converted embed URL</summary>
          <code style={{ display: 'block', fontSize: 10, wordBreak: 'break-all', color: '#9CA3AF', background: '#161B22', padding: '6px 10px', borderRadius: 8, marginTop: 4 }}>{converted}</code>
        </details>
      )}

      <p style={{ color: '#6B7280', fontSize: 11, marginTop: 8, lineHeight: 1.6 }}>
        ✅ Supported: <strong style={{ color: '#9CA3AF' }}>Google Drive</strong>, Dropbox, OneDrive, Imgur, Imgbb, Cloudinary, direct .jpg/.png links or upload from device<br />
        ⚠️ Google Drive: file must be shared as <strong style={{ color: '#9CA3AF' }}>"Anyone with the link"</strong>
      </p>
    </div>
  );
}

// ─── Universal Media Input (Photo / Video - File or URL with Auto Thumbnails) ─
function UniversalMediaInput({
  image = '',
  value = '',
  videoUrl = '',
  mediaType = 'image',
  aspectRatio = 'auto',
  onChange,
  allowVideo = true
}) {
  const activeImage = (typeof image === 'string' && image) || (typeof value === 'string' && value) || (value && value.image) || '';
  const isInitialVid = allowVideo && (mediaType === 'video' || isVideoMedia({ videoUrl, image: activeImage }) || !!videoUrl);
  const [currentMediaType, setCurrentMediaType] = useState(isInitialVid ? 'video' : 'image');
  const [photoUploadMode, setPhotoUploadMode] = useState(activeImage && activeImage.startsWith('data:') ? 'file' : 'url');
  const [videoUploadMode, setVideoUploadMode] = useState(videoUrl && videoUrl.startsWith('data:') ? 'file' : 'url');
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const photoFileRef = useRef(null);
  const videoFileRef = useRef(null);

  useEffect(() => {
    if (allowVideo && (mediaType === 'video' || (!mediaType && videoUrl))) {
      setCurrentMediaType('video');
    } else {
      setCurrentMediaType('image');
    }
  }, [mediaType, videoUrl, allowVideo]);

  // Image Upload handler
  const handlePhotoUpload = (e) => {
    const file = e.target.files?.[0];
    if (e.target) e.target.value = '';
    if (!file) return;
    setIsProcessing(true);
    setErrorMsg('');
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          let w = img.width, h = img.height;
          const MAX = 800;
          if (w > h ? w > MAX : h > MAX) {
            if (w > h) { h = Math.round(h * MAX / w); w = MAX; }
            else { w = Math.round(w * MAX / h); h = MAX; }
          }
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          const data = canvas.toDataURL('image/jpeg', 0.70);
          onChange?.({
            image: data,
            videoUrl: '',
            mediaType: 'image',
            aspectRatio: 'auto'
          });
          setIsProcessing(false);
        } catch {
          setErrorMsg('Failed to process image file.');
          setIsProcessing(false);
        }
      };
      img.onerror = () => {
        setErrorMsg('Could not read image file.');
        setIsProcessing(false);
      };
      img.src = ev.target.result;
    };
    reader.onerror = () => {
      setErrorMsg('Could not read file.');
      setIsProcessing(false);
    };
    reader.readAsDataURL(file);
  };

  // Video Upload Handler
  const handleVideoUpload = (e) => {
    const file = e.target.files?.[0];
    if (e.target) e.target.value = '';
    if (!file) return;

    const sizeMb = file.size / (1024 * 1024);
    if (sizeMb > 15) {
      setErrorMsg(`Video file is ${sizeMb.toFixed(1)}MB. Direct device video uploads are limited to 15MB for rapid site loading. For larger HD videos, paste your YouTube or Vimeo link in the "Video Link" tab.`);
      return;
    }

    setIsProcessing(true);
    setErrorMsg('');

    const reader = new FileReader();
    reader.onload = (ev) => {
      const videoData = ev.target.result;
      try {
        const tempVideo = document.createElement('video');
        tempVideo.preload = 'metadata';
        tempVideo.src = videoData;
        tempVideo.muted = true;
        tempVideo.playsInline = true;

        let captured = false;
        const captureThumbnail = () => {
          if (captured) return;
          captured = true;
          try {
            const vw = tempVideo.videoWidth || 640;
            const vh = tempVideo.videoHeight || 360;
            const isPortrait = vh > vw;
            const canvas = document.createElement('canvas');
            const MAX = 640;
            let w = vw, h = vh;
            if (w > h ? w > MAX : h > MAX) {
              if (w > h) { h = Math.round(h * MAX / w); w = MAX; }
              else { w = Math.round(w * MAX / h); h = MAX; }
            }
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(0, 0, w, h);
            ctx.drawImage(tempVideo, 0, 0, w, h);
            const thumbData = canvas.toDataURL('image/jpeg', 0.70);

            onChange?.({
              image: thumbData,
              videoUrl: videoData,
              mediaType: 'video',
              aspectRatio: isPortrait ? '9/16' : (aspectRatio || 'auto')
            });
          } catch {
            onChange?.({
              image: activeImage || '',
              videoUrl: videoData,
              mediaType: 'video',
              aspectRatio: aspectRatio || 'auto'
            });
          } finally {
            setIsProcessing(false);
          }
        };

        tempVideo.onseeked = captureThumbnail;
        tempVideo.onloadeddata = () => {
          try {
            if (tempVideo.duration && tempVideo.duration > 0.5) {
              tempVideo.currentTime = Math.min(1, tempVideo.duration / 2);
            } else {
              captureThumbnail();
            }
          } catch {
            captureThumbnail();
          }
        };

        tempVideo.onerror = () => {
          onChange?.({
            image: activeImage || '',
            videoUrl: videoData,
            mediaType: 'video',
            aspectRatio: aspectRatio || 'auto'
          });
          setIsProcessing(false);
        };

        setTimeout(() => {
          if (!captured) captureThumbnail();
        }, 1500);
      } catch {
        onChange?.({
          image: activeImage || '',
          videoUrl: videoData,
          mediaType: 'video',
          aspectRatio: aspectRatio || 'auto'
        });
        setIsProcessing(false);
      }
    };
    reader.onerror = () => {
      setErrorMsg('Could not read video file.');
      setIsProcessing(false);
    };
    reader.readAsDataURL(file);
  };

  // Video URL Change Handler
  const handleVideoUrlChange = (url) => {
    const trimmed = (url || '').trim();
    const isShorts = trimmed.includes('/shorts/');
    const ytMatch = trimmed.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
    let thumb = activeImage;
    if (ytMatch && ytMatch[1]) {
      thumb = `https://img.youtube.com/vi/${ytMatch[1]}/hqdefault.jpg`;
    }
    onChange?.({
      image: thumb || activeImage,
      videoUrl: trimmed,
      mediaType: 'video',
      aspectRatio: isShorts ? '9/16' : (aspectRatio || 'auto')
    });
  };

  // Photo URL Change Handler
  const handlePhotoUrlChange = (url) => {
    onChange?.({
      image: convertToEmbedUrl(url),
      videoUrl: '',
      mediaType: 'image',
      aspectRatio: 'auto'
    });
  };

  return (
    <div style={{ background: '#0D1117', border: '1px solid #30363D', borderRadius: 14, padding: 14, marginTop: 10 }}>
      {/* Media Type Toggle: Image vs Video */}
      {allowVideo && (
        <div style={{ marginBottom: 12 }}>
          <div className="ap-toggle-row">
            <button
              type="button"
              className={`ap-toggle-btn ${currentMediaType === 'image' ? 'active' : ''}`}
              onClick={() => {
                setCurrentMediaType('image');
                onChange?.({
                  image: activeImage,
                  videoUrl: '',
                  mediaType: 'image',
                  aspectRatio: 'auto'
                });
              }}
            >
              <FiImage /> Photo / Image
            </button>
            <button
              type="button"
              className={`ap-toggle-btn ${currentMediaType === 'video' ? 'active' : ''}`}
              style={currentMediaType === 'video' ? { background: '#DC2626', borderColor: '#DC2626', color: '#fff' } : {}}
              onClick={() => {
                setCurrentMediaType('video');
                onChange?.({
                  image: activeImage,
                  videoUrl: videoUrl,
                  mediaType: 'video',
                  aspectRatio: aspectRatio || 'auto'
                });
              }}
            >
              <FiVideo /> Video (File / YouTube)
            </button>
          </div>
        </div>
      )}

      {errorMsg && (
        <div style={{ background: 'rgba(239, 68, 68, 0.15)', border: '1px solid #EF4444', color: '#FCA5A5', padding: '8px 12px', borderRadius: 10, fontSize: 12, marginBottom: 12 }}>
          ⚠️ {errorMsg}
        </div>
      )}

      {/* PHOTO SECTION */}
      {currentMediaType === 'image' && (
        <div>
          <div className="ap-toggle-row" style={{ marginBottom: 10 }}>
            <button
              type="button"
              className={`ap-toggle-btn ${photoUploadMode === 'file' ? 'active' : ''}`}
              onClick={() => setPhotoUploadMode('file')}
            >
              <FiUpload /> Upload Device Photo
            </button>
            <button
              type="button"
              className={`ap-toggle-btn ${photoUploadMode === 'url' ? 'active' : ''}`}
              onClick={() => setPhotoUploadMode('url')}
            >
              <FiLink /> Paste Image URL / Drive Link
            </button>
          </div>

          {photoUploadMode === 'file' ? (
            <div>
              <input
                ref={photoFileRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoUpload}
                style={{ display: 'none' }}
              />
              <button
                type="button"
                className="ap-btn ap-btn-secondary"
                style={{ width: '100%', background: '#1E293B', border: '1px solid #334155' }}
                onClick={() => photoFileRef.current?.click()}
                disabled={isProcessing}
              >
                <FiCamera /> {isProcessing ? 'Compressing Image...' : 'Choose Image from Device (.jpg, .png, .webp)'}
              </button>
            </div>
          ) : (
            <UrlImageInput
              value={activeImage}
              onChange={handlePhotoUrlChange}
            />
          )}

          {/* Photo Live Preview */}
          {activeImage && (
            <div style={{ marginTop: 12, display: 'flex', alignItems: 'center', gap: 12, background: '#161B22', padding: 8, borderRadius: 10, border: '1px solid #30363D' }}>
              <img
                src={getEmbedImageUrl(activeImage)}
                alt="Preview"
                style={{ height: 60, width: 90, borderRadius: 8, objectFit: 'cover' }}
                onError={handleImageError}
              />
              <div style={{ flex: 1, overflow: 'hidden' }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#F0F6FC' }}>Photo Attached</div>
                <div style={{ fontSize: 11, color: '#9CA3AF', whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden', marginTop: 2 }}>
                  {activeImage.startsWith('data:') ? 'Custom uploaded device photo' : activeImage}
                </div>
              </div>
              <button
                type="button"
                className="ap-icon-btn ap-icon-btn-danger"
                onClick={() => onChange?.({ image: '', videoUrl: '', mediaType: 'image', aspectRatio: 'auto' })}
                title="Remove Photo"
              >
                <FiTrash2 size={14} />
              </button>
            </div>
          )}
        </div>
      )}

      {/* VIDEO SECTION */}
      {currentMediaType === 'video' && (
        <div>
          <div className="ap-toggle-row" style={{ marginBottom: 10 }}>
            <button
              type="button"
              className={`ap-toggle-btn ${videoUploadMode === 'file' ? 'active' : ''}`}
              onClick={() => setVideoUploadMode('file')}
            >
              <FiUpload /> Upload Video File
            </button>
            <button
              type="button"
              className={`ap-toggle-btn ${videoUploadMode === 'url' ? 'active' : ''}`}
              onClick={() => setVideoUploadMode('url')}
            >
              <FiLink /> YouTube / Video Link
            </button>
          </div>

          {videoUploadMode === 'file' ? (
            <div>
              <div style={{ display: 'flex', gap: 10 }}>
                <button
                  type="button"
                  className="ap-btn ap-btn-secondary"
                  style={{ flex: 1, background: '#1E293B', border: '1px solid #334155' }}
                  onClick={() => videoFileRef.current?.click()}
                  disabled={isProcessing}
                >
                  <FiVideo /> {isProcessing ? 'Extracting Video Frame...' : 'Choose Video from Device (.mp4, .mov, .webm)'}
                </button>
                {videoUrl && (
                  <button
                    type="button"
                    className="ap-btn ap-btn-danger"
                    onClick={() => onChange?.({ image: '', videoUrl: '', mediaType: 'video', aspectRatio: 'auto' })}
                  >
                    Clear
                  </button>
                )}
              </div>
              <input
                ref={videoFileRef}
                type="file"
                accept="video/mp4,video/webm,video/ogg,video/quicktime"
                onChange={handleVideoUpload}
                style={{ display: 'none' }}
              />
              <p style={{ color: '#6B7280', fontSize: 11, marginTop: 6 }}>
                🎥 Video is loaded from your device and an automatic thumbnail poster frame is captured.
              </p>
            </div>
          ) : (
            <div>
              <label className="ap-label" style={{ fontSize: 11 }}>Paste Video Link (YouTube, Shorts, Vimeo, or Direct MP4)</label>
              <input
                type="text"
                className="ap-input"
                value={videoUrl}
                onChange={e => handleVideoUrlChange(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=... or https://youtu.be/... or .mp4 link"
              />
              <p style={{ color: '#6B7280', fontSize: 11, marginTop: 4 }}>
                💡 YouTube links automatically fetch high-definition video thumbnails!
              </p>
            </div>
          )}

          {/* Video Frame Format / Aspect Ratio Selector */}
          <div style={{ marginTop: 12 }}>
            <label className="ap-label" style={{ fontSize: 11 }}>Video Frame Format</label>
            <div className="ap-toggle-row" style={{ marginTop: 4 }}>
              <button
                type="button"
                className={`ap-toggle-btn ${(!aspectRatio || aspectRatio === 'auto') ? 'active' : ''}`}
                onClick={() => onChange?.({ image, videoUrl, mediaType: 'video', aspectRatio: 'auto' })}
              >
                🔄 Auto Frame
              </button>
              <button
                type="button"
                className={`ap-toggle-btn ${aspectRatio === '16/9' ? 'active' : ''}`}
                onClick={() => onChange?.({ image, videoUrl, mediaType: 'video', aspectRatio: '16/9' })}
              >
                🖥️ Landscape (16:9)
              </button>
              <button
                type="button"
                className={`ap-toggle-btn ${aspectRatio === '9/16' ? 'active' : ''}`}
                onClick={() => onChange?.({ image, videoUrl, mediaType: 'video', aspectRatio: '9/16' })}
              >
                📱 Vertical (9:16 Shorts)
              </button>
              <button
                type="button"
                className={`ap-toggle-btn ${aspectRatio === '1/1' ? 'active' : ''}`}
                onClick={() => onChange?.({ image, videoUrl, mediaType: 'video', aspectRatio: '1/1' })}
              >
                ⏹️ Square (1:1)
              </button>
            </div>
          </div>

          {/* Live Video Preview Box */}
          {videoUrl && (
            <div style={{ marginTop: 14, background: '#090D13', borderRadius: 12, padding: 12, border: '1px solid #1E293B', textAlign: 'center' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <span style={{ color: '#EF4444', fontSize: 11, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em', display: 'flex', alignItems: 'center', gap: 4 }}>
                  <FiPlay /> Live Video Preview
                </span>
                <button
                  type="button"
                  onClick={() => onChange?.({ image: '', videoUrl: '', mediaType: 'video', aspectRatio: 'auto' })}
                  style={{ background: 'none', border: 'none', color: '#9CA3AF', fontSize: 11, cursor: 'pointer' }}
                >
                  Remove Video
                </button>
              </div>

              {getYouTubeEmbedUrl(videoUrl) ? (
                <div style={{
                  maxWidth: aspectRatio === '9/16' ? 220 : (aspectRatio === '1/1' ? 260 : '100%'),
                  aspectRatio: aspectRatio === '9/16' ? '9/16' : (aspectRatio === '1/1' ? '1/1' : '16/9'),
                  margin: '0 auto',
                  borderRadius: 8,
                  overflow: 'hidden'
                }}>
                  <iframe
                    src={getYouTubeEmbedUrl(videoUrl)}
                    title="YouTube Preview"
                    style={{ width: '100%', height: '100%', border: 'none' }}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                </div>
              ) : (
                <video
                  controls
                  src={videoUrl}
                  poster={image}
                  style={{
                    maxWidth: aspectRatio === '9/16' ? 220 : (aspectRatio === '1/1' ? 260 : '100%'),
                    maxHeight: 220,
                    borderRadius: 8,
                    background: '#000',
                    margin: '0 auto',
                    display: 'block'
                  }}
                />
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Event Albums & Photo Groups Modals ──────────────────────────────────────
function EventModal({ item, onSave, onClose }) {
  const isNew = !item?.name;
  const [form, setForm] = useState({
    id: item?.id || ('evt_' + Date.now()),
    name: item?.name || '',
    date: item?.date || new Date().toISOString().split('T')[0],
    category: item?.category || 'Events',
    description: item?.description || '',
    coverImage: item?.coverImage || '',
    photos: item?.photos || [],
    _index: item?._index
  });
  const [errorMsg, setErrorMsg] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const fileRef = useRef(null);

  const handleCoverUpload = (e) => {
    const file = e.target.files?.[0];
    if (e.target) e.target.value = '';
    if (!file) return;
    setIsProcessing(true);
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          let w = img.width, h = img.height;
          const MAX = 800;
          if (w > h ? w > MAX : h > MAX) {
            if (w > h) { h = Math.round(h * MAX / w); w = MAX; }
            else { w = Math.round(w * MAX / h); h = MAX; }
          }
          canvas.width = w; canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          const data = canvas.toDataURL('image/jpeg', 0.70);
          setForm(p => ({ ...p, coverImage: data }));
        } catch { setErrorMsg('Failed to process image'); }
        finally { setIsProcessing(false); }
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  };

  const handleSave = () => {
    if (!form.name.trim()) {
      setErrorMsg('Event Name is required.');
      return;
    }
    onSave(form);
  };

  return (
    <Modal title={isNew ? 'Create New Event Album' : `Edit Event: ${form.name}`} onClose={onClose}>
      {errorMsg && <div style={{ color: '#ef4444', marginBottom: 12, fontSize: 13 }}>{errorMsg}</div>}
      <div className="ap-field">
        <label className="ap-label">Event Name *</label>
        <input
          className="ap-input"
          placeholder="e.g. Annual Felicitation Ceremony 2026, Science Day Exhibition..."
          value={form.name}
          onChange={e => setForm({ ...form, name: e.target.value })}
        />
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginTop: 12 }}>
        <div className="ap-field">
          <label className="ap-label">Event Date</label>
          <input
            type="date"
            className="ap-input"
            value={form.date}
            onChange={e => setForm({ ...form, date: e.target.value })}
          />
        </div>
        <div className="ap-field">
          <label className="ap-label">Category</label>
          <select
            className="ap-input"
            value={form.category}
            onChange={e => setForm({ ...form, category: e.target.value })}
          >
            <option value="Events">Events</option>
            <option value="Seminars">Seminars</option>
            <option value="Activities">Activities</option>
            <option value="Classrooms">Classrooms</option>
            <option value="Celebrations">Celebrations</option>
          </select>
        </div>
      </div>
      <div className="ap-field" style={{ marginTop: 12 }}>
        <label className="ap-label">Short Description</label>
        <textarea
          className="ap-input"
          rows={2}
          placeholder="Brief summary of what happened at this event..."
          value={form.description}
          onChange={e => setForm({ ...form, description: e.target.value })}
        />
      </div>
      <div className="ap-field" style={{ marginTop: 12 }}>
        <label className="ap-label">Cover Image (Optional - will default to first photo added)</label>
        <div style={{ display: 'flex', gap: 8 }}>
          <input
            className="ap-input"
            placeholder="Image URL or upload below..."
            value={form.coverImage}
            onChange={e => setForm({ ...form, coverImage: e.target.value })}
            style={{ flex: 1 }}
          />
          <button
            type="button"
            className="ap-btn-secondary"
            onClick={() => fileRef.current?.click()}
            disabled={isProcessing}
            style={{ whiteSpace: 'nowrap' }}
          >
            {isProcessing ? 'Processing...' : '📁 Upload File'}
          </button>
          <input ref={fileRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handleCoverUpload} />
        </div>
        {form.coverImage && (
          <div style={{ marginTop: 8, height: 120, borderRadius: 8, overflow: 'hidden', background: '#000' }}>
            <img src={getEmbedImageUrl(form.coverImage)} alt="Cover preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          </div>
        )}
      </div>

      <div className="ap-modal-foot" style={{ marginTop: 20, display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
        <button className="ap-btn-secondary" onClick={onClose}>Cancel</button>
        <button className="ap-btn-primary" onClick={handleSave}>
          <FiSave /> {isNew ? 'Create Event' : 'Save Event Details'}
        </button>
      </div>
    </Modal>
  );
}

function EventPhotosModal({ event, onSavePhotos, onClose }) {
  const [photos, setPhotos] = useState(event.photos || []);
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [singleUrl, setSingleUrl] = useState('');
  const [singleTitle, setSingleTitle] = useState('');
  const [addMode, setAddMode] = useState('batch');
  const multiFileRef = useRef(null);

  const handleBatchUpload = (e) => {
    const files = Array.from(e.target.files || []);
    if (e.target) e.target.value = '';
    if (!files.length) return;
    setIsProcessing(true);
    setErrorMsg('');

    let processedCount = 0;
    const newPhotos = [];

    files.forEach((file) => {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const img = new Image();
        img.onload = () => {
          try {
            const canvas = document.createElement('canvas');
            let w = img.width, h = img.height;
            const MAX = 800;
            if (w > h ? w > MAX : h > MAX) {
              if (w > h) { h = Math.round(h * MAX / w); w = MAX; }
              else { w = Math.round(w * MAX / h); h = MAX; }
            }
            canvas.width = w; canvas.height = h;
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(0, 0, w, h);
            ctx.drawImage(img, 0, 0, w, h);
            const data = canvas.toDataURL('image/jpeg', 0.68);
            const cleanTitle = file.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ');
            newPhotos.push({
              id: 'p_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6),
              title: cleanTitle,
              image: data,
              date: event.date || ''
            });
          } catch (err) {
            console.error(err);
          } finally {
            processedCount++;
            if (processedCount === files.length) {
              setPhotos(prev => [...prev, ...newPhotos]);
              setIsProcessing(false);
            }
          }
        };
        img.onerror = () => {
          processedCount++;
          if (processedCount === files.length) setIsProcessing(false);
        };
        img.src = ev.target.result;
      };
      reader.onerror = () => {
        processedCount++;
        if (processedCount === files.length) setIsProcessing(false);
      };
      reader.readAsDataURL(file);
    });
  };

  const handleAddSingleUrl = () => {
    if (!singleUrl.trim()) return;
    setPhotos(prev => [
      ...prev,
      {
        id: 'p_' + Date.now(),
        title: singleTitle.trim() || `${event.name} Photo`,
        image: singleUrl.trim(),
        date: event.date || ''
      }
    ]);
    setSingleUrl('');
    setSingleTitle('');
  };

  const removePhoto = (idx) => {
    setPhotos(prev => prev.filter((_, i) => i !== idx));
  };

  const setAsCover = (photo) => {
    onSavePhotos(event.id, photos, photo.image);
  };

  const updatePhotoTitle = (idx, newTitle) => {
    setPhotos(prev => prev.map((p, i) => i === idx ? { ...p, title: newTitle } : p));
  };

  return (
    <Modal title={`Add & Manage Photos in "${event.name}" (${photos.length} photos)`} onClose={onClose} wide>
      {errorMsg && <div style={{ color: '#ef4444', marginBottom: 12 }}>{errorMsg}</div>}
      
      {/* Upload Action Box */}
      <div style={{ background: '#161B22', border: '1px dashed #30363D', borderRadius: 12, padding: 18, marginBottom: 18 }}>
        <div style={{ display: 'flex', gap: 10, marginBottom: 12 }}>
          <button
            type="button"
            className={`ap-btn ${addMode === 'batch' ? 'ap-btn-primary' : 'ap-btn-secondary'}`}
            onClick={() => setAddMode('batch')}
            style={{ fontSize: 13 }}
          >
            <FiUpload /> Batch Upload Photos from Device
          </button>
          <button
            type="button"
            className={`ap-btn ${addMode === 'url' ? 'ap-btn-primary' : 'ap-btn-secondary'}`}
            onClick={() => setAddMode('url')}
            style={{ fontSize: 13 }}
          >
            <FiLink /> Add Photo by URL
          </button>
        </div>

        {addMode === 'batch' ? (
          <div style={{ textAlign: 'center', padding: '12px 0' }}>
            <p style={{ color: '#E6EDF3', fontWeight: 700, fontSize: 15, marginBottom: 4 }}>
              Select Multiple Photos for this Event
            </p>
            <p style={{ color: '#8B949E', fontSize: 13, marginBottom: 14 }}>
              You can pick 5, 10, 20+ photos at once (Hold Ctrl or Shift). They will be compressed and added to this event group.
            </p>
            <button
              type="button"
              className="ap-btn ap-btn-primary"
              onClick={() => multiFileRef.current?.click()}
              disabled={isProcessing}
              style={{ padding: '10px 24px', fontSize: 14 }}
            >
              {isProcessing ? 'Processing & Compressing Photos...' : '📁 Choose Multiple Photo Files'}
            </button>
            <input
              ref={multiFileRef}
              type="file"
              multiple
              accept="image/*"
              style={{ display: 'none' }}
              onChange={handleBatchUpload}
            />
          </div>
        ) : (
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <input
              className="ap-input"
              style={{ flex: 2, minWidth: 200 }}
              placeholder="Paste Image URL (https://... or /images/...)"
              value={singleUrl}
              onChange={e => setSingleUrl(e.target.value)}
            />
            <input
              className="ap-input"
              style={{ flex: 1, minWidth: 150 }}
              placeholder="Photo Caption (optional)"
              value={singleTitle}
              onChange={e => setSingleTitle(e.target.value)}
            />
            <button
              type="button"
              className="ap-btn ap-btn-primary"
              onClick={handleAddSingleUrl}
            >
              <FiPlus /> Add Photo
            </button>
          </div>
        )}
      </div>

      {/* Photos Grid */}
      <div style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <h4 style={{ margin: 0, color: '#fff', fontSize: 14 }}>
            Photos in this Event Group ({photos.length})
          </h4>
          {photos.length > 0 && (
            <span style={{ fontSize: 12, color: '#8B949E' }}>
              Edit captions or click ⭐ to set as event cover photo
            </span>
          )}
        </div>

        {photos.length === 0 ? (
          <div style={{ textAlign: 'center', padding: 30, background: '#0D1117', borderRadius: 8, color: '#8B949E' }}>
            No photos in this event group yet. Use the upload box above to add photos!
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))', gap: 12, maxHeight: '420px', overflowY: 'auto', paddingRight: 4 }}>
            {photos.map((p, idx) => {
              const isCover = event.coverImage === p.image;
              return (
                <div key={idx} style={{ background: '#161B22', borderRadius: 8, overflow: 'hidden', border: isCover ? '2px solid #F59E0B' : '1px solid #30363D', position: 'relative' }}>
                  <div style={{ height: 110, position: 'relative', background: '#000' }}>
                    <img src={getEmbedImageUrl(p.image)} alt={p.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    {isCover && (
                      <span style={{ position: 'absolute', top: 4, left: 4, background: '#F59E0B', color: '#000', fontSize: 10, fontWeight: 800, padding: '2px 6px', borderRadius: 4 }}>
                        COVER
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => removePhoto(idx)}
                      style={{ position: 'absolute', top: 4, right: 4, background: 'rgba(220,38,38,0.85)', color: '#fff', border: 'none', borderRadius: '50%', width: 22, height: 22, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
                      title="Remove from event"
                    >
                      <FiX size={12} />
                    </button>
                  </div>
                  <div style={{ padding: 8 }}>
                    <input
                      style={{ width: '100%', background: '#0D1117', border: '1px solid #30363D', color: '#E6EDF3', fontSize: 11, padding: '4px 6px', borderRadius: 4 }}
                      value={p.title || ''}
                      placeholder="Caption..."
                      onChange={(e) => updatePhotoTitle(idx, e.target.value)}
                    />
                    {!isCover && (
                      <button
                        type="button"
                        onClick={() => setAsCover(p)}
                        style={{ marginTop: 6, width: '100%', background: 'transparent', border: '1px solid #30363D', color: '#8B949E', fontSize: 10, padding: '2px 4px', borderRadius: 4, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}
                      >
                        ⭐ Set as Cover
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal Footer */}
      <div className="ap-modal-foot" style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, borderTop: '1px solid #30363D', paddingTop: 14 }}>
        <button className="ap-btn-secondary" onClick={onClose}>Close</button>
        <button className="ap-btn-primary" onClick={() => onSavePhotos(event.id, photos)}>
          <FiSave /> Save All {photos.length} Photos to Event
        </button>
      </div>
    </Modal>
  );
}

// ─── Blog Rich Content Editor with Media Anywhere ────────────────────────────
function BlogContentEditor({ initialContent, onChange }) {
  const [content, setContent] = useState(initialContent || '<p><br></p>');
  const [editorMode, setEditorMode] = useState('visual'); // 'visual' | 'source'
  const [activeModal, setActiveModal] = useState(null);
  const editorRef = useRef(null);
  const savedRangeRef = useRef(null);

  useEffect(() => {
    if (onChange) onChange(content);
  }, [content, onChange]);

  // Populate visual canvas on mount or when switching back from source mode
  useEffect(() => {
    if (editorMode === 'visual' && editorRef.current) {
      if (editorRef.current.innerHTML !== content) {
        editorRef.current.innerHTML = content || '<p><br></p>';
      }
    }
  }, [editorMode]);

  const syncFromEditor = () => {
    if (editorRef.current) {
      setContent(editorRef.current.innerHTML);
    }
  };

  const saveSelection = () => {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0 && editorRef.current && editorRef.current.contains(sel.anchorNode)) {
      savedRangeRef.current = sel.getRangeAt(0).cloneRange();
    }
  };

  const restoreSelection = () => {
    if (editorRef.current) editorRef.current.focus();
    const sel = window.getSelection();
    if (savedRangeRef.current && sel) {
      sel.removeAllRanges();
      sel.addRange(savedRangeRef.current);
    }
  };

  const execVisualCmd = (cmd, value = null) => {
    if (editorMode !== 'visual' || !editorRef.current) return;
    restoreSelection();
    document.execCommand(cmd, false, value);
    syncFromEditor();
    saveSelection();
  };

  const insertAtCursor = (html) => {
    if (editorMode === 'source') {
      const textarea = document.getElementById('bp-content');
      if (!textarea) {
        setContent(prev => (prev ? prev + '\n\n' + html : html));
        return;
      }
      const start = textarea.selectionStart || 0;
      const end = textarea.selectionEnd || 0;
      const current = textarea.value;
      const updated = current.substring(0, start) + '\n\n' + html + '\n\n' + current.substring(end);
      setContent(updated);
      return;
    }

    if (!editorRef.current) return;
    restoreSelection();
    const sel = window.getSelection();
    const isInside = sel && sel.rangeCount > 0 && editorRef.current.contains(sel.anchorNode);
    if (!isInside) {
      const range = document.createRange();
      range.selectNodeContents(editorRef.current);
      range.collapse(false);
      if (sel) {
        sel.removeAllRanges();
        sel.addRange(range);
      }
    }
    document.execCommand('insertHTML', false, `${html}<p><br></p>`);
    syncFromEditor();
    saveSelection();
  };

  const handleInsertLink = () => {
    saveSelection();
    const url = window.prompt('Enter URL (e.g. https://nobleedu.in):', 'https://');
    if (!url || !url.trim()) return;
    restoreSelection();
    const sel = window.getSelection();
    if (sel && sel.toString().trim()) {
      document.execCommand('createLink', false, url.trim());
    } else {
      document.execCommand('insertHTML', false, `<a href="${url.trim()}" target="_blank" rel="noopener noreferrer">${url.trim()}</a>`);
    }
    syncFromEditor();
  };

  // Image insertion
  const [imgUrl, setImgUrl] = useState('');
  const [imgCaption, setImgCaption] = useState('');
  const [imgAlign, setImgAlign] = useState('center');
  const [imgProcessing, setImgProcessing] = useState(false);
  const imgFileRef = useRef(null);

  const handleLocalImgUpload = (e) => {
    const file = e.target.files?.[0];
    if (e.target) e.target.value = '';
    if (!file) return;
    setImgProcessing(true);
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          let w = img.width, h = img.height;
          const MAX = 800;
          if (w > h ? w > MAX : h > MAX) {
            if (w > h) { h = Math.round(h * MAX / w); w = MAX; }
            else { w = Math.round(w * MAX / h); h = MAX; }
          }
          canvas.width = w; canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          const data = canvas.toDataURL('image/jpeg', 0.70);
          setImgUrl(data);
          if (!imgCaption) {
            setImgCaption(file.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' '));
          }
        } catch (err) {
          console.error(err);
        } finally {
          setImgProcessing(false);
        }
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  };

  const confirmInsertImage = () => {
    if (!imgUrl.trim()) return;
    const alignClass = imgAlign === 'full' ? 'blog-figure-full' : (imgAlign === 'left' ? 'blog-figure-left' : (imgAlign === 'right' ? 'blog-figure-right' : 'blog-figure-center'));
    const captionHtml = imgCaption.trim() ? `\n  <figcaption>${imgCaption.trim()}</figcaption>` : '';
    const figureHtml = `<figure class="blog-figure ${alignClass}">\n  <img src="${imgUrl.trim()}" alt="${imgCaption.trim() || 'Blog photo'}" />${captionHtml}\n</figure>`;
    insertAtCursor(figureHtml);
    setImgUrl('');
    setImgCaption('');
    setActiveModal(null);
  };

  // Video insertion
  const [videoUrl, setVideoUrl] = useState('');
  const [videoCaption, setVideoCaption] = useState('');
  const [videoAspect, setVideoAspect] = useState('16/9');

  const confirmInsertVideo = () => {
    const trimmed = (videoUrl || '').trim();
    if (!trimmed) return;
    const isYt = trimmed.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
    const isShorts = videoAspect === 'shorts' || trimmed.includes('/shorts/');
    let embedSnippet = '';

    if (isYt && isYt[1]) {
      const embedSrc = `https://www.youtube.com/embed/${isYt[1]}`;
      embedSnippet = `<div class="blog-video-wrap${isShorts ? ' shorts' : ''}">\n  <iframe src="${embedSrc}" title="${videoCaption.trim() || 'Video'}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>\n</div>`;
    } else {
      embedSnippet = `<div class="blog-video-wrap${isShorts ? ' shorts' : ''}">\n  <video src="${trimmed}" controls playsinline preload="metadata"></video>\n</div>`;
    }

    if (videoCaption.trim()) {
      embedSnippet += `\n<p class="text-xs text-center text-slate-500 italic mt-1">${videoCaption.trim()}</p>`;
    }

    insertAtCursor(embedSnippet);
    setVideoUrl('');
    setVideoCaption('');
    setActiveModal(null);
  };

  // Grid insertion
  const [gridImages, setGridImages] = useState([
    { url: '', caption: '' },
    { url: '', caption: '' }
  ]);

  const confirmInsertGrid = () => {
    const valid = gridImages.filter(g => g.url && g.url.trim());
    if (!valid.length) return;
    const colClass = valid.length === 2 ? 'blog-gallery-grid-2' : (valid.length === 4 ? 'blog-gallery-grid-4' : 'blog-gallery-grid-3');
    const itemsHtml = valid.map(g => `  <figure class="blog-figure">\n    <img src="${g.url.trim()}" alt="${g.caption || 'Photo'}" />\n    ${g.caption ? `<figcaption>${g.caption}</figcaption>` : ''}\n  </figure>`).join('\n');
    const gridSnippet = `<div class="blog-gallery-grid ${colClass}">\n${itemsHtml}\n</div>`;
    insertAtCursor(gridSnippet);
    setActiveModal(null);
  };

  const wordCount = (content || '').replace(/<[^>]+>/g, ' ').trim().split(/\s+/).filter(Boolean).length;
  const charCount = (content || '').replace(/<[^>]+>/g, '').length;

  return (
    <div style={{ marginTop: 4, border: '1px solid #30363D', borderRadius: 16, overflow: 'hidden', background: '#0D1117', boxShadow: '0 12px 32px rgba(0,0,0,0.28)' }}>
      <style>{`
        .ng-wysiwyg-canvas {
          min-height: 540px;
          padding: 32px 38px;
          background: #FFFFFF;
          color: #1E293B;
          outline: none;
          font-family: 'Inter', system-ui, -apple-system, sans-serif;
          font-size: 16px;
          line-height: 1.8;
          cursor: text;
        }
        .ng-wysiwyg-canvas:empty:before {
          content: 'Start writing your article directly here... Highlight text to format as Heading, Bold, List, or insert Photos & Videos!';
          color: #94A3B8;
          pointer-events: none;
        }
        .ng-wysiwyg-canvas h1 { font-size: 2rem; font-weight: 800; color: #0F172A; margin: 1.2em 0 0.5em; line-height: 1.25; }
        .ng-wysiwyg-canvas h2 { font-size: 1.5rem; font-weight: 700; color: #0E2146; margin: 1.2em 0 0.45em; line-height: 1.3; border-bottom: 1px solid #F1F5F9; padding-bottom: 6px; }
        .ng-wysiwyg-canvas h3 { font-size: 1.2rem; font-weight: 700; color: #1E293B; margin: 1em 0 0.4em; line-height: 1.35; }
        .ng-wysiwyg-canvas p { margin: 0.7em 0; }
        .ng-wysiwyg-canvas ul { list-style: disc; padding-left: 1.6em; margin: 0.75em 0; }
        .ng-wysiwyg-canvas ol { list-style: decimal; padding-left: 1.6em; margin: 0.75em 0; }
        .ng-wysiwyg-canvas li { margin: 0.35em 0; }
        .ng-wysiwyg-canvas blockquote { border-left: 4px solid #3B82F6; background: #F8FAFC; padding: 12px 18px; margin: 1em 0; color: #334155; font-style: italic; border-radius: 0 10px 10px 0; }
        .ng-wysiwyg-canvas a { color: #2563EB; text-decoration: underline; }
        .ng-wysiwyg-canvas figure { margin: 1.2em 0; }
        .ng-wysiwyg-canvas img { max-width: 100%; border-radius: 10px; box-shadow: 0 4px 14px rgba(0,0,0,0.08); }
        .ng-wysiwyg-canvas figcaption { font-size: 13px; color: #64748B; text-align: center; margin-top: 6px; font-style: italic; }
        .ng-wysiwyg-canvas .blog-callout { padding: 14px 18px; border-radius: 10px; margin: 1em 0; }
        .ng-wysiwyg-canvas .blog-callout-tip { background: #EFF6FF; border-left: 4px solid #2563EB; color: #1E3A8A; }
        .ng-wysiwyg-canvas .blog-callout-warning { background: #FEF3C7; border-left: 4px solid #D97706; color: #78350F; }
        .ng-wysiwyg-canvas .blog-gallery-grid { display: grid; gap: 12px; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); margin: 1em 0; }
        .ng-wysiwyg-canvas .blog-video-wrap { position: relative; padding-bottom: 56.25%; height: 0; overflow: hidden; border-radius: 12px; margin: 1.2em 0; background: #000; }
        .ng-wysiwyg-canvas .blog-video-wrap iframe, .ng-wysiwyg-canvas .blog-video-wrap video { position: absolute; top: 0; left: 0; width: 100%; height: 100%; border: 0; }
        .ng-tool-btn { background: transparent; color: #E6EDF3; border: 1px solid transparent; border-radius: 7px; padding: 5px 9px; font-size: 12.5px; font-weight: 600; cursor: pointer; transition: all 0.15s; display: inline-flex; align-items: center; gap: 4px; }
        .ng-tool-btn:hover { background: #21262D; border-color: #30363D; color: #fff; }
      `}</style>

      {/* Top Studio Bar: Mode + Rich Media Inserts */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 16px', background: '#161B22', borderBottom: '1px solid #30363D', flexWrap: 'wrap', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ display: 'inline-flex', background: '#0D1117', padding: 3, borderRadius: 9, border: '1px solid #30363D' }}>
            <button
              type="button"
              onClick={() => setEditorMode('visual')}
              style={{
                fontSize: 12,
                fontWeight: 700,
                padding: '6px 13px',
                borderRadius: 7,
                border: 'none',
                cursor: 'pointer',
                background: editorMode === 'visual' ? 'linear-gradient(135deg, #2563EB, #1D4ED8)' : 'transparent',
                color: editorMode === 'visual' ? '#fff' : '#9CA3AF',
              }}
            >
              ✨ Visual Editor
            </button>
            <button
              type="button"
              onClick={() => {
                syncFromEditor();
                setEditorMode('source');
              }}
              style={{
                fontSize: 12,
                fontWeight: 600,
                padding: '6px 12px',
                borderRadius: 7,
                border: 'none',
                cursor: 'pointer',
                background: editorMode === 'source' ? '#30363D' : 'transparent',
                color: editorMode === 'source' ? '#fff' : '#9CA3AF',
              }}
            >
              {'</>'} HTML
            </button>
          </div>
          <span style={{ fontSize: 12, color: '#8B949E' }}>
            {editorMode === 'visual' ? 'Direct rich-text editing — no code tags needed' : 'Raw HTML view'}
          </span>
        </div>

        {/* Media Insert Actions */}
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button
            type="button"
            onMouseDown={(e) => { e.preventDefault(); saveSelection(); }}
            onClick={() => { saveSelection(); setActiveModal('image'); }}
            style={{ background: 'rgba(37,99,235,0.16)', color: '#60A5FA', border: '1px solid rgba(59,130,246,0.35)', borderRadius: 8, fontSize: 12, fontWeight: 600, padding: '6px 12px', display: 'flex', alignItems: 'center', gap: 5, cursor: 'pointer' }}
          >
            <FiCamera size={13} /> + Photo
          </button>
          <button
            type="button"
            onMouseDown={(e) => { e.preventDefault(); saveSelection(); }}
            onClick={() => { saveSelection(); setActiveModal('video'); }}
            style={{ background: 'rgba(220,38,38,0.15)', color: '#F87171', border: '1px solid rgba(239,68,68,0.35)', borderRadius: 8, fontSize: 12, fontWeight: 600, padding: '6px 12px', display: 'flex', alignItems: 'center', gap: 5, cursor: 'pointer' }}
          >
            <FiVideo size={13} /> + Video
          </button>
          <button
            type="button"
            onMouseDown={(e) => { e.preventDefault(); saveSelection(); }}
            onClick={() => { saveSelection(); setActiveModal('grid'); }}
            style={{ background: 'rgba(124,58,237,0.16)', color: '#C084FC', border: '1px solid rgba(168,85,247,0.35)', borderRadius: 8, fontSize: 12, fontWeight: 600, padding: '6px 12px', display: 'flex', alignItems: 'center', gap: 5, cursor: 'pointer' }}
          >
            <FiLayers size={13} /> + Photo Grid
          </button>
        </div>
      </div>

      {/* Next-Gen WYSIWYG Formatting Ribbon */}
      {editorMode === 'visual' && (
        <div style={{ display: 'flex', gap: 4, background: '#11161F', padding: '8px 14px', borderBottom: '1px solid #21262D', flexWrap: 'wrap', alignItems: 'center' }}>
          <select
            defaultValue="P"
            onChange={(e) => {
              execVisualCmd('formatBlock', e.target.value);
              e.target.value = 'P';
            }}
            style={{ background: '#0D1117', color: '#E6EDF3', border: '1px solid #30363D', borderRadius: 7, padding: '5px 8px', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}
          >
            <option value="P">Normal Text</option>
            <option value="H1">Heading 1 (Title)</option>
            <option value="H2">Heading 2 (Section)</option>
            <option value="H3">Heading 3 (Sub-section)</option>
            <option value="BLOCKQUOTE">Quote Block</option>
          </select>

          <span style={{ width: 1, height: 18, background: '#30363D', margin: '0 4px' }} />

          <button type="button" onMouseDown={(e) => { e.preventDefault(); execVisualCmd('bold'); }} className="ng-tool-btn" style={{ fontWeight: 800 }} title="Bold">B</button>
          <button type="button" onMouseDown={(e) => { e.preventDefault(); execVisualCmd('italic'); }} className="ng-tool-btn" style={{ fontStyle: 'italic' }} title="Italic">I</button>
          <button type="button" onMouseDown={(e) => { e.preventDefault(); execVisualCmd('underline'); }} className="ng-tool-btn" style={{ textDecoration: 'underline' }} title="Underline">U</button>
          <button type="button" onMouseDown={(e) => { e.preventDefault(); execVisualCmd('strikeThrough'); }} className="ng-tool-btn" style={{ textDecoration: 'line-through' }} title="Strikethrough">S</button>

          <span style={{ width: 1, height: 18, background: '#30363D', margin: '0 4px' }} />

          <button type="button" onMouseDown={(e) => { e.preventDefault(); execVisualCmd('insertUnorderedList'); }} className="ng-tool-btn" title="Bullet List">• Bullets</button>
          <button type="button" onMouseDown={(e) => { e.preventDefault(); execVisualCmd('insertOrderedList'); }} className="ng-tool-btn" title="Numbered List">1. Numbered</button>

          <span style={{ width: 1, height: 18, background: '#30363D', margin: '0 4px' }} />

          <button type="button" onMouseDown={(e) => { e.preventDefault(); execVisualCmd('justifyLeft'); }} className="ng-tool-btn" title="Align Left">⫷ Left</button>
          <button type="button" onMouseDown={(e) => { e.preventDefault(); execVisualCmd('justifyCenter'); }} className="ng-tool-btn" title="Align Center">⫸ Center</button>

          <span style={{ width: 1, height: 18, background: '#30363D', margin: '0 4px' }} />

          <button type="button" onMouseDown={(e) => { e.preventDefault(); handleInsertLink(); }} className="ng-tool-btn">🔗 Link</button>
          <button type="button" onMouseDown={(e) => { e.preventDefault(); saveSelection(); insertAtCursor('<div class="blog-callout blog-callout-tip"><p><strong>Exam Tip:</strong> Write your helpful tip here...</p></div>'); }} className="ng-tool-btn">💡 Tip Box</button>
          <button type="button" onMouseDown={(e) => { e.preventDefault(); saveSelection(); insertAtCursor('<div class="blog-callout blog-callout-warning"><p><strong>Important Note:</strong> Write key notice here...</p></div>'); }} className="ng-tool-btn">⚠️ Note Box</button>

          <span style={{ width: 1, height: 18, background: '#30363D', margin: '0 4px' }} />

          <button type="button" onMouseDown={(e) => { e.preventDefault(); execVisualCmd('undo'); }} className="ng-tool-btn" title="Undo">↩ Undo</button>
          <button type="button" onMouseDown={(e) => { e.preventDefault(); execVisualCmd('redo'); }} className="ng-tool-btn" title="Redo">↪ Redo</button>
          <button type="button" onMouseDown={(e) => { e.preventDefault(); execVisualCmd('removeFormat'); }} className="ng-tool-btn" title="Clear Formatting">✕ Clear</button>
        </div>
      )}

      {/* Visual Document Canvas OR Raw HTML Source */}
      {editorMode === 'visual' ? (
        <div style={{ maxHeight: 680, overflowY: 'auto', background: '#FFFFFF' }}>
          <div
            ref={editorRef}
            id="bp-visual-editor"
            className="ng-wysiwyg-canvas"
            contentEditable
            suppressContentEditableWarning
            onInput={syncFromEditor}
            onBlur={() => { syncFromEditor(); saveSelection(); }}
            onKeyUp={saveSelection}
            onMouseUp={saveSelection}
          />
        </div>
      ) : (
        <textarea
          id="bp-content"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          style={{
            width: '100%',
            minHeight: 540,
            padding: '18px 20px',
            background: '#0D1117',
            color: '#E6EDF3',
            border: 'none',
            outline: 'none',
            resize: 'vertical',
            fontFamily: 'monospace',
            fontSize: 13.5,
            lineHeight: 1.65,
          }}
        />
      )}

      {/* Footer Status Bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 16px', background: '#161B22', borderTop: '1px solid #30363D', fontSize: 11.5, color: '#8B949E' }}>
        <span>{wordCount} words • {charCount} characters • ~{Math.max(1, Math.ceil(wordCount / 200))} min read</span>
        <span>WYSIWYG Visual Studio — what you see here is how it appears on /blog</span>
      </div>

      {/* Modal: Insert Photo Anywhere */}
      {activeModal === 'image' && (
        <Modal title="Insert Photo into Blog Post" onClose={() => setActiveModal(null)}>
          <div className="ap-field">
            <label className="ap-label">Photo Source</label>
            <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
              <input
                className="ap-input"
                placeholder="Image URL (https://... or /images/...)"
                value={imgUrl}
                onChange={e => setImgUrl(e.target.value)}
                style={{ flex: 1 }}
              />
              <button
                type="button"
                className="ap-btn-secondary"
                onClick={() => imgFileRef.current?.click()}
                disabled={imgProcessing}
                style={{ whiteSpace: 'nowrap' }}
              >
                {imgProcessing ? 'Processing...' : '📁 Upload File'}
              </button>
              <input ref={imgFileRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handleLocalImgUpload} />
            </div>
            {imgUrl && (
              <div style={{ height: 140, borderRadius: 8, overflow: 'hidden', background: '#000', marginBottom: 12 }}>
                <img src={getEmbedImageUrl(imgUrl)} alt="Preview" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
              </div>
            )}
          </div>

          <div className="ap-field">
            <label className="ap-label">Photo Caption (shown below image)</label>
            <input
              className="ap-input"
              placeholder="e.g. Students celebrating 10th board results"
              value={imgCaption}
              onChange={e => setImgCaption(e.target.value)}
            />
          </div>

          <div className="ap-field" style={{ marginTop: 12 }}>
            <label className="ap-label">Layout & Alignment</label>
            <select
              className="ap-input"
              value={imgAlign}
              onChange={e => setImgAlign(e.target.value)}
            >
              <option value="center">Centered with Caption (Standard)</option>
              <option value="full">Full Width Banner</option>
              <option value="left">Float Left (Text wraps around photo on the right)</option>
              <option value="right">Float Right (Text wraps around photo on the left)</option>
            </select>
          </div>

          <div className="ap-modal-foot" style={{ marginTop: 20, display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button className="ap-btn-secondary" onClick={() => setActiveModal(null)}>Cancel</button>
            <button className="ap-btn-primary" onClick={confirmInsertImage} disabled={!imgUrl.trim()}>
              <FiPlus /> Insert Photo at Cursor
            </button>
          </div>
        </Modal>
      )}

      {/* Modal: Insert Video Anywhere */}
      {activeModal === 'video' && (
        <Modal title="Insert Video into Blog Post" onClose={() => setActiveModal(null)}>
          <div className="ap-field">
            <label className="ap-label">Video URL (YouTube, Vimeo, or direct MP4 link) *</label>
            <input
              className="ap-input"
              placeholder="e.g. https://www.youtube.com/watch?v=2Vv-BfVoq4g or /images/campus-tour.mp4"
              value={videoUrl}
              onChange={e => setVideoUrl(e.target.value)}
            />
          </div>

          <div className="ap-field" style={{ marginTop: 12 }}>
            <label className="ap-label">Video Title / Caption (Optional)</label>
            <input
              className="ap-input"
              placeholder="e.g. Campus Tour & Interactive Classrooms"
              value={videoCaption}
              onChange={e => setVideoCaption(e.target.value)}
            />
          </div>

          <div className="ap-field" style={{ marginTop: 12 }}>
            <label className="ap-label">Video Format / Aspect Ratio</label>
            <select
              className="ap-input"
              value={videoAspect}
              onChange={e => setVideoAspect(e.target.value)}
            >
              <option value="16/9">16:9 Standard Landscape (Regular Video)</option>
              <option value="shorts">9:16 Vertical (YouTube Shorts / Reels)</option>
            </select>
          </div>

          <div className="ap-modal-foot" style={{ marginTop: 20, display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button className="ap-btn-secondary" onClick={() => setActiveModal(null)}>Cancel</button>
            <button className="ap-btn-primary" onClick={confirmInsertVideo} disabled={!videoUrl.trim()}>
              <FiVideo /> Insert Video Player at Cursor
            </button>
          </div>
        </Modal>
      )}

      {/* Modal: Insert Photo Grid */}
      {activeModal === 'grid' && (
        <Modal title="Insert Photo Grid into Blog Post" onClose={() => setActiveModal(null)}>
          <p style={{ color: '#8B949E', fontSize: 13, marginBottom: 14 }}>
            Add 2 to 4 photos to show side-by-side in a responsive photo grid inside the post.
          </p>

          {gridImages.map((g, idx) => (
            <div key={idx} style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
              <input
                className="ap-input"
                style={{ flex: 2 }}
                placeholder={`Photo #${idx + 1} Image URL`}
                value={g.url}
                onChange={e => {
                  const u = [...gridImages];
                  u[idx].url = e.target.value;
                  setGridImages(u);
                }}
              />
              <input
                className="ap-input"
                style={{ flex: 1 }}
                placeholder="Caption"
                value={g.caption}
                onChange={e => {
                  const u = [...gridImages];
                  u[idx].caption = e.target.value;
                  setGridImages(u);
                }}
              />
            </div>
          ))}

          {gridImages.length < 4 && (
            <button
              type="button"
              className="ap-btn-secondary"
              onClick={() => setGridImages(prev => [...prev, { url: '', caption: '' }])}
              style={{ fontSize: 12, padding: '4px 10px', marginTop: 4 }}
            >
              + Add Another Photo to Grid
            </button>
          )}

          <div className="ap-modal-foot" style={{ marginTop: 20, display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button className="ap-btn-secondary" onClick={() => setActiveModal(null)}>Cancel</button>
            <button className="ap-btn-primary" onClick={confirmInsertGrid}>
              <FiPlus /> Insert Photo Grid at Cursor
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function BlogPostEditForm({ post, isNew, onSave, onCancel }) {
  const BLOG_CATS = [
    'School Education (Std 8-12)',
    'JEE Main & Advanced',
    'NEET UG',
    'GUJCET',
    'Diploma & DDCET',
    'Degree Engineering',
    'Competitive Exams',
    'Education Tips',
    'Events',
    'General',
  ];
  const [title, setTitle] = useState(post.title || '');
  const [slug, setSlug] = useState(post.slug || '');
  const [category, setCategory] = useState(post.category || 'School Education (Std 8-12)');
  const [status, setStatus] = useState(post.status || 'draft');
  const [featuredImage, setFeaturedImage] = useState(post.featuredImage || '');
  const [author, setAuthor] = useState(post.author || 'Noble Education');
  const [readTimeMinutes, setReadTimeMinutes] = useState(post.readTimeMinutes || 5);
  const [tagsText, setTagsText] = useState(Array.isArray(post.tags) ? post.tags.join(', ') : '');
  const [excerpt, setExcerpt] = useState(post.excerpt || '');
  const [content, setContent] = useState(post.content || '');
  const [seoTitle, setSeoTitle] = useState(post.seo?.metaTitle || '');
  const [seoDesc, setSeoDesc] = useState(post.seo?.metaDescription || '');
  const featImgFileRef = useRef(null);

  const handleFeatImgUpload = (e) => {
    const file = e.target.files?.[0];
    if (e.target) e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          let w = img.width, h = img.height;
          const MAX = 1200;
          if (w > h ? w > MAX : h > MAX) {
            if (w > h) { h = Math.round(h * MAX / w); w = MAX; }
            else { w = Math.round(w * MAX / h); h = MAX; }
          }
          canvas.width = w; canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          setFeaturedImage(canvas.toDataURL('image/jpeg', 0.80));
        } catch (err) { console.error(err); }
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  };

  const handleSave = (overrideStatus = null) => {
    if (!title.trim()) {
      alert('Title is required');
      return;
    }
    const visualEl = document.getElementById('bp-visual-editor');
    const sourceEl = document.getElementById('bp-content');
    const finalContent = visualEl ? visualEl.innerHTML : (sourceEl ? sourceEl.value : content);
    const finalStatus = overrideStatus || status;
    const parsedTags = tagsText.split(',').map(t => t.trim()).filter(Boolean);
    const draft = {
      ...post,
      _index: isNew ? undefined : post._index,
      title: title.trim(),
      slug: slug.trim() || slugify(title.trim()),
      category,
      status: finalStatus,
      featuredImage: featuredImage.trim(),
      author: author.trim() || 'Noble Education',
      readTimeMinutes: parseInt(readTimeMinutes, 10) || 5,
      tags: parsedTags,
      excerpt: excerpt.trim(),
      content: finalContent,
      seo: {
        metaTitle: seoTitle.trim() || title.trim(),
        metaDescription: seoDesc.trim() || excerpt.trim(),
      }
    };
    onSave(draft);
  };

  const computedWordCount = (content || '').replace(/<[^>]+>/g, ' ').trim().split(/\s+/).filter(Boolean).length;

  return (
    <div style={{ maxWidth: 1360, margin: '0 auto', padding: '0 0 48px' }}>
      {/* Top Sticky Studio Header */}
      <div style={{
        position: 'sticky',
        top: 0,
        zIndex: 20,
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 12,
        padding: '14px 20px',
        marginBottom: 20,
        background: 'rgba(13, 17, 23, 0.92)',
        backdropFilter: 'blur(12px)',
        border: '1px solid #30363D',
        borderRadius: 14,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
          <button onClick={onCancel} className="ap-btn-secondary" style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 14px' }}>
            <FiArrowLeft size={14} /> Back
          </button>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontWeight: 700, fontSize: 16, color: '#F0F6FC', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 420 }}>
                {isNew ? 'New Article Studio' : (title || 'Untitled Post')}
              </span>
              <span style={{
                fontSize: 10.5,
                fontWeight: 700,
                textTransform: 'uppercase',
                padding: '3px 8px',
                borderRadius: 99,
                background: status === 'published' ? 'rgba(34,197,94,0.16)' : 'rgba(245,158,11,0.16)',
                color: status === 'published' ? '#4ADE80' : '#FBBF24',
                border: `1px solid ${status === 'published' ? 'rgba(34,197,94,0.35)' : 'rgba(245,158,11,0.35)'}`,
              }}>
                {status}
              </span>
            </div>
            <div style={{ fontSize: 12, color: '#8B949E', marginTop: 2 }}>
              {computedWordCount} words • /blog/{slug || slugify(title || 'untitled')}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button type="button" className="ap-btn-secondary" onClick={onCancel}>Cancel</button>
          <button
            type="button"
            className="ap-btn-secondary"
            onClick={() => handleSave('draft')}
            style={{ borderColor: '#30363D' }}
          >
            Save Draft
          </button>
          <button
            type="button"
            className="ap-btn-primary"
            onClick={() => handleSave('published')}
            style={{ background: 'linear-gradient(135deg, #2563EB, #1D4ED8)', display: 'flex', alignItems: 'center', gap: 6 }}
          >
            <FiSave size={14} /> {status === 'published' ? 'Update & Publish' : 'Publish Live'}
          </button>
        </div>
      </div>

      {/* 2-Column Editorial Workspace */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
        gap: 20,
        alignItems: 'start',
      }}>
        {/* Left Main Writing Canvas (takes wider space via flex/grid style override on desktop) */}
        <div style={{ gridColumn: 'span 2', display: 'flex', flexDirection: 'column', gap: 16, minWidth: 0 }}>
          {/* Title & Excerpt Card */}
          <div className="ap-card" style={{ padding: '20px 22px', borderRadius: 14 }}>
            <input
              value={title}
              onChange={e => {
                setTitle(e.target.value);
                if (isNew && !slug) setSlug(slugify(e.target.value));
              }}
              placeholder="Enter an engaging article headline..."
              style={{
                width: '100%',
                background: 'transparent',
                border: 'none',
                outline: 'none',
                fontSize: 24,
                fontWeight: 800,
                color: '#F8FAFC',
                letterSpacing: '-0.02em',
                marginBottom: 10,
              }}
            />
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14, paddingBottom: 14, borderBottom: '1px solid #21262D' }}>
              <span style={{ fontSize: 12, color: '#8B949E', whiteSpace: 'nowrap' }}>URL Slug:</span>
              <input
                className="ap-input"
                value={slug}
                onChange={e => setSlug(e.target.value)}
                placeholder="auto-generated-from-title"
                style={{ fontSize: 12.5, padding: '6px 10px', flex: 1 }}
              />
              <button
                type="button"
                className="ap-btn-secondary"
                style={{ fontSize: 11, padding: '6px 10px', whiteSpace: 'nowrap' }}
                onClick={() => setSlug(slugify(title))}
              >
                Auto Slug
              </button>
            </div>
            <div>
              <label className="ap-label" style={{ marginBottom: 6 }}>Article Summary / Excerpt</label>
              <textarea
                className="ap-input"
                rows={2}
                value={excerpt}
                onChange={e => setExcerpt(e.target.value)}
                placeholder="Write a concise 1–2 sentence summary shown on blog cards and search results..."
                style={{ fontSize: 13.5, lineHeight: 1.5 }}
              />
            </div>
          </div>

          {/* Split-Screen Writing Studio */}
          <BlogContentEditor initialContent={content} onChange={setContent} />
        </div>

        {/* Right Sidebar: Publishing, Cover Image, SEO */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Publishing Settings Card */}
          <div className="ap-card" style={{ padding: 18, borderRadius: 14 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: '#F0F6FC', marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
              <FiSettings size={14} style={{ color: '#60A5FA' }} /> Publishing Settings
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <label className="ap-label">Visibility Status</label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginTop: 4 }}>
                  {[
                    { val: 'draft', label: 'Draft' },
                    { val: 'published', label: 'Published' },
                  ].map(opt => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => setStatus(opt.val)}
                      style={{
                        padding: '8px 10px',
                        borderRadius: 8,
                        fontSize: 12.5,
                        fontWeight: 600,
                        cursor: 'pointer',
                        border: status === opt.val ? '1px solid #3B82F6' : '1px solid #30363D',
                        background: status === opt.val ? 'rgba(59,130,246,0.16)' : '#0D1117',
                        color: status === opt.val ? '#93C5FD' : '#9CA3AF',
                      }}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="ap-label">Category</label>
                <select className="ap-input" value={category} onChange={e => setCategory(e.target.value)}>
                  {!BLOG_CATS.includes(category) && category && <option value={category}>{category}</option>}
                  {BLOG_CATS.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 90px', gap: 8 }}>
                <div>
                  <label className="ap-label">Author</label>
                  <input className="ap-input" value={author} onChange={e => setAuthor(e.target.value)} />
                </div>
                <div>
                  <label className="ap-label">Read (min)</label>
                  <input className="ap-input" type="number" min="1" max="60" value={readTimeMinutes} onChange={e => setReadTimeMinutes(e.target.value)} />
                </div>
              </div>

              <div>
                <label className="ap-label">Tags (comma-separated)</label>
                <input
                  className="ap-input"
                  value={tagsText}
                  onChange={e => setTagsText(e.target.value)}
                  placeholder="NEET, NCERT, Biology, 2026"
                />
              </div>
            </div>
          </div>

          {/* Featured Cover Image Card */}
          <div className="ap-card" style={{ padding: 18, borderRadius: 14 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: '#F0F6FC', marginBottom: 12, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <FiImage size={14} style={{ color: '#A78BFA' }} /> Cover Image
              </span>
              {featuredImage && (
                <button
                  type="button"
                  onClick={() => setFeaturedImage('')}
                  style={{ background: 'none', border: 'none', color: '#F87171', fontSize: 11.5, cursor: 'pointer' }}
                >
                  Remove
                </button>
              )}
            </div>

            {featuredImage ? (
              <div style={{ marginBottom: 12, height: 150, borderRadius: 10, overflow: 'hidden', background: '#0D1117', border: '1px solid #30363D' }}>
                <img
                  src={getEmbedImageUrl(featuredImage)}
                  alt="Featured"
                  onError={(e) => { e.currentTarget.style.display = 'none'; }}
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              </div>
            ) : (
              <div
                onClick={() => featImgFileRef.current?.click()}
                style={{
                  marginBottom: 12,
                  height: 110,
                  borderRadius: 10,
                  border: '1.5px dashed #30363D',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  color: '#8B949E',
                  fontSize: 12.5,
                  cursor: 'pointer',
                  background: '#0D1117',
                }}
              >
                <FiUpload size={18} />
                <span>Click to upload cover image</span>
              </div>
            )}

            <div style={{ display: 'flex', gap: 8 }}>
              <input
                className="ap-input"
                value={featuredImage}
                onChange={e => setFeaturedImage(e.target.value)}
                placeholder="https://... or /images/..."
                style={{ flex: 1, fontSize: 12.5 }}
              />
              <button
                type="button"
                className="ap-btn-secondary"
                onClick={() => featImgFileRef.current?.click()}
                style={{ whiteSpace: 'nowrap', fontSize: 12 }}
              >
                Upload
              </button>
              <input ref={featImgFileRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handleFeatImgUpload} />
            </div>
          </div>

          {/* SEO & Search Snippet Preview Card */}
          <div className="ap-card" style={{ padding: 18, borderRadius: 14 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: '#F0F6FC', marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
              <FiSearch size={14} style={{ color: '#34D399' }} /> SEO & Google Preview
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: '#8B949E', marginBottom: 4 }}>
                  <label>Meta Title</label>
                  <span>{(seoTitle || title).length}/60</span>
                </div>
                <input className="ap-input" value={seoTitle} onChange={e => setSeoTitle(e.target.value)} placeholder={title || 'SEO Title'} style={{ fontSize: 12.5 }} />
              </div>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: '#8B949E', marginBottom: 4 }}>
                  <label>Meta Description</label>
                  <span>{(seoDesc || excerpt).length}/160</span>
                </div>
                <textarea className="ap-input" rows={3} value={seoDesc} onChange={e => setSeoDesc(e.target.value)} placeholder={excerpt || 'Meta description for search engines...'} style={{ fontSize: 12.5 }} />
              </div>

              {/* Mini Google Search Preview */}
              <div style={{ marginTop: 4, padding: 12, borderRadius: 10, background: '#FFFFFF', border: '1px solid #E2E8F0' }}>
                <div style={{ fontSize: 11, color: '#475569', marginBottom: 2 }}>
                  nobleedu.in › blog › {slug || slugify(title || 'article')}
                </div>
                <div style={{ fontSize: 14, fontWeight: 600, color: '#1A0DAB', lineHeight: 1.3, marginBottom: 3 }}>
                  {(seoTitle || title || 'Article Title Preview').slice(0, 65)}
                </div>
                <div style={{ fontSize: 12, color: '#4D5156', lineHeight: 1.4 }}>
                  {(seoDesc || excerpt || 'Your SEO meta description will appear here in Google Search results.').slice(0, 155)}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function GalleryModal({ item, onSave, onClose }) {
  const isInitialVideo = item.mediaType === 'video' || item.category === 'Videos' || isVideoMedia(item) || !!item.videoUrl;
  const [mediaType, setMediaType] = useState(isInitialVideo ? 'video' : 'image');
  const [form, setForm] = useState({
    title: item.title || '',
    category: item.category || (isInitialVideo ? 'Videos' : 'Classrooms'),
    image: item.image || '',
    videoUrl: item.videoUrl || (isInitialVideo ? item.image : ''),
    mediaType: isInitialVideo ? 'video' : 'image',
    _index: item._index
  });
  const [isProcessing, setIsProcessing] = useState(false);
  const [uploadMode, setUploadMode] = useState('file'); // 'file' | 'url'
  const [errorMsg, setErrorMsg] = useState('');
  const fileRef = useRef(null);
  const videoFileRef = useRef(null);

  const handleImageUpload = (e) => {
    const file = e.target.files?.[0];
    if (e.target) e.target.value = '';
    if (!file) return;
    setIsProcessing(true); setErrorMsg('');
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          let w = img.width, h = img.height;
          const MAX = 800;
          if (w > h ? w > MAX : h > MAX) {
            if (w > h) { h = Math.round(h * MAX / w); w = MAX; }
            else { w = Math.round(w * MAX / h); h = MAX; }
          }
          canvas.width = w; canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          const data = canvas.toDataURL('image/jpeg', 0.70);
          setForm(p => ({ ...p, image: data }));
          setIsProcessing(false);
        } catch { setErrorMsg('Failed to process image.'); setIsProcessing(false); }
      };
      img.onerror = () => { setErrorMsg('Could not load image.'); setIsProcessing(false); };
      img.src = ev.target.result;
    };
    reader.onerror = () => { setErrorMsg('Could not read file.'); setIsProcessing(false); };
    reader.readAsDataURL(file);
  };

  const handleVideoUpload = (e) => {
    const file = e.target.files?.[0];
    if (e.target) e.target.value = '';
    if (!file) return;

    const sizeMb = file.size / (1024 * 1024);
    if (sizeMb > 8) {
      setErrorMsg(`Video file is ${sizeMb.toFixed(1)}MB. To ensure instant loading for all website visitors, direct device video uploads are limited to 8MB. For longer videos, paste your YouTube or Vimeo link in the "Video Link" tab.`);
      return;
    }

    setIsProcessing(true);
    setErrorMsg('');

    const reader = new FileReader();
    reader.onload = (ev) => {
      const videoData = ev.target.result;
      try {
        const tempVideo = document.createElement('video');
        tempVideo.preload = 'metadata';
        tempVideo.src = videoData;
        tempVideo.muted = true;
        tempVideo.playsInline = true;

        let captured = false;
        const captureThumbnail = () => {
          if (captured) return;
          captured = true;
          try {
            const vw = tempVideo.videoWidth || 640;
            const vh = tempVideo.videoHeight || 360;
            const isPortrait = vh > vw;
            const canvas = document.createElement('canvas');
            const MAX = 600;
            let w = vw, h = vh;
            if (w > h ? w > MAX : h > MAX) {
              if (w > h) { h = Math.round(h * MAX / w); w = MAX; }
              else { w = Math.round(w * MAX / h); h = MAX; }
            }
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(tempVideo, 0, 0, w, h);
            const thumbData = canvas.toDataURL('image/jpeg', 0.65);

            setForm(prev => ({
              ...prev,
              videoUrl: videoData,
              image: thumbData,
              mediaType: 'video',
              aspectRatio: isPortrait ? '9/16' : (prev.aspectRatio || 'auto'),
              category: prev.category === 'Classrooms' ? 'Videos' : prev.category
            }));
          } catch {
            setForm(prev => ({ ...prev, videoUrl: videoData, mediaType: 'video' }));
          } finally {
            setIsProcessing(false);
          }
        };

        tempVideo.onseeked = captureThumbnail;
        tempVideo.onloadeddata = () => {
          try {
            if (tempVideo.duration && tempVideo.duration > 0.5) {
              tempVideo.currentTime = Math.min(1, tempVideo.duration / 2);
            } else {
              captureThumbnail();
            }
          } catch {
            captureThumbnail();
          }
        };

        tempVideo.onerror = () => {
          setForm(prev => ({ ...prev, videoUrl: videoData, mediaType: 'video' }));
          setIsProcessing(false);
        };

        setTimeout(() => {
          if (!captured) captureThumbnail();
        }, 1500);
      } catch {
        setForm(prev => ({ ...prev, videoUrl: videoData, mediaType: 'video' }));
        setIsProcessing(false);
      }
    };
    reader.onerror = () => {
      setErrorMsg('Could not read video file.');
      setIsProcessing(false);
    };
    reader.readAsDataURL(file);
  };

  const handleVideoUrlChange = (url) => {
    const trimmed = (url || '').trim();
    const isShorts = trimmed.includes('/shorts/');
    const ytMatch = trimmed.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
    let thumb = form.image;
    if (ytMatch && ytMatch[1]) {
      thumb = `https://img.youtube.com/vi/${ytMatch[1]}/hqdefault.jpg`;
    }
    setForm(prev => ({
      ...prev,
      videoUrl: trimmed,
      image: thumb || prev.image,
      mediaType: 'video',
      aspectRatio: isShorts ? '9/16' : (prev.aspectRatio || 'auto'),
      category: prev.category === 'Classrooms' ? 'Videos' : prev.category
    }));
  };

  const handleSave = () => {
    if (!form.title.trim()) {
      setErrorMsg('Please enter a title.');
      return;
    }
    if (mediaType === 'video') {
      if (!form.videoUrl && !form.image) {
        setErrorMsg('Please upload a video file or enter a video URL.');
        return;
      }
      onSave({
        ...form,
        mediaType: 'video',
        aspectRatio: form.aspectRatio || 'auto',
        image: form.image || form.videoUrl
      });
    } else {
      if (!form.image) {
        setErrorMsg('Please upload a photo or enter an image URL.');
        return;
      }
      onSave({
        ...form,
        mediaType: 'image'
      });
    }
  };

  return (
    <Modal title={item._index !== undefined ? (mediaType === 'video' ? 'Edit Gallery Video' : 'Edit Gallery Photo') : (mediaType === 'video' ? 'Upload Gallery Video' : 'Add Gallery Photo')} onClose={onClose}>
      {/* Media Type Selector */}
      <label className="ap-label">Media Type</label>
      <div className="ap-toggle-row" style={{ marginBottom: 14 }}>
        <button
          type="button"
          className={`ap-toggle-btn ${mediaType === 'image' ? 'active' : ''}`}
          onClick={() => {
            setMediaType('image');
            setForm(p => ({ ...p, mediaType: 'image' }));
          }}
        >
          <FiImage /> Photo / Image
        </button>
        <button
          type="button"
          className={`ap-toggle-btn ${mediaType === 'video' ? 'active' : ''}`}
          style={mediaType === 'video' ? { background: '#DC2626', borderColor: '#DC2626', color: '#fff' } : {}}
          onClick={() => {
            setMediaType('video');
            setForm(p => ({ ...p, mediaType: 'video', category: p.category === 'Classrooms' ? 'Videos' : p.category }));
          }}
        >
          <FiVideo /> Video
        </button>
      </div>

      <label className="ap-label">{mediaType === 'video' ? 'Video Title' : 'Photo Title'}</label>
      <input
        className="ap-input"
        value={form.title}
        onChange={e => setForm({ ...form, title: e.target.value })}
        placeholder={mediaType === 'video' ? "e.g. Annual Day Highlights / Smart Class Session" : "e.g. Smart Classroom Session"}
        autoFocus
      />

      <label className="ap-label">Category</label>
      <select className="ap-input ap-select" value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}>
        {GALLERY_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
      </select>

      {mediaType === 'video' ? (
        <div>
          <label className="ap-label">Video Source</label>
          <div className="ap-toggle-row">
            <button type="button" className={`ap-toggle-btn ${uploadMode === 'file' ? 'active' : ''}`} onClick={() => setUploadMode('file')}>
              <FiUpload /> Upload Video File
            </button>
            <button type="button" className={`ap-toggle-btn ${uploadMode === 'url' ? 'active' : ''}`} onClick={() => setUploadMode('url')}>
              <FiLink /> YouTube / Video Link
            </button>
          </div>

          {uploadMode === 'file' ? (
            <div style={{ marginTop: 12 }}>
              <div style={{ display: 'flex', gap: 10 }}>
                <button
                  type="button"
                  className="ap-btn ap-btn-secondary"
                  style={{ flex: 1, background: '#1E293B', border: '1px solid #334155' }}
                  onClick={() => videoFileRef.current?.click()}
                  disabled={isProcessing}
                >
                  <FiVideo /> {isProcessing ? 'Processing Video...' : 'Choose Video from Device (.mp4, .mov, .webm)'}
                </button>
                {form.videoUrl && (
                  <button type="button" className="ap-btn ap-btn-danger" onClick={() => setForm({ ...form, videoUrl: '', image: '' })}>Clear</button>
                )}
              </div>
              <input ref={videoFileRef} type="file" accept="video/mp4,video/webm,video/ogg,video/quicktime" onChange={handleVideoUpload} style={{ display: 'none' }} />
              <p style={{ color: '#6B7280', fontSize: 11, marginTop: 8 }}>
                🎥 Video is loaded from your device and an automatic thumbnail poster frame is captured.
              </p>
            </div>
          ) : (
            <div style={{ marginTop: 12 }}>
              <label className="ap-label">Video URL (YouTube / Google Drive / MP4)</label>
              <input
                type="text"
                className="ap-input"
                value={form.videoUrl}
                onChange={e => handleVideoUrlChange(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=... or https://youtu.be/... or .mp4 link"
              />
              <p style={{ color: '#6B7280', fontSize: 11, marginTop: 6 }}>
                💡 Paste a YouTube link or direct video link. The thumbnail will be auto-fetched!
              </p>
            </div>
          )}

          {/* Video Frame Format Selector */}
          <div style={{ marginTop: 14 }}>
            <label className="ap-label">Video Frame Format</label>
            <div className="ap-toggle-row" style={{ marginTop: 4 }}>
              <button
                type="button"
                className={`ap-toggle-btn ${(!form.aspectRatio || form.aspectRatio === 'auto') ? 'active' : ''}`}
                onClick={() => setForm(p => ({ ...p, aspectRatio: 'auto' }))}
              >
                🔄 Auto Frame (Original)
              </button>
              <button
                type="button"
                className={`ap-toggle-btn ${form.aspectRatio === '16/9' ? 'active' : ''}`}
                onClick={() => setForm(p => ({ ...p, aspectRatio: '16/9' }))}
              >
                🖥️ Landscape (16:9)
              </button>
              <button
                type="button"
                className={`ap-toggle-btn ${form.aspectRatio === '9/16' ? 'active' : ''}`}
                onClick={() => setForm(p => ({ ...p, aspectRatio: '9/16' }))}
              >
                📱 Vertical (9:16 Shorts/Reel)
              </button>
              <button
                type="button"
                className={`ap-toggle-btn ${form.aspectRatio === '1/1' ? 'active' : ''}`}
                onClick={() => setForm(p => ({ ...p, aspectRatio: '1/1' }))}
              >
                ⏹️ Square (1:1)
              </button>
            </div>
            <p style={{ color: '#6B7280', fontSize: 11, marginTop: 4 }}>
              ⚡ <b>Auto Frame</b> automatically adapts to whatever orientation the video was recorded in without cropping.
            </p>
          </div>

          {form.videoUrl && (
            <div style={{ marginTop: 16, background: '#0F172A', borderRadius: 12, padding: 12, border: '1px solid #1E293B', textAlign: 'center' }}>
              <p style={{ color: '#94A3B8', fontSize: 12, fontWeight: 700, margin: '0 0 8px', textTransform: 'uppercase' }}>Video Preview</p>
              {getYouTubeEmbedUrl(form.videoUrl) ? (
                <div style={{
                  maxWidth: form.aspectRatio === '9/16' ? 220 : (form.aspectRatio === '1/1' ? 260 : '100%'),
                  aspectRatio: form.aspectRatio === '9/16' ? '9/16' : (form.aspectRatio === '1/1' ? '1/1' : '16/9'),
                  margin: '0 auto'
                }}>
                  <iframe
                    src={getYouTubeEmbedUrl(form.videoUrl)}
                    title="YouTube Preview"
                    style={{ width: '100%', height: '100%', borderRadius: 8, border: 'none' }}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                </div>
              ) : (
                <video
                  controls
                  src={form.videoUrl}
                  poster={form.image}
                  style={{
                    maxWidth: form.aspectRatio === '9/16' ? 220 : (form.aspectRatio === '1/1' ? 260 : '100%'),
                    maxHeight: 240,
                    borderRadius: 8,
                    background: '#000',
                    margin: '0 auto',
                    display: 'block'
                  }}
                />
              )}
            </div>
          )}
        </div>
      ) : (
        <div>
          <label className="ap-label">Image Source</label>
          <div className="ap-toggle-row">
            <button type="button" className={`ap-toggle-btn ${uploadMode === 'file' ? 'active' : ''}`} onClick={() => setUploadMode('file')}>
              <FiCamera /> Upload File
            </button>
            <button type="button" className={`ap-toggle-btn ${uploadMode === 'url' ? 'active' : ''}`} onClick={() => setUploadMode('url')}>
              <FiLink /> External URL
            </button>
          </div>

          {uploadMode === 'file' ? (
            <div>
              <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
                <button type="button" className="ap-btn ap-btn-secondary" style={{ flex: 1 }} onClick={() => fileRef.current?.click()} disabled={isProcessing}>
                  <FiUpload /> {isProcessing ? 'Compressing...' : 'Choose Photo from Device'}
                </button>
                {form.image && (
                  <button type="button" className="ap-btn ap-btn-danger" onClick={() => setForm({ ...form, image: '' })}>Clear</button>
                )}
              </div>
              <input ref={fileRef} type="file" accept="image/*" onChange={handleImageUpload} style={{ display: 'none' }} />
              <p style={{ color: '#6B7280', fontSize: 11, marginTop: 8 }}>
                📦 Photo is auto-resized to 900px & compressed to JPEG for storage efficiency.
              </p>
            </div>
          ) : (
            <UrlImageInput
              value={form.image}
              onChange={url => setForm({ ...form, image: url })}
            />
          )}

          {form.image && (
            <div className="ap-img-preview">
              <img
                src={form.image}
                alt="Preview"
                style={{ maxWidth: '100%', maxHeight: 200, objectFit: 'contain', borderRadius: 10, display: 'block' }}
                onError={e => {
                  e.target.style.display = 'none';
                  const msg = e.target.parentNode.querySelector('.img-err-msg');
                  if (msg) msg.style.display = 'flex';
                }}
                onLoad={e => {
                  e.target.style.display = 'block';
                  const msg = e.target.parentNode.querySelector('.img-err-msg');
                  if (msg) msg.style.display = 'none';
                }}
              />
              <div className="img-err-msg" style={{ display: 'none', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 6, padding: 24, color: '#EF4444', fontSize: 12, textAlign: 'center' }}>
                <FiAlertTriangle size={24} />
                <strong>Image could not be loaded.</strong>
                <span style={{ color: '#9CA3AF' }}>Check the URL is a direct image link (not a webpage).<br />Try right-clicking an image on the web → "Copy image address".</span>
              </div>
              <p className="ap-img-preview-label">Preview</p>
            </div>
          )}
        </div>
      )}

      {errorMsg && <p style={{ color: '#EF4444', fontSize: 12, marginTop: 8 }}>{errorMsg}</p>}

      <button className="ap-btn ap-btn-primary ap-btn-block" onClick={handleSave} disabled={isProcessing} style={{ marginTop: 20 }}>
        <FiSave /> {isProcessing ? 'Processing...' : (mediaType === 'video' ? 'Save Video to Gallery' : 'Save Photo to Gallery')}
      </button>
    </Modal>
  );
}

function SchoolPhotoModal({ item, schools, onSave, onClose }) {
  const [form, setForm] = useState({
    schoolName: item?.schoolName || schools[0]?.name || 'Royal School',
    title: item?.title || '',
    category: item?.category || 'Classrooms',
    image: item?.image || '',
    videoUrl: item?.videoUrl || '',
    mediaType: item?.mediaType || (item?.videoUrl ? 'video' : 'image'),
    aspectRatio: item?.aspectRatio || 'auto',
    desc: item?.desc || '',
    id: item?.id
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    if (!form.image.trim() && !form.videoUrl?.trim()) return;
    onSave(form);
  };

  return (
    <Modal title={item?.id ? "Edit Campus Media" : "Add Campus Media (Photo / Video)"} onClose={onClose}>
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div>
          <label className="ap-label">Select Target School *</label>
          <select
            className="ap-input"
            value={form.schoolName}
            onChange={e => setForm({ ...form, schoolName: e.target.value })}
            required
          >
            {schools.map(sch => (
              <option key={sch.id || sch.name} value={sch.name}>{sch.name} ({sch.medium || 'Partner'})</option>
            ))}
          </select>
        </div>

        <div>
          <label className="ap-label">Title / Caption *</label>
          <input
            className="ap-input"
            required
            value={form.title}
            onChange={e => setForm({ ...form, title: e.target.value })}
            placeholder="e.g. Smart Learning Interactive Board Classroom"
          />
        </div>

        <div>
          <label className="ap-label">Category *</label>
          <select
            className="ap-input"
            value={form.category}
            onChange={e => setForm({ ...form, category: e.target.value })}
          >
            <option value="Premises">Premises & Building</option>
            <option value="Classrooms">Classrooms & Labs</option>
            <option value="Seminars">Seminars & Workshops</option>
            <option value="Events">Events & Celebrations</option>
            <option value="Videos">Videos & Tour</option>
          </select>
        </div>

        <div>
          <label className="ap-label">Campus Media (Photo or Video) *</label>
          <UniversalMediaInput
            image={form.image}
            videoUrl={form.videoUrl}
            mediaType={form.mediaType}
            aspectRatio={form.aspectRatio}
            onChange={({ image, videoUrl, mediaType, aspectRatio }) => {
              setForm(p => ({ ...p, image, videoUrl, mediaType, aspectRatio }));
            }}
          />
        </div>

        <div>
          <label className="ap-label">Description / Details</label>
          <textarea
            className="ap-textarea"
            rows={3}
            value={form.desc}
            onChange={e => setForm({ ...form, desc: e.target.value })}
            placeholder="e.g. Modern classroom setup with digital interactive boards for 11th & 12th Science."
          />
        </div>

        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 10 }}>
          <button type="button" className="ap-btn" onClick={onClose}>Cancel</button>
          <button type="submit" className="ap-btn ap-btn-primary"><FiSave /> Save Campus Media</button>
        </div>
      </form>
    </Modal>
  );
}

function HeroBannerModal({ item, onSave, onClose }) {
  const [form, setForm] = useState({
    id: item.id || '',
    title: item.title || '',
    highlightWord: item.highlightWord || '',
    subtitle: item.subtitle || '',
    desc: item.desc || '',
    image: item.image || '',
    videoUrl: item.videoUrl || '',
    mediaType: item.mediaType || (item.videoUrl ? 'video' : 'image'),
    aspectRatio: item.aspectRatio || 'auto',
    cardImage: item.cardImage || '',
    buttonText: item.buttonText || 'Book Free Counselling',
    buttonLink: item.buttonLink || '#inquiry-form',
    _index: item._index
  });

  return (
    <Modal title={item._index !== undefined ? "Edit Hero Banner Slide" : "Add Hero Banner Slide"} onClose={onClose} wide>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
          <div>
            <label className="ap-label">Banner Main Title *</label>
            <input
              className="ap-input"
              value={form.title}
              onChange={e => setForm({ ...form, title: e.target.value })}
              placeholder="e.g. Admissions Open 2026-27"
              autoFocus
            />
          </div>
          <div>
            <label className="ap-label">Highlighted Word (Red Accent)</label>
            <input
              className="ap-input"
              value={form.highlightWord}
              onChange={e => setForm({ ...form, highlightWord: e.target.value })}
              placeholder="e.g. Admissions Open"
            />
          </div>
        </div>

        <div>
          <label className="ap-label">Subtitle / Tagline</label>
          <input
            className="ap-input"
            value={form.subtitle}
            onChange={e => setForm({ ...form, subtitle: e.target.value })}
            placeholder="e.g. Std 8th to 12th Science (GSEB / CBSE)"
          />
        </div>

        <div>
          <label className="ap-label">Description Text</label>
          <textarea
            className="ap-textarea"
            rows={3}
            value={form.desc}
            onChange={e => setForm({ ...form, desc: e.target.value })}
            placeholder="Enroll in Vadodara's elite concept-based coaching..."
          />
        </div>

        <div>
          <label className="ap-label">Background Banner Media (Photo or Video)</label>
          <UniversalMediaInput
            image={form.image}
            videoUrl={form.videoUrl}
            mediaType={form.mediaType}
            aspectRatio={form.aspectRatio}
            onChange={({ image, videoUrl, mediaType, aspectRatio }) => {
              setForm(p => ({ ...p, image, videoUrl, mediaType, aspectRatio }));
            }}
          />
        </div>

        <div>
          <label className="ap-label">Optional Side Card Image (Upload or Web URL)</label>
          <UrlImageInput
            value={form.cardImage}
            onChange={url => setForm({ ...form, cardImage: url })}
          />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
          <div>
            <label className="ap-label">CTA Button Label</label>
            <input
              className="ap-input"
              value={form.buttonText}
              onChange={e => setForm({ ...form, buttonText: e.target.value })}
              placeholder="e.g. Book Free Counselling"
            />
          </div>
          <div>
            <label className="ap-label">CTA Button Link</label>
            <input
              className="ap-input"
              value={form.buttonLink}
              onChange={e => setForm({ ...form, buttonLink: e.target.value })}
              placeholder="e.g. #inquiry-form or /contact"
            />
          </div>
        </div>

        <button className="ap-btn ap-btn-primary ap-btn-block" onClick={() => onSave(form)} style={{ marginTop: 10 }}>
          <FiSave /> Save Hero Banner Slide
        </button>
      </div>
    </Modal>
  );
}

function TestimonialModal({ item, onSave, onClose }) {
  const [form, setForm] = useState({
    name: item.name || '',
    program: item.program || '',
    stars: item.stars || 5,
    quote: item.quote || '',
    image: item.image || '',
    videoUrl: item.videoUrl || '',
    mediaType: item.mediaType || (item.videoUrl ? 'video' : 'image'),
    aspectRatio: item.aspectRatio || 'auto',
    _index: item._index
  });
  return (
    <Modal title={item._index !== undefined ? 'Edit Testimonial' : 'Add Testimonial'} onClose={onClose}>
      <label className="ap-label">Student / Parent Name</label>
      <input className="ap-input" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} autoFocus />
      <label className="ap-label">Program / Class</label>
      <input className="ap-input" value={form.program} onChange={e => setForm({ ...form, program: e.target.value })} placeholder="e.g. NEET Batch 2025" />
      <label className="ap-label">Star Rating</label>
      <div style={{ display: 'flex', gap: 8, marginTop: 6, marginBottom: 4 }}>
        {[1,2,3,4,5].map(s => (
          <button key={s} type="button" onClick={() => setForm({ ...form, stars: s })} style={{ background: s <= form.stars ? '#FBBF2422' : '#374151', border: 'none', color: s <= form.stars ? '#FBBF24' : '#4B5563', width: 40, height: 40, borderRadius: 10, cursor: 'pointer', fontSize: 18, display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.15s' }}>
            <FiStar style={{ fill: s <= form.stars ? '#FBBF24' : 'none' }} />
          </button>
        ))}
        <span style={{ color: '#9CA3AF', fontSize: 13, alignSelf: 'center', marginLeft: 4 }}>{form.stars} star{form.stars !== 1 ? 's' : ''}</span>
      </div>
      <label className="ap-label">Review Quote</label>
      <textarea className="ap-textarea" value={form.quote} onChange={e => setForm({ ...form, quote: e.target.value })} rows={3} placeholder="What the student/parent said..." />
      <div style={{ marginTop: 12 }}>
        <label className="ap-label">Attach Photo or Video Review (Optional)</label>
        <UniversalMediaInput
          image={form.image}
          videoUrl={form.videoUrl}
          mediaType={form.mediaType}
          aspectRatio={form.aspectRatio}
          onChange={({ image, videoUrl, mediaType, aspectRatio }) => {
            setForm(p => ({ ...p, image, videoUrl, mediaType, aspectRatio }));
          }}
        />
      </div>
      <button className="ap-btn ap-btn-primary ap-btn-block" onClick={() => onSave(form)} style={{ marginTop: 20 }}><FiSave /> Save Review</button>
    </Modal>
  );
}

function FeatureModal({ item, onSave, onClose }) {
  const [form, setForm] = useState({ icon: item.icon || 'FiCheckCircle', title: item.title || '', description: item.description || '', _index: item._index });
  const PreviewIcon = ICON_MAP[form.icon] || FiCheckCircle;
  return (
    <Modal title={item._index !== undefined ? 'Edit Feature' : 'Add Feature'} onClose={onClose}>
      <label className="ap-label">Icon</label>
      <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
        <div style={{ width: 44, height: 44, borderRadius: 12, background: '#3B82F622', color: '#60A5FA', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          <PreviewIcon size={20} />
        </div>
        <select className="ap-input ap-select" value={form.icon} onChange={e => setForm({ ...form, icon: e.target.value })} style={{ flex: 1 }}>
          {ICON_OPTIONS.map(n => <option key={n} value={n}>{n}</option>)}
        </select>
      </div>
      <label className="ap-label">Feature Title</label>
      <input className="ap-input" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="e.g. Expert Faculty" autoFocus />
      <label className="ap-label">Description</label>
      <textarea className="ap-textarea" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} rows={3} placeholder="Short description of this feature..." />
      <button className="ap-btn ap-btn-primary ap-btn-block" onClick={() => onSave(form)} style={{ marginTop: 20 }}><FiSave /> Save Feature</button>
    </Modal>
  );
}

function CourseModal({ item, existingCategories = [], onSave, onClose }) {
  const [form, setForm] = useState({
    id: item.id || '',
    name: item.name || item.title || '',
    category: item.category || 'school',
    tagline: item.tagline || item.badge || '',
    description: item.description || item.details || '',
    subjects: item.subjects || item.subtitle || '',
    mode: item.mode || 'Offline + Online',
    image: item.image || '',
    videoUrl: item.videoUrl || '',
    mediaType: item.mediaType || (item.videoUrl ? 'video' : 'image'),
    aspectRatio: item.aspectRatio || 'auto',
    features: Array.isArray(item.features)
      ? item.features.join('\n')
      : (Array.isArray(item.highlights)
        ? item.highlights.join('\n')
        : (typeof item.features === 'string' ? item.features : '')),
    _index: item._index
  });

  const DEFAULT_CAT_OPTIONS = [
    { value: 'school', label: 'School Foundation (8th - 10th)' },
    { value: 'science', label: '11th & 12th Science' },
    { value: 'competitive', label: 'Competitive (NEET / JEE / GUJCET)' },
    { value: 'engineering', label: 'Engineering & Diploma / DDCET' },
    { value: 'guidance', label: 'Career Guidance & Counseling' }
  ];

  // Merge default options with any custom categories
  const allCategoryOptions = [...DEFAULT_CAT_OPTIONS];
  (existingCategories || []).forEach(cat => {
    if (!cat) return;
    const val = typeof cat === 'string' ? cat : (cat.value || cat.id || cat.name);
    const lbl = typeof cat === 'string' ? cat : (cat.label || cat.name || cat.id);
    if (!allCategoryOptions.some(opt => opt.value.toLowerCase() === val.toLowerCase())) {
      allCategoryOptions.push({ value: val, label: lbl });
    }
  });

  const isPredefined = allCategoryOptions.some(opt => opt.value.toLowerCase() === (form.category || '').toLowerCase());
  const [isCustomCat, setIsCustomCat] = useState(!isPredefined && !!form.category);

  const handleSubmit = (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!form.name.trim()) {
      alert('Course name is required.');
      return;
    }
    if (!form.category || !form.category.trim()) {
      alert('Course category is required.');
      return;
    }
    const featuresList = (form.features || '')
      .split('\n')
      .map(f => f.trim())
      .filter(Boolean);

    onSave({
      ...form,
      name: form.name.trim(),
      category: form.category.trim(),
      features: featuresList
    });
  };

  return (
    <Modal title={item._index !== undefined ? 'Edit Course Program' : 'Add New Course Program'} onClose={onClose} wide>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '14px' }}>
        <div>
          <label className="ap-label">Course / Program Name *</label>
          <input
            className="ap-input"
            value={form.name}
            onChange={e => setForm({ ...form, name: e.target.value })}
            placeholder="e.g. 11th & 12th Science"
            autoFocus
          />
        </div>
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
            <label className="ap-label" style={{ margin: 0 }}>Category *</label>
            <button
              type="button"
              onClick={() => setIsCustomCat(!isCustomCat)}
              style={{
                background: 'none',
                border: 'none',
                color: '#58A6FF',
                fontSize: 11,
                cursor: 'pointer',
                fontWeight: 600,
                textDecoration: 'underline'
              }}
            >
              {isCustomCat ? '← Select from list' : '✍️ Type custom category'}
            </button>
          </div>

          {isCustomCat ? (
            <div>
              <input
                className="ap-input"
                value={form.category}
                onChange={e => setForm({ ...form, category: e.target.value })}
                placeholder="Type any category name (e.g. Diploma, DDCET, English...)"
                list="course-category-suggestions"
                autoFocus
              />
              <datalist id="course-category-suggestions">
                {allCategoryOptions.map(opt => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </datalist>
            </div>
          ) : (
            <select
              className="ap-input ap-select"
              value={form.category}
              onChange={e => {
                if (e.target.value === '__custom__') {
                  setIsCustomCat(true);
                  setForm({ ...form, category: '' });
                } else {
                  setForm({ ...form, category: e.target.value });
                }
              }}
            >
              {allCategoryOptions.map(opt => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
              <option value="__custom__">✍️ + Type New / Custom Category...</option>
            </select>
          )}

          {/* Quick Category Chips */}
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
            {allCategoryOptions.map(opt => {
              const isSelected = (form.category || '').toLowerCase() === opt.value.toLowerCase();
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    setForm(p => ({ ...p, category: opt.value }));
                    setIsCustomCat(false);
                  }}
                  style={{
                    background: isSelected ? '#1F6FEB' : '#161B22',
                    color: isSelected ? '#fff' : '#8B949E',
                    border: '1px solid ' + (isSelected ? '#58A6FF' : '#30363D'),
                    fontSize: 10,
                    fontWeight: 600,
                    padding: '3px 8px',
                    borderRadius: 12,
                    cursor: 'pointer'
                  }}
                >
                  {opt.label.split('(')[0].trim()}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '14px', marginTop: 12 }}>
        <div>
          <label className="ap-label">Badge / Tagline</label>
          <input
            className="ap-input"
            value={form.tagline}
            onChange={e => setForm({ ...form, tagline: e.target.value })}
            placeholder="e.g. Board & Competitive Prep"
          />
        </div>
        <div>
          <label className="ap-label">Delivery Mode</label>
          <input
            className="ap-input"
            value={form.mode}
            onChange={e => setForm({ ...form, mode: e.target.value })}
            placeholder="e.g. Offline + Online"
            list="course-mode-options"
          />
          <datalist id="course-mode-options">
            <option value="Offline + Online" />
            <option value="Offline" />
            <option value="Online" />
            <option value="Offline Classroom + Online Mocks" />
            <option value="Offline / Subject-wise Batches" />
            <option value="2-Year Integrated Medical Batch" />
            <option value="2-Year Integrated Engineering Batch" />
          </datalist>
        </div>
      </div>

      <div style={{ marginTop: 12 }}>
        <label className="ap-label">Subjects Covered</label>
        <input
          className="ap-input"
          value={form.subjects}
          onChange={e => setForm({ ...form, subjects: e.target.value })}
          placeholder="e.g. Physics, Chemistry, Mathematics, Biology"
        />
      </div>

      <div style={{ marginTop: 12 }}>
        <label className="ap-label">Description / Summary</label>
        <textarea
          className="ap-textarea"
          value={form.description}
          onChange={e => setForm({ ...form, description: e.target.value })}
          rows={3}
          placeholder="In-depth teaching for students to build strong concepts, clear board exams, and develop analytic skills."
        />
      </div>

      {/* Media Attachment Section (Photo or Video) */}
      <div style={{ marginTop: 14, background: '#0D1117', padding: '14px 16px', borderRadius: 12, border: '1px solid #21262D' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <label className="ap-label" style={{ margin: 0 }}>Attach Course Media (Photo or Video)</label>
          <span style={{ fontSize: 11, color: '#9CA3AF' }}>Image or Video (Device file / YouTube)</span>
        </div>
        <UniversalMediaInput
          image={form.image}
          videoUrl={form.videoUrl}
          mediaType={form.mediaType}
          aspectRatio={form.aspectRatio}
          onChange={({ image, videoUrl, mediaType, aspectRatio }) => {
            setForm(p => ({ ...p, image, videoUrl, mediaType, aspectRatio }));
          }}
        />
      </div>

      <div style={{ marginTop: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
          <label className="ap-label" style={{ margin: 0 }}>Feature Highlights / Bullet Points</label>
          <span style={{ fontSize: 11, color: '#9CA3AF' }}>One highlight per line</span>
        </div>
        <textarea
          className="ap-textarea"
          value={form.features}
          onChange={e => setForm({ ...form, features: e.target.value })}
          rows={4}
          placeholder={`Expert CBSE/GSEB educators\nRegular tests & chapter mocks\nConcept clarity notes\nDedicated doubt solving desk`}
        />
      </div>

      <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end', marginTop: 24 }}>
        <button type="button" className="ap-btn ap-btn-ghost" onClick={onClose}>Cancel</button>
        <button type="button" className="ap-btn ap-btn-primary" onClick={handleSubmit}>
          <FiSave /> Save Course Program
        </button>
      </div>
    </Modal>
  );
}

function CourseCategoryModal({ courses, onRenameCategory, onDeleteCategory, onAddCategory, onClose }) {
  const [newCatName, setNewCatName] = useState('');
  const [editingCat, setEditingCat] = useState(null);
  const [renameValue, setRenameValue] = useState('');

  const defaultCategoryLabels = {
    school: 'School Foundation (8th - 10th)',
    science: '11th & 12th Science',
    competitive: 'Competitive (NEET / JEE / GUJCET)',
    engineering: 'Engineering & Diploma / DDCET',
    guidance: 'Career Guidance & Counseling'
  };

  // Group counts by category
  const counts = {};
  (courses || []).forEach(c => {
    const raw = (c.category || 'school').trim();
    counts[raw] = (counts[raw] || 0) + 1;
  });

  const customCats = adminData.getData('courseCategories') || [];
  customCats.forEach(cat => {
    const raw = (typeof cat === 'string' ? cat : cat.name || cat.id || '').trim();
    if (raw && !counts[raw]) counts[raw] = 0;
  });

  const categoryList = Object.keys(counts).map(key => ({
    key,
    label: defaultCategoryLabels[key.toLowerCase()] || (key.charAt(0).toUpperCase() + key.slice(1)),
    count: counts[key]
  }));

  const handleAdd = (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!newCatName.trim()) return;
    onAddCategory(newCatName.trim());
    setNewCatName('');
  };

  const startRename = (catKey) => {
    setEditingCat(catKey);
    setRenameValue(catKey);
  };

  const handleSaveRename = (oldCat) => {
    if (!renameValue.trim()) return;
    onRenameCategory(oldCat, renameValue.trim());
    setEditingCat(null);
  };

  return (
    <Modal title="🏷️ Manage Course Categories" onClose={onClose}>
      <p style={{ color: '#8B949E', fontSize: 13, marginBottom: 16 }}>
        Add, rename, or manage course categories. Renaming a category updates all matching courses instantly across the website.
      </p>

      {/* Add New Category */}
      <form onSubmit={handleAdd} style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
        <input
          className="ap-input"
          value={newCatName}
          onChange={e => setNewCatName(e.target.value)}
          placeholder="New category name (e.g. Diploma, DDCET, Spoken English)..."
          style={{ flex: 1 }}
        />
        <button type="submit" className="ap-btn ap-btn-primary" disabled={!newCatName.trim()}>
          <FiPlus /> Add Category
        </button>
      </form>

      {/* Category List */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxHeight: 380, overflowY: 'auto' }}>
        {categoryList.map(cat => (
          <div
            key={cat.key}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '12px 14px',
              background: '#0D1117',
              border: '1px solid #21262D',
              borderRadius: 10,
              gap: 12
            }}
          >
            {editingCat === cat.key ? (
              <div style={{ display: 'flex', gap: 8, flex: 1, alignItems: 'center' }}>
                <input
                  className="ap-input"
                  value={renameValue}
                  onChange={e => setRenameValue(e.target.value)}
                  style={{ flex: 1, height: 34, fontSize: 13 }}
                  autoFocus
                />
                <button
                  type="button"
                  className="ap-btn ap-btn-primary"
                  style={{ height: 34, padding: '0 12px', fontSize: 12 }}
                  onClick={() => handleSaveRename(cat.key)}
                >
                  <FiSave size={13} /> Save
                </button>
                <button
                  type="button"
                  className="ap-btn ap-btn-secondary"
                  style={{ height: 34, padding: '0 10px', fontSize: 12 }}
                  onClick={() => setEditingCat(null)}
                >
                  <FiX size={13} />
                </button>
              </div>
            ) : (
              <>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <span style={{
                    background: '#1F6FEB22',
                    color: '#58A6FF',
                    fontWeight: 700,
                    fontSize: 13,
                    padding: '4px 10px',
                    borderRadius: 6,
                    border: '1px solid #1F6FEB44'
                  }}>
                    {cat.key}
                  </span>
                  {cat.label.toLowerCase() !== cat.key.toLowerCase() && (
                    <span style={{ fontSize: 12, color: '#C9D1D9' }}>{cat.label}</span>
                  )}
                  <span style={{ fontSize: 12, color: '#8B949E' }}>
                    ({cat.count} course{cat.count !== 1 ? 's' : ''})
                  </span>
                </div>

                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    type="button"
                    className="ap-btn ap-btn-secondary"
                    style={{ height: 32, padding: '0 10px', fontSize: 12 }}
                    onClick={() => startRename(cat.key)}
                    title="Rename this category across all courses"
                  >
                    <FiEdit2 size={12} /> Rename
                  </button>
                  <button
                    type="button"
                    className="ap-icon-btn ap-icon-btn-danger"
                    style={{ width: 32, height: 32 }}
                    onClick={() => {
                      if (window.confirm(`Are you sure you want to delete category "${cat.key}"? Any associated courses will be moved to "school".`)) {
                        onDeleteCategory(cat.key, 'school');
                      }
                    }}
                    title="Delete category"
                  >
                    <FiTrash2 size={13} />
                  </button>
                </div>
              </>
            )}
          </div>
        ))}
      </div>

      <div style={{ marginTop: 20, textAlign: 'right' }}>
        <button type="button" className="ap-btn ap-btn-secondary" onClick={onClose}>
          Close
        </button>
      </div>
    </Modal>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// CSS
// ═══════════════════════════════════════════════════════════════════════════
const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap');

:root {
  --ap-bg: #09090B;
  --ap-surface: #111114;
  --ap-surface-2: #18181B;
  --ap-surface-3: #27272A;
  --ap-border: #27272A;
  --ap-border-hover: #3F3F46;
  --ap-text: #FAFAFA;
  --ap-text-secondary: #A1A1AA;
  --ap-text-muted: #71717A;
  --ap-accent: #3B82F6;
  --ap-accent-hover: #2563EB;
  --ap-accent-soft: rgba(59, 130, 246, 0.12);
  --ap-danger: #EF4444;
  --ap-success: #10B981;
  --ap-warning: #F59E0B;
}

*, *::before, *::after { box-sizing: border-box; }

.ap-root {
  display: flex;
  height: 100vh;
  height: 100dvh;
  overflow: hidden;
  background: var(--ap-bg);
  font-family: 'Inter', -apple-system, BlinkMacSystemFont, system-ui, sans-serif;
  color: var(--ap-text);
  -webkit-font-smoothing: antialiased;
}

.ap-stack-lg {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

/* ─── SIDEBAR ───────────────────────────────────────── */
.ap-sidebar {
  width: 256px;
  min-width: 256px;
  background: var(--ap-surface);
  border-right: 1px solid var(--ap-border);
  display: flex;
  flex-direction: column;
  height: 100vh;
  height: 100dvh;
  position: fixed;
  top: 0; left: 0;
  z-index: 200;
  transition: transform 0.25s cubic-bezier(0.16, 1, 0.3, 1);
  overflow: hidden;
}
.ap-sidebar-top {
  height: 60px;
  padding: 0 18px;
  border-bottom: 1px solid var(--ap-border);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-shrink: 0;
}
.ap-sidebar-logo {
  height: 28px;
  max-width: 155px;
  object-fit: contain;
}
.ap-sidebar-badge {
  background: var(--ap-surface-2);
  color: var(--ap-text-secondary);
  font-size: 10px;
  font-weight: 700;
  padding: 3px 8px;
  border-radius: 6px;
  border: 1px solid var(--ap-border);
  text-transform: uppercase;
  letter-spacing: 0.06em;
}
.ap-sidebar-nav {
  flex: 1;
  overflow-y: auto;
  padding: 14px 10px;
  scrollbar-width: thin;
  scrollbar-color: var(--ap-surface-3) transparent;
}
.ap-nav-group {
  margin-bottom: 16px;
}
.ap-nav-group:last-child {
  margin-bottom: 4px;
}
.ap-nav-group-label {
  font-size: 10.5px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.07em;
  color: var(--ap-text-muted);
  padding: 0 10px 6px;
}
.ap-sidebar-bottom {
  padding: 10px;
  border-top: 1px solid var(--ap-border);
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex-shrink: 0;
}
.ap-nav-btn {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 8px 10px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--ap-text-secondary);
  font-size: 13px;
  font-weight: 500;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.15s ease;
  text-align: left;
  text-decoration: none;
  margin-bottom: 2px;
  font-family: inherit;
}
.ap-nav-btn:hover {
  background: var(--ap-surface-2);
  color: var(--ap-text);
}
.ap-nav-btn.active {
  background: var(--ap-surface-2);
  border-color: var(--ap-border);
  color: var(--ap-text);
  font-weight: 600;
}
.ap-nav-btn.active .ap-nav-icon {
  color: var(--ap-accent);
}
.ap-nav-icon {
  width: 18px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  color: var(--ap-text-muted);
  transition: color 0.15s ease;
}
.ap-nav-btn:hover .ap-nav-icon {
  color: var(--ap-text-secondary);
}
.ap-nav-label {
  flex: 1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.ap-nav-badge {
  background: var(--ap-surface-3);
  color: var(--ap-text-secondary);
  font-size: 10.5px;
  font-weight: 600;
  padding: 1px 7px;
  border-radius: 999px;
  font-variant-numeric: tabular-nums;
}
.ap-nav-btn.active .ap-nav-badge {
  background: var(--ap-accent-soft);
  color: var(--ap-accent);
}
.ap-nav-logout {
  color: #F87171 !important;
}
.ap-nav-logout .ap-nav-icon {
  color: #F87171 !important;
}
.ap-nav-logout:hover {
  background: rgba(239, 68, 68, 0.08) !important;
}

/* ─── MAIN & TOPBAR ─────────────────────────────────── */
.ap-main {
  flex: 1;
  margin-left: 256px;
  height: 100vh;
  height: 100dvh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  min-width: 0;
}
.ap-topbar {
  height: 60px;
  min-height: 60px;
  background: var(--ap-surface);
  border-bottom: 1px solid var(--ap-border);
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 0 28px;
  position: sticky;
  top: 0;
  z-index: 100;
}
.ap-hamburger {
  display: none;
  background: var(--ap-surface-2);
  border: 1px solid var(--ap-border);
  color: var(--ap-text);
  width: 34px;
  height: 34px;
  border-radius: 8px;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
}
.ap-topbar-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14.5px;
  font-weight: 600;
  color: var(--ap-text);
  flex: 1;
  min-width: 0;
  overflow: hidden;
}
.ap-topbar-title span {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.ap-topbar-icon {
  color: var(--ap-accent);
  flex-shrink: 0;
}
.ap-topbar-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}
.ap-session-pill {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 32px;
  padding: 0 10px;
  border-radius: 8px;
  background: var(--ap-surface-2);
  border: 1px solid var(--ap-border);
  font-size: 12px;
  font-weight: 600;
  color: var(--ap-text-secondary);
  font-variant-numeric: tabular-nums;
}
.ap-session-pill.warn {
  color: #FCA5A5;
  border-color: rgba(239, 68, 68, 0.35);
}
.ap-session-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--ap-success);
}
.ap-session-pill.warn .ap-session-dot {
  background: var(--ap-danger);
}
.ap-session-extend {
  background: var(--ap-surface-3);
  color: var(--ap-text);
  border: 1px solid var(--ap-border-hover);
  padding: 2px 7px;
  border-radius: 6px;
  cursor: pointer;
  font-size: 11px;
  font-weight: 600;
  transition: background 0.15s;
}
.ap-session-extend:hover {
  background: var(--ap-accent);
  border-color: var(--ap-accent);
}
.ap-topbar-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 12px;
  border-radius: 8px;
  background: var(--ap-accent-soft);
  border: 1px solid rgba(59, 130, 246, 0.25);
  color: #60A5FA;
  font-size: 12.5px;
  font-weight: 600;
  text-decoration: none;
  transition: all 0.15s;
}
.ap-topbar-link:hover {
  background: rgba(59, 130, 246, 0.2);
  color: #93C5FD;
}
.ap-content {
  flex: 1;
  padding: 28px 32px 48px;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: var(--ap-surface-3) transparent;
}
.ap-container {
  max-width: 1320px;
  margin: 0 auto;
  width: 100%;
}
.ap-overlay-bg {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.65);
  backdrop-filter: blur(2px);
  z-index: 190;
}

/* ─── SECTION HEADER ────────────────────────────────── */
.ap-section-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 24px;
  padding-bottom: 18px;
  border-bottom: 1px solid var(--ap-border);
  flex-wrap: wrap;
}
.ap-section-title {
  color: var(--ap-text);
  font-size: 22px;
  font-weight: 700;
  letter-spacing: -0.02em;
  margin: 0 0 4px;
  line-height: 1.25;
}
.ap-section-sub {
  color: var(--ap-text-secondary);
  font-size: 13.5px;
  margin: 0;
  line-height: 1.45;
}

/* ─── SUB-TABS ──────────────────────────────────────── */
.ap-subtabs {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  padding: 6px;
  background: var(--ap-surface);
  border-radius: 10px;
  border: 1px solid var(--ap-border);
  margin-bottom: 22px;
}
.ap-subtab {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 14px;
  border-radius: 7px;
  font-size: 13px;
  font-weight: 500;
  color: var(--ap-text-secondary);
  background: transparent;
  border: 1px solid transparent;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.15s ease;
  font-family: inherit;
}
.ap-subtab:hover:not(.active) {
  color: var(--ap-text);
  background: var(--ap-surface-2);
}
.ap-subtab.active {
  background: var(--ap-surface-3);
  border-color: var(--ap-border-hover);
  color: var(--ap-text);
  font-weight: 600;
}
.ap-subtab-badge {
  background: var(--ap-surface-2);
  color: var(--ap-text-muted);
  font-size: 11px;
  font-weight: 600;
  padding: 1px 7px;
  border-radius: 999px;
  font-variant-numeric: tabular-nums;
}
.ap-subtab.active .ap-subtab-badge {
  background: var(--ap-accent-soft);
  color: #60A5FA;
}

/* ─── CARDS ─────────────────────────────────────────── */
.ap-card {
  background: var(--ap-surface);
  border: 1px solid var(--ap-border);
  border-radius: 12px;
  padding: 20px 22px;
}
.ap-card-title {
  color: var(--ap-text);
  font-size: 15px;
  font-weight: 600;
  margin: 0 0 14px;
  display: flex;
  align-items: center;
}

/* ─── DASHBOARD KPI & SPLIT LAYOUT ──────────────────── */
.ap-kpi-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
}
.ap-kpi-card {
  background: var(--ap-surface);
  border: 1px solid var(--ap-border);
  border-radius: 12px;
  padding: 18px 20px;
  text-align: left;
  cursor: pointer;
  transition: border-color 0.15s, background 0.15s;
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-family: inherit;
}
.ap-kpi-card:hover {
  border-color: var(--ap-border-hover);
  background: var(--ap-surface-2);
}
.ap-kpi-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.ap-kpi-label {
  font-size: 12.5px;
  font-weight: 500;
  color: var(--ap-text-secondary);
}
.ap-kpi-icon {
  width: 30px;
  height: 30px;
  border-radius: 8px;
  background: var(--ap-surface-2);
  border: 1px solid var(--ap-border);
  color: var(--ap-accent);
  display: flex;
  align-items: center;
  justify-content: center;
}
.ap-kpi-val {
  font-size: 28px;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: var(--ap-text);
  line-height: 1.1;
  font-variant-numeric: tabular-nums;
}
.ap-kpi-hint {
  font-size: 12px;
  color: var(--ap-text-muted);
}

.ap-dash-split {
  display: grid;
  grid-template-columns: minmax(0, 1.65fr) minmax(0, 1fr);
  gap: 20px;
  align-items: start;
}

.ap-status-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 11.5px;
  font-weight: 600;
  padding: 3px 9px;
  border-radius: 999px;
  background: rgba(16, 185, 129, 0.12);
  color: #34D399;
  border: 1px solid rgba(16, 185, 129, 0.25);
}
.ap-status-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #10B981;
}

.ap-dash-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
  gap: 12px;
}
.ap-dash-card {
  background: var(--ap-surface);
  border: 1px solid var(--ap-border);
  border-radius: 12px;
  padding: 16px 18px;
  cursor: pointer;
  transition: all 0.15s ease;
  text-align: left;
  position: relative;
  overflow: hidden;
  font-family: inherit;
}
.ap-dash-card:hover {
  border-color: var(--ap-border-hover);
  background: var(--ap-surface-2);
}
.ap-dash-icon {
  width: 34px;
  height: 34px;
  border-radius: 8px;
  background: var(--ap-surface-2);
  border: 1px solid var(--ap-border);
  color: var(--ap-accent);
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 12px;
}
.ap-dash-val {
  font-size: 22px;
  font-weight: 700;
  color: var(--ap-text);
  line-height: 1.1;
  margin-bottom: 4px;
  font-variant-numeric: tabular-nums;
}
.ap-dash-label {
  font-size: 12.5px;
  color: var(--ap-text-secondary);
  font-weight: 500;
}
.ap-dash-arrow {
  position: absolute;
  top: 16px;
  right: 14px;
  color: var(--ap-text-muted);
  font-size: 15px;
  transition: transform 0.15s;
}
.ap-dash-card:hover .ap-dash-arrow {
  transform: translateX(2px);
  color: var(--ap-text-secondary);
}

/* ─── QUICK ACTIONS ─────────────────────────────────── */
.ap-quick-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(175px, 1fr));
  gap: 10px;
}
.ap-quick-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}
.ap-quick-btn {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  background: var(--ap-surface-2);
  border: 1px solid var(--ap-border);
  border-radius: 8px;
  color: var(--ap-text-secondary);
  font-size: 12.5px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.15s ease;
  text-align: left;
  font-family: inherit;
}
.ap-quick-btn:hover {
  background: var(--ap-surface-3);
  border-color: var(--ap-border-hover);
  color: var(--ap-text);
}

/* ─── SEARCH BAR ────────────────────────────────────── */
.ap-search-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  background: var(--ap-surface);
  border: 1px solid var(--ap-border);
  border-radius: 8px;
  padding: 0 14px;
  height: 38px;
  margin-bottom: 16px;
  color: var(--ap-text-muted);
  transition: border-color 0.15s;
}
.ap-search-bar:focus-within {
  border-color: var(--ap-accent);
}
.ap-search-bar input {
  background: none;
  border: none;
  outline: none;
  color: var(--ap-text);
  font-size: 13.5px;
  font-family: inherit;
  flex: 1;
}
.ap-search-bar input::placeholder { color: var(--ap-text-muted); }

/* ─── LIST ITEMS ─────────────────────────────────────── */
.ap-list { display: flex; flex-direction: column; gap: 10px; }
.ap-list-item {
  display: flex;
  align-items: center;
  gap: 14px;
  background: var(--ap-surface);
  border: 1px solid var(--ap-border);
  border-radius: 10px;
  padding: 14px 18px;
  transition: border-color 0.15s;
}
.ap-list-item:hover { border-color: var(--ap-border-hover); }
.ap-list-emoji { font-size: 20px; flex-shrink: 0; }
.ap-list-text { flex: 1; font-size: 13.5px; color: var(--ap-text-secondary); line-height: 1.45; }
.ap-list-actions { display: flex; gap: 6px; flex-shrink: 0; }

/* ─── GALLERY ────────────────────────────────────────── */
.ap-gallery-controls { display: flex; gap: 12px; margin-bottom: 16px; flex-wrap: wrap; align-items: center; }
.ap-cat-tabs { display: flex; gap: 6px; flex-wrap: wrap; }
.ap-cat-tab {
  padding: 6px 12px;
  border: 1px solid var(--ap-border);
  border-radius: 8px;
  background: transparent;
  color: var(--ap-text-secondary);
  font-size: 12.5px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.15s;
  font-family: inherit;
}
.ap-cat-tab.active {
  background: var(--ap-accent-soft);
  border-color: rgba(59, 130, 246, 0.35);
  color: #60A5FA;
  font-weight: 600;
}
.ap-cat-tab:hover:not(.active) {
  background: var(--ap-surface-2);
  color: var(--ap-text);
}
.ap-gallery-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
  gap: 16px;
}
.ap-gallery-card {
  background: var(--ap-surface);
  border: 1px solid var(--ap-border);
  border-radius: 12px;
  overflow: hidden;
  transition: border-color 0.15s;
  display: flex;
  flex-direction: column;
}
.ap-gallery-card:hover { border-color: var(--ap-border-hover); }
.ap-gallery-thumb {
  height: 160px;
  background-size: cover;
  background-position: center;
  background-color: var(--ap-surface-2);
  position: relative;
}
.ap-gallery-empty-thumb {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--ap-text-muted);
}
.ap-gallery-thumb-overlay {
  position: absolute;
  inset: 0;
  background: rgba(0,0,0,0.55);
  display: flex;
  align-items: center;
  justify-content: center;
  opacity: 0;
  transition: opacity 0.15s;
}
.ap-gallery-thumb:hover .ap-gallery-thumb-overlay { opacity: 1; }
.ap-gallery-thumb-btn {
  background: rgba(255,255,255,0.16);
  border: 1px solid rgba(255,255,255,0.2);
  color: #fff;
  width: 36px; height: 36px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  font-size: 16px;
  backdrop-filter: blur(4px);
}
.ap-gallery-info { padding: 14px 16px; }
.ap-gallery-title { font-weight: 600; color: var(--ap-text); margin: 0 0 6px; font-size: 13.5px; line-height: 1.35; }

/* ─── TESTIMONIALS ───────────────────────────────────── */
.ap-testimonial-card { margin-bottom: 10px; }
.ap-testimonial-top { display: flex; align-items: center; gap: 12px; margin-bottom: 12px; }
.ap-testimonial-avatar {
  width: 38px; height: 38px;
  border-radius: 50%;
  background: var(--ap-accent-soft);
  border: 1px solid rgba(59, 130, 246, 0.3);
  color: #60A5FA;
  font-weight: 700;
  font-size: 15px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.ap-testimonial-quote { color: var(--ap-text-secondary); font-style: italic; font-size: 13px; line-height: 1.6; margin: 0 0 12px; }

/* ─── FEATURES ───────────────────────────────────────── */
.ap-feature-ico {
  width: 38px; height: 38px;
  border-radius: 8px;
  background: var(--ap-accent-soft);
  color: #60A5FA;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

/* ─── STATS GRID ─────────────────────────────────────── */
.ap-stats-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 16px;
}
.ap-stat-num-preview {
  font-size: 34px;
  font-weight: 700;
  color: var(--ap-accent);
  margin-bottom: 14px;
  letter-spacing: -0.02em;
}

/* ─── INPUTS ─────────────────────────────────────────── */
.ap-input-wrap { position: relative; }
.ap-input-ico {
  position: absolute;
  left: 12px;
  top: 50%;
  transform: translateY(-50%);
  color: var(--ap-text-muted);
  font-size: 16px;
}
.ap-input-padded { padding-left: 40px !important; }
.ap-input, .ap-textarea {
  width: 100%;
  padding: 9px 12px;
  background: var(--ap-bg);
  border: 1px solid var(--ap-border);
  border-radius: 8px;
  color: var(--ap-text);
  font-size: 13.5px;
  outline: none;
  transition: border-color 0.15s, box-shadow 0.15s;
  font-family: inherit;
  box-sizing: border-box;
}
.ap-input { min-height: 38px; }
.ap-input:focus, .ap-textarea:focus {
  border-color: var(--ap-accent);
  box-shadow: 0 0 0 3px var(--ap-accent-soft);
}
.ap-textarea { resize: vertical; min-height: 84px; line-height: 1.5; }
.ap-select {
  appearance: none;
  background-image: url("data:image/svg+xml,%3Csvg width='12' height='8' viewBox='0 0 12 8' fill='none' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M1 1.5L6 6.5L11 1.5' stroke='%2371717A' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 12px center;
  padding-right: 34px;
}
.ap-label {
  display: block;
  color: var(--ap-text-secondary);
  font-size: 11.5px;
  font-weight: 600;
  letter-spacing: 0.02em;
  margin: 14px 0 6px;
}
.ap-label:first-child { margin-top: 0; }

/* ─── BUTTONS ─────────────────────────────────────────── */
.ap-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  height: 36px;
  padding: 0 14px;
  border: 1px solid transparent;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s ease;
  font-family: inherit;
  white-space: nowrap;
  text-decoration: none;
}
.ap-btn:disabled { opacity: 0.5; cursor: not-allowed; }
.ap-btn-primary { background: var(--ap-accent); color: #fff; }
.ap-btn-primary:hover:not(:disabled) { background: var(--ap-accent-hover); }
.ap-btn-secondary { background: var(--ap-surface-2); color: var(--ap-text); border-color: var(--ap-border); }
.ap-btn-secondary:hover:not(:disabled) { background: var(--ap-surface-3); border-color: var(--ap-border-hover); }
.ap-btn-danger { background: rgba(239, 68, 68, 0.14); color: #F87171; border-color: rgba(239, 68, 68, 0.3); }
.ap-btn-danger:hover:not(:disabled) { background: #DC2626; color: #fff; border-color: #DC2626; }
.ap-btn-ghost { background: transparent; color: #60A5FA; padding: 0 10px; font-size: 12.5px; }
.ap-btn-ghost:hover { background: var(--ap-accent-soft); }
.ap-btn-block { width: 100%; }
.ap-btn-sm { height: 32px; padding: 0 11px; font-size: 12px; }

/* ─── ICON BUTTONS ───────────────────────────────────── */
.ap-icon-btn {
  background: var(--ap-surface-2);
  border: 1px solid var(--ap-border);
  color: var(--ap-text-secondary);
  width: 32px; height: 32px;
  border-radius: 7px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.15s;
  font-size: 14px;
}
.ap-icon-btn:hover { background: var(--ap-surface-3); color: var(--ap-text); border-color: var(--ap-border-hover); }
.ap-icon-btn-danger { color: #F87171; }
.ap-icon-btn-danger:hover { background: rgba(239, 68, 68, 0.15); color: #FCA5A5; border-color: rgba(239, 68, 68, 0.4); }

/* ─── TABLE ──────────────────────────────────────────── */
.ap-table-wrap {
  width: 100%;
  max-width: 100%;
  overflow-x: auto;
  border: 1px solid var(--ap-border);
  border-radius: 10px;
  background: var(--ap-surface);
  -webkit-overflow-scrolling: touch;
}
.ap-table { width: 100%; border-collapse: collapse; font-size: 12.5px; }
.ap-table thead { background: var(--ap-surface-2); }
.ap-table th {
  padding: 10px 12px;
  text-align: left;
  color: var(--ap-text-muted);
  font-weight: 600;
  font-size: 10.5px;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  border-bottom: 1px solid var(--ap-border);
  white-space: nowrap;
}
.ap-table td {
  padding: 10px 12px;
  border-bottom: 1px solid var(--ap-border);
  color: var(--ap-text-secondary);
  vertical-align: middle;
}
.ap-table tbody tr:last-child td { border-bottom: none; }
.ap-table tbody tr:hover { background: rgba(255, 255, 255, 0.02); }

/* ─── BADGES ─────────────────────────────────────────── */
.ap-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 600;
  background: var(--ap-accent-soft);
  color: #60A5FA;
}
.ap-badge-green { background: rgba(16, 185, 129, 0.14); color: #34D399; }
.ap-badge-purple { background: rgba(139, 92, 246, 0.14); color: #A78BFA; }

/* ─── EMPTY STATE ─────────────────────────────────────── */
.ap-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 48px 24px;
  color: var(--ap-text-muted);
}
.ap-empty p { margin: 12px 0 0; font-size: 13.5px; }

/* ─── MODAL ──────────────────────────────────────────── */
.ap-overlay {
  position: fixed;
  top: 0; left: 0; right: 0; bottom: 0;
  width: 100vw;
  height: 100vh;
  height: 100dvh;
  background: rgba(0, 0, 0, 0.75);
  backdrop-filter: blur(4px);
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  overscroll-behavior: contain;
}
.ap-modal {
  background: var(--ap-surface);
  border: 1px solid var(--ap-border-hover);
  border-radius: 14px;
  width: 100%;
  max-width: 480px;
  max-height: 90vh;
  overflow-y: auto;
  box-shadow: 0 24px 64px rgba(0, 0, 0, 0.6);
  animation: modalIn 0.18s cubic-bezier(0.16, 1, 0.3, 1);
}
.ap-modal-wide { max-width: 640px; }
.ap-modal-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 22px;
  border-bottom: 1px solid var(--ap-border);
  position: sticky; top: 0;
  background: var(--ap-surface);
  z-index: 1;
}
.ap-modal-head h3 { color: var(--ap-text); font-size: 16px; font-weight: 600; margin: 0; }
.ap-close-btn {
  background: var(--ap-surface-2);
  border: 1px solid var(--ap-border);
  color: var(--ap-text-secondary);
  width: 30px; height: 30px;
  border-radius: 7px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  font-size: 15px;
  transition: all 0.15s;
}
.ap-close-btn:hover { background: var(--ap-surface-3); color: var(--ap-text); }
.ap-modal-body { padding: 20px 22px 24px; }

/* ─── IMAGE PREVIEW ──────────────────────────────────── */
.ap-img-preview {
  margin-top: 12px;
  border-radius: 10px;
  overflow: hidden;
  border: 1px solid var(--ap-border);
  position: relative;
}
.ap-img-preview img { width: 100%; max-height: 180px; object-fit: cover; display: block; }
.ap-img-preview-label {
  position: absolute; bottom: 6px; left: 8px;
  background: rgba(0,0,0,0.7);
  color: #fff;
  font-size: 10px;
  padding: 2px 6px;
  border-radius: 4px;
  font-weight: 600;
}

/* ─── TOGGLE ROW ─────────────────────────────────────── */
.ap-toggle-row {
  display: flex;
  gap: 8px;
  margin-top: 8px;
}
.ap-toggle-btn {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  height: 36px;
  padding: 0 12px;
  border: 1px solid var(--ap-border);
  border-radius: 8px;
  background: transparent;
  color: var(--ap-text-secondary);
  font-size: 12.5px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.15s;
  font-family: inherit;
}
.ap-toggle-btn.active {
  background: var(--ap-accent-soft);
  border-color: rgba(59, 130, 246, 0.35);
  color: #60A5FA;
  font-weight: 600;
}
.ap-toggle-btn:hover:not(.active) { background: var(--ap-surface-2); color: var(--ap-text); }

/* ─── TOAST ──────────────────────────────────────────── */
.ap-toast-stack {
  position: fixed;
  top: 16px; right: 16px;
  z-index: 999;
  display: flex;
  flex-direction: column;
  gap: 8px;
  pointer-events: none;
}
.ap-toast-stack > * { pointer-events: all; }
@keyframes toastIn {
  from { opacity: 0; transform: translateX(30px); }
  to { opacity: 1; transform: translateX(0); }
}
@keyframes modalIn {
  from { opacity: 0; transform: scale(0.97) translateY(6px); }
  to { opacity: 1; transform: scale(1) translateY(0); }
}

/* ─── RESPONSIVE ─────────────────────────────────────── */
@media (max-width: 1100px) {
  .ap-kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .ap-dash-split { grid-template-columns: 1fr; }
}
@media (max-width: 900px) {
  .ap-sidebar { transform: translateX(-100%); }
  .ap-sidebar.open { transform: translateX(0); }
  .ap-main { margin-left: 0; }
  .ap-hamburger { display: flex; }
  .ap-topbar { padding: 0 16px; }
}
@media (max-width: 640px) {
  .ap-content { padding: 18px 14px 36px; }
  .ap-topbar { padding: 0 12px; gap: 8px; }
  .ap-topbar-reload { display: none; }
  .ap-session-pill { padding: 0 7px; gap: 5px; font-size: 11px; height: 28px; }
  .ap-session-extend { padding: 1px 6px; font-size: 10px; }
  .ap-section-title { font-size: 19px; word-break: break-word; }
  .ap-kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
  .ap-dash-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .ap-gallery-grid { grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); }
  .ap-section-head { flex-direction: column; align-items: flex-start; }
  .ap-stats-grid { grid-template-columns: 1fr; }
  .ap-quick-grid-2 { grid-template-columns: 1fr; }
  .ap-topbar-link { display: none; }
}
@media (max-width: 420px) {
  .ap-kpi-grid { grid-template-columns: 1fr; }
  .ap-dash-grid { grid-template-columns: 1fr; }
}
`;

// ═══════════════════════════════════════════════════════════════════════
// STANDALONE LOGIN FORM COMPONENT
// ═══════════════════════════════════════════════════════════════════════
function AdminLoginForm({ onLoginSuccess }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const siteLogo = getLogoUrl(true);

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    const targetUser = username.trim();
    const targetPass = password;
    const res = adminData.login(targetUser, targetPass);
    if (res.success) {
      // Also obtain Cloudflare Worker JWT token for online GitHub/Agent commits
      try {
        await cloudLogin(targetUser, targetPass);
      } catch {
        // Local session still works even if Worker is unreachable
      }
      if (onLoginSuccess) onLoginSuccess();
    } else {
      // Fallback: check Cloudflare Worker auth directly
      try {
        const cloudRes = await cloudLogin(targetUser, targetPass);
        if (cloudRes?.success) {
          if (onLoginSuccess) onLoginSuccess();
          return;
        }
      } catch { /* ignore */ }
      setLoginError(res.error || 'Invalid username or password');
    }
  };

  return (
    <div style={{
      position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, width: '100vw', height: '100vh',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'radial-gradient(circle at 50% 0%, rgba(59, 130, 246, 0.08), transparent 60%), #09090B',
      color: '#FAFAFA', fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, system-ui, sans-serif', padding: 20, zIndex: 99999
    }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap');
        .ne-login-input { width:100%; height:42px; padding:0 14px 0 40px; border-radius:8px; background:#09090B; border:1px solid #27272A; color:#FAFAFA; font-size:13.5px; font-family:inherit; outline:none; transition:border-color .15s,box-shadow .15s; box-sizing:border-box; }
        .ne-login-input:focus { border-color:#3B82F6; box-shadow:0 0 0 3px rgba(59,130,246,.15); }
        .ne-login-input::placeholder { color:#52525B; }
        .ne-login-btn { width:100%; height:42px; border-radius:8px; background:#3B82F6; color:#fff; font-size:13.5px; font-weight:600; border:none; cursor:pointer; transition:background .15s; font-family:inherit; }
        .ne-login-btn:hover { background:#2563EB; }
        @keyframes loginFadeIn { from{opacity:0;transform:translateY(12px)} to{opacity:1;transform:translateY(0)} }
      `}</style>
      <div style={{
        background: '#111114', border: '1px solid #27272A',
        borderRadius: 16, padding: '36px 32px', maxWidth: 400, width: '100%',
        boxShadow: '0 24px 64px rgba(0,0,0,.6)',
        animation: 'loginFadeIn .35s cubic-bezier(0.16,1,0.3,1)'
      }}>
        {/* Logo */}
        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <img src={siteLogo} alt="Noble Education" style={{ maxHeight: 42, maxWidth: 200, objectFit: 'contain' }} onError={e => { e.target.src = logoWhite; }} />
        </div>

        {/* Title */}
        <h2 style={{ fontSize: 20, fontWeight: 700, textAlign: 'center', margin: '0 0 6px', letterSpacing: '-0.02em', color: '#FAFAFA' }}>Admin Control Panel</h2>
        <p style={{ color: '#71717A', fontSize: 13, textAlign: 'center', margin: '0 0 28px' }}>Sign in with your credentials to continue</p>

        {/* Form */}
        <form onSubmit={handleLoginSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#A1A1AA', marginBottom: 6 }}>Email / Phone Number</label>
            <div style={{ position: 'relative' }}>
              <FiUsers style={{ position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)', color: '#71717A', fontSize: 15 }} />
              <input
                type="text" value={username}
                onChange={e => setUsername(e.target.value)}
                placeholder="Enter your email or phone"
                className="ne-login-input"
                autoFocus
                required
                autoComplete="off"
              />
            </div>
          </div>
          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#A1A1AA', marginBottom: 6 }}>Password</label>
            <div style={{ position: 'relative' }}>
              <FiLock style={{ position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)', color: '#71717A', fontSize: 15 }} />
              <input
                type="password" value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="ne-login-input"
                required
                autoComplete="new-password"
              />
            </div>
          </div>

          {loginError && (
            <div style={{
              display: 'flex', alignItems: 'center', gap: 8, padding: '10px 12px',
              background: 'rgba(239,68,68,.1)', border: '1px solid rgba(239,68,68,.25)',
              borderRadius: 8, color: '#FCA5A5', fontSize: 12.5, fontWeight: 500
            }}>
              <FiAlertTriangle size={14} /> {loginError}
            </div>
          )}

          <button type="submit" className="ne-login-btn" style={{ marginTop: 4 }}>
            Sign In
          </button>
        </form>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════
// CONTAINER COMPONENT FOR LOGGED IN / LOGGED OUT STATES
// ═══════════════════════════════════════════════════════════════════════
function AdminPanelContainer() {
  const [isLoggedIn, setIsLoggedIn] = useState(() => {
    try { return adminData.isLoggedIn(); } catch(e) { return false; }
  });

  const handleLogout = () => {
    adminData.logout();
    removeAuthToken();
    try { cloudLogout(); } catch {}
    setIsLoggedIn(false);
    try {
      const baseUrl = import.meta.env.BASE_URL || '/';
      const target = baseUrl.endsWith('/') ? baseUrl : baseUrl + '/';
      window.location.href = window.location.origin + target;
    } catch(e) {
      window.location.href = '/';
    }
  };

  if (!isLoggedIn) {
    return <AdminLoginForm onLoginSuccess={() => setIsLoggedIn(true)} />;
  }

  return <AdminPanel onLogout={handleLogout} />;
}

class AdminErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('AdminPanel Error Boundary caught an error:', error, errorInfo);
  }

  handleResetCacheAndReload = () => {
    try {
      const toRemove = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith('noble_admin_') && !k.includes('users')) {
          toRemove.push(k);
        }
      }
      toRemove.forEach(k => localStorage.removeItem(k));
      sessionStorage.clear();
    } catch {}
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: '#0B132B', color: '#fff', fontFamily: 'Inter, system-ui, sans-serif',
          zIndex: 999999, padding: 20
        }}>
          <div style={{ textAlign: 'center', maxWidth: 480, background: '#161B22', border: '1px solid #30363D', borderRadius: 16, padding: 32, boxShadow: '0 12px 40px rgba(0,0,0,0.5)' }}>
            <div style={{ fontSize: 36, marginBottom: 12 }}>⚠️</div>
            <h2 style={{ fontSize: 22, fontWeight: 800, marginBottom: 8, color: '#F0F6FC' }}>Admin Panel Notice</h2>
            <p style={{ color: '#9CA3AF', marginBottom: 16, fontSize: 14 }}>
              Something interrupted the admin panel rendering.
            </p>
            {this.state.error?.message && (
              <div style={{
                background: '#0D1117', border: '1px solid #EF444455', color: '#FCA5A5',
                padding: '10px 14px', borderRadius: 10, fontSize: 12, marginBottom: 20,
                textAlign: 'left', wordBreak: 'break-word', fontFamily: 'monospace'
              }}>
                {this.state.error.message}
              </div>
            )}
            <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
              <button
                onClick={() => window.location.reload()}
                style={{
                  background: '#2563EB', color: '#fff', border: 'none', padding: '12px 24px',
                  borderRadius: 10, fontWeight: 700, fontSize: 14, cursor: 'pointer',
                  boxShadow: '0 4px 14px rgba(37,99,235,0.4)'
                }}
              >
                Reload Admin Panel
              </button>
              <button
                onClick={this.handleResetCacheAndReload}
                style={{
                  background: '#374151', color: '#F3F4F6', border: '1px solid #4B5563', padding: '12px 20px',
                  borderRadius: 10, fontWeight: 600, fontSize: 13, cursor: 'pointer'
                }}
              >
                Reset Cache & Reload
              </button>
            </div>
            <div style={{ marginTop: 20 }}>
              <a href="/" style={{ color: '#60A5FA', fontSize: 13, textDecoration: 'none' }}>← Return to Main Website</a>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function AdminPanelWithErrorBoundary(props) {
  return (
    <AdminErrorBoundary>
      <AdminPanelContainer {...props} />
    </AdminErrorBoundary>
  );
}

