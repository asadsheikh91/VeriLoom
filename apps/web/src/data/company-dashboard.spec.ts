/**
 * Company Dashboard spec (paste/replace with your JSON when ready).
 * Includes a dedicated `postAJob` section (not in original template).
 */
export const companyDashboardSpec = {
  project: {
    name: 'SkillProof',
    page: 'Company Dashboard',
    userType: 'company',
  },
  theme: {
    style: 'modern_saas_dashboard',
    layout: 'sidebar_with_analytics_panels',
    background: {
      type: 'lime_gradient',
      colors: ['#eaffc7', '#c7f36b', '#92d83e'],
      effect: 'soft_fade',
      decorations: ['blur_orbs', 'dot_grid', 'abstract_waves'],
    },
    colors: {
      primary: '#84cc16',
      primaryDark: '#65a30d',
      primarySoft: '#d9f99d',
      secondary: '#22c55e',
      accent: '#facc15',
      text: '#1f2937',
      subtext: '#6b7280',
      card: '#ffffff',
      border: '#e5e7eb',
      success: '#16a34a',
      warning: '#eab308',
      info: '#3b82f6',
    },
    typography: {
      headingFont: 'Inter',
      bodyFont: 'Inter',
      headingWeight: 700,
      bodyWeight: 400,
    },
    effects: {
      cardRadius: '24px',
      buttonRadius: '16px',
      cardShadow: '0 18px 40px rgba(0,0,0,0.10)',
      softBorder: true,
    },
  },
  layout: {
    type: 'dashboard',
    maxWidth: '1440px',
    padding: '24px',
    headerHeight: '88px',
    sidebarWidth: '240px',
    contentGrid: { columns: 12, gap: '24px' },
  },
  header: {
    show: true,
    brand: { logoIcon: 'shield_check', logoText: 'SkillProof' },
    actions: [
      { type: 'icon_button', icon: 'bell', label: 'Notifications' },
      { type: 'icon_button', icon: 'mail', label: 'Inbox', badge: 2 },
      { type: 'icon_button', icon: 'message_square', label: 'Messages' },
      { type: 'profile_button', name: 'Company user', avatarType: 'initials_circle' },
    ],
  },
  sidebar: {
    show: true,
    brandArea: true,
    menu: [
      { label: 'Dashboard', icon: 'layout_dashboard', href: '/dashboard/company', active: true },
      { label: 'Post a Job', icon: 'plus_circle', href: '/dashboard/company#post-job' },
      { label: 'Candidates', icon: 'users', href: '/dashboard/company/candidates' },
      { label: 'Company Profile', icon: 'building_2', href: '/dashboard/company/profile' },
    ],
    secondaryMenu: [
      { label: 'Settings', icon: 'settings', href: '/dashboard/company/profile' },
      { label: 'Log Out', icon: 'log_out', href: '/logout' },
    ],
  },
  mainContent: {
    topSection: {
      welcomeCard: {
        title: 'Welcome back, {companyName}!',
        subtitle: 'Manage hiring, review verified skills, and grow your talent pipeline.',
      },
      statsCards: [
        { title: 'Active job posts', value: 4, icon: 'briefcase', color: 'primary' },
        { title: 'Candidates in pipeline', value: 0, icon: 'users', color: 'info' },
        { title: 'Profiles reviewed', value: 12, icon: 'badge_check', color: 'secondary' },
      ],
    },
    postAJob: {
      id: 'post-job',
      title: 'Post a Job',
      subtitle:
        'Create a new role on SkillProof. Candidates with matching verified skills will be able to discover your posting.',
      fields: [
        { type: 'text', name: 'jobTitle', label: 'Job title', placeholder: 'e.g. Senior Frontend Engineer', required: true },
        { type: 'select', name: 'track', label: 'Primary skill track', required: true, options: ['Engineering', 'Design', 'Data', 'Product', 'Other'] },
        { type: 'text', name: 'location', label: 'Location', placeholder: 'Remote, hybrid, or city', required: false },
        { type: 'select', name: 'employmentType', label: 'Employment type', required: true, options: ['Full-time', 'Part-time', 'Contract', 'Internship'] },
        { type: 'textarea', name: 'description', label: 'Role description', placeholder: 'What will they build? What verified skills matter?', required: true, rows: 5 },
      ],
      submitButton: { label: 'Publish job listing', style: 'primary_full' },
      note: 'Listings are stored locally in this demo until a jobs API is connected.',
    },
    centerPanels: [
      {
        type: 'analytics_card',
        id: 'hiring-pipeline',
        title: 'Hiring pipeline',
        progressBars: [
          { label: 'New applicants', value: 35, color: '#84cc16' },
          { label: 'Skill review', value: 55, color: '#65a30d' },
          { label: 'Interview stage', value: 25, color: '#22c55e' },
        ],
      },
      {
        type: 'list_card',
        id: 'recent-activity',
        title: 'Recent activity',
        items: [
          { text: 'Compared two backend candidates', time: 'Today', icon: 'users' },
          { text: 'Saved profile: Jordan M.', time: 'Yesterday', icon: 'badge_check' },
          { text: 'Updated company profile', time: '3d ago', icon: 'building_2' },
        ],
      },
    ],
    rightSidebarPanels: [
      {
        type: 'list_card',
        id: 'shortlist',
        title: 'Shortlist',
        items: [
          { name: 'Alex Carter', track: 'Full-stack', color: 'primary' },
          { name: 'Sam Lee', track: 'Data', color: 'info' },
          { name: 'Riley Chen', track: 'Design', color: 'accent' },
        ],
        footerLink: { label: 'View all candidates', href: '/dashboard/company/candidates' },
      },
      {
        type: 'list_card',
        id: 'upcoming',
        title: 'Upcoming',
        items: [
          { title: 'Panel interview', detail: 'Thu 2:00 PM', color: 'warning' },
          { title: 'Task review deadline', detail: 'Fri EOD', color: 'info' },
        ],
      },
    ],
  },
} as const;
