// Mirrors src/lib/types.ts DiscoveryResult on the frontend.
// Keeping this in one place means every connector returns the exact same shape.

export function extractEligibility(text = '') {
  const t = text.toLowerCase();
  const requirements = [];
  if (t.includes('18+')) requirements.push('18+');
  if (t.includes('student')) requirements.push('Student');
  if (requirements.length === 0) requirements.push('Open Entry');
  return requirements;
}

export function detectStudyType(title = '') {
  const t = title.toLowerCase();
  if (t.includes('focus group')) return 'focus_group';
  if (t.includes('usability')) return 'usability_test';
  if (t.includes('beta')) return 'beta_test';
  if (t.includes('academic') || t.includes('research study') || t.includes('irb')) return 'academic_study';
  if (t.includes('interview')) return 'interview';
  if (t.includes('clinical trial')) return 'clinical_trial';
  if (t.includes('market research')) return 'market_research';
  if (t.includes('survey')) return 'survey';
  return 'general';
}

export function detectCompensation(text = '') {
  const t = text.toLowerCase();
  const dollarMatch = text.match(/\$\d+(\.\d{2})?/);
  if (dollarMatch || t.includes('paid') || t.includes('gift card') || t.includes('compensat')) {
    return {
      type: t.includes('gift card') ? 'gift_card' : 'cash',
      amount: dollarMatch ? dollarMatch[0] : 'Paid',
      details: 'Mentioned in listing'
    };
  }
  if (t.includes('unpaid') || t.includes('volunteer')) {
    return { type: 'unpaid', details: 'Explicitly unpaid / volunteer' };
  }
  return { type: 'unknown', details: 'Check source for compensation details' };
}

export function makeResult({
  id,
  title,
  content_preview,
  full_visible_text,
  source_platform,
  source_url,
  author,
  timestamp,
  tags = [],
  location,
  institution,
  engagement_metrics,
  extraction_confidence_score = 0.75,
  requires_launch = false
}) {
  const textForDetection = `${title} ${content_preview || ''}`;
  return {
    id,
    title,
    content_preview,
    full_visible_text,
    source_platform,
    source_url,
    author,
    timestamp,
    compensation: detectCompensation(textForDetection),
    study_type: detectStudyType(title),
    eligibility_requirements: extractEligibility(textForDetection),
    urgency_score: 50,
    engagement_metrics,
    tags,
    language: 'English',
    location,
    institution,
    extraction_confidence_score,
    source_verified: true,
    requires_launch
  };
}
