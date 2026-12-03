/**
 * Financial Education & Content Safety Guardrails
 * Enforces SEBI-aligned educational boundaries and quality-control checks.
 */

export const EDUCATIONAL_DISCLAIMER_HTML = `
<div class="blog-callout blog-callout-warning" style="background:#FEF3C7;border-left:4px solid #D97706;padding:16px 20px;border-radius:12px;margin-top:28px;color:#78350F;font-size:13.5px;line-height:1.6;">
  <strong>Educational Disclaimer:</strong> This article is published strictly for educational and informational purposes only. It does not constitute personalised investment advice, stock tips, trading signals, or a recommendation to buy, sell, or hold any security or derivative. Trading and investing in financial markets involve substantial risk of loss. Always conduct your own research and consult a SEBI-registered financial advisor before making investment decisions.
</div>
`.trim();

const FORBIDDEN_PATTERNS = [
  { regex: /guaranteed\s+(profit|returns|income)/i, reason: 'Contains prohibited guaranteed profit/return claim' },
  { regex: /100%\s+(accurate|sure|winning|profit)/i, reason: 'Contains prohibited 100% accuracy/profit claim' },
  { regex: /fixed\s+monthly\s+returns/i, reason: 'Contains prohibited fixed return promise' },
  { regex: /buy\s+now\s+target\s+\d+/i, reason: 'Contains personalised buy/target trading signal' },
  { regex: /sure\s*shot\s*(call|tip|signal)/i, reason: 'Contains prohibited sure-shot trading tip language' },
];

export function checkFinancialSafety(article) {
  const issues = [];
  const textToScan = `${article.title || ''} ${article.excerpt || ''} ${article.content || ''}`;

  for (const rule of FORBIDDEN_PATTERNS) {
    if (rule.regex.test(textToScan)) {
      issues.push(rule.reason);
    }
  }

  if (!textToScan.toLowerCase().includes('educational') && !textToScan.toLowerCase().includes('disclaimer')) {
    issues.push('Missing educational context / risk disclaimer');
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
  if (!article.seo?.metaTitle || !article.seo?.metaDescription) {
    failures.push('Missing SEO metaTitle or metaDescription');
  }
  if (!article.featuredImage) {
    failures.push('Missing featured image');
  }
  if (!Array.isArray(article.sources) || article.sources.length === 0) {
    failures.push('Missing verifiable research sources');
  }

  const safety = checkFinancialSafety(article);
  if (!safety.safe) {
    failures.push(...safety.issues);
  }

  // Duplicate check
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
