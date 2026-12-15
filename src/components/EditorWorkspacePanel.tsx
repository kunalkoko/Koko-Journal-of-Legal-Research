import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileText,
  Newspaper,
  RotateCcw,
  Send,
  Shield,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { useJournal } from '../context/JournalContext';
import {
  EDITOR_PERMISSION_LABELS,
  getRoleDisplayLabel,
  type BlogPost,
  type Manuscript,
} from '../utils/journalLogic';

export function EditorWorkspacePanel() {
  const {
    user,
    effectiveRole,
    editorPermissions,
    manuscripts,
    blogPosts,
    staffList,
    acceptEditorialResponsibility,
    editorReviewManuscript,
    editorReviewBlog,
    assignBlindReviewer,
    downloadManuscriptFile,
  } = useJournal();

  const [msComments, setMsComments] = useState<Record<string, string>>({});
  const [selectedReviewer, setSelectedReviewer] = useState<Record<string, string>>({});
  const [blogComments, setBlogComments] = useState<Record<string, string>>({});
  const [busyKey, setBusyKey] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const canHandleBlogs =
    effectiveRole === 'managing_editor' ||
    editorPermissions.includes('managing_editor') ||
    editorPermissions.includes('blog_editor');

  const reviewerStaff = useMemo(
    () =>
      staffList.filter(
        (s) => s.active && (s.role === 'reviewer' || (s.permissions || []).includes('reviewer'))
      ),
    [staffList]
  );

  const reviewableBlogs = useMemo(
    () => blogPosts.filter((b) => !b.isDemo && b.status !== 'Published'),
    [blogPosts]
  );

  const handleAcceptResponsibility = async (ms: Manuscript) => {
    setBusyKey(`accept-${ms.id}`);
    setFeedback(null);
    try {
      await acceptEditorialResponsibility(ms.id);
      setFeedback({
        type: 'success',
        text: `You have accepted editorial responsibility for ${ms.trackingId}. The Founder has been notified automatically.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to accept responsibility.',
      });
    } finally {
      setBusyKey('');
    }
  };

  const handleManuscriptReviewAction = async (
    ms: Manuscript,
    action:
      | 'recommend_accept'
      | 'recommend_revision'
      | 'recommend_reject'
      | 'forward_to_founder'
      | 'add_comment'
  ) => {
    setBusyKey(`ms-${ms.id}-${action}`);
    setFeedback(null);
    try {
      await editorReviewManuscript({
        manuscriptId: ms.id,
        action,
        comments: msComments[ms.id] ?? ms.editorComments ?? '',
      });
      const labelMap: Record<typeof action, string> = {
        recommend_accept: 'Acceptance recommended and forwarded to the Founder for Final Approval.',
        recommend_revision: 'Revision requested and author notified.',
        recommend_reject: 'Rejection recommended and forwarded to the Founder for Final Decision.',
        forward_to_founder: 'Forwarded to the Founder Approval Centre.',
        add_comment: 'Editorial review comments saved.',
      };
      setFeedback({ type: 'success', text: `${ms.trackingId}: ${labelMap[action]}` });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to submit editorial action.',
      });
    } finally {
      setBusyKey('');
    }
  };

  const handleBlogReviewAction = async (
    post: BlogPost,
    action: 'recommend_accept' | 'recommend_revision' | 'recommend_reject' | 'forward_to_founder'
  ) => {
    setBusyKey(`blog-${post.id}-${action}`);
    setFeedback(null);
    try {
      await editorReviewBlog({
        postId: post.id,
        action,
        comments: blogComments[post.id] ?? post.editorComments ?? '',
      });
      setFeedback({
        type: 'success',
        text: `Editorial review recorded for "${post.title}". Final publication awaits Founder Approval.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to review blog submission.',
      });
    } finally {
      setBusyKey('');
    }
  };

  return (
    <div className="space-y-6">
      {/* Editor Header & Active Scope */}
      <div className="bg-[#0B1F3A] text-white border border-[#C8A24A]/50 p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-[11px] uppercase tracking-[0.22em] text-[#E6CE8A] font-semibold">
              JurisNova Law Review · Permission-Scoped Editor Dashboard
            </p>
            <h2 className="font-serif text-2xl font-semibold mt-1">
              {user?.displayName} — {getRoleDisplayLabel(effectiveRole)}
            </h2>
            <p className="text-xs text-slate-300 mt-1">
              You only see manuscripts and submissions matching your Founder-assigned editorial
              permissions or direct assignments.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {editorPermissions.length > 0 ? (
              editorPermissions.map((perm) => (
                <span
                  key={perm}
                  className="px-2.5 py-1 bg-[#06101F] border border-[#C8A24A]/60 text-[#F1DFAD] text-[11px] font-semibold"
                >
                  {EDITOR_PERMISSION_LABELS[perm] || perm}
                </span>
              ))
            ) : (
              <span className="px-2.5 py-1 bg-[#06101F] border border-white/20 text-slate-300 text-[11px]">
                Assigned Items Only
              </span>
            )}
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-white/10 flex items-center gap-2 text-xs text-[#F1DFAD]">
          <Shield className="w-4 h-4 text-[#C8A24A] shrink-0" />
          <span>
            Editorial Governance Rule: Editors review, coordinate revisions, and submit formal
            recommendations. Direct publication is strictly reserved for Founder Final Approval.
          </span>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3.5 border text-xs flex items-center justify-between ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-[11px] font-semibold underline ml-4"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Assigned & Permitted Manuscripts */}
      <div className="bg-white border border-[#D6D2C4] p-5 space-y-4">
        <div className="flex items-center gap-2 border-b border-[#EFECE3] pb-3">
          <FileText className="w-4 h-4 text-[#9B7729]" />
          <h3 className="font-serif text-xl font-semibold text-[#0B1F3A]">
            Assigned &amp; Permitted Manuscripts ({manuscripts.length})
          </h3>
        </div>

        {manuscripts.length === 0 ? (
          <p className="text-sm text-slate-600 py-4">
            There are currently no manuscripts in your permitted editorial queue.
          </p>
        ) : (
          <div className="space-y-4">
            {manuscripts.map((ms) => {
              const acceptedByMe =
                ms.editorAcceptedResponsibility && ms.assignedEditorUid === user?.uid;

              return (
                <div
                  key={ms.id}
                  className="border border-[#D6D2C4] bg-[#FAF9F5] p-5 space-y-3.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] mb-1">
                        <span className="font-mono font-bold text-[#0B1F3A] bg-white px-2 py-0.5 border border-[#D6D2C4]">
                          {ms.trackingId}
                        </span>
                        <span className="px-2 py-0.5 bg-[#0B1F3A] text-[#F1DFAD] font-semibold">
                          {ms.submissionType === 'research_paper'
                            ? 'Research Paper'
                            : 'Legal Article'}
                        </span>
                        <span className="px-2 py-0.5 bg-amber-50 text-amber-900 border border-amber-300 font-semibold">
                          Stage: {ms.approvalStage || ms.status}
                        </span>
                        {ms.editorRecommendation && (
                          <span className="px-2 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold">
                            Your Recommendation: {ms.editorRecommendation}
                          </span>
                        )}
                      </div>
                      <h4 className="font-serif text-lg font-semibold text-[#0B1F3A]">
                        {ms.title}
                      </h4>
                      <p className="text-xs text-slate-600">
                        Category: <strong>{ms.category}</strong> · Author: {ms.authorName} (
                        {ms.affiliation})
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {!acceptedByMe && ms.status !== 'Published' && (
                        <button
                          type="button"
                          disabled={busyKey === `accept-${ms.id}`}
                          onClick={() => void handleAcceptResponsibility(ms)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#C8A24A] hover:bg-[#b5903c] text-[#06101F] text-xs font-semibold"
                        >
                          <UserCheck className="w-3.5 h-3.5" />
                          Accept Assigned Responsibility
                        </button>
                      )}
                      {acceptedByMe && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Responsibility Accepted
                        </span>
                      )}
                      {ms.hasUploadedFile && (
                        <button
                          type="button"
                          onClick={() => void downloadManuscriptFile(ms.id, ms.fileName)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-[#0B1F3A] text-[#0B1F3A] hover:bg-[#0B1F3A] hover:text-white text-xs font-semibold"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Download Manuscript
                        </button>
                      )}
                    </div>
                  </div>

                  <p className="text-xs text-slate-700 bg-white border border-[#E6E2D6] p-3 leading-relaxed">
                    <strong className="text-[#0B1F3A]">Abstract:</strong> {ms.abstract}
                  </p>

                  {ms.editorialNotes && (
                    <div className="p-2.5 bg-amber-50 border border-amber-200 text-xs text-amber-950">
                      <strong>Founder / Editorial Desk Notes:</strong> {ms.editorialNotes}
                    </div>
                  )}

                  {/* Optional Blind Reviewer Assignment */}
                  {reviewerStaff.length > 0 && ms.status !== 'Published' && (
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-semibold text-[#0B1F3A]">Assign Blind Reviewer:</span>
                      <select
                        value={selectedReviewer[ms.id] || ''}
                        onChange={(e) =>
                          setSelectedReviewer((prev) => ({ ...prev, [ms.id]: e.target.value }))
                        }
                        className="px-2.5 py-1.5 border border-[#CFCAC0] bg-white"
                      >
                        <option value="">Choose reviewer...</option>
                        {reviewerStaff.map((r) => (
                          <option key={r.uid} value={r.uid}>
                            {r.displayName} ({r.expertise.slice(0, 2).join(', ') || 'General'})
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={!selectedReviewer[ms.id]}
                        onClick={async () => {
                          try {
                            await assignBlindReviewer(ms, selectedReviewer[ms.id]);
                            setFeedback({
                              type: 'success',
                              text: `Blind reviewer assigned to ${ms.trackingId}.`,
                            });
                          } catch (err) {
                            setFeedback({
                              type: 'error',
                              text:
                                err instanceof Error ? err.message : 'Unable to assign reviewer.',
                            });
                          }
                        }}
                        className="px-3 py-1.5 bg-[#0B1F3A] text-white font-semibold disabled:opacity-40"
                      >
                        Assign Reviewer
                      </button>
                    </div>
                  )}

                  {/* Editor Comments & Actions */}
                  {ms.status !== 'Published' && (
                    <div className="space-y-2.5 pt-1">
                      <label className="block text-xs font-semibold text-[#0B1F3A]">
                        Editorial Review Comments / Recommendation Rationale
                      </label>
                      <textarea
                        rows={2}
                        value={msComments[ms.id] ?? ms.editorComments ?? ''}
                        onChange={(e) =>
                          setMsComments((prev) => ({ ...prev, [ms.id]: e.target.value }))
                        }
                        placeholder="Provide substantive legal & structural comments for the Founder or revision instructions for the author..."
                        className="w-full px-3 py-2 border border-[#CFCAC0] bg-white text-xs text-[#0B1F3A]"
                      />
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={busyKey.startsWith(`ms-${ms.id}-`)}
                          onClick={() => void handleManuscriptReviewAction(ms, 'recommend_accept')}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Recommend Acceptance &amp; Forward to Founder
                        </button>
                        <button
                          type="button"
                          disabled={busyKey.startsWith(`ms-${ms.id}-`)}
                          onClick={() =>
                            void handleManuscriptReviewAction(ms, 'recommend_revision')
                          }
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          Request Revision
                        </button>
                        <button
                          type="button"
                          disabled={busyKey.startsWith(`ms-${ms.id}-`)}
                          onClick={() => void handleManuscriptReviewAction(ms, 'recommend_reject')}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-red-700 hover:bg-red-800 text-white text-xs font-semibold"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          Recommend Rejection &amp; Forward to Founder
                        </button>
                        <button
                          type="button"
                          disabled={busyKey.startsWith(`ms-${ms.id}-`)}
                          onClick={() => void handleManuscriptReviewAction(ms, 'add_comment')}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#0B1F3A] text-[#0B1F3A] hover:bg-[#0B1F3A] hover:text-white text-xs font-semibold"
                        >
                          <Send className="w-3.5 h-3.5" />
                          Save Review Comments
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Permitted Legal Blogs & Daily News Desk (ONLY for Blog Editors / Managing Editors) */}
      {canHandleBlogs && (
        <div className="bg-white border border-[#D6D2C4] p-5 space-y-4">
          <div className="flex items-center gap-2 border-b border-[#EFECE3] pb-3">
            <Newspaper className="w-4 h-4 text-[#9B7729]" />
            <h3 className="font-serif text-xl font-semibold text-[#0B1F3A]">
              Legal Blog &amp; News Review Queue ({reviewableBlogs.length})
            </h3>
          </div>

          {reviewableBlogs.length === 0 ? (
            <p className="text-sm text-slate-600 py-3">
              No pending legal blogs or daily news drafts require review right now.
            </p>
          ) : (
            <div className="space-y-4">
              {reviewableBlogs.map((post) => (
                <div
                  key={post.id}
                  className="border border-[#D6D2C4] bg-[#FAF9F5] p-5 space-y-3 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="px-2 py-0.5 bg-[#0B1F3A] text-[#F1DFAD] font-semibold">
                          {post.postType}
                        </span>
                        <span className="px-2 py-0.5 bg-amber-50 text-amber-900 border border-amber-300 font-semibold">
                          {post.status}
                        </span>
                      </div>
                      <h4 className="font-serif text-base font-semibold text-[#0B1F3A]">
                        {post.title}
                      </h4>
                      <p className="text-slate-600">
                        By {post.authorName} · {post.category} · {post.publishDate}
                      </p>
                    </div>
                  </div>
                  <p className="text-slate-700 leading-relaxed">{post.summary}</p>
                  <textarea
                    rows={2}
                    value={blogComments[post.id] ?? post.editorComments ?? ''}
                    onChange={(e) =>
                      setBlogComments((prev) => ({ ...prev, [post.id]: e.target.value }))
                    }
                    placeholder="Add editorial notes for the Founder or revision instructions..."
                    className="w-full px-3 py-2 border border-[#CFCAC0] bg-white"
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busyKey.startsWith(`blog-${post.id}-`)}
                      onClick={() => void handleBlogReviewAction(post, 'recommend_accept')}
                      className="px-3 py-1.5 bg-emerald-700 text-white font-semibold"
                    >
                      Recommend Acceptance &amp; Forward to Founder
                    </button>
                    <button
                      type="button"
                      disabled={busyKey.startsWith(`blog-${post.id}-`)}
                      onClick={() => void handleBlogReviewAction(post, 'recommend_revision')}
                      className="px-3 py-1.5 bg-amber-600 text-white font-semibold"
                    >
                      Request Revision
                    </button>
                    <button
                      type="button"
                      disabled={busyKey.startsWith(`blog-${post.id}-`)}
                      onClick={() => void handleBlogReviewAction(post, 'recommend_reject')}
                      className="px-3 py-1.5 bg-red-700 text-white font-semibold"
                    >
                      Recommend Rejection &amp; Forward to Founder
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
