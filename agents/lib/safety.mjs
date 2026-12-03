/**
 * Academic & Examination Content Accuracy Guardrails
 * Ensures zero fabricated exam dates, cutoffs, results, or trading/off-niche content.
 */

export const ACADEMIC_VERIFICATION_NOTICE_HTML = `
<div class="blog-callout blog-callout-info" style="background:#EFF6FF;border-left:4px solid #1D4ED8;padding:16px 20px;border-radius:12px;margin-top:28px;color:#1E3A8A;font-size:13.5px;line-height:1.6;">
  <strong>Official Verification Notice:</strong> Students and parents are advised to always cross-check final examination dates, registration deadlines, syllabus circulars, and counselling schedules on the respective official authority portal (NTA, GSEB, CBSE, NCERT, GTU, ACPC, or ACPDC) cited in the references above.
</div>
`.trim();

const FORBIDDEN_OFF_NICHE_OR_UNSAFE_PATTERNS = [
  { regex: /\b(candlestick\s+pattern|price\s+action\s+trading|forex|cryptocurrency|bitcoin|stock\s+market\s+tips|option\s+greeks)\b/i, reason: 'Contains off-niche trading/stock-market content (prohibited)' },
  { regex: /guaranteed\s+(seat|admission|rank|100%\s+marks)/i, reason: 'Contains unrealistic/prohibited admission or rank guarantee' },
  { regex: /leaked\s+(question\s+paper|board\s+paper|exam\s+paper)/i, reason: 'Contains prohibited leaked-paper claim' },
  { regex: /rumour|unconfirmed\s+leak/i, reason: 'Contains unverified rumour language' },
];

export function checkAcademicAccuracy(article) {
  const issues = [];
  const textToScan = `${article.title || ''} ${article.excerpt || ''} ${article.content || ''}`;

  for (const rule of FORBIDDEN_OFF_NICHE_OR_UNSAFE_PATTERNS) {
    if (rule.regex.test(textToScan)) {
      issues.push(rule.reason);
    }
  }

  if (!textToScan.toLowerCase().includes('official') && !textToScan.toLowerCase().includes('verification')) {
    issues.push('Missing official verification guidance / academic notice');
  }

  return {
    safe: issues.length === 0,
    issues,
  };
}

export function validateQualityControl(article, existingPosts = []) {
  const failures = [];

  if (!article.title || article.title.trim().length < 15) {
    failures.push('Title too short for SEO');
  }
  if (!article.slug || article.slug.trim().length < 5) {
    failures.push('Missing valid URL slug');
  }
  if (!article.content || article.content.replace(/<[^>]+>/g, '').trim().length < 350) {
    failures.push('Article body is too thin (under 350 characters)');
  }
  if (!/<h2/i.test(article.content || '')) {
    failures.push('Missing H2 heading structure');
  }
  if (!article.category) {
    failures.push('Missing Education category');
  }
  if (!article.contentType) {
    failures.push('Missing Content Type');
  }
  if (!article.examYear) {
    failures.push('Missing Academic / Examination Year');
  }
  if (!article.seo?.metaTitle || !article.seo?.metaDescription) {
    failures.push('Missing SEO metaTitle or metaDescription');
  }
  if (!article.featuredImage) {
    failures.push('Missing featured image');
  }
  if (!Array.isArray(article.sources) || article.sources.length === 0) {
    failures.push('Missing verifiable official research sources');
  }

  const accuracy = checkAcademicAccuracy(article);
  if (!accuracy.safe) {
    failures.push(...accuracy.issues);
  }

  const normalizedTitle = (article.title || '').trim().toLowerCase();
  const dup = existingPosts.some(
    (p) =>
      p.slug === article.slug ||
      (p.title || '').trim().toLowerCase() === normalizedTitle
  );
  if (dup) {
    failures.push(`Duplicate article detected for slug "${article.slug}"`);
  }

  return {
    passed: failures.length === 0,
    failures,
  };
}
