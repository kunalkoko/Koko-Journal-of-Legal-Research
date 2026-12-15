import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Archive,
  Bell,
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Download,
  FileText,
  FolderOpen,
  History,
  Mail,
  Megaphone,
  Newspaper,
  RefreshCw,
  RotateCcw,
  Save,
  Shield,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
  XCircle,
} from 'lucide-react';
import { useJournal } from '../context/JournalContext';
import {
  EDITOR_PERMISSIONS,
  EDITOR_PERMISSION_LABELS,
  getRoleDisplayLabel,
  type AccountStatus,
  type BlogPost,
  type EditorAccessRequest,
  type EditorPermission,
  type FounderNotificationSettings,
  type Manuscript,
} from '../utils/journalLogic';

type FounderSubTab =
  | 'approval-centre'
  | 'content-vault'
  | 'editorial-team'
  | 'users-control'
  | 'audit-logs'
  | 'notifications-emails';

type ApprovalCategory =
  | 'research_papers'
  | 'legal_articles'
  | 'legal_blogs'
  | 'journal_issues'
  | 'announcements';

type VaultSection =
  | 'all_research_papers'
  | 'published_research_papers'
  | 'pending_research_papers'
  | 'all_legal_articles'
  | 'published_legal_articles'
  | 'pending_legal_articles'
  | 'all_blogs'
  | 'published_blogs'
  | 'pending_blogs'
  | 'drafts'
  | 'revisions_required'
  | 'rejected_submissions';

const VAULT_TABS: Array<{ id: VaultSection; label: string }> = [
  { id: 'all_research_papers', label: 'All Research Papers' },
  { id: 'published_research_papers', label: 'Published Research Papers' },
  { id: 'pending_research_papers', label: 'Pending Research Papers' },
  { id: 'all_legal_articles', label: 'All Legal Articles' },
  { id: 'published_legal_articles', label: 'Published Legal Articles' },
  { id: 'pending_legal_articles', label: 'Pending Legal Articles' },
  { id: 'all_blogs', label: 'All Blogs' },
  { id: 'published_blogs', label: 'Published Blogs' },
  { id: 'pending_blogs', label: 'Pending Blogs' },
  { id: 'drafts', label: 'Drafts' },
  { id: 'revisions_required', label: 'Revisions Required' },
  { id: 'rejected_submissions', label: 'Rejected Submissions' },
];

function formatTimestamp(val: unknown): string {
  if (!val) return '—';
  const d = new Date(String(val));
  if (Number.isNaN(d.getTime())) return String(val);
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function FounderControlPanel() {
  const {
    manuscripts,
    publications,
    blogPosts,
    issues,
    usersList,
    staffList,
    editorAccessRequests,
    allAnnouncements,
    auditLogs,
    emailDispatchLogs,
    founderNotificationSettings,
    smtpConfigured,
    refreshWorkspaceData,
    downloadManuscriptFile,
    downloadApplicationCv,
    decideEditorialApplication,
    updateUserPermissions,
    updateUserAccountStatus,
    founderApproveManuscript,
    founderApproveBlog,
    updateIssueStatus,
    createAnnouncement,
    approveAnnouncement,
    deleteAnnouncement,
    saveFounderNotificationSettings,
  } = useJournal();

  const [subTab, setSubTab] = useState<FounderSubTab>('approval-centre');
  const [approvalCategory, setApprovalCategory] = useState<ApprovalCategory>('research_papers');
  const [vaultSection, setVaultSection] = useState<VaultSection>('all_research_papers');

  const [busyKey, setBusyKey] = useState('');
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Per-manuscript Founder review state
  const [msNotes, setMsNotes] = useState<Record<string, string>>({});
  const [msSchedule, setMsSchedule] = useState<Record<string, string>>({});
  const [msAssignEditor, setMsAssignEditor] = useState<Record<string, string>>({});
  const [msIssueId, setMsIssueId] = useState<Record<string, string>>({});
  const [msPageRange, setMsPageRange] = useState<Record<string, string>>({});
  const [msDoi, setMsDoi] = useState<Record<string, string>>({});

  // Per-blog Founder review state
  const [blogNotes, setBlogNotes] = useState<Record<string, string>>({});
  const [blogSchedule, setBlogSchedule] = useState<Record<string, string>>({});

  // Website Announcements creation state
  const [annTitle, setAnnTitle] = useState('');
  const [annMessage, setAnnMessage] = useState('');
  const [annLinkRoute, setAnnLinkRoute] = useState('submit');
  const [annSchedule, setAnnSchedule] = useState('');

  // Editorial Application decision state
  const [appRole, setAppRole] = useState<
    Record<string, 'managing_editor' | 'editor' | 'reviewer'>
  >({});
  const [appPerms, setAppPerms] = useState<Record<string, EditorPermission[]>>({});
  const [appNote, setAppNote] = useState<Record<string, string>>({});
  const [inviteLinks, setInviteLinks] = useState<Record<string, string>>({});
  const [copiedId, setCopiedId] = useState('');

  // User Role & Permission management state
  const [userFilter, setUserFilter] = useState<string>('all');
  const [userSearch, setUserSearch] = useState('');
  const [editingUserUid, setEditingUserUid] = useState<string | null>(null);
  const [editUserRole, setEditUserRole] = useState<
    'author' | 'reviewer' | 'editor' | 'managing_editor'
  >('author');
  const [editUserPerms, setEditUserPerms] = useState<EditorPermission[]>([]);

  // Audit Log search
  const [auditSearch, setAuditSearch] = useState('');
  const [auditActionFilter, setAuditActionFilter] = useState('all');

  // Email log expansion
  const [expandedEmailId, setExpandedEmailId] = useState<string | null>(null);

  // Founder Notification Settings form state
  const [notifForm, setNotifForm] = useState<FounderNotificationSettings>({
    founderEmail: 'kunal2005singhh@gmail.com',
    notifyRegistration: true,
    notifyLogin: true,
    notifyManuscriptSubmission: true,
    notifyArticleBlogSubmission: true,
    notifyEditorApplication: true,
    notifyEditorResponsibility: true,
    notifyRevisionResubmission: true,
    notifyEditorialDecisions: true,
    notifyPublishedContentChanges: true,
    notifyAdminActivity: true,
  });

  useEffect(() => {
    if (founderNotificationSettings) {
      setNotifForm(founderNotificationSettings);
    }
  }, [founderNotificationSettings]);

  const showBanner = (type: 'success' | 'error', text: string) => {
    setBanner({ type, text });
  };

  const activeEditors = useMemo(
    () =>
      usersList.filter(
        (u) =>
          (u.role === 'editor' || u.role === 'managing_editor') &&
          (u.accountStatus || 'active') === 'active'
      ),
    [usersList]
  );

  const researchPaperManuscripts = useMemo(
    () => manuscripts.filter((m) => m.submissionType === 'research_paper'),
    [manuscripts]
  );

  const legalArticleManuscripts = useMemo(
    () => manuscripts.filter((m) => m.submissionType === 'legal_article'),
    [manuscripts]
  );

  const pendingApprovalsCount = useMemo(() => {
    const msPending = manuscripts.filter(
      (m) => m.status !== 'Published' && m.status !== 'Rejected'
    ).length;
    const blogPending = blogPosts.filter(
      (b) => !b.isDemo && b.status !== 'Published' && b.status !== 'Rejected'
    ).length;
    const annPending = allAnnouncements.filter(
      (a) => a.status === 'Draft' || a.status === 'Pending Approval'
    ).length;
    return msPending + blogPending + annPending;
  }, [manuscripts, blogPosts, allAnnouncements]);

  const pendingApplicationsCount = useMemo(
    () =>
      editorAccessRequests.filter(
        (r) => r.status === 'Pending' || r.status === 'More Info Requested'
      ).length,
    [editorAccessRequests]
  );

  const realPublications = useMemo(
    () => publications.filter((p) => !p.isDemo),
    [publications]
  );

  const realBlogs = useMemo(() => blogPosts.filter((b) => !b.isDemo), [blogPosts]);

  // Handlers: Manuscript Founder 6 actions + Assign Editor
  const handleManuscriptAction = async (
    ms: Manuscript,
    action:
      | 'approve_publish'
      | 'approve_schedule'
      | 'request_revision'
      | 'reject'
      | 'return_to_editor'
      | 'save_draft'
      | 'assign_editor'
  ) => {
    const key = `ms-${ms.id}-${action}`;
    setBusyKey(key);
    setBanner(null);
    try {
      const selectedIssue = issues.find((i) => i.id === (msIssueId[ms.id] || ''));
      await founderApproveManuscript({
        manuscriptId: ms.id,
        action,
        notes: msNotes[ms.id] ?? ms.editorialNotes ?? '',
        scheduledPublishAt: msSchedule[ms.id] || '',
        assignedEditorUid: msAssignEditor[ms.id] || ms.assignedEditorUid || '',
        issueId: selectedIssue?.id || '',
        volume: selectedIssue?.volume,
        issueNumber: selectedIssue?.issueNumber,
        pageRange: msPageRange[ms.id] || '',
        doi: msDoi[ms.id] || '',
      });
      const labelMap: Record<typeof action, string> = {
        approve_publish: 'Approved & published live.',
        approve_schedule: 'Approved & scheduled for publication.',
        request_revision: 'Revision requested and author notified.',
        reject: 'Submission rejected and recorded in audit log.',
        return_to_editor: 'Returned to assigned editor for further review.',
        save_draft: 'Saved to Founder Drafts.',
        assign_editor: 'Editor assigned to manuscript.',
      };
      showBanner('success', `${ms.trackingId}: ${labelMap[action]}`);
    } catch (err) {
      showBanner('error', err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setBusyKey('');
    }
  };

  // Handlers: Blog Founder 6 actions
  const handleBlogAction = async (
    post: BlogPost,
    action:
      | 'approve_publish'
      | 'approve_schedule'
      | 'request_revision'
      | 'reject'
      | 'return_to_editor'
      | 'save_draft'
  ) => {
    const key = `blog-${post.id}-${action}`;
    setBusyKey(key);
    setBanner(null);
    try {
      await founderApproveBlog({
        postId: post.id,
        action,
        notes: blogNotes[post.id] ?? post.founderNotes ?? '',
        scheduledPublishAt: blogSchedule[post.id] || post.scheduledPublishAt || '',
      });
      showBanner('success', `Blog "${post.title}" updated (${action.replace(/_/g, ' ')}).`);
    } catch (err) {
      showBanner('error', err instanceof Error ? err.message : 'Unable to update blog post.');
    } finally {
      setBusyKey('');
    }
  };

  // Handlers: Announcements
  const handleCreateAnnouncement = async (
    action: 'approve_publish' | 'approve_schedule' | 'save_draft'
  ) => {
    if (!annTitle.trim() || !annMessage.trim()) {
      showBanner('error', 'Enter both an announcement title and message.');
      return;
    }
    setBusyKey(`ann-create-${action}`);
    setBanner(null);
    try {
      await createAnnouncement({
        title: annTitle.trim(),
        message: annMessage.trim(),
        linkRoute: annLinkRoute.trim(),
        action,
        scheduledPublishAt: action === 'approve_schedule' ? annSchedule : '',
      });
      setAnnTitle('');
      setAnnMessage('');
      setAnnSchedule('');
      showBanner('success', 'Website announcement saved.');
    } catch (err) {
      showBanner('error', err instanceof Error ? err.message : 'Failed to create announcement.');
    } finally {
      setBusyKey('');
    }
  };

  // Handlers: Editorial Applications
  const getDefaultPermsForRole = (
    role: 'managing_editor' | 'editor' | 'reviewer'
  ): EditorPermission[] => {
    if (role === 'managing_editor') {
      return ['managing_editor', 'research_paper_editor', 'legal_article_editor', 'blog_editor'];
    }
    if (role === 'reviewer') return ['reviewer'];
    return ['research_paper_editor', 'legal_article_editor'];
  };

  const toggleAppPerm = (req: EditorAccessRequest, perm: EditorPermission) => {
    const currentRole = appRole[req.id] || req.requestedRole || 'editor';
    const current = appPerms[req.id] || req.assignedPermissions || getDefaultPermsForRole(currentRole);
    const next = current.includes(perm)
      ? current.filter((p) => p !== perm)
      : [...current, perm];
    setAppPerms((prev) => ({ ...prev, [req.id]: next }));
  };

  const handleApplicationDecision = async (
    req: EditorAccessRequest,
    decision: 'Approved' | 'Rejected' | 'More Info Requested' | 'Revoked'
  ) => {
    const key = `app-${req.id}-${decision}`;
    setBusyKey(key);
    setBanner(null);
    try {
      const assignedRole = appRole[req.id] || req.requestedRole || 'editor';
      const permissions =
        appPerms[req.id] || req.assignedPermissions || getDefaultPermsForRole(assignedRole);
      const res = await decideEditorialApplication({
        applicationId: req.id,
        decision,
        assignedRole,
        permissions,
        reviewNote: appNote[req.id] || '',
      });

      if (res.activationTokenPreview) {
        const origin = typeof window !== 'undefined' ? window.location.origin : '';
        const link = `${origin}/#/activate-editor?token=${encodeURIComponent(
          res.activationTokenPreview
        )}`;
        setInviteLinks((prev) => ({ ...prev, [req.id]: link }));
      }
      showBanner(
        'success',
        decision === 'Approved'
          ? `Approved ${req.applicantName}. Their profile & bio have been automatically added to the public Editorial Board / Team Member Lobby, and their 72-hour activation link has been generated.`
          : `Application for ${req.applicantName} marked as ${decision}.`
      );
    } catch (err) {
      showBanner('error', err instanceof Error ? err.message : 'Decision failed.');
    } finally {
      setBusyKey('');
    }
  };

  const handleCopyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(''), 2000);
    } catch {
      // Ignore
    }
  };

  // Handlers: User Role, Permissions & Status
  const startEditingUser = (u: (typeof usersList)[number]) => {
    setEditingUserUid(u.uid);
    const safeRole =
      u.role === 'owner'
        ? 'managing_editor'
        : (u.role as 'author' | 'reviewer' | 'editor' | 'managing_editor');
    setEditUserRole(safeRole);
    setEditUserPerms(u.editorPermissions || []);
  };

  const saveUserRolePerms = async (uid: string) => {
    setBusyKey(`user-perm-${uid}`);
    setBanner(null);
    try {
      await updateUserPermissions({
        uid,
        role: editUserRole,
        permissions: editUserPerms,
      });
      setEditingUserUid(null);
      showBanner('success', 'User role and editorial permissions updated.');
    } catch (err) {
      showBanner('error', err instanceof Error ? err.message : 'Unable to update user.');
    } finally {
      setBusyKey('');
    }
  };

  const handleAccountStatusChange = async (uid: string, accountStatus: AccountStatus) => {
    setBusyKey(`user-status-${uid}-${accountStatus}`);
    setBanner(null);
    try {
      await updateUserAccountStatus({ uid, accountStatus });
      showBanner('success', `Account status changed to ${accountStatus}.`);
    } catch (err) {
      showBanner('error', err instanceof Error ? err.message : 'Failed to update account status.');
    } finally {
      setBusyKey('');
    }
  };

  // Handlers: Founder Notification Settings
  const handleSaveNotifSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyKey('save-notif-settings');
    setBanner(null);
    try {
      const saved = await saveFounderNotificationSettings(notifForm);
      setNotifForm(saved);
      showBanner('success', 'Founder email notification settings saved.');
    } catch (err) {
      showBanner('error', err instanceof Error ? err.message : 'Failed to save settings.');
    } finally {
      setBusyKey('');
    }
  };

  // Vault filtered items
  const vaultData = useMemo(() => {
    switch (vaultSection) {
      case 'all_research_papers':
        return {
          kind: 'manuscripts_and_pubs' as const,
          manuscripts: researchPaperManuscripts,
          publications: realPublications.filter((p) => p.publicationType === 'research_paper'),
        };
      case 'published_research_papers':
        return {
          kind: 'publications' as const,
          publications: realPublications.filter((p) => p.publicationType === 'research_paper'),
        };
      case 'pending_research_papers':
        return {
          kind: 'manuscripts' as const,
          manuscripts: researchPaperManuscripts.filter(
            (m) =>
              m.status !== 'Published' &&
              m.status !== 'Rejected' &&
              m.approvalStage !== 'Draft'
          ),
        };
      case 'all_legal_articles':
        return {
          kind: 'manuscripts_and_pubs' as const,
          manuscripts: legalArticleManuscripts,
          publications: realPublications.filter((p) => p.publicationType === 'legal_article'),
        };
      case 'published_legal_articles':
        return {
          kind: 'publications' as const,
          publications: realPublications.filter((p) => p.publicationType === 'legal_article'),
        };
      case 'pending_legal_articles':
        return {
          kind: 'manuscripts' as const,
          manuscripts: legalArticleManuscripts.filter(
            (m) =>
              m.status !== 'Published' &&
              m.status !== 'Rejected' &&
              m.approvalStage !== 'Draft'
          ),
        };
      case 'all_blogs':
        return { kind: 'blogs' as const, blogs: realBlogs };
      case 'published_blogs':
        return {
          kind: 'blogs' as const,
          blogs: realBlogs.filter((b) => b.status === 'Published'),
        };
      case 'pending_blogs':
        return {
          kind: 'blogs' as const,
          blogs: realBlogs.filter(
            (b) =>
              b.status === 'Pending Review' ||
              b.status === 'Awaiting Founder Approval' ||
              b.status === 'Scheduled'
          ),
        };
      case 'drafts':
        return {
          kind: 'mixed' as const,
          manuscripts: manuscripts.filter((m) => m.approvalStage === 'Draft'),
          blogs: realBlogs.filter((b) => b.status === 'Draft'),
          announcements: allAnnouncements.filter((a) => a.status === 'Draft'),
        };
      case 'revisions_required':
        return {
          kind: 'mixed' as const,
          manuscripts: manuscripts.filter(
            (m) => m.status === 'Revision Required' || m.approvalStage === 'Revision Required'
          ),
          blogs: realBlogs.filter((b) => b.status === 'Revision Required'),
          announcements: [],
        };
      case 'rejected_submissions':
        return {
          kind: 'mixed' as const,
          manuscripts: manuscripts.filter((m) => m.status === 'Rejected'),
          blogs: realBlogs.filter((b) => b.status === 'Rejected'),
          announcements: allAnnouncements.filter((a) => a.status === 'Rejected'),
        };
    }
  }, [
    vaultSection,
    researchPaperManuscripts,
    legalArticleManuscripts,
    realPublications,
    realBlogs,
    manuscripts,
    allAnnouncements,
  ]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return usersList.filter((u) => {
      if (userFilter !== 'all' && u.role !== userFilter) return false;
      if (!q) return true;
      return (
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.affiliation || '').toLowerCase().includes(q)
      );
    });
  }, [usersList, userFilter, userSearch]);

  const filteredAuditLogs = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    return auditLogs.filter((log) => {
      if (auditActionFilter !== 'all' && log.actionType !== auditActionFilter) return false;
      if (!q) return true;
      return (
        log.actorName.toLowerCase().includes(q) ||
        log.actorEmail.toLowerCase().includes(q) ||
        log.actionType.toLowerCase().includes(q) ||
        log.targetTitle.toLowerCase().includes(q)
      );
    });
  }, [auditLogs, auditSearch, auditActionFilter]);

  const uniqueAuditActions = useMemo(
    () => Array.from(new Set(auditLogs.map((l) => l.actionType))).sort(),
    [auditLogs]
  );

  const renderManuscriptApprovalCard = (ms: Manuscript) => {
    const stage = ms.approvalStage || ms.status;
    const assignedEditor = usersList.find((u) => u.uid === ms.assignedEditorUid);
    return (
      <div key={ms.id} className="bg-white border border-[#D6D2C4] p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EFECE3] pb-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <span className="font-mono font-bold text-[#0B1F3A] bg-[#F3F1EA] px-2 py-0.5 border border-[#D6D2C4]">
                {ms.trackingId}
              </span>
              <span className="px-2 py-0.5 bg-[#0B1F3A] text-[#F1DFAD] font-semibold uppercase tracking-[0.08em]">
                {ms.submissionType === 'research_paper' ? 'Research Paper' : 'Legal Article'}
              </span>
              <span className="px-2 py-0.5 bg-amber-50 text-amber-900 border border-amber-300 font-semibold">
                Stage: {stage}
              </span>
              <span className="px-2 py-0.5 bg-slate-100 text-slate-700 border border-slate-200">
                Status: {ms.status}
              </span>
            </div>
            <h4 className="font-serif text-lg font-semibold text-[#0B1F3A]">{ms.title}</h4>
            <p className="text-xs text-slate-600">
              <strong>Author:</strong> {ms.authorName} ({ms.authorEmail}) · {ms.affiliation} ·{' '}
              <strong>Category:</strong> {ms.category}
            </p>
          </div>
          {ms.hasUploadedFile && (
            <button
              type="button"
              onClick={() => void downloadManuscriptFile(ms.id, ms.fileName)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#0B1F3A] text-[#0B1F3A] text-xs font-semibold hover:bg-[#0B1F3A] hover:text-white transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              Download File ({ms.fileName})
            </button>
          )}
        </div>

        {/* Editor Recommendation & Override Banner */}
        <div className="bg-[#FAF9F5] border border-[#E6E2D6] p-3.5 text-xs space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-[#0B1F3A]">
              Assigned Editor:{' '}
              {assignedEditor
                ? `${assignedEditor.displayName} (${getRoleDisplayLabel(assignedEditor.role)})`
                : 'Unassigned'}
              {ms.editorAcceptedResponsibility ? ' · Responsibility Accepted' : ''}
            </span>
            {ms.editorRecommendation && (
              <span className="px-2 py-0.5 bg-[#0B1F3A]/10 text-[#0B1F3A] font-semibold border border-[#0B1F3A]/20">
                Editor Recommendation: {ms.editorRecommendation} (Founder Override Active)
              </span>
            )}
          </div>
          {ms.editorComments && (
            <p className="text-slate-700">
              <strong>Editor Comments:</strong> {ms.editorComments}
            </p>
          )}
          {ms.scheduledPublishAt && stage === 'Scheduled' && (
            <p className="text-[#9B7729] font-medium">
              Scheduled Publication Time: {formatTimestamp(ms.scheduledPublishAt)}
            </p>
          )}
        </div>

        {/* Assign Editor + Publication Issue Metadata */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
          <div>
            <label className="block font-semibold text-[#0B1F3A] mb-1">Assign Editor</label>
            <div className="flex gap-1.5">
              <select
                value={msAssignEditor[ms.id] ?? ms.assignedEditorUid ?? ''}
                onChange={(e) =>
                  setMsAssignEditor((prev) => ({ ...prev, [ms.id]: e.target.value }))
                }
                className="flex-1 px-2 py-1.5 border border-[#CFCAC0] bg-white text-[#0B1F3A]"
              >
                <option value="">Select editor...</option>
                {activeEditors.map((ed) => (
                  <option key={ed.uid} value={ed.uid}>
                    {ed.displayName} ({getRoleDisplayLabel(ed.role)})
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={busyKey === `ms-${ms.id}-assign_editor`}
                onClick={() => void handleManuscriptAction(ms, 'assign_editor')}
                className="px-2.5 py-1.5 bg-[#0B1F3A] text-white font-semibold hover:bg-[#143054] disabled:opacity-50"
              >
                Assign
              </button>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-[#0B1F3A] mb-1">Target Issue</label>
            <select
              value={msIssueId[ms.id] ?? ''}
              onChange={(e) => setMsIssueId((prev) => ({ ...prev, [ms.id]: e.target.value }))}
              className="w-full px-2 py-1.5 border border-[#CFCAC0] bg-white text-[#0B1F3A]"
            >
              <option value="">Online First / Auto Issue</option>
              {issues.map((iss) => (
                <option key={iss.id} value={iss.id}>
                  Vol. {iss.volume}, Issue {iss.issueNumber} ({iss.year})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-semibold text-[#0B1F3A] mb-1">
              Schedule Date &amp; Time
            </label>
            <input
              type="datetime-local"
              value={msSchedule[ms.id] ?? ''}
              onChange={(e) => setMsSchedule((prev) => ({ ...prev, [ms.id]: e.target.value }))}
              className="w-full px-2 py-1.5 border border-[#CFCAC0] bg-white text-[#0B1F3A]"
            />
          </div>

          <div>
            <label className="block font-semibold text-[#0B1F3A] mb-1">
              Pages / DOI (Optional)
            </label>
            <div className="flex gap-1.5">
              <input
                type="text"
                placeholder="1–24"
                value={msPageRange[ms.id] ?? ''}
                onChange={(e) =>
                  setMsPageRange((prev) => ({ ...prev, [ms.id]: e.target.value }))
                }
                className="w-1/2 px-2 py-1.5 border border-[#CFCAC0] bg-white"
              />
              <input
                type="text"
                placeholder="DOI"
                value={msDoi[ms.id] ?? ''}
                onChange={(e) => setMsDoi((prev) => ({ ...prev, [ms.id]: e.target.value }))}
                className="w-1/2 px-2 py-1.5 border border-[#CFCAC0] bg-white"
              />
            </div>
          </div>
        </div>

        {/* Founder Notes */}
        <div>
          <label className="block text-xs font-semibold text-[#0B1F3A] mb-1">
            Founder Decision Note / Revision Instructions
          </label>
          <textarea
            rows={2}
            value={msNotes[ms.id] ?? ms.editorialNotes ?? ''}
            onChange={(e) => setMsNotes((prev) => ({ ...prev, [ms.id]: e.target.value }))}
            placeholder="Enter official Founder decision remarks, revision requirements, or instructions to editor..."
            className="w-full px-3 py-2 border border-[#CFCAC0] bg-[#FAF9F5] text-xs text-[#0B1F3A]"
          />
        </div>

        {/* 6 Mandatory Founder Actions */}
        <div className="flex flex-wrap gap-2 pt-1">
          <button
            type="button"
            disabled={busyKey.startsWith(`ms-${ms.id}-`)}
            onClick={() => void handleManuscriptAction(ms, 'approve_publish')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold transition-colors disabled:opacity-50"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            Approve &amp; Publish
          </button>
          <button
            type="button"
            disabled={busyKey.startsWith(`ms-${ms.id}-`)}
            onClick={() => void handleManuscriptAction(ms, 'approve_schedule')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#0B1F3A] hover:bg-[#143054] text-white text-xs font-semibold transition-colors disabled:opacity-50"
          >
            <Calendar className="w-3.5 h-3.5 text-[#E6CE8A]" />
            Approve &amp; Schedule
          </button>
          <button
            type="button"
            disabled={busyKey.startsWith(`ms-${ms.id}-`)}
            onClick={() => void handleManuscriptAction(ms, 'request_revision')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition-colors disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Request Revision
          </button>
          <button
            type="button"
            disabled={busyKey.startsWith(`ms-${ms.id}-`)}
            onClick={() => void handleManuscriptAction(ms, 'return_to_editor')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#0B1F3A] text-[#0B1F3A] hover:bg-[#0B1F3A] hover:text-white text-xs font-semibold transition-colors disabled:opacity-50"
          >
            Return to Editor
          </button>
          <button
            type="button"
            disabled={busyKey.startsWith(`ms-${ms.id}-`)}
            onClick={() => void handleManuscriptAction(ms, 'save_draft')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#CFCAC0] bg-[#FAF9F5] text-[#0B1F3A] hover:border-[#0B1F3A] text-xs font-semibold transition-colors disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            Save as Draft
          </button>
          <button
            type="button"
            disabled={busyKey.startsWith(`ms-${ms.id}-`)}
            onClick={() => void handleManuscriptAction(ms, 'reject')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-red-700 hover:bg-red-800 text-white text-xs font-semibold transition-colors disabled:opacity-50"
          >
            <XCircle className="w-3.5 h-3.5" />
            Reject Submission
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Executive Header Strip */}
      <div className="bg-[#06101F] text-white border border-[#C8A24A]/50 p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <p className="text-[11px] uppercase tracking-[0.24em] text-[#E6CE8A] font-semibold">
              Private Founder Governance &amp; Automation System
            </p>
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold mt-1">
              Founder Control Panel — Kunal Koko
            </h2>
            <p className="text-xs text-slate-300 mt-1">
              Complete website-level authority over content approval, editorial permissions, user
              accounts, audit trails, and automated email notifications.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void refreshWorkspaceData()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#0B1F3A] hover:bg-[#143054] border border-[#C8A24A]/50 text-[#F1DFAD] text-xs font-semibold uppercase tracking-[0.12em]"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Sync Live Records
            </button>
          </div>
        </div>

        {/* Live KPI Strip */}
        <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="bg-[#0B1F3A] border border-white/10 p-3">
            <p className="text-[10px] uppercase tracking-[0.14em] text-slate-400">
              Registered Users
            </p>
            <p className="font-serif text-2xl font-bold text-white mt-0.5">{usersList.length}</p>
          </div>
          <div className="bg-[#0B1F3A] border border-white/10 p-3">
            <p className="text-[10px] uppercase tracking-[0.14em] text-slate-400">
              Active Editors
            </p>
            <p className="font-serif text-2xl font-bold text-[#E6CE8A] mt-0.5">
              {activeEditors.length}
            </p>
          </div>
          <div className="bg-[#0B1F3A] border border-white/10 p-3">
            <p className="text-[10px] uppercase tracking-[0.14em] text-slate-400">
              Pending Approvals
            </p>
            <p className="font-serif text-2xl font-bold text-amber-300 mt-0.5">
              {pendingApprovalsCount}
            </p>
          </div>
          <div className="bg-[#0B1F3A] border border-white/10 p-3">
            <p className="text-[10px] uppercase tracking-[0.14em] text-slate-400">
              Editor Applications
            </p>
            <p className="font-serif text-2xl font-bold text-white mt-0.5">
              {pendingApplicationsCount}
            </p>
          </div>
          <div className="bg-[#0B1F3A] border border-white/10 p-3">
            <p className="text-[10px] uppercase tracking-[0.14em] text-slate-400">
              Published Works
            </p>
            <p className="font-serif text-2xl font-bold text-emerald-300 mt-0.5">
              {realPublications.length + realBlogs.filter((b) => b.status === 'Published').length}
            </p>
          </div>
          <div className="bg-[#0B1F3A] border border-white/10 p-3">
            <p className="text-[10px] uppercase tracking-[0.14em] text-slate-400">
              Audit Events
            </p>
            <p className="font-serif text-2xl font-bold text-white mt-0.5">{auditLogs.length}</p>
          </div>
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-2 border-b border-[#D6D2C4] pb-3">
        {[
          {
            id: 'approval-centre' as const,
            label: `Publication Approval Centre (${pendingApprovalsCount})`,
            icon: ShieldCheck,
          },
          {
            id: 'content-vault' as const,
            label: 'Central Content Vault',
            icon: FolderOpen,
          },
          {
            id: 'editorial-team' as const,
            label: `Editorial Applications & Team (${pendingApplicationsCount})`,
            icon: UserCheck,
          },
          {
            id: 'users-control' as const,
            label: `All Users & Accounts (${usersList.length})`,
            icon: Users,
          },
          {
            id: 'audit-logs' as const,
            label: `Audit Logs (${auditLogs.length})`,
            icon: History,
          },
          {
            id: 'notifications-emails' as const,
            label: `Notifications & Email Logs (${emailDispatchLogs.length})`,
            icon: Bell,
          },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold uppercase tracking-[0.1em] border transition-colors ${
                active
                  ? 'bg-[#0B1F3A] text-[#F1DFAD] border-[#0B1F3A]'
                  : 'bg-white text-[#0B1F3A] border-[#D6D2C4] hover:border-[#0B1F3A]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {banner && (
        <div
          className={`p-3.5 border text-xs flex items-center justify-between ${
            banner.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          <span>{banner.text}</span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="text-[11px] font-semibold underline ml-4"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 1: PUBLICATION APPROVAL CENTRE                                */}
      {/* ================================================================= */}
      {subTab === 'approval-centre' && (
        <div className="space-y-5">
          <div className="flex flex-wrap gap-2">
            {[
              {
                id: 'research_papers' as const,
                label: `Research Papers (${researchPaperManuscripts.length})`,
                icon: BookOpen,
              },
              {
                id: 'legal_articles' as const,
                label: `Legal Articles (${legalArticleManuscripts.length})`,
                icon: FileText,
              },
              {
                id: 'legal_blogs' as const,
                label: `Legal Blogs & News (${realBlogs.length})`,
                icon: Newspaper,
              },
              {
                id: 'journal_issues' as const,
                label: `Journal Issues (${issues.length})`,
                icon: Archive,
              },
              {
                id: 'announcements' as const,
                label: `Website Announcements (${allAnnouncements.length})`,
                icon: Megaphone,
              },
            ].map((cat) => {
              const Icon = cat.icon;
              const active = approvalCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setApprovalCategory(cat.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border transition-colors ${
                    active
                      ? 'bg-[#C8A24A] text-[#06101F] border-[#9B7729]'
                      : 'bg-[#FAF9F5] text-[#0B1F3A] border-[#D6D2C4] hover:border-[#0B1F3A]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {cat.label}
                </button>
              );
            })}
          </div>

          {approvalCategory === 'research_papers' && (
            <div className="space-y-4">
              {researchPaperManuscripts.length === 0 ? (
                <div className="bg-white border border-[#D6D2C4] p-8 text-center text-sm text-slate-600">
                  No research paper submissions in the approval queue yet.
                </div>
              ) : (
                researchPaperManuscripts.map(renderManuscriptApprovalCard)
              )}
            </div>
          )}

          {approvalCategory === 'legal_articles' && (
            <div className="space-y-4">
              {legalArticleManuscripts.length === 0 ? (
                <div className="bg-white border border-[#D6D2C4] p-8 text-center text-sm text-slate-600">
                  No legal article submissions in the approval queue yet.
                </div>
              ) : (
                legalArticleManuscripts.map(renderManuscriptApprovalCard)
              )}
            </div>
          )}

          {approvalCategory === 'legal_blogs' && (
            <div className="space-y-4">
              {realBlogs.length === 0 ? (
                <div className="bg-white border border-[#D6D2C4] p-8 text-center text-sm text-slate-600">
                  No legal blog or daily news submissions awaiting Founder review.
                </div>
              ) : (
                realBlogs.map((post) => (
                  <div key={post.id} className="bg-white border border-[#D6D2C4] p-5 space-y-3.5">
                    <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#EFECE3] pb-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-[11px] mb-1">
                          <span className="px-2 py-0.5 bg-[#0B1F3A] text-[#F1DFAD] font-semibold">
                            {post.postType}
                          </span>
                          <span className="px-2 py-0.5 bg-amber-50 text-amber-900 border border-amber-300 font-semibold">
                            {post.status}
                          </span>
                          <span className="text-slate-500">{post.category}</span>
                        </div>
                        <h4 className="font-serif text-lg font-semibold text-[#0B1F3A]">
                          {post.title}
                        </h4>
                        <p className="text-xs text-slate-600">
                          By <strong>{post.authorName}</strong> · Date: {post.publishDate}
                        </p>
                      </div>
                      {post.editorRecommendation && (
                        <span className="text-[11px] px-2.5 py-1 bg-[#F3F1EA] border border-[#D6D2C4] font-semibold text-[#0B1F3A]">
                          Blog Editor Recommendation: {post.editorRecommendation}
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-slate-700 leading-relaxed">{post.summary}</p>
                    {post.editorComments && (
                      <div className="p-2.5 bg-[#FAF9F5] border border-[#E6E2D6] text-xs text-slate-700">
                        <strong>Editor Review Comment:</strong> {post.editorComments}
                      </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                      <div className="md:col-span-2">
                        <label className="block font-semibold text-[#0B1F3A] mb-1">
                          Founder Decision Notes
                        </label>
                        <input
                          type="text"
                          value={blogNotes[post.id] ?? post.founderNotes ?? ''}
                          onChange={(e) =>
                            setBlogNotes((prev) => ({ ...prev, [post.id]: e.target.value }))
                          }
                          placeholder="Optional Founder note or revision directive..."
                          className="w-full px-3 py-1.5 border border-[#CFCAC0] bg-[#FAF9F5]"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-[#0B1F3A] mb-1">
                          Schedule Date &amp; Time
                        </label>
                        <input
                          type="datetime-local"
                          value={blogSchedule[post.id] ?? post.scheduledPublishAt ?? ''}
                          onChange={(e) =>
                            setBlogSchedule((prev) => ({ ...prev, [post.id]: e.target.value }))
                          }
                          className="w-full px-2 py-1.5 border border-[#CFCAC0] bg-white"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={busyKey.startsWith(`blog-${post.id}-`)}
                        onClick={() => void handleBlogAction(post, 'approve_publish')}
                        className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
                      >
                        Approve &amp; Publish
                      </button>
                      <button
                        type="button"
                        disabled={busyKey.startsWith(`blog-${post.id}-`)}
                        onClick={() => void handleBlogAction(post, 'approve_schedule')}
                        className="px-3 py-1.5 bg-[#0B1F3A] hover:bg-[#143054] text-white text-xs font-semibold"
                      >
                        Approve &amp; Schedule
                      </button>
                      <button
                        type="button"
                        disabled={busyKey.startsWith(`blog-${post.id}-`)}
                        onClick={() => void handleBlogAction(post, 'request_revision')}
                        className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold"
                      >
                        Request Revision
                      </button>
                      <button
                        type="button"
                        disabled={busyKey.startsWith(`blog-${post.id}-`)}
                        onClick={() => void handleBlogAction(post, 'return_to_editor')}
                        className="px-3 py-1.5 border border-[#0B1F3A] text-[#0B1F3A] hover:bg-[#0B1F3A] hover:text-white text-xs font-semibold"
                      >
                        Return to Editor
                      </button>
                      <button
                        type="button"
                        disabled={busyKey.startsWith(`blog-${post.id}-`)}
                        onClick={() => void handleBlogAction(post, 'save_draft')}
                        className="px-3 py-1.5 border border-[#CFCAC0] text-[#0B1F3A] text-xs font-semibold"
                      >
                        Save as Draft
                      </button>
                      <button
                        type="button"
                        disabled={busyKey.startsWith(`blog-${post.id}-`)}
                        onClick={() => void handleBlogAction(post, 'reject')}
                        className="px-3 py-1.5 bg-red-700 hover:bg-red-800 text-white text-xs font-semibold"
                      >
                        Reject Submission
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {approvalCategory === 'journal_issues' && (
            <div className="space-y-3">
              {issues.length === 0 ? (
                <div className="bg-white border border-[#D6D2C4] p-8 text-center text-sm text-slate-600">
                  No journal issues created yet. Use the Issues tab to create a new volume/issue.
                </div>
              ) : (
                issues.map((issue) => (
                  <div
                    key={issue.id}
                    className="bg-white border border-[#D6D2C4] p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
                  >
                    <div>
                      <p className="text-[11px] uppercase tracking-[0.14em] text-[#9B7729] font-semibold">
                        Volume {issue.volume}, Issue {issue.issueNumber} ({issue.year}) ·{' '}
                        {issue.period}
                      </p>
                      <h4 className="font-serif text-lg font-semibold text-[#0B1F3A]">
                        {issue.title}
                      </h4>
                      <p className="text-xs text-slate-600 mt-0.5">
                        Current Status: <strong className="uppercase">{issue.status}</strong> ·
                        Published Date: {issue.publishedDate || 'TBA'}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {(['forthcoming', 'current', 'archived'] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={async () => {
                            try {
                              await updateIssueStatus(issue.id, st);
                              showBanner('success', `Issue status updated to ${st}.`);
                            } catch (err) {
                              showBanner(
                                'error',
                                err instanceof Error ? err.message : 'Update failed.'
                              );
                            }
                          }}
                          className={`px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.08em] border ${
                            issue.status === st
                              ? 'bg-[#0B1F3A] text-[#F1DFAD] border-[#0B1F3A]'
                              : 'bg-[#FAF9F5] text-[#0B1F3A] border-[#CFCAC0] hover:border-[#0B1F3A]'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {approvalCategory === 'announcements' && (
            <div className="space-y-5">
              {/* Create Official Website Announcement */}
              <div className="bg-white border border-[#D6D2C4] p-5 space-y-4">
                <h4 className="font-serif text-lg font-semibold text-[#0B1F3A]">
                  Publish Official Website Announcement
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                  <div>
                    <label className="block font-semibold text-[#0B1F3A] mb-1">
                      Announcement Title
                    </label>
                    <input
                      type="text"
                      value={annTitle}
                      onChange={(e) => setAnnTitle(e.target.value)}
                      placeholder="e.g., Call for Papers — Volume 2, Issue 1"
                      className="w-full px-3 py-2 border border-[#CFCAC0] bg-[#FAF9F5]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[#0B1F3A] mb-1">
                      Link Destination
                    </label>
                    <select
                      value={annLinkRoute}
                      onChange={(e) => setAnnLinkRoute(e.target.value)}
                      className="w-full px-3 py-2 border border-[#CFCAC0] bg-[#FAF9F5]"
                    >
                      <option value="submit">Submit Manuscript</option>
                      <option value="apply-editor">Apply for Editorial Position</option>
                      <option value="current-issue">Current Issue</option>
                      <option value="blog">Daily Legal News &amp; Blogs</option>
                      <option value="internships">Internship Program</option>
                      <option value="">No Link</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-[#0B1F3A] mb-1">
                      Schedule Date (If Scheduling)
                    </label>
                    <input
                      type="datetime-local"
                      value={annSchedule}
                      onChange={(e) => setAnnSchedule(e.target.value)}
                      className="w-full px-3 py-2 border border-[#CFCAC0] bg-white"
                    />
                  </div>
                </div>
                <div className="text-xs">
                  <label className="block font-semibold text-[#0B1F3A] mb-1">
                    Announcement Banner Copy
                  </label>
                  <textarea
                    rows={2}
                    value={annMessage}
                    onChange={(e) => setAnnMessage(e.target.value)}
                    placeholder="Concise official notice displayed in the top JurisNova Law Review announcement bar once approved..."
                    className="w-full px-3 py-2 border border-[#CFCAC0] bg-[#FAF9F5]"
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busyKey.startsWith('ann-create-')}
                    onClick={() => void handleCreateAnnouncement('approve_publish')}
                    className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
                  >
                    Approve &amp; Publish Live
                  </button>
                  <button
                    type="button"
                    disabled={busyKey.startsWith('ann-create-')}
                    onClick={() => void handleCreateAnnouncement('approve_schedule')}
                    className="px-4 py-2 bg-[#0B1F3A] hover:bg-[#143054] text-white text-xs font-semibold"
                  >
                    Approve &amp; Schedule
                  </button>
                  <button
                    type="button"
                    disabled={busyKey.startsWith('ann-create-')}
                    onClick={() => void handleCreateAnnouncement('save_draft')}
                    className="px-4 py-2 border border-[#CFCAC0] text-[#0B1F3A] text-xs font-semibold"
                  >
                    Save as Draft
                  </button>
                </div>
              </div>

              {/* Existing Announcements */}
              <div className="space-y-3">
                {allAnnouncements.map((ann) => (
                  <div
                    key={ann.id}
                    className="bg-white border border-[#D6D2C4] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2 text-[11px] mb-1">
                        <span className="px-2 py-0.5 bg-[#0B1F3A] text-[#F1DFAD] font-semibold">
                          {ann.status}
                        </span>
                        {ann.scheduledPublishAt && ann.status === 'Scheduled' && (
                          <span className="text-[#9B7729]">
                            Scheduled: {formatTimestamp(ann.scheduledPublishAt)}
                          </span>
                        )}
                      </div>
                      <h5 className="font-serif text-base font-semibold text-[#0B1F3A]">
                        {ann.title}
                      </h5>
                      <p className="text-xs text-slate-600 mt-0.5">{ann.message}</p>
                    </div>
                    <div className="flex flex-wrap gap-2 shrink-0">
                      {ann.status !== 'Published' && (
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await approveAnnouncement({ id: ann.id, action: 'approve_publish' });
                              showBanner('success', 'Announcement published live.');
                            } catch (err) {
                              showBanner('error', err instanceof Error ? err.message : 'Failed.');
                            }
                          }}
                          className="px-3 py-1.5 bg-emerald-700 text-white text-xs font-semibold"
                        >
                          Publish
                        </button>
                      )}
                      {ann.status !== 'Draft' && (
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await approveAnnouncement({ id: ann.id, action: 'save_draft' });
                              showBanner('success', 'Announcement moved to Draft.');
                            } catch (err) {
                              showBanner('error', err instanceof Error ? err.message : 'Failed.');
                            }
                          }}
                          className="px-3 py-1.5 border border-[#CFCAC0] text-[#0B1F3A] text-xs font-semibold"
                        >
                          Unpublish
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await deleteAnnouncement(ann.id);
                            showBanner('success', 'Announcement deleted.');
                          } catch (err) {
                            showBanner('error', err instanceof Error ? err.message : 'Failed.');
                          }
                        }}
                        className="px-2.5 py-1.5 bg-red-50 border border-red-200 text-red-700 text-xs"
                        aria-label="Delete announcement"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 2: CENTRAL CONTENT VAULT (ALL 12 SECTIONS)                    */}
      {/* ================================================================= */}
      {subTab === 'content-vault' && (
        <div className="space-y-5">
          <div className="bg-white border border-[#D6D2C4] p-4">
            <p className="text-[11px] uppercase tracking-[0.16em] text-[#9B7729] font-semibold mb-3">
              Central Founder Content Vault — Complete Visibility Across All Published &amp;
              Unpublished Records
            </p>
            <div className="flex flex-wrap gap-1.5">
              {VAULT_TABS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setVaultSection(t.id)}
                  className={`px-3 py-1.5 text-xs font-semibold border transition-colors ${
                    vaultSection === t.id
                      ? 'bg-[#0B1F3A] text-[#F1DFAD] border-[#0B1F3A]'
                      : 'bg-[#FAF9F5] text-[#0B1F3A] border-[#D6D2C4] hover:border-[#0B1F3A]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            {'manuscripts' in vaultData &&
              vaultData.manuscripts &&
              vaultData.manuscripts.length > 0 && (
                <div className="bg-white border border-[#D6D2C4] p-5 space-y-3">
                  <h4 className="font-serif text-base font-semibold text-[#0B1F3A] border-b border-[#EFECE3] pb-2">
                    Manuscript Submissions ({vaultData.manuscripts.length})
                  </h4>
                  <div className="divide-y divide-[#EFECE3]">
                    {vaultData.manuscripts.map((ms) => (
                      <div
                        key={ms.id}
                        className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs"
                      >
                        <div>
                          <div className="flex flex-wrap items-center gap-2 mb-0.5">
                            <span className="font-mono font-bold text-[#0B1F3A]">
                              {ms.trackingId}
                            </span>
                            <span className="px-2 py-0.5 bg-[#FAF9F5] border border-[#D6D2C4] font-semibold">
                              {ms.approvalStage || ms.status}
                            </span>
                            <span className="text-slate-500">{ms.category}</span>
                          </div>
                          <p className="font-semibold text-[#0B1F3A] text-sm">{ms.title}</p>
                          <p className="text-slate-600">
                            {ms.authorName} ({ms.authorEmail}) · Updated{' '}
                            {formatTimestamp(ms.updatedAt)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setSubTab('approval-centre');
                            setApprovalCategory(
                              ms.submissionType === 'research_paper'
                                ? 'research_papers'
                                : 'legal_articles'
                            );
                          }}
                          className="px-3 py-1.5 border border-[#0B1F3A] text-[#0B1F3A] hover:bg-[#0B1F3A] hover:text-white font-semibold shrink-0"
                        >
                          Open in Approval Centre
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

            {'publications' in vaultData &&
              vaultData.publications &&
              vaultData.publications.length > 0 && (
                <div className="bg-white border border-[#D6D2C4] p-5 space-y-3">
                  <h4 className="font-serif text-base font-semibold text-[#0B1F3A] border-b border-[#EFECE3] pb-2">
                    Published Archive Records ({vaultData.publications.length})
                  </h4>
                  <div className="divide-y divide-[#EFECE3]">
                    {vaultData.publications.map((pub) => (
                      <div key={pub.id} className="py-3 text-xs">
                        <div className="flex flex-wrap items-center gap-2 mb-0.5">
                          <span className="px-2 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold">
                            Published
                          </span>
                          <span className="text-slate-500">
                            {pub.category} · {pub.publicationDate}
                          </span>
                        </div>
                        <p className="font-semibold text-[#0B1F3A] text-sm">{pub.title}</p>
                        <p className="text-slate-600">Authors: {pub.authors.join(', ')}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

            {'blogs' in vaultData && vaultData.blogs && vaultData.blogs.length > 0 && (
              <div className="bg-white border border-[#D6D2C4] p-5 space-y-3">
                <h4 className="font-serif text-base font-semibold text-[#0B1F3A] border-b border-[#EFECE3] pb-2">
                  Legal Blogs &amp; Daily News ({vaultData.blogs.length})
                </h4>
                <div className="divide-y divide-[#EFECE3]">
                  {vaultData.blogs.map((b) => (
                    <div
                      key={b.id}
                      className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2 mb-0.5">
                          <span className="px-2 py-0.5 bg-[#0B1F3A] text-[#F1DFAD] font-semibold">
                            {b.status}
                          </span>
                          <span className="text-slate-500">
                            {b.postType} · {b.category}
                          </span>
                        </div>
                        <p className="font-semibold text-[#0B1F3A] text-sm">{b.title}</p>
                        <p className="text-slate-600">
                          By {b.authorName} · {b.publishDate}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSubTab('approval-centre');
                          setApprovalCategory('legal_blogs');
                        }}
                        className="px-3 py-1.5 border border-[#0B1F3A] text-[#0B1F3A] hover:bg-[#0B1F3A] hover:text-white font-semibold shrink-0"
                      >
                        Manage in Approval Centre
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {'announcements' in vaultData &&
              vaultData.announcements &&
              vaultData.announcements.length > 0 && (
                <div className="bg-white border border-[#D6D2C4] p-5 space-y-2">
                  <h4 className="font-serif text-base font-semibold text-[#0B1F3A] border-b border-[#EFECE3] pb-2">
                    Website Announcements ({vaultData.announcements.length})
                  </h4>
                  {vaultData.announcements.map((a) => (
                    <div key={a.id} className="py-2 text-xs">
                      <span className="font-semibold text-[#0B1F3A]">{a.title}</span> —{' '}
                      <span className="text-slate-600">{a.status}</span>
                    </div>
                  ))}
                </div>
              )}

            {(!(
              ('manuscripts' in vaultData && vaultData.manuscripts?.length) ||
              ('publications' in vaultData && vaultData.publications?.length) ||
              ('blogs' in vaultData && vaultData.blogs?.length) ||
              ('announcements' in vaultData && vaultData.announcements?.length)
            )) && (
              <div className="bg-white border border-[#D6D2C4] p-8 text-center text-sm text-slate-600">
                No records currently in this vault category.
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 3: EDITORIAL APPLICATIONS & TEAM MANAGEMENT                   */}
      {/* ================================================================= */}
      {subTab === 'editorial-team' && (
        <div className="space-y-6">
          <div className="bg-white border border-[#D6D2C4] p-5 space-y-4">
            <div className="border-b border-[#EFECE3] pb-3">
              <p className="text-[11px] uppercase tracking-[0.18em] text-[#9B7729] font-semibold">
                Public Editorial Recruitment Queue
              </p>
              <h3 className="font-serif text-xl font-semibold text-[#0B1F3A]">
                Editorial Applications ({editorAccessRequests.length})
              </h3>
            </div>

            {editorAccessRequests.length === 0 ? (
              <p className="text-sm text-slate-600 py-4">
                No editorial applications have been submitted yet. Prospective editors can apply
                publicly at <span className="font-mono text-[#0B1F3A]">#/apply-editor</span>.
              </p>
            ) : (
              <div className="space-y-4">
                {editorAccessRequests.map((req) => {
                  const selectedRole = appRole[req.id] || req.requestedRole || 'editor';
                  const selectedPerms =
                    appPerms[req.id] ||
                    req.assignedPermissions ||
                    getDefaultPermsForRole(selectedRole);

                  return (
                    <div
                      key={req.id}
                      className="border border-[#D6D2C4] bg-[#FAF9F5] p-5 space-y-3.5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2 text-[11px] mb-1">
                            {req.trackingRef && (
                              <span className="font-mono font-bold text-[#0B1F3A] bg-white px-2 py-0.5 border border-[#D6D2C4]">
                                {req.trackingRef}
                              </span>
                            )}
                            <span className="px-2 py-0.5 bg-[#0B1F3A] text-[#F1DFAD] font-semibold">
                              {req.status}
                            </span>
                            <span className="text-slate-600">
                              Applied for: {getRoleDisplayLabel(req.requestedRole)}
                            </span>
                          </div>
                          <h4 className="font-serif text-lg font-semibold text-[#0B1F3A]">
                            {req.applicantName}
                          </h4>
                          <p className="text-xs text-slate-600">
                            {req.applicantEmail} · {req.designation} · {req.affiliation}
                          </p>
                        </div>

                        {req.hasCvFile && (
                          <button
                            type="button"
                            onClick={() =>
                              void downloadApplicationCv(req.id, req.cvFileName || 'candidate-cv.pdf')
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-[#0B1F3A] text-[#0B1F3A] hover:bg-[#0B1F3A] hover:text-white text-xs font-semibold transition-colors"
                          >
                            <Download className="w-3.5 h-3.5" />
                            Download CV ({req.cvFileName})
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs bg-white border border-[#E6E2D6] p-3.5">
                        {req.qualifications && (
                          <p>
                            <strong className="text-[#0B1F3A]">Qualifications:</strong>{' '}
                            {req.qualifications}
                          </p>
                        )}
                        <p>
                          <strong className="text-[#0B1F3A]">Specialisation:</strong>{' '}
                          {req.expertise.join(', ')}
                        </p>
                        {req.experience && (
                          <p className="md:col-span-2">
                            <strong className="text-[#0B1F3A]">Experience:</strong>{' '}
                            {req.experience}
                          </p>
                        )}
                        <p className="md:col-span-2">
                          <strong className="text-[#0B1F3A]">Statement:</strong> {req.statement}
                        </p>
                      </div>

                      {/* Founder Role & Granular Permissions Assignment */}
                      <div className="bg-white border border-[#E6E2D6] p-4 space-y-3 text-xs">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block font-semibold text-[#0B1F3A] mb-1">
                              Assign Editorial Role
                            </label>
                            <select
                              value={selectedRole}
                              onChange={(e) => {
                                const nextRole = e.target.value as
                                  | 'managing_editor'
                                  | 'editor'
                                  | 'reviewer';
                                setAppRole((prev) => ({ ...prev, [req.id]: nextRole }));
                                setAppPerms((prev) => ({
                                  ...prev,
                                  [req.id]: getDefaultPermsForRole(nextRole),
                                }));
                              }}
                              className="w-full px-2.5 py-1.5 border border-[#CFCAC0] bg-[#FAF9F5]"
                            >
                              <option value="editor">Editor</option>
                              <option value="managing_editor">Managing Editor</option>
                              <option value="reviewer">Reviewer</option>
                            </select>
                          </div>
                          <div>
                            <label className="block font-semibold text-[#0B1F3A] mb-1">
                              Founder Review Note (Sent to Applicant)
                            </label>
                            <input
                              type="text"
                              value={appNote[req.id] ?? req.reviewNote ?? ''}
                              onChange={(e) =>
                                setAppNote((prev) => ({ ...prev, [req.id]: e.target.value }))
                              }
                              placeholder="Optional note or clarification request..."
                              className="w-full px-2.5 py-1.5 border border-[#CFCAC0] bg-[#FAF9F5]"
                            />
                          </div>
                        </div>

                        <div>
                          <p className="font-semibold text-[#0B1F3A] mb-1.5">
                            Granular Editor Permissions
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {EDITOR_PERMISSIONS.map((perm) => {
                              const checked = selectedPerms.includes(perm);
                              return (
                                <label
                                  key={perm}
                                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 border cursor-pointer ${
                                    checked
                                      ? 'bg-[#0B1F3A] text-[#F1DFAD] border-[#0B1F3A]'
                                      : 'bg-[#FAF9F5] text-[#0B1F3A] border-[#D6D2C4]'
                                  }`}
                                >
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => toggleAppPerm(req, perm)}
                                    className="accent-[#C8A24A]"
                                  />
                                  <span>{EDITOR_PERMISSION_LABELS[perm]}</span>
                                </label>
                              );
                            })}
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-2 pt-1">
                          <button
                            type="button"
                            disabled={busyKey.startsWith(`app-${req.id}-`)}
                            onClick={() => void handleApplicationDecision(req, 'Approved')}
                            className="px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white font-semibold"
                          >
                            Approve &amp; Send Activation Invite
                          </button>
                          <button
                            type="button"
                            disabled={busyKey.startsWith(`app-${req.id}-`)}
                            onClick={() =>
                              void handleApplicationDecision(req, 'More Info Requested')
                            }
                            className="px-3.5 py-2 bg-sky-700 hover:bg-sky-800 text-white font-semibold"
                          >
                            Request More Info
                          </button>
                          <button
                            type="button"
                            disabled={busyKey.startsWith(`app-${req.id}-`)}
                            onClick={() => void handleApplicationDecision(req, 'Rejected')}
                            className="px-3.5 py-2 bg-red-700 hover:bg-red-800 text-white font-semibold"
                          >
                            Reject
                          </button>
                          {(req.status === 'Approved' ||
                            req.status === 'Approved (Awaiting Activation)') && (
                            <button
                              type="button"
                              disabled={busyKey.startsWith(`app-${req.id}-`)}
                              onClick={() => void handleApplicationDecision(req, 'Revoked')}
                              className="px-3.5 py-2 border border-red-700 text-red-700 hover:bg-red-700 hover:text-white font-semibold"
                            >
                              Revoke Access
                            </button>
                          )}
                        </div>

                        {/* One-time Activation Link preview when SMTP is not configured */}
                        {inviteLinks[req.id] && (
                          <div className="mt-3 p-3 bg-amber-50 border border-amber-300 space-y-1.5">
                            <p className="font-semibold text-amber-950">
                              One-Time 72-Hour Editor Activation Link (Generated):
                            </p>
                            <div className="flex flex-col sm:flex-row gap-2">
                              <input
                                type="text"
                                readOnly
                                value={inviteLinks[req.id]}
                                className="flex-1 px-2.5 py-1.5 bg-white border border-amber-300 font-mono text-[11px] text-[#0B1F3A]"
                              />
                              <button
                                type="button"
                                onClick={() => void handleCopyText(req.id, inviteLinks[req.id])}
                                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 bg-[#0B1F3A] text-white font-semibold"
                              >
                                {copiedId === req.id ? (
                                  <>
                                    <ClipboardCheck className="w-3.5 h-3.5 text-[#E6CE8A]" />
                                    Copied
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3.5 h-3.5 text-[#E6CE8A]" />
                                    Copy Invite Link
                                  </>
                                )}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Active Editorial Staff Directory */}
          <div className="bg-white border border-[#D6D2C4] p-5 space-y-3">
            <h3 className="font-serif text-lg font-semibold text-[#0B1F3A] border-b border-[#EFECE3] pb-2">
              Active Editorial &amp; Peer Review Team ({staffList.length})
            </h3>
            {staffList.length === 0 ? (
              <p className="text-xs text-slate-600">
                No active editorial staff members assigned yet.
              </p>
            ) : (
              <div className="divide-y divide-[#EFECE3]">
                {staffList.map((member) => (
                  <div
                    key={member.uid}
                    className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-[#0B1F3A] text-sm">
                        {member.displayName}{' '}
                        <span className="ml-2 px-2 py-0.5 bg-[#0B1F3A] text-[#F1DFAD] text-[10px] uppercase">
                          {getRoleDisplayLabel(member.role)}
                        </span>
                      </p>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {(member.permissions || []).map((p) => (
                          <span
                            key={p}
                            className="px-2 py-0.5 bg-[#FAF9F5] border border-[#D6D2C4] text-[10px]"
                          >
                            {EDITOR_PERMISSION_LABELS[p] || p}
                          </span>
                        ))}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const targetUser = usersList.find((u) => u.uid === member.uid);
                        if (targetUser) {
                          setSubTab('users-control');
                          startEditingUser(targetUser);
                        }
                      }}
                      className="px-3 py-1.5 border border-[#0B1F3A] text-[#0B1F3A] hover:bg-[#0B1F3A] hover:text-white font-semibold"
                    >
                      Modify Permissions
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 4: ALL USERS & ACCOUNT CONTROL                                */}
      {/* ================================================================= */}
      {subTab === 'users-control' && (
        <div className="bg-white border border-[#D6D2C4] p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[#EFECE3] pb-3">
            <div>
              <h3 className="font-serif text-xl font-semibold text-[#0B1F3A]">
                Registered Users &amp; Account Governance
              </h3>
              <p className="text-xs text-slate-600">
                Assign editorial permissions or immediately suspend/deactivate accounts (revoking
                active sessions).
              </p>
            </div>
            <div className="flex flex-wrap gap-2 text-xs">
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search name or email..."
                className="px-3 py-1.5 border border-[#CFCAC0] bg-[#FAF9F5]"
              />
              <select
                value={userFilter}
                onChange={(e) => setUserFilter(e.target.value)}
                className="px-3 py-1.5 border border-[#CFCAC0] bg-[#FAF9F5]"
              >
                <option value="all">All Roles</option>
                <option value="owner">Founder</option>
                <option value="managing_editor">Managing Editor</option>
                <option value="editor">Editor</option>
                <option value="reviewer">Reviewer</option>
                <option value="author">Author</option>
              </select>
            </div>
          </div>

          <div className="divide-y divide-[#EFECE3]">
            {filteredUsers.map((u) => {
              const status: AccountStatus = u.accountStatus || 'active';
              const isFounderRow = u.role === 'owner';
              const isEditing = editingUserUid === u.uid;

              return (
                <div key={u.uid} className="py-4 space-y-3 text-xs">
                  <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-sm text-[#0B1F3A]">
                          {u.displayName}
                        </span>
                        <span className="px-2 py-0.5 bg-[#0B1F3A] text-[#F1DFAD] text-[10px] font-semibold uppercase">
                          {getRoleDisplayLabel(u.role)}
                        </span>
                        <span
                          className={`px-2 py-0.5 text-[10px] font-semibold uppercase border ${
                            status === 'active'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : status === 'suspended'
                                ? 'bg-amber-50 text-amber-900 border-amber-300'
                                : 'bg-red-50 text-red-800 border-red-200'
                          }`}
                        >
                          {status}
                        </span>
                      </div>
                      <p className="text-slate-600 mt-0.5">
                        {u.email}
                        {u.affiliation ? ` · ${u.affiliation}` : ''}
                      </p>
                      {u.editorPermissions && u.editorPermissions.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1.5">
                          {u.editorPermissions.map((p) => (
                            <span
                              key={p}
                              className="px-2 py-0.5 bg-[#FAF9F5] border border-[#D6D2C4] text-[10px]"
                            >
                              {EDITOR_PERMISSION_LABELS[p] || p}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {!isFounderRow && (
                      <div className="flex flex-wrap gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            isEditing ? setEditingUserUid(null) : startEditingUser(u)
                          }
                          className="px-3 py-1.5 border border-[#0B1F3A] text-[#0B1F3A] hover:bg-[#0B1F3A] hover:text-white font-semibold"
                        >
                          {isEditing ? 'Cancel' : 'Edit Role & Permissions'}
                        </button>
                        {status === 'active' ? (
                          <>
                            <button
                              type="button"
                              disabled={busyKey.startsWith(`user-status-${u.uid}`)}
                              onClick={() => void handleAccountStatusChange(u.uid, 'suspended')}
                              className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white font-semibold"
                            >
                              Suspend
                            </button>
                            <button
                              type="button"
                              disabled={busyKey.startsWith(`user-status-${u.uid}`)}
                              onClick={() => void handleAccountStatusChange(u.uid, 'deactivated')}
                              className="px-3 py-1.5 bg-red-700 hover:bg-red-800 text-white font-semibold"
                            >
                              Deactivate
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            disabled={busyKey.startsWith(`user-status-${u.uid}`)}
                            onClick={() => void handleAccountStatusChange(u.uid, 'active')}
                            className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white font-semibold"
                          >
                            Reactivate Account
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {isEditing && !isFounderRow && (
                    <div className="p-4 bg-[#FAF9F5] border border-[#D6D2C4] space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block font-semibold text-[#0B1F3A] mb-1">Role</label>
                          <select
                            value={editUserRole}
                            onChange={(e) =>
                              setEditUserRole(
                                e.target.value as
                                  | 'author'
                                  | 'reviewer'
                                  | 'editor'
                                  | 'managing_editor'
                              )
                            }
                            className="w-full px-2.5 py-1.5 border border-[#CFCAC0] bg-white"
                          >
                            <option value="author">Author</option>
                            <option value="reviewer">Reviewer</option>
                            <option value="editor">Editor</option>
                            <option value="managing_editor">Managing Editor</option>
                          </select>
                        </div>
                        <div className="flex items-end">
                          <button
                            type="button"
                            disabled={busyKey === `user-perm-${u.uid}`}
                            onClick={() => void saveUserRolePerms(u.uid)}
                            className="px-4 py-1.5 bg-[#0B1F3A] text-white font-semibold hover:bg-[#143054]"
                          >
                            Save Permissions
                          </button>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {EDITOR_PERMISSIONS.map((perm) => {
                          const checked = editUserPerms.includes(perm);
                          return (
                            <label
                              key={perm}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 border cursor-pointer ${
                                checked
                                  ? 'bg-[#0B1F3A] text-[#F1DFAD] border-[#0B1F3A]'
                                  : 'bg-white text-[#0B1F3A] border-[#D6D2C4]'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() =>
                                  setEditUserPerms((prev) =>
                                    prev.includes(perm)
                                      ? prev.filter((p) => p !== perm)
                                      : [...prev, perm]
                                  )
                                }
                                className="accent-[#C8A24A]"
                              />
                              <span>{EDITOR_PERMISSION_LABELS[perm]}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 5: IMMUTABLE AUDIT LOGS                                       */}
      {/* ================================================================= */}
      {subTab === 'audit-logs' && (
        <div className="bg-white border border-[#D6D2C4] p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[#EFECE3] pb-3">
            <div>
              <h3 className="font-serif text-xl font-semibold text-[#0B1F3A]">
                System Audit Trail
              </h3>
              <p className="text-xs text-slate-600">
                Chronological security and editorial audit log covering approvals, rejections,
                edits, account status changes, registrations, and successful logins.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 text-xs">
              <input
                type="text"
                value={auditSearch}
                onChange={(e) => setAuditSearch(e.target.value)}
                placeholder="Filter actor, target, action..."
                className="px-3 py-1.5 border border-[#CFCAC0] bg-[#FAF9F5]"
              />
              <select
                value={auditActionFilter}
                onChange={(e) => setAuditActionFilter(e.target.value)}
                className="px-3 py-1.5 border border-[#CFCAC0] bg-[#FAF9F5]"
              >
                <option value="all">All Event Types</option>
                {uniqueAuditActions.map((act) => (
                  <option key={act} value={act}>
                    {act}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {filteredAuditLogs.length === 0 ? (
            <p className="text-sm text-slate-600 py-6 text-center">No audit events recorded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#D6D2C4] bg-[#FAF9F5] text-[#0B1F3A] uppercase tracking-[0.08em] text-[10px]">
                    <th className="py-2.5 px-3">Timestamp</th>
                    <th className="py-2.5 px-3">Actor</th>
                    <th className="py-2.5 px-3">Role</th>
                    <th className="py-2.5 px-3">Action</th>
                    <th className="py-2.5 px-3">Target</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE3]">
                  {filteredAuditLogs.slice(0, 150).map((log) => (
                    <tr key={log.id} className="hover:bg-[#FAF9F5]">
                      <td className="py-2.5 px-3 whitespace-nowrap text-slate-500">
                        {formatTimestamp(log.createdAt)}
                      </td>
                      <td className="py-2.5 px-3">
                        <p className="font-semibold text-[#0B1F3A]">{log.actorName}</p>
                        <p className="text-[11px] text-slate-500">{log.actorEmail}</p>
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="px-2 py-0.5 bg-[#0B1F3A]/10 text-[#0B1F3A] font-semibold">
                          {getRoleDisplayLabel(log.actorRole)}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-[#9B7729] font-semibold">
                        {log.actionType}
                      </td>
                      <td className="py-2.5 px-3 text-slate-700">
                        <span className="font-medium text-[#0B1F3A]">
                          {log.targetTitle || log.targetId}
                        </span>
                        <span className="text-slate-400 ml-1.5">({log.targetType})</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 6: FOUNDER NOTIFICATION PREFERENCES & EMAIL DISPATCH LOGS     */}
      {/* ================================================================= */}
      {subTab === 'notifications-emails' && (
        <div className="space-y-6">
          <form
            onSubmit={handleSaveNotifSettings}
            className="bg-white border border-[#D6D2C4] p-6 space-y-5"
          >
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EFECE3] pb-3">
              <div>
                <p className="text-[11px] uppercase tracking-[0.18em] text-[#9B7729] font-semibold">
                  Automatic Founder Email Alerts
                </p>
                <h3 className="font-serif text-xl font-semibold text-[#0B1F3A]">
                  Founder Notification Preferences
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Failed login attempts never trigger alerts — only successful logins and genuine
                  academic/editorial events.
                </p>
              </div>
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 text-[11px] font-semibold border ${
                  smtpConfigured
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-amber-50 text-amber-900 border-amber-300'
                }`}
              >
                <Activity className="w-3.5 h-3.5" />
                {smtpConfigured
                  ? 'Live SMTP Delivery Active'
                  : 'SMTP Not Configured (Logged Locally Below)'}
              </span>
            </div>

            <div className="max-w-md text-xs">
              <label className="block font-semibold uppercase tracking-[0.12em] text-[#0B1F3A] mb-1.5">
                Designated Founder Notification Email
              </label>
              <input
                type="email"
                required
                value={notifForm.founderEmail}
                onChange={(e) =>
                  setNotifForm((prev) => ({ ...prev, founderEmail: e.target.value }))
                }
                className="w-full px-3.5 py-2 border border-[#CFCAC0] bg-[#FAF9F5] text-sm text-[#0B1F3A]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {(
                [
                  ['notifyRegistration', 'New User Registration'],
                  ['notifyLogin', 'Existing User Successful Login (Successful Only)'],
                  ['notifyManuscriptSubmission', 'New Manuscript / Research Paper Submission'],
                  ['notifyArticleBlogSubmission', 'Legal Article or Blog Submission'],
                  ['notifyEditorApplication', 'New Editorial Position Application'],
                  ['notifyEditorResponsibility', 'Editor Accepts Assigned Responsibility'],
                  ['notifyRevisionResubmission', 'Manuscript Revised or Resubmitted'],
                  ['notifyEditorialDecisions', 'Article Approved, Rejected, or Published'],
                  ['notifyPublishedContentChanges', 'Editor Edits Published Content'],
                  ['notifyAdminActivity', 'Important Administrative & Security Activity'],
                ] as const
              ).map(([field, label]) => (
                <label
                  key={field}
                  className="flex items-center justify-between gap-3 p-3 bg-[#FAF9F5] border border-[#E6E2D6] cursor-pointer"
                >
                  <span className="font-medium text-[#0B1F3A]">{label}</span>
                  <input
                    type="checkbox"
                    checked={Boolean(notifForm[field])}
                    onChange={(e) =>
                      setNotifForm((prev) => ({ ...prev, [field]: e.target.checked }))
                    }
                    className="w-4 h-4 accent-[#0B1F3A]"
                  />
                </label>
              ))}
            </div>

            <button
              type="submit"
              disabled={busyKey === 'save-notif-settings'}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#0B1F3A] hover:bg-[#143054] text-white text-xs font-semibold uppercase tracking-[0.14em]"
            >
              <Save className="w-3.5 h-3.5 text-[#E6CE8A]" />
              {busyKey === 'save-notif-settings'
                ? 'Saving Preferences...'
                : 'Save Notification Settings'}
            </button>
          </form>

          {/* Automated Email Dispatch Log */}
          <div className="bg-white border border-[#D6D2C4] p-5 space-y-4">
            <div className="flex items-center gap-2 border-b border-[#EFECE3] pb-3">
              <Mail className="w-4 h-4 text-[#9B7729]" />
              <h3 className="font-serif text-lg font-semibold text-[#0B1F3A]">
                Automated Email Dispatch Log ({emailDispatchLogs.length})
              </h3>
            </div>

            {emailDispatchLogs.length === 0 ? (
              <p className="text-xs text-slate-600 py-4">
                No automated emails have been triggered yet.
              </p>
            ) : (
              <div className="divide-y divide-[#EFECE3]">
                {emailDispatchLogs.slice(0, 100).map((em) => {
                  const open = expandedEmailId === em.id;
                  return (
                    <div key={em.id} className="py-3 text-xs space-y-2">
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2 mb-0.5">
                            <span className="px-2 py-0.5 bg-[#0B1F3A] text-[#F1DFAD] text-[10px] font-mono">
                              {em.templateType}
                            </span>
                            <span
                              className={`px-2 py-0.5 text-[10px] font-semibold border ${
                                em.smtpSent
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                  : 'bg-slate-100 text-slate-700 border-slate-300'
                              }`}
                            >
                              {em.smtpSent ? 'SMTP Delivered' : 'Logged (SMTP Preview)'}
                            </span>
                            <span className="text-slate-500">
                              {formatTimestamp(em.createdAt)}
                            </span>
                          </div>
                          <p className="font-semibold text-[#0B1F3A]">{em.subject}</p>
                          <p className="text-slate-600">
                            To: <strong>{em.recipientEmail}</strong> ({em.recipientRole})
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setExpandedEmailId(open ? null : em.id)}
                          className="px-3 py-1 border border-[#CFCAC0] text-[#0B1F3A] hover:border-[#0B1F3A] font-semibold shrink-0"
                        >
                          {open ? 'Hide Message' : 'View Email Body'}
                        </button>
                      </div>
                      {open && (
                        <pre className="p-3.5 bg-[#FAF9F5] border border-[#E6E2D6] whitespace-pre-wrap font-sans text-xs text-slate-700 leading-relaxed">
                          {em.body}
                        </pre>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Governance Footer Notice */}
      <div className="flex items-center gap-2 text-[11px] text-slate-500 pt-1">
        <Shield className="w-3.5 h-3.5 text-[#9B7729]" />
        <span>
          Founder Control Panel routes are strictly protected server-side. Editors, Reviewers, and
          Authors cannot discover, call, or override Founder governance endpoints.
        </span>
      </div>
    </div>
  );
}
