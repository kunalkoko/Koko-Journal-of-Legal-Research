import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Edit3,
  FileUp,
  LogIn,
  Newspaper,
  Plus,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { useJournal } from '../firebase/journalStore';
import {
  BLOG_POST_STATUSES,
  BLOG_POST_TYPES,
  estimateReadTimeMinutes,
  filterBlogPosts,
  getTodayIsoDate,
  LEGAL_CATEGORIES,
  validateBlogPostInput,
  type BlogPost,
  type BlogPostFormInput,
  type BlogPostStatus,
  type BlogPostType,
} from '../utils/journalLogic';
import type { RoutePage } from './Layout';
import { WritingInstructionsSidebar } from './WritingInstructionsSidebar';

const BLOG_CATEGORIES: string[] = [
  'General Legal News',
  'Supreme Court & High Courts',
  'Legislative & Policy Updates',
  ...LEGAL_CATEGORIES,
];

interface BlogUploadComposerProps {
  editingPost?: BlogPost | null;
  onCancelEdit?: () => void;
  onSuccess?: (post: BlogPost | null, mode: 'created' | 'updated') => void;
}

export function BlogUploadComposer({
  editingPost = null,
  onCancelEdit,
  onSuccess,
}: BlogUploadComposerProps) {
  const { user, userProfile, isAdmin, isEditor, signIn, createBlogPost, updateBlogPost } = useJournal();
  const canPublishDirectly = isAdmin || isEditor;

  const [title, setTitle] = useState(editingPost?.title || '');
  const [postType, setPostType] = useState<BlogPostType>(editingPost?.postType || 'Daily News');
  const [category, setCategory] = useState<string>(editingPost?.category || BLOG_CATEGORIES[0]);
  const [authorName, setAuthorName] = useState(
    editingPost?.authorName || userProfile?.displayName || user?.displayName || 'Kunal Koko'
  );
  const [publishDate, setPublishDate] = useState(editingPost?.publishDate || getTodayIsoDate());
  const [summary, setSummary] = useState(editingPost?.summary || '');
  const [content, setContent] = useState(editingPost?.content || '');
  const [tagsText, setTagsText] = useState(editingPost?.tags?.join(', ') || '');
  const [sourceOrCitation, setSourceOrCitation] = useState(editingPost?.sourceOrCitation || '');
  const [featured, setFeatured] = useState(Boolean(editingPost?.featured));
  const [status, setStatus] = useState<BlogPostStatus>(
    editingPost?.status || (canPublishDirectly ? 'Published' : 'Draft')
  );

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [uploadedFileName, setUploadedFileName] = useState('');

  useEffect(() => {
    if (editingPost) {
      setTitle(editingPost.title);
      setPostType(editingPost.postType);
      setCategory(editingPost.category);
      setAuthorName(editingPost.authorName);
      setPublishDate(editingPost.publishDate);
      setSummary(editingPost.summary);
      setContent(editingPost.content);
      setTagsText(editingPost.tags.join(', '));
      setSourceOrCitation(editingPost.sourceOrCitation || '');
      setFeatured(Boolean(editingPost.featured));
      setStatus(editingPost.status);
      setErrors({});
      setSubmitError('');
      setSuccessMsg('');
    }
  }, [editingPost]);

  useEffect(() => {
    if (!editingPost && (userProfile?.displayName || user?.displayName)) {
      setAuthorName((prev) => prev || userProfile?.displayName || user?.displayName || 'Kunal Koko');
    }
  }, [editingPost, userProfile, user]);

  const resetForm = () => {
    setTitle('');
    setPostType('Daily News');
    setCategory(BLOG_CATEGORIES[0]);
    setAuthorName(userProfile?.displayName || user?.displayName || 'Kunal Koko');
    setPublishDate(getTodayIsoDate());
    setSummary('');
    setContent('');
    setTagsText('');
    setSourceOrCitation('');
    setFeatured(false);
    setStatus(canPublishDirectly ? 'Published' : 'Draft');
    setUploadedFileName('');
    setErrors({});
    setSubmitError('');
  };

  const handleDraftFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2_000_000) {
      setSubmitError('Uploaded text/markdown draft file must be under 2 MB.');
      return;
    }
    try {
      const rawText = await file.text();
      const cleaned = rawText.replace(/\r\n/g, '\n').trim();
      if (!cleaned) {
        setSubmitError('The selected file appears to be empty.');
        return;
      }
      setUploadedFileName(file.name);
      const lines = cleaned.split('\n');
      if (!title.trim() && lines[0]?.startsWith('# ')) {
        setTitle(lines[0].replace(/^#\s+/, '').trim().slice(0, 240));
        setContent(lines.slice(1).join('\n').trim().slice(0, 40000));
      } else {
        setContent(cleaned.slice(0, 40000));
      }
      if (!summary.trim()) {
        const firstPara = cleaned
          .split(/\n\n+/)
          .map((p) => p.replace(/^#+\s*/, '').trim())
          .find((p) => p.length >= 25);
        if (firstPara) {
          setSummary(firstPara.slice(0, 320));
        }
      }
      setSubmitError('');
    } catch {
      setSubmitError('Unable to read the selected file. Please upload a .txt or .md file.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');
    setSuccessMsg('');

    const input: BlogPostFormInput = {
      title,
      postType,
      category,
      authorName,
      summary,
      content,
      tagsText,
      publishDate,
      sourceOrCitation,
      featured: canPublishDirectly ? featured : false,
      status: canPublishDirectly ? status : 'Draft',
    };

    const validation = validateBlogPostInput(input);
    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }
    setErrors({});
    setSubmitting(true);

    try {
      if (editingPost) {
        await updateBlogPost(editingPost.id, input);
        setSuccessMsg(`Updated "${input.title.trim()}" successfully.`);
        onSuccess?.(null, 'updated');
      } else {
        const created = await createBlogPost(input);
        setSuccessMsg(
          created.status === 'Published'
            ? `Published "${created.title}" live to KJLR Daily News & Blog.`
            : `Saved "${created.title}" as a Draft for editorial review.`
        );
        resetForm();
        onSuccess?.(created, 'created');
      }
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Unable to save blog post. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (!user) {
    return (
      <div className="bg-white border border-[#D9D5C9] p-6 sm:p-8 space-y-4">
        <div className="space-y-1">
          <p className="text-xs uppercase tracking-widest text-[#8B6914] font-semibold">
            Daily News &amp; Blog Upload Desk
          </p>
          <h2 className="font-serif text-2xl text-[#0B1F3A] font-semibold">
            Sign In to Upload Daily Legal News or Blog Posts
          </h2>
          <p className="text-sm text-[#475569] leading-relaxed max-w-2xl">
            Sign in with your Google account to upload daily legal news, case updates, or blog
            posts. The Publisher &amp; Editorial Board can publish live immediately; registered
            contributors can upload drafts for editorial approval.
          </p>
        </div>
        <button
          type="button"
          onClick={() => signIn()}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#0B1F3A] text-white text-sm font-medium hover:bg-[#132C50] transition-colors"
        >
          <LogIn className="w-4 h-4" />
          Sign In with Google
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white border border-[#D9D5C9] p-6 sm:p-8 space-y-6"
      noValidate
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E6E3DA] pb-4">
        <div>
          <p className="text-xs uppercase tracking-widest text-[#8B6914] font-semibold">
            {editingPost ? 'Edit News / Blog Post' : 'Upload Daily News, Blog, or Update'}
          </p>
          <h2 className="font-serif text-2xl text-[#0B1F3A] font-semibold mt-0.5">
            {editingPost ? editingPost.title : 'Publish to KJLR Daily News & Blog'}
          </h2>
          <p className="text-xs text-[#64748B] mt-1">
            {canPublishDirectly
              ? 'Signed in with Editorial/Publisher access — posts set to Published appear live immediately.'
              : 'Signed in as Contributor — uploaded posts are saved as Drafts for editorial review before live publication.'}
          </p>
        </div>
        {editingPost && onCancelEdit && (
          <button
            type="button"
            onClick={onCancelEdit}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#D9D5C9] text-xs font-medium text-[#0B1F3A] hover:bg-[#F4F3EE] shrink-0"
          >
            <X className="w-3.5 h-3.5" />
            Cancel Edit
          </button>
        )}
      </div>

      {submitError && (
        <div className="bg-red-50 border border-red-200 px-4 py-3 text-xs sm:text-sm text-red-800">
          {submitError}
        </div>
      )}

      {successMsg && (
        <div className="bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs sm:text-sm text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div>
          <label htmlFor="blog-post-type" className="block text-xs font-semibold text-[#0B1F3A] mb-1.5">
            Post Type *
          </label>
          <select
            id="blog-post-type"
            value={postType}
            onChange={(e) => setPostType(e.target.value as BlogPostType)}
            className="w-full px-3 py-2.5 border border-[#D9D5C9] bg-white text-sm focus:outline-none focus:border-[#0B1F3A]"
          >
            {BLOG_POST_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          {errors.postType && <p className="text-xs text-red-700 mt-1">{errors.postType}</p>}
        </div>

        <div>
          <label htmlFor="blog-category" className="block text-xs font-semibold text-[#0B1F3A] mb-1.5">
            Legal Category / Desk *
          </label>
          <select
            id="blog-category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full px-3 py-2.5 border border-[#D9D5C9] bg-white text-sm focus:outline-none focus:border-[#0B1F3A]"
          >
            {BLOG_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
          {errors.category && <p className="text-xs text-red-700 mt-1">{errors.category}</p>}
        </div>

        <div>
          <label htmlFor="blog-date" className="block text-xs font-semibold text-[#0B1F3A] mb-1.5">
            Publish Date *
          </label>
          <input
            id="blog-date"
            type="date"
            value={publishDate}
            onChange={(e) => setPublishDate(e.target.value)}
            className="w-full px-3 py-2.5 border border-[#D9D5C9] text-sm focus:outline-none focus:border-[#0B1F3A]"
            required
          />
          {errors.publishDate && <p className="text-xs text-red-700 mt-1">{errors.publishDate}</p>}
        </div>

        <div>
          <label htmlFor="blog-author" className="block text-xs font-semibold text-[#0B1F3A] mb-1.5">
            Author / News Desk *
          </label>
          <input
            id="blog-author"
            type="text"
            value={authorName}
            onChange={(e) => setAuthorName(e.target.value)}
            placeholder="e.g., Kunal Koko"
            className="w-full px-3 py-2.5 border border-[#D9D5C9] text-sm focus:outline-none focus:border-[#0B1F3A]"
            required
          />
          {errors.authorName && <p className="text-xs text-red-700 mt-1">{errors.authorName}</p>}
        </div>
      </div>

      <div>
        <label htmlFor="blog-title" className="block text-xs font-semibold text-[#0B1F3A] mb-1.5">
          Headline / Blog Title *
        </label>
        <input
          id="blog-title"
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g., Supreme Court Clarifies Digital Evidence Admissibility Under Bharatiya Sakshya Adhiniyam"
          className="w-full px-3.5 py-2.5 border border-[#D9D5C9] text-sm focus:outline-none focus:border-[#0B1F3A]"
          required
        />
        {errors.title && <p className="text-xs text-red-700 mt-1">{errors.title}</p>}
      </div>

      <div>
        <label htmlFor="blog-summary" className="block text-xs font-semibold text-[#0B1F3A] mb-1.5">
          Brief Summary / Lead Deck (20–600 characters) *
        </label>
        <textarea
          id="blog-summary"
          rows={2}
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          placeholder="Write a crisp 1–2 sentence overview displayed on daily news cards and homepage dispatches..."
          className="w-full px-3.5 py-2.5 border border-[#D9D5C9] text-sm focus:outline-none focus:border-[#0B1F3A]"
          required
        />
        {errors.summary && <p className="text-xs text-red-700 mt-1">{errors.summary}</p>}
      </div>

      <div className="space-y-2">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <label htmlFor="blog-content" className="block text-xs font-semibold text-[#0B1F3A]">
            Full Daily News / Blog Content *{' '}
            <span className="font-normal text-[#64748B]">
              (Use &ldquo;## Heading&rdquo; on its own line for section headings)
            </span>
          </label>
          <label
            htmlFor="blog-file-import"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#F4F3EE] border border-[#D9D5C9] text-xs font-medium text-[#0B1F3A] hover:border-[#0B1F3A] cursor-pointer shrink-0 w-fit"
          >
            <FileUp className="w-3.5 h-3.5 text-[#8B6914]" />
            {uploadedFileName ? `Imported: ${uploadedFileName}` : 'Upload .TXT / .MD Draft'}
            <input
              id="blog-file-import"
              type="file"
              accept=".txt,.md,text/plain,text/markdown"
              onChange={handleDraftFileUpload}
              className="sr-only"
            />
          </label>
        </div>
        <textarea
          id="blog-content"
          rows={8}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Write or paste the full news report, case update, legal blog post, or commentary..."
          className="w-full px-3.5 py-2.5 border border-[#D9D5C9] text-sm leading-relaxed focus:outline-none focus:border-[#0B1F3A]"
          required
        />
        {errors.content && <p className="text-xs text-red-700 mt-1">{errors.content}</p>}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="blog-tags" className="block text-xs font-semibold text-[#0B1F3A] mb-1.5">
            Tags (Comma-separated, up to 10)
          </label>
          <input
            id="blog-tags"
            type="text"
            value={tagsText}
            onChange={(e) => setTagsText(e.target.value)}
            placeholder="e.g., Supreme Court, Daily News, Copyright, Digital Rights"
            className="w-full px-3.5 py-2.5 border border-[#D9D5C9] text-sm focus:outline-none focus:border-[#0B1F3A]"
          />
        </div>

        <div>
          <label htmlFor="blog-source" className="block text-xs font-semibold text-[#0B1F3A] mb-1.5">
            Source / Case Citation / Reference (Optional)
          </label>
          <input
            id="blog-source"
            type="text"
            value={sourceOrCitation}
            onChange={(e) => setSourceOrCitation(e.target.value)}
            placeholder="e.g., Writ Petition (Civil) No. 123/2026 or Gazette Notification"
            className="w-full px-3.5 py-2.5 border border-[#D9D5C9] text-sm focus:outline-none focus:border-[#0B1F3A]"
          />
          {errors.sourceOrCitation && (
            <p className="text-xs text-red-700 mt-1">{errors.sourceOrCitation}</p>
          )}
        </div>
      </div>

      {canPublishDirectly && (
        <div className="flex flex-wrap items-center gap-6 bg-[#F4F3EE] border border-[#E6E3DA] p-4">
          <div className="flex items-center gap-2">
            <label htmlFor="blog-status" className="text-xs font-semibold text-[#0B1F3A]">
              Publication Status:
            </label>
            <select
              id="blog-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as BlogPostStatus)}
              className="px-3 py-1.5 border border-[#D9D5C9] bg-white text-xs font-medium text-[#0B1F3A]"
            >
              {BLOG_POST_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s === 'Published' ? 'Published (Live Immediately)' : 'Draft (Hidden from Public)'}
                </option>
              ))}
            </select>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-medium text-[#0B1F3A] cursor-pointer">
            <input
              type="checkbox"
              checked={featured}
              onChange={(e) => setFeatured(e.target.checked)}
              className="w-4 h-4 accent-[#0B1F3A]"
            />
            Pin as Featured Lead Dispatch
          </label>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
        {!editingPost && (
          <button
            type="button"
            onClick={resetForm}
            className="px-4 py-2.5 border border-[#D9D5C9] text-xs sm:text-sm font-medium text-[#475569] hover:bg-[#F4F3EE]"
          >
            Clear Form
          </button>
        )}
        <button
          type="submit"
          disabled={submitting}
          className="px-6 py-2.5 bg-[#0B1F3A] text-white text-sm font-medium hover:bg-[#132C50] transition-colors disabled:opacity-60"
        >
          {submitting
            ? 'Saving...'
            : editingPost
              ? 'Save Changes'
              : canPublishDirectly && status === 'Published'
                ? 'Publish Daily Post Live'
                : 'Upload Draft'}
        </button>
      </div>
    </form>
  );
}

interface BlogAndNewsPageProps {
  initialPostId?: string;
  initialOpenUpload?: boolean;
  onNavigate: (
    page: RoutePage,
    opts?: {
      category?: string;
      paperId?: string;
      postId?: string;
      openBlogUpload?: boolean;
    }
  ) => void;
}

export function BlogAndNewsPage({
  initialPostId = '',
  initialOpenUpload = false,
  onNavigate,
}: BlogAndNewsPageProps) {
  const {
    user,
    isAdmin,
    isEditor,
    blogPosts,
    allBlogPostsIncludingDemo,
    deleteBlogPost,
    updateBlogPost,
  } = useJournal();

  const canManage = isAdmin || isEditor;
  const [selectedPostId, setSelectedPostId] = useState(initialPostId);
  const [showUploadPanel, setShowUploadPanel] = useState(initialOpenUpload);
  const [editingPost, setEditingPost] = useState<BlogPost | null>(null);
  const [typeFilter, setTypeFilter] = useState<BlogPostType | 'All'>('All');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState('');

  useEffect(() => {
    setSelectedPostId(initialPostId);
  }, [initialPostId]);

  useEffect(() => {
    if (initialOpenUpload) {
      setShowUploadPanel(true);
    }
  }, [initialOpenUpload]);

  const publishedFeed = useMemo(
    () =>
      filterBlogPosts(allBlogPostsIncludingDemo, {
        query: searchQuery,
        postType: typeFilter,
        category: categoryFilter,
        includeDrafts: false,
      }),
    [allBlogPostsIncludingDemo, searchQuery, typeFilter, categoryFilter]
  );

  const selectedPost = useMemo(() => {
    if (!selectedPostId) return null;
    return (
      allBlogPostsIncludingDemo.find((p) => p.id === selectedPostId) ||
      blogPosts.find((p) => p.id === selectedPostId) ||
      null
    );
  }, [selectedPostId, allBlogPostsIncludingDemo, blogPosts]);

  const featuredLead = publishedFeed.find((p) => p.featured) || publishedFeed[0] || null;
  const secondaryPosts = featuredLead
    ? publishedFeed.filter((p) => p.id !== featuredLead.id)
    : publishedFeed;

  const livePostCount = blogPosts.filter((p) => p.status === 'Published').length;
  const draftPosts = blogPosts.filter((p) => p.status === 'Draft');

  const handleOpenPost = (post: BlogPost) => {
    setSelectedPostId(post.id);
    onNavigate('blog', { postId: post.id });
  };

  const handleBackToFeed = () => {
    setSelectedPostId('');
    onNavigate('blog');
  };

  const handleCopyShareLink = async (postId: string) => {
    try {
      const shareUrl = `${window.location.origin}${window.location.pathname}#/blog?post=${encodeURIComponent(postId)}`;
      await navigator.clipboard.writeText(shareUrl);
      setCopiedId(postId);
      setTimeout(() => setCopiedId(''), 2000);
    } catch {
      setCopiedId('');
    }
  };

  const handleQuickTogglePublish = async (post: BlogPost) => {
    if (!canManage) return;
    const nextStatus: BlogPostStatus = post.status === 'Published' ? 'Draft' : 'Published';
    await updateBlogPost(post.id, {
      title: post.title,
      postType: post.postType,
      category: post.category,
      authorName: post.authorName,
      summary: post.summary,
      content: post.content,
      tagsText: post.tags.join(', '),
      publishDate: post.publishDate,
      sourceOrCitation: post.sourceOrCitation || '',
      featured: post.featured,
      status: nextStatus,
    });
  };

  // Single Post Reading View
  if (selectedPost) {
    const paragraphs = selectedPost.content.split(/\n\n+/);
    const readMins = estimateReadTimeMinutes(selectedPost.content);

    return (
      <article className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={handleBackToFeed}
            className="inline-flex items-center gap-2 text-xs font-medium text-[#475569] hover:text-[#0B1F3A]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Daily News &amp; Blog
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleCopyShareLink(selectedPost.id)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#D9D5C9] bg-white text-xs font-medium text-[#0B1F3A] hover:bg-[#F4F3EE]"
            >
              {copiedId === selectedPost.id ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-700" />
                  Link Copied
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Copy Link
                </>
              )}
            </button>
            {canManage && !selectedPost.isDemo && (
              <button
                type="button"
                onClick={() => {
                  setEditingPost(selectedPost);
                  setShowUploadPanel(true);
                  setSelectedPostId('');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#0B1F3A] text-white text-xs font-medium hover:bg-[#132C50]"
              >
                <Edit3 className="w-3.5 h-3.5" />
                Edit Post
              </button>
            )}
          </div>
        </div>

        {selectedPost.isDemo && (
          <div className="bg-[#F4F3EE] border border-[#C5A34E] p-4 text-xs sm:text-sm text-[#0B1F3A]">
            <strong>Layout Specimen:</strong> This demonstration entry previews the KJLR Daily
            Legal News &amp; Blog reading layout. Upload a live post via the{' '}
            <strong>Upload Daily News / Blog</strong> desk to replace specimens with live daily
            dispatches.
          </div>
        )}

        <header className="space-y-4 border-b border-[#E6E3DA] pb-8">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#64748B]">
            <span className="font-semibold uppercase tracking-wider text-[#8B6914]">
              {selectedPost.postType}
            </span>
            <span aria-hidden="true">·</span>
            <span>{selectedPost.category}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 font-mono">
              <Calendar className="w-3.5 h-3.5" />
              {selectedPost.publishDate}
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              {readMins} min read
            </span>
          </div>

          <h1 className="font-serif text-3xl sm:text-4xl text-[#0B1F3A] font-semibold leading-tight">
            {selectedPost.title}
          </h1>

          <p className="text-base text-[#475569] leading-relaxed">{selectedPost.summary}</p>

          <p className="text-sm font-medium text-[#0B1F3A] pt-1">By {selectedPost.authorName}</p>
        </header>

        <section className="space-y-5 text-[#1E293B] text-base leading-[1.85]">
          {paragraphs.map((para, idx) => {
            const trimmed = para.trim();
            if (!trimmed) return null;
            if (trimmed.startsWith('## ') || trimmed.startsWith('### ')) {
              return (
                <h2
                  key={idx}
                  className="font-serif text-2xl text-[#0B1F3A] font-semibold pt-4 pb-1"
                >
                  {trimmed.replace(/^#+\s*/, '')}
                </h2>
              );
            }
            return <p key={idx}>{trimmed}</p>;
          })}
        </section>

        {(selectedPost.sourceOrCitation || selectedPost.tags.length > 0) && (
          <footer className="bg-[#F4F3EE] border border-[#E6E3DA] p-5 space-y-2 text-xs text-[#475569]">
            {selectedPost.sourceOrCitation && (
              <p>
                <strong className="text-[#0B1F3A]">Source / Reference:</strong>{' '}
                {selectedPost.sourceOrCitation}
              </p>
            )}
            {selectedPost.tags.length > 0 && (
              <p>
                <strong className="text-[#0B1F3A]">Topics:</strong> {selectedPost.tags.join(' · ')}
              </p>
            )}
          </footer>
        )}
      </article>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16 space-y-10">
      {/* Masthead */}
      <div className="border-b border-[#E6E3DA] pb-8 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs uppercase tracking-widest text-[#8B6914] font-medium flex items-center gap-1.5">
            <Newspaper className="w-3.5 h-3.5" aria-hidden="true" />
            KJLR Daily Dispatch · News, Blogs &amp; Case Updates
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl text-[#0B1F3A] font-semibold">
            Daily Legal News &amp; Blog
          </h1>
          <p className="text-sm text-[#475569] leading-relaxed">
            Daily legal news updates, court &amp; legislative briefs, legal blogs, editorial notes,
            and contemporary commentary—published separately from formally peer-reviewed KJLR
            journal issues.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              setEditingPost(null);
              setShowUploadPanel((v) => !v);
            }}
            className="inline-flex items-center gap-2 px-5 py-3 bg-[#0B1F3A] text-white text-sm font-medium hover:bg-[#132C50] transition-colors whitespace-nowrap"
          >
            {showUploadPanel ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4 text-[#C5A34E]" />}
            {showUploadPanel ? 'Close Upload Desk' : 'Upload Daily News / Blog'}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('submit')}
            className="px-4 py-3 border border-[#D9D5C9] bg-white text-[#0B1F3A] text-sm font-medium hover:bg-[#F4F3EE] transition-colors whitespace-nowrap"
          >
            Submit Peer-Reviewed Paper
          </button>
        </div>
      </div>

      {/* Two-Column Editorial Workspace: Daily News & Blog Content + Sticky Side Writing Instructions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-8 space-y-10 min-w-0">
          {/* Collapsible Daily News & Blog Upload Desk */}
          {showUploadPanel && (
            <section aria-label="Upload Daily News or Blog Post" className="space-y-6">
          <BlogUploadComposer
            editingPost={editingPost}
            onCancelEdit={() => setEditingPost(null)}
            onSuccess={() => {
              setEditingPost(null);
            }}
          />

          {/* Quick Management Table for Publisher / Editors (or Author's Own Drafts) */}
          {user && blogPosts.length > 0 && (
            <div className="bg-[#F4F3EE] border border-[#D9D5C9] p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-serif text-lg text-[#0B1F3A] font-semibold">
                    {canManage ? 'Manage Uploaded News & Blog Posts' : 'Your Uploaded Drafts'}
                  </h3>
                  <p className="text-xs text-[#64748B]">
                    {livePostCount} live published post{livePostCount === 1 ? '' : 's'} ·{' '}
                    {draftPosts.length} draft{draftPosts.length === 1 ? '' : 's'}
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto bg-white border border-[#E6E3DA]">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="bg-[#FBFBF9] border-b border-[#E6E3DA] text-[11px] uppercase tracking-wider text-[#64748B]">
                    <tr>
                      <th className="py-3 px-4">Date</th>
                      <th className="py-3 px-4">Headline &amp; Type</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E6E3DA]">
                    {blogPosts
                      .filter((p) => canManage || p.authorUid === user.uid)
                      .map((post) => (
                        <tr key={post.id} className="hover:bg-[#FBFBF9]">
                          <td className="py-3 px-4 font-mono text-xs text-[#475569] whitespace-nowrap">
                            {post.publishDate}
                          </td>
                          <td className="py-3 px-4">
                            <p className="font-medium text-[#0B1F3A] line-clamp-1">{post.title}</p>
                            <p className="text-xs text-[#64748B]">
                              {post.postType} · {post.category} · {post.authorName}
                            </p>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span
                              className={`text-xs font-semibold ${
                                post.status === 'Published' ? 'text-emerald-800' : 'text-[#8B6914]'
                              }`}
                            >
                              {post.status}
                              {post.featured ? ' · Featured' : ''}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                            <button
                              type="button"
                              onClick={() => setEditingPost(post)}
                              className="text-xs font-medium text-[#0B1F3A] underline underline-offset-2 hover:text-[#8B6914]"
                            >
                              Edit
                            </button>
                            {canManage && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleQuickTogglePublish(post)}
                                  className="text-xs font-medium text-[#8B6914] underline underline-offset-2 hover:text-[#0B1F3A]"
                                >
                                  {post.status === 'Published' ? 'Unpublish' : 'Publish Live'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => deleteBlogPost(post.id)}
                                  aria-label={`Delete ${post.title}`}
                                  className="inline-flex items-center text-red-700 hover:text-red-900 align-middle"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Filter & Search Bar */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-1.5 border-b border-[#E6E3DA] pb-4">
          {(['All', ...BLOG_POST_TYPES] as const).map((tab) => {
            const active = typeFilter === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setTypeFilter(tab)}
                className={`px-3.5 py-2 text-xs font-medium border transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#0B1F3A] text-white border-[#0B1F3A]'
                    : 'bg-[#F4F3EE] text-[#334155] border-[#E6E3DA] hover:bg-white hover:text-[#0B1F3A]'
                }`}
              >
                {tab === 'All' ? 'All Dispatches' : tab}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-8 relative">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter daily news, legal blogs, topics, dates, or authors..."
              className="w-full pl-10 pr-4 py-2.5 bg-white border border-[#D9D5C9] text-sm focus:outline-none focus:border-[#0B1F3A]"
            />
          </div>
          <div className="sm:col-span-4">
            <select
              aria-label="Filter blog posts by legal category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-white border border-[#D9D5C9] text-sm focus:outline-none focus:border-[#0B1F3A]"
            >
              <option value="All">All Legal Desks &amp; Categories</option>
              {BLOG_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Feed Results */}
      {publishedFeed.length === 0 ? (
        <div className="bg-white border border-[#E6E3DA] p-12 text-center space-y-3">
          <h2 className="font-serif text-2xl text-[#0B1F3A]">No matching news or blog posts</h2>
          <p className="text-sm text-[#475569] max-w-md mx-auto">
            Try clearing your search or category filter, or upload a new daily news update using
            the Upload Desk above.
          </p>
          <button
            type="button"
            onClick={() => {
              setTypeFilter('All');
              setCategoryFilter('All');
              setSearchQuery('');
            }}
            className="px-4 py-2 border border-[#D9D5C9] text-xs font-medium text-[#0B1F3A] hover:bg-[#F4F3EE]"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="space-y-8">
          {/* Featured / Lead Dispatch */}
          {featuredLead && (
            <article className="bg-[#0B1F3A] text-white border border-[#1D3D6B] p-7 sm:p-10 space-y-5">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#CBD5E1]">
                <span className="inline-flex items-center gap-1 font-semibold uppercase tracking-widest text-[#C5A34E]">
                  <Star className="w-3.5 h-3.5" aria-hidden="true" />
                  {featuredLead.featured ? 'Featured Dispatch' : 'Latest Dispatch'}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-white">{featuredLead.postType}</span>
                <span aria-hidden="true">·</span>
                <span>{featuredLead.category}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono">{featuredLead.publishDate}</span>
                {featuredLead.isDemo && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#C5A34E]">Layout Specimen</span>
                  </>
                )}
              </div>

              <h2 className="font-serif text-2xl sm:text-3xl font-semibold leading-snug text-white max-w-4xl">
                <button
                  type="button"
                  onClick={() => handleOpenPost(featuredLead)}
                  className="text-left hover:text-[#C5A34E] transition-colors"
                >
                  {featuredLead.title}
                </button>
              </h2>

              <p className="text-sm sm:text-base text-[#CBD5E1] leading-relaxed max-w-3xl">
                {featuredLead.summary}
              </p>

              <div className="pt-2 flex flex-wrap items-center justify-between gap-4 border-t border-white/15">
                <p className="text-xs text-[#94A3B8]">
                  By <span className="text-white font-medium">{featuredLead.authorName}</span> ·{' '}
                  {estimateReadTimeMinutes(featuredLead.content)} min read
                </p>
                <button
                  type="button"
                  onClick={() => handleOpenPost(featuredLead)}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#C5A34E] hover:text-white transition-colors"
                >
                  Read Full Dispatch
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </article>
          )}

          {/* Secondary Daily News & Blog Grid */}
          {secondaryPosts.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {secondaryPosts.map((post) => (
                <article
                  key={post.id}
                  className="bg-white border border-[#E6E3DA] p-6 flex flex-col justify-between space-y-5 hover:border-[#0B1F3A] transition-colors"
                >
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[#64748B]">
                      <span className="font-semibold uppercase tracking-wider text-[#8B6914]">
                        {post.postType}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{post.publishDate}</span>
                      {post.isDemo && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Specimen</span>
                        </>
                      )}
                    </div>

                    <h3 className="font-serif text-xl text-[#0B1F3A] font-semibold leading-snug">
                      <button
                        type="button"
                        onClick={() => handleOpenPost(post)}
                        className="text-left hover:text-[#8B6914] transition-colors"
                      >
                        {post.title}
                      </button>
                    </h3>

                    <p className="text-xs text-[#64748B]">{post.category}</p>

                    <p className="text-sm text-[#475569] leading-relaxed line-clamp-3">
                      {post.summary}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-[#E6E3DA] flex items-center justify-between gap-2 text-xs">
                    <span className="text-[#64748B] truncate">
                      {post.authorName} · {estimateReadTimeMinutes(post.content)} min
                    </span>
                    <button
                      type="button"
                      onClick={() => handleOpenPost(post)}
                      className="inline-flex items-center gap-1 font-medium text-[#0B1F3A] hover:text-[#8B6914] shrink-0"
                    >
                      Read
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}
        </div>

        {/* Sticky Side Writing & Formatting Instructions Rail */}
        <aside className="lg:col-span-4 lg:sticky lg:top-28">
          <WritingInstructionsSidebar
            defaultMode="blog_news"
            onNavigate={onNavigate}
            onOpenBlogUpload={() => {
              setEditingPost(null);
              setShowUploadPanel(true);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        </aside>
      </div>
    </div>
  );
}
