import type { ResourceConfig } from './components/ResourcePage';

export const jobsConfig: ResourceConfig = {
  key: 'jobs',
  title: 'Jobs & recruitment',
  singular: 'Job',
  description: 'Manage official recruitment notices, deadlines, eligibility and application links. Publishing a job materialises its calendar events.',
  endpoint: '/api/admin/jobs',
  searchPlaceholder: 'Search title, organization, slug…',
  emptyText: 'Create a manual job notice or collect from official sources.',
  filters: [
    { name: 'status', label: 'statuses', optionsKey: 'job_statuses' },
    { name: 'job_type', label: 'types', optionsKey: 'job_types' },
    { name: 'category', label: 'categories', optionsKey: 'job_categories' },
    { name: 'district', label: 'districts', optionsKey: 'districts' },
  ],
  columns: [
    { key: 'title', label: 'Notification', type: 'main', sub: 'organization', width: '32%' },
    { key: 'status', label: 'Status', type: 'badge', width: 92 },
    { key: 'job_type', label: 'Type', type: 'badge', width: 104 },
    { key: 'deadline', label: 'Deadline', type: 'date', width: 104 },
    { key: 'vacancies', label: 'Posts', type: 'number', width: 66, align: 'right' },
    { key: 'source_url', label: 'Source', type: 'link', width: 112 },
    { key: 'created_at', label: 'Added', type: 'datetime', width: 132 },
  ],
  fields: [
    { name: 'title', label: 'Notification title', type: 'text', required: true, full: true, section: 'Notice' },
    { name: 'slug', label: 'Slug', type: 'text', help: 'Leave blank to generate from the title.' },
    { name: 'status', label: 'Status', type: 'select', optionsKey: 'job_statuses', defaultValue: 'pending' },
    { name: 'job_type', label: 'Job type', type: 'select', optionsKey: 'job_types', defaultValue: 'government' },
    { name: 'notice_type', label: 'Notice type', type: 'select', optionsKey: 'notice_types', help: 'Locked in evidence when set; leave empty to auto-classify.' },
    { name: 'job_category', label: 'Recruitment category', type: 'select', optionsKey: 'job_categories' },
    { name: 'organization', label: 'Organization', type: 'text' },
    { name: 'post_name', label: 'Post name', type: 'text' },
    { name: 'advertisement_no', label: 'Advertisement no.', type: 'text' },
    { name: 'vacancies', label: 'Total vacancies', type: 'number' },
    { name: 'district_slug', label: 'District', type: 'select', optionsKey: 'districts' },
    { name: 'source_id', label: 'Registered source', type: 'select', optionsKey: 'sources' },
    { name: 'confidence', label: 'Confidence (0–1)', type: 'number', defaultValue: 0.85 },
    { name: 'translation_status', label: 'Translation status', type: 'select', optionsKey: 'translation_statuses' },
    { name: 'application_start', label: 'Application start', type: 'date' },
    { name: 'deadline', label: 'Application deadline', type: 'date' },
    { name: 'title_bn', label: 'Title (Bangla)', type: 'text', full: true, section: 'Details' },
    { name: 'qualification', label: 'Qualification', type: 'textarea', full: true },
    { name: 'age_limit', label: 'Age limit', type: 'text' },
    { name: 'salary', label: 'Salary / pay scale', type: 'text' },
    { name: 'fee', label: 'Application fee', type: 'text' },
    { name: 'experience', label: 'Experience', type: 'textarea', full: true },
    { name: 'selection_process', label: 'Selection process', type: 'textarea', full: true },
    { name: 'notification_url', label: 'Official notification URL', type: 'url', full: true, section: 'Official links' },
    { name: 'apply_url', label: 'Apply URL', type: 'url', full: true },
    { name: 'source_url', label: 'Source URL', type: 'url', full: true },
    { name: 'evidence', label: 'Evidence JSON (advanced)', type: 'json', full: true, help: 'Leave as {} unless corrections to extracted evidence are needed.' },
  ],
};

export const adsConfig: ResourceConfig = {
  key: 'ads',
  title: 'Advertisements',
  singular: 'Advertisement',
  description: 'Review, approve and place local advertisements. Homepage placements require an approved plan and appear in the homepage rail.',
  endpoint: '/api/admin/ads',
  searchPlaceholder: 'Search title, description, slug…',
  emptyText: 'Create an advertisement or approve a submitted listing.',
  filters: [
    { name: 'status', label: 'statuses', optionsKey: 'ad_statuses' },
    { name: 'placement', label: 'placements', optionsKey: 'placements' },
    { name: 'plan', label: 'plans', optionsKey: 'plans' },
    { name: 'category', label: 'categories', optionsKey: 'ad_categories' },
    { name: 'district', label: 'districts', optionsKey: 'districts' },
  ],
  columns: [
    { key: 'title', label: 'Advertisement', type: 'main', sub: 'business_name', width: '28%' },
    { key: 'status', label: 'Status', type: 'badge', width: 92 },
    { key: 'plan', label: 'Plan', type: 'badge', width: 88 },
    { key: 'placement', label: 'Placement', type: 'badge', width: 108 },
    { key: 'valid_to', label: 'Valid to', type: 'date', width: 100 },
    {
      key: 'impressions', label: 'Impr / Clicks / Enq', width: 142,
      render: (row) => (
        <span className="mono" title="Impressions / Clicks / Enquiries">
          {Number(row.impressions || 0).toLocaleString()} / {Number(row.clicks || 0).toLocaleString()} / {Number(row.enquiries || 0).toLocaleString()}
        </span>
      ),
    },
  ],
  fields: [
    { name: 'title', label: 'Advertisement title', type: 'text', required: true, full: true, section: 'Placement' },
    { name: 'slug', label: 'Slug', type: 'text' },
    { name: 'status', label: 'Status', type: 'select', optionsKey: 'ad_statuses', defaultValue: 'pending' },
    { name: 'plan', label: 'Plan', type: 'select', optionsKey: 'plans', defaultValue: 'free' },
    { name: 'placement', label: 'Placement', type: 'select', optionsKey: 'placements', help: 'Homepage is reserved for approved paid placements.' },
    { name: 'translation_status', label: 'Translation status', type: 'select', optionsKey: 'translation_statuses' },
    { name: 'advertiser_id', label: 'Existing advertiser', type: 'select', optionsKey: 'advertisers', omitEmpty: true, help: 'Select an advertiser, or leave blank to use the business fields below.' },
    { name: 'business_name', label: 'Business name', type: 'text', help: 'Updates the linked advertiser when editing.' },
    { name: 'contact_name', label: 'Contact person', type: 'text' },
    { name: 'advertiser_email', label: 'Advertiser email', type: 'email' },
    { name: 'advertiser_phone', label: 'Advertiser phone', type: 'text' },
    { name: 'website', label: 'Business website', type: 'url', full: true },
    { name: 'description', label: 'Description', type: 'textarea', full: true, section: 'Creative & offer' },
    { name: 'title_bn', label: 'Title (Bangla)', type: 'text', full: true },
    { name: 'offer', label: 'Offer', type: 'text', full: true },
    { name: 'terms', label: 'Terms', type: 'textarea', full: true },
    { name: 'image_url', label: 'Image URL', type: 'url', full: true },
    { name: 'link_url', label: 'Destination link', type: 'url', full: true },
    { name: 'phone', label: 'Display phone', type: 'text' },
    { name: 'category', label: 'Category', type: 'select', optionsKey: 'ad_categories', section: 'Classification & validity' },
    { name: 'district_slug', label: 'District', type: 'select', optionsKey: 'districts' },
    { name: 'locality', label: 'Locality', type: 'text' },
    { name: 'valid_from', label: 'Valid from', type: 'date' },
    { name: 'valid_to', label: 'Valid to', type: 'date' },
  ],
};

export const advertisersConfig: ResourceConfig = {
  key: 'advertisers',
  title: 'Advertisers',
  singular: 'Advertiser',
  description: 'Local businesses and sponsors behind advertisements. Advertisers with live ads cannot be deleted until those ads are reassigned or removed.',
  endpoint: '/api/admin/advertisers',
  searchPlaceholder: 'Search business, contact, email, phone…',
  emptyText: 'Create an advertiser, or add one inline while creating an advertisement.',
  columns: [
    { key: 'business_name', label: 'Business', type: 'main', sub: 'contact_name', width: '30%' },
    { key: 'email', label: 'Email' },
    { key: 'phone', label: 'Phone' },
    { key: 'website', label: 'Website', type: 'link' },
    { key: 'ads_count', label: 'Ads', type: 'number', align: 'right', width: 70 },
  ],
  fields: [
    { name: 'business_name', label: 'Business name', type: 'text', required: true, full: true },
    { name: 'contact_name', label: 'Contact person', type: 'text' },
    { name: 'email', label: 'Email', type: 'email' },
    { name: 'phone', label: 'Phone', type: 'text' },
    { name: 'website', label: 'Website', type: 'url' },
  ],
};

export const educationConfig: ResourceConfig = {
  key: 'education',
  title: 'Education updates',
  singular: 'Education update',
  description: 'Admissions, notices and campus updates from verified institutions.',
  endpoint: '/api/admin/education',
  searchPlaceholder: 'Search title, organization, summary…',
  emptyText: 'No education updates yet.',
  filters: [
    { name: 'status', label: 'statuses', optionsKey: 'content_statuses' },
    { name: 'district', label: 'districts', optionsKey: 'districts' },
  ],
  columns: [
    { key: 'title', label: 'Update', type: 'main', sub: 'organization', width: '36%' },
    { key: 'status', label: 'Status', type: 'badge', width: 96 },
    { key: 'district_slug', label: 'District', width: 110 },
    { key: 'published_at', label: 'Published', type: 'datetime', width: 138 },
    { key: 'source_url', label: 'Source', type: 'link', width: 112 },
  ],
  fields: [
    { name: 'title', label: 'Title', type: 'text', required: true, full: true },
    { name: 'slug', label: 'Slug', type: 'text' },
    { name: 'status', label: 'Status', type: 'select', optionsKey: 'content_statuses', defaultValue: 'published' },
    { name: 'translation_status', label: 'Translation status', type: 'select', optionsKey: 'translation_statuses' },
    { name: 'organization', label: 'Institution / organization', type: 'text' },
    { name: 'district_slug', label: 'District', type: 'select', optionsKey: 'districts' },
    { name: 'published_at', label: 'Published at', type: 'datetime' },
    { name: 'source_url', label: 'Official source URL', type: 'url', full: true },
    { name: 'title_bn', label: 'Title (Bangla)', type: 'text', full: true },
    { name: 'summary', label: 'Summary', type: 'textarea', full: true },
  ],
};

export const schemesConfig: ResourceConfig = {
  key: 'schemes',
  title: 'Government schemes',
  singular: 'Scheme',
  description: 'Welfare schemes with eligibility, benefits and application documents. Always retain the official URL.',
  endpoint: '/api/admin/schemes',
  searchPlaceholder: 'Search schemes…',
  emptyText: 'No schemes recorded yet.',
  filters: [
    { name: 'status', label: 'statuses', optionsKey: 'content_statuses' },
    { name: 'district', label: 'districts', optionsKey: 'districts' },
  ],
  columns: [
    { key: 'title', label: 'Scheme', type: 'main', sub: 'summary', width: '38%' },
    { key: 'status', label: 'Status', type: 'badge', width: 96 },
    { key: 'district_slug', label: 'District', width: 110 },
    { key: 'official_url', label: 'Official page', type: 'link', width: 130 },
  ],
  fields: [
    { name: 'title', label: 'Scheme title', type: 'text', required: true, full: true },
    { name: 'slug', label: 'Slug', type: 'text' },
    { name: 'status', label: 'Status', type: 'select', optionsKey: 'content_statuses', defaultValue: 'published' },
    { name: 'translation_status', label: 'Translation status', type: 'select', optionsKey: 'translation_statuses' },
    { name: 'district_slug', label: 'District', type: 'select', optionsKey: 'districts' },
    { name: 'official_url', label: 'Official URL', type: 'url', full: true, help: 'Required for trust: link the government scheme page.' },
    { name: 'title_bn', label: 'Title (Bangla)', type: 'text', full: true },
    { name: 'summary', label: 'Summary', type: 'textarea', full: true },
    { name: 'eligibility', label: 'Eligibility', type: 'textarea', full: true },
    { name: 'benefits', label: 'Benefits', type: 'textarea', full: true },
    { name: 'documents', label: 'Required documents', type: 'textarea', full: true },
  ],
};

export const eventsConfig: ResourceConfig = {
  key: 'events',
  title: 'Events',
  singular: 'Event',
  description: 'Festivals, cultural programmes and public events across Tripura.',
  endpoint: '/api/admin/events',
  searchPlaceholder: 'Search title, venue, description…',
  emptyText: 'No events listed yet.',
  filters: [
    { name: 'status', label: 'statuses', optionsKey: 'content_statuses' },
    { name: 'district', label: 'districts', optionsKey: 'districts' },
  ],
  columns: [
    { key: 'title', label: 'Event', type: 'main', sub: 'venue', width: '36%' },
    { key: 'status', label: 'Status', type: 'badge', width: 96 },
    { key: 'starts_at', label: 'Starts', type: 'datetime', width: 138 },
    { key: 'district_slug', label: 'District', width: 110 },
    { key: 'source_url', label: 'Source', type: 'link', width: 112 },
  ],
  fields: [
    { name: 'title', label: 'Event title', type: 'text', required: true, full: true },
    { name: 'slug', label: 'Slug', type: 'text' },
    { name: 'status', label: 'Status', type: 'select', optionsKey: 'content_statuses', defaultValue: 'published' },
    { name: 'starts_at', label: 'Starts at', type: 'datetime' },
    { name: 'venue', label: 'Venue', type: 'text' },
    { name: 'district_slug', label: 'District', type: 'select', optionsKey: 'districts' },
    { name: 'source_url', label: 'Source URL', type: 'url', full: true },
    { name: 'description', label: 'Description', type: 'textarea', full: true },
  ],
};

export const tourismConfig: ResourceConfig = {
  key: 'tourism',
  title: 'Tourism destinations',
  singular: 'Destination',
  description: 'Verified destination records linked to their official source page.',
  endpoint: '/api/admin/tourism',
  searchPlaceholder: 'Search destinations…',
  emptyText: 'No destination records yet.',
  filters: [{ name: 'status', label: 'statuses', optionsKey: 'content_statuses' }],
  columns: [
    { key: 'title', label: 'Destination', type: 'main', sub: 'slug', width: '40%' },
    { key: 'status', label: 'Status', type: 'badge', width: 100 },
    { key: 'source_url', label: 'Official source', type: 'link', width: 150 },
  ],
  fields: [
    { name: 'title', label: 'Destination title', type: 'text', required: true, full: true },
    { name: 'slug', label: 'Slug', type: 'text' },
    { name: 'status', label: 'Status', type: 'select', optionsKey: 'content_statuses', defaultValue: 'pending' },
    { name: 'source_url', label: 'Official source URL', type: 'url', required: true, full: true },
  ],
};

export const districtsConfig: ResourceConfig = {
  key: 'districts',
  title: 'Districts',
  singular: 'District',
  description: 'Tripura districts used across news, jobs, ads, maps and user preferences. Referenced districts cannot be deleted.',
  endpoint: '/api/admin/districts',
  searchPlaceholder: 'Search districts…',
  emptyText: 'No districts yet.',
  columns: [
    { key: 'name', label: 'District', type: 'main', sub: 'slug', width: '28%' },
    { key: 'name_bn', label: 'Name (Bangla)' },
    { key: 'headquarters', label: 'Headquarters' },
    { key: 'official_website', label: 'Website', type: 'link' },
    {
      key: 'news_count', label: 'News / Jobs / Ads', width: 140,
      render: (row) => (
        <span className="mono">
          {Number(row.news_count || 0).toLocaleString()} / {Number(row.jobs_count || 0).toLocaleString()} / {Number(row.ads_count || 0).toLocaleString()}
        </span>
      ),
    },
  ],
  fields: [
    { name: 'name', label: 'District name', type: 'text', required: true },
    { name: 'slug', label: 'Slug', type: 'text', help: 'Leave blank to generate from the name.' },
    { name: 'name_bn', label: 'Name (Bangla)', type: 'text' },
    { name: 'headquarters', label: 'Headquarters', type: 'text' },
    { name: 'official_website', label: 'Official website', type: 'url', full: true },
    { name: 'description', label: 'Description', type: 'textarea', full: true },
  ],
};

export const categoriesConfig: ResourceConfig = {
  key: 'categories',
  title: 'Categories',
  singular: 'Category',
  description: 'News and advertisement taxonomy. Slugs must be unique within each kind.',
  endpoint: '/api/admin/categories',
  searchPlaceholder: 'Search categories…',
  emptyText: 'No categories yet.',
  limit: 100,
  filters: [{ name: 'kind', label: 'kinds', optionsKey: 'category_kinds' }],
  columns: [
    { key: 'name', label: 'Category', type: 'main', sub: 'slug', width: '34%' },
    { key: 'name_bn', label: 'Name (Bangla)' },
    { key: 'kind', label: 'Kind', type: 'badge', width: 130 },
  ],
  fields: [
    { name: 'kind', label: 'Kind', type: 'select', optionsKey: 'category_kinds', required: true, defaultValue: 'news' },
    { name: 'name', label: 'Name', type: 'text', required: true },
    { name: 'slug', label: 'Slug', type: 'text', help: 'Leave blank to generate from the name.' },
    { name: 'name_bn', label: 'Name (Bangla)', type: 'text' },
  ],
};

export const usersConfig: ResourceConfig = {
  key: 'users',
  title: 'Users & roles',
  singular: 'User',
  description: 'Accounts created through Google/Facebook sign-in. Promote trusted editors to admin; the last admin and your own account are protected.',
  endpoint: '/api/admin/users',
  searchPlaceholder: 'Search name or email…',
  emptyText: 'No user accounts found.',
  canCreate: false,
  filters: [{ name: 'role', label: 'roles', optionsKey: 'roles' }],
  columns: [
    { key: 'email', label: 'User', type: 'main', sub: 'name', width: '34%' },
    { key: 'role', label: 'Role', type: 'badge', width: 90 },
    { key: 'auth_provider', label: 'Sign-in', type: 'badge', width: 110 },
    { key: 'email_verified', label: 'Verified', type: 'bool', width: 84 },
    { key: 'created_at', label: 'Joined', type: 'datetime', width: 138 },
  ],
  fields: [
    { name: 'role', label: 'Role', type: 'select', optionsKey: 'roles', required: true, help: 'Admins can access this panel and every management endpoint.' },
    { name: 'name', label: 'Display name', type: 'text' },
    { name: 'lang', label: 'Preferred language', type: 'select', optionsKey: 'languages' },
  ],
};

export const logsConfig: ResourceConfig = {
  key: 'logs',
  title: 'System logs',
  singular: 'Log',
  description: 'Audit and maintenance events recorded by collection, SEO audits and other background work.',
  endpoint: '/api/admin/logs',
  searchPlaceholder: 'Search message or kind…',
  emptyText: 'No log entries yet.',
  canCreate: false,
  canEdit: false,
  canDelete: false,
  limit: 50,
  columns: [
    { key: 'kind', label: 'Kind', type: 'badge', width: 140 },
    { key: 'message', label: 'Message', type: 'main', width: '50%' },
    {
      key: 'meta', label: 'Details', width: '20%',
      render: (row) => row.meta && Object.keys(row.meta).length
        ? <span className="mono" title={JSON.stringify(row.meta)}>{JSON.stringify(row.meta).slice(0, 80)}</span>
        : <span style={{ color: 'var(--faint)' }}>—</span>,
    },
    { key: 'created_at', label: 'When', type: 'datetime', width: 140 },
  ],
  fields: [],
};
