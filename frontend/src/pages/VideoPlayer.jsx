
import { useCallback, useEffect, useState, useRef } from "react";
import { useParams, Link } from "react-router-dom";
import { Turnstile } from "@marsidev/react-turnstile";
import api from "../services/api";


function getYouTubeEmbedUrl(value) {
  if (typeof value !== "string" || !value.trim()) return "";

  try {
    const url = new URL(value.trim());

    if (url.protocol !== "https:") return "";

    const host = url.hostname.toLowerCase();
    const allowedHosts = [
      "youtube.com",
      "www.youtube.com",
      "m.youtube.com",
      "youtu.be"
    ];

    if (!allowedHosts.includes(host)) return "";

    let videoId = "";

    if (host === "youtu.be") {
      videoId = url.pathname.split("/").filter(Boolean)[0] || "";
    } else if (url.pathname === "/watch") {
      videoId = url.searchParams.get("v") || "";
    } else {
      const match = url.pathname.match(/^\/(?:shorts|live|embed)\/([^/?]+)/);
      videoId = match?.[1] || "";
    }

    if (!/^[a-zA-Z0-9_-]{11}$/.test(videoId)) return "";

    return `https://www.youtube-nocookie.com/embed/${videoId}`;
  } catch {
    return "";
  }
}

function formatDuration(seconds) {
  const total = Number(seconds);

  if (!Number.isFinite(total) || total <= 0) return "Unknown";

  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const remainingSeconds = Math.floor(total % 60);

  if (hours > 0) return `${hours}h ${minutes}m ${remainingSeconds}s`;

  return `${minutes}m ${remainingSeconds}s`;
}

function canEditComment(comment) {
  if (!comment?.created_at) return false;

  const createdAt = new Date(comment.created_at).getTime();

  if (!Number.isFinite(createdAt)) return false;

  return Date.now() - createdAt < 15 * 60 * 1000;
}

function VideoPlayer() {
  const { id } = useParams();

  const [video, setVideo] = useState(null);
  const [streamUrl, setStreamUrl] = useState("");
  const [embedUrl, setEmbedUrl] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [accessInfo, setAccessInfo] = useState(null);
  const [recommendedVideos, setRecommendedVideos] = useState([]);

  // Comments
  const [comments, setComments] = useState([]);
  const [sortBy, setSortBy] = useState("newest");
  const [commentDraft, setCommentDraft] = useState("");
  const [replyDraft, setReplyDraft] = useState("");
  const [replyTo, setReplyTo] = useState(null);
  // @Mention autocomplete
  const [mentionTarget, setMentionTarget] = useState(null);
  const [mentionQuery, setMentionQuery] = useState("");
  const [mentionUsers, setMentionUsers] = useState([]);
  const [mentionLoading, setMentionLoading] = useState(false);

  const commentInputRef = useRef(null);
  const replyInputRef = useRef(null);
  const mentionCursorRef = useRef({
    comment: 0,
    reply: 0
  });
  const [commentsLoading, setCommentsLoading] = useState(true);
  const [commentSubmitting, setCommentSubmitting] = useState(false);
  const [commentError, setCommentError] = useState("");
  const [reactionLoading, setReactionLoading] = useState({});
  const [videoReactionCounts, setVideoReactionCounts] = useState({
    likes: 0,
    dislikes: 0
  });
  const [videoUserReaction, setVideoUserReaction] = useState(null);
  const [videoReactionLoading, setVideoReactionLoading] = useState(false);
  const [videoReactionError, setVideoReactionError] = useState("");


  // Translation
  const [translations, setTranslations] = useState({});
  const [translationLoading, setTranslationLoading] = useState({});

  // CAPTCHA
  const [turnstileToken, setTurnstileToken] = useState("");
  const turnstileRef = useRef(null);

  const resetTurnstile = () => {
    setTurnstileToken("");
    turnstileRef.current?.reset();
  };

  // Current user
  const [currentUserId] = useState(() => {
    try {
      const token = localStorage.getItem("token");
      if (!token) return null;

      const tokenPayload = token.split(".")[1];
      if (!tokenPayload) return null;

      const base64 = tokenPayload
        .replace(/-/g, "+")
        .replace(/_/g, "/");

      const paddedBase64 = base64.padEnd(
        base64.length + ((4 - (base64.length % 4)) % 4),
        "="
      );

      const payload = JSON.parse(atob(paddedBase64));
      const userId = payload.id ?? payload.userId;

      return userId !== undefined && userId !== null
        ? Number(userId)
        : null;
    } catch (error) {
      console.error("Unable to identify logged-in user:", error);
      return null;
    }
  });

  // Edit comments
  const [editingCommentId, setEditingCommentId] = useState(null);
  const [editDraft, setEditDraft] = useState("");
  const [editSaving, setEditSaving] = useState(false);

  // Delete comments
  const [deletingCommentId, setDeletingCommentId] = useState(null);

  // Report comments
  const [reportingComment, setReportingComment] = useState(null);
  const [reportReason, setReportReason] = useState("Spam");
  const [reportDetails, setReportDetails] = useState("");
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const [reportMessage, setReportMessage] = useState("");

  // Comment history
  const [historyComment, setHistoryComment] = useState(null);
  const [commentHistory, setCommentHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState("");

  // Watch progress
  const [savedPosition, setSavedPosition] = useState(0);
  const [progressReady, setProgressReady] = useState(false);
  const [metadataLoaded, setMetadataLoaded] = useState(false);
  const [resumeMessage, setResumeMessage] = useState("");
  const [saveMessage, setSaveMessage] = useState("");
  const [playbackSpeed, setPlaybackSpeed] = useState("1");

  const videoRef = useRef(null);
  const lastSaveAt = useRef(0);
  const resumeApplied = useRef(false);
  const savingRef = useRef(false);

  const progressKey = `yourtube-video-progress-${id}`;
  const oldProgressKey = `learnsphere-video-progress-${id}`;

  // Load comments
  const loadComments = useCallback(async () => {
    try {
      setCommentsLoading(true);
      setCommentError("");

      const token = localStorage.getItem("token");

      const response = await api.get(
        `/comments/video/${id}`,
        token
          ? {
              headers: {
                Authorization: `Bearer ${token}`
              }
            }
          : {}
      );

      setComments(response.data.comments || []);
    } catch (error) {
      console.error("Comments loading error:", error.response?.data || error);

      setCommentError(
        error.response?.data?.message || "Unable to load comments."
      );
    } finally {
      setCommentsLoading(false);
    }
  }, [id]);

  // Load comment history
  const handleViewCommentHistory = async (comment) => {
    const token = localStorage.getItem("token");

    if (!token) {
      setCommentError("Please log in to view comment history.");
      return;
    }

    try {
      setHistoryComment(comment);
      setCommentHistory([]);
      setHistoryLoading(true);
      setHistoryError("");

      const response = await api.get(
        `/comments/${comment.id}/history`,
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      setCommentHistory(
        response.data.history ||
        response.data.commentHistory ||
        []
      );
    } catch (error) {
      console.error("Comment history error:", error.response?.data || error);

      setHistoryError(
        error.response?.data?.message ||
        "Unable to load comment history."
      );
    } finally {
      setHistoryLoading(false);
    }
  };

  // Load data when video changes
  useEffect(() => {
    const timer = setTimeout(() => {
      setComments([]);
      setTranslations({});
      setTranslationLoading({});
      setReplyTo(null);
      setReplyDraft("");
      setCommentDraft("");
      setEditingCommentId(null);
      setEditDraft("");
      setReportingComment(null);
      setReportMessage("");
      setHistoryComment(null);
      setCommentHistory([]);
      setTurnstileToken("");
      turnstileRef.current?.reset();

      loadComments();
    }, 0);

    return () => clearTimeout(timer);
  }, [id, loadComments]);

  // Debounced @mention user search
  useEffect(() => {
    if (!mentionTarget || !mentionQuery) return;

    let cancelled = false;

    const timer = setTimeout(async () => {
      const token = localStorage.getItem("token");

      if (!token) {
        setMentionUsers([]);
        return;
      }

      setMentionLoading(true);

      try {
        const response = await api.get(
          `/comments/mention-users?q=${encodeURIComponent(mentionQuery)}`,
          {
            headers: {
              Authorization: `Bearer ${token}`
            }
          }
        );

        if (!cancelled) {
          setMentionUsers(response.data.users || []);
        }
      } catch (error) {
        if (!cancelled) {
          console.error(
            "Mention suggestions error:",
            error.response?.data || error
          );
          setMentionUsers([]);
        }
      } finally {
        if (!cancelled) {
          setMentionLoading(false);
        }
      }
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [mentionTarget, mentionQuery]);

  const handleMentionInput = (event, target) => {
    const value = event.target.value;
    const cursor = event.target.selectionStart ?? value.length;

    mentionCursorRef.current[target] = cursor;

    if (target === "comment") {
      setCommentDraft(value);
    } else {
      setReplyDraft(value);
    }

    const beforeCursor = value.slice(0, cursor);
    const match = beforeCursor.match(
      /(?:^|\s)@([a-zA-Z0-9_.-]{1,30})$/
    );

    if (match) {
      setMentionTarget(target);
      setMentionQuery(match[1]);
    } else {
      setMentionTarget(null);
      setMentionQuery("");
      setMentionUsers([]);
    }
  };

  const insertMention = (username) => {
    const target = mentionTarget;

    if (!target || !username) return;

    const value = target === "comment" ? commentDraft : replyDraft;
    const cursor = Math.min(
      mentionCursorRef.current[target],
      value.length
    );

    const beforeCursor = value.slice(0, cursor);
    const mentionStart = beforeCursor.lastIndexOf("@");

    if (mentionStart < 0) return;

    const nextValue =
      value.slice(0, mentionStart) +
      `@${username} ` +
      value.slice(cursor);

    const nextCursor = mentionStart + username.length + 2;

    if (target === "comment") {
      setCommentDraft(nextValue);
    } else {
      setReplyDraft(nextValue);
    }

    setMentionTarget(null);
    setMentionQuery("");
    setMentionUsers([]);

    mentionCursorRef.current[target] = nextCursor;

    setTimeout(() => {
      const input = target === "comment"
        ? commentInputRef.current
        : replyInputRef.current;

      if (input) {
        input.focus();
        input.setSelectionRange(nextCursor, nextCursor);
      }
    }, 0);
  };

  const renderMentionSuggestions = (target) => {
    if (mentionTarget !== target) return null;

    if (mentionLoading) {
      return (
        <div className="absolute left-0 right-0 top-full z-50 mt-1 rounded-lg border border-white/10 bg-[#202020] p-3 text-sm text-slate-400 shadow-xl">
          Searching users...
        </div>
      );
    }

    if (mentionUsers.length === 0) return null;

    return (
      <div className="absolute left-0 right-0 top-full z-50 mt-1 max-h-52 overflow-y-auto rounded-lg border border-white/10 bg-[#202020] p-1 shadow-xl">
        {mentionUsers.map((user) => (
          <button
            key={user.id}
            type="button"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => insertMention(user.username)}
            className="flex w-full items-center rounded-md px-3 py-2 text-left text-sm text-white hover:bg-white/10"
          >
            <span className="mr-2 flex h-7 w-7 items-center justify-center rounded-full bg-red-600/20 font-semibold text-red-400">
              {user.username.charAt(0).toUpperCase()}
            </span>
            <span>@{user.username}</span>
          </button>
        ))}
      </div>
    );
  };

  // Post comment or reply
  const handleCommentSubmit = async (parentId = null) => {
    const text = parentId ? replyDraft : commentDraft;

    if (!text.trim()) return;

    const token = localStorage.getItem("token");

    if (!token) {
      setCommentError("Please log in to post comments.");
      return;
    }

    if (!turnstileToken) {
      setCommentError("Please complete the CAPTCHA first.");
      return;
    }

    try {
      setCommentSubmitting(true);
      setCommentError("");

      await api.post(
        "/comments",
        {
          video_id: Number(id),
          comment_text: text.trim(),
          parent_id: parentId,
          turnstileToken
        },
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      if (parentId) {
        setReplyDraft("");
        setReplyTo(null);
      } else {
        setCommentDraft("");
      }

      resetTurnstile();
      await loadComments();
    } catch (error) {
      console.error("Comment posting error:", error.response?.data || error);

      setCommentError(
        error.response?.data?.message || "Unable to post comment."
      );

      resetTurnstile();
    } finally {
      setCommentSubmitting(false);
    }
  };

  // Translate comment
  const handleTranslate = async (commentId) => {
    const token = localStorage.getItem("token");

    if (!token) {
      setCommentError("Please log in to translate comments.");
      return;
    }

    const existingTranslation = translations[commentId];

    if (existingTranslation) {
      setTranslations((previous) => ({
        ...previous,
        [commentId]: {
          ...previous[commentId],
          visible: !previous[commentId].visible
        }
      }));

      return;
    }

    try {
      setTranslationLoading((previous) => ({
        ...previous,
        [commentId]: true
      }));

      setCommentError("");

      const response = await api.post(
        `/comments/${commentId}/translate`,
        {},
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      setTranslations((previous) => ({
        ...previous,
        [commentId]: {
          text: response.data.translatedText,
          visible: true,
          originalLanguage: response.data.originalLanguage,
          targetLanguage: response.data.targetLanguage
        }
      }));
    } catch (error) {
      console.error("Translation error:", error.response?.data || error);

      setCommentError(
        error.response?.data?.message ||
        "Unable to translate this comment."
      );
    } finally {
      setTranslationLoading((previous) => ({
        ...previous,
        [commentId]: false
      }));
    }
  };


  // Video-level reactions
  useEffect(() => {
    let cancelled = false;

    const loadVideoReactions = async () => {
      setVideoUserReaction(null);
      setVideoReactionError("");

      try {
        const response = await api.get(`/videos/${id}/reactions`);
        if (cancelled) return;

        setVideoReactionCounts({
          likes: response.data.likes,
          dislikes: response.data.dislikes
        });

        if (localStorage.getItem("token")) {
          const mine = await api.get(`/videos/${id}/reactions/me`);
          if (!cancelled) {
            setVideoUserReaction(mine.data.user_reaction);
          }
        }
      } catch (err) {
        if (!cancelled) {
          setVideoReactionError(
            err.response?.data?.message || "Unable to load video reactions."
          );
        }
      }
    };

    loadVideoReactions();
    return () => { cancelled = true; };
  }, [id]);

  const handleVideoReaction = async (reaction) => {
    if (!localStorage.getItem("token")) {
      setVideoReactionError("Please log in to like or dislike this video.");
      return;
    }

    if (videoReactionLoading) return;

    try {
      setVideoReactionLoading(true);
      setVideoReactionError("");

      const response = await api.post(`/videos/${id}/reactions`, {
        reaction
      });

      setVideoReactionCounts({
        likes: response.data.likes,
        dislikes: response.data.dislikes
      });
      setVideoUserReaction(response.data.user_reaction);
    } catch (err) {
      setVideoReactionError(
        err.response?.data?.message || "Unable to update video reaction."
      );
    } finally {
      setVideoReactionLoading(false);
    }
  };

  // Like or dislike
  const handleReaction = async (commentId, reaction) => {
    const token = localStorage.getItem("token");

    if (!token) {
      setCommentError("Please log in to like or dislike comments.");
      return;
    }

    if (reactionLoading[commentId]) return;

    try {
      setReactionLoading((previous) => ({
        ...previous,
        [commentId]: true
      }));

      setCommentError("");

      const response = await api.post(
        `/comments/${commentId}/reaction`,
        { reaction },
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      setComments((previousComments) =>
        previousComments.map((comment) =>
          Number(comment.id) === Number(commentId)
            ? {
                ...comment,
                likes: response.data.likes,
                dislikes: response.data.dislikes,
                user_reaction: response.data.user_reaction
              }
            : comment
        )
      );
    } catch (error) {
      console.error("Reaction error:", error.response?.data || error);

      setCommentError(
        error.response?.data?.message || "Unable to update reaction."
      );
    } finally {
      setReactionLoading((previous) => ({
        ...previous,
        [commentId]: false
      }));
    }
  };

  // Edit comment
  const handleEditStart = (comment) => {
    if (!comment || Number(comment.user_id) !== currentUserId) {
      setCommentError("You can only edit your own comments.");
      return;
    }

    if (!canEditComment(comment)) {
      setCommentError("Comments can only be edited within 15 minutes of posting.");
      return;
    }

    setEditingCommentId(Number(comment.id));
    setEditDraft(comment.comment_text || "");
    setCommentError("");
  };

  const handleEditCancel = () => {
    setEditingCommentId(null);
    setEditDraft("");
    setCommentError("");
  };

  const handleEditSave = async (commentId) => {
    const token = localStorage.getItem("token");

    if (!token) {
      setCommentError("Please log in to edit comments.");
      return;
    }

    if (!editDraft.trim()) {
      setCommentError("Comment cannot be empty.");
      return;
    }

    if (editDraft.trim().length > 5000) {
      setCommentError("Comment cannot exceed 5000 characters.");
      return;
    }

    try {
      setEditSaving(true);
      setCommentError("");

      await api.put(
        `/comments/${commentId}`,
        { comment_text: editDraft.trim() },
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      setTranslations((previous) => {
        const updated = { ...previous };
        delete updated[commentId];
        return updated;
      });

      setEditingCommentId(null);
      setEditDraft("");
      await loadComments();
    } catch (error) {
      console.error("Comment editing error:", error.response?.data || error);

      setCommentError(
        error.response?.data?.message || "Unable to edit comment."
      );
    } finally {
      setEditSaving(false);
    }
  };

  // Delete comment
  const handleDeleteComment = async (commentId) => {
    const token = localStorage.getItem("token");

    if (!token) {
      setCommentError("Please log in to delete comments.");
      return;
    }

    const confirmed = window.confirm(
      "Are you sure you want to delete this comment? Its replies will also be deleted."
    );

    if (!confirmed) return;

    try {
      setDeletingCommentId(Number(commentId));
      setCommentError("");

      await api.delete(`/comments/${commentId}`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });

      if (Number(editingCommentId) === Number(commentId)) {
        setEditingCommentId(null);
        setEditDraft("");
      }

      if (Number(replyTo) === Number(commentId)) {
        setReplyTo(null);
        setReplyDraft("");
      }

      setTranslations((previous) => {
        const updated = { ...previous };
        delete updated[commentId];
        return updated;
      });

      await loadComments();
    } catch (error) {
      console.error("Comment deletion error:", error.response?.data || error);

      setCommentError(
        error.response?.data?.message || "Unable to delete comment."
      );
    } finally {
      setDeletingCommentId(null);
    }
  };

  // Report comment
  const handleReportStart = (comment) => {
    const token = localStorage.getItem("token");

    if (!token) {
      setCommentError("Please log in to report comments.");
      return;
    }

    if (Number(comment.user_id) === currentUserId) {
      setCommentError("You cannot report your own comment.");
      return;
    }

    setReportingComment(comment);
    setReportReason("Spam");
    setReportDetails("");
    setReportMessage("");
    setCommentError("");
  };

  const handleReportCancel = () => {
    setReportingComment(null);
    setReportReason("Spam");
    setReportDetails("");
    setReportMessage("");
  };

  const handleReportSubmit = async () => {
    const token = localStorage.getItem("token");

    if (!token) {
      setCommentError("Please log in to report comments.");
      return;
    }

    if (!reportingComment) return;

    if (reportDetails.trim().length > 1000) {
      setReportMessage("Details cannot exceed 1000 characters.");
      return;
    }

    try {
      setReportSubmitting(true);
      setReportMessage("");

      const response = await api.post(
        `/comments/${reportingComment.id}/report`,
        {
          reason: reportReason,
          details: reportDetails.trim()
        },
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      setReportMessage(
        response.data.message || "Report submitted successfully."
      );

      setReportingComment(null);
      setReportReason("Spam");
      setReportDetails("");
    } catch (error) {
      console.error("Comment reporting error:", error.response?.data || error);

      setReportMessage(
        error.response?.data?.message ||
        "Unable to submit report. Please try again."
      );
    } finally {
      setReportSubmitting(false);
    }
  };

  // Migrate old progress
  useEffect(() => {
    const oldProgress = localStorage.getItem(oldProgressKey);
    const newProgress = localStorage.getItem(progressKey);

    if (oldProgress !== null) {
      if (newProgress === null) {
        localStorage.setItem(progressKey, oldProgress);
      }

      localStorage.removeItem(oldProgressKey);
    }
  }, [oldProgressKey, progressKey]);

  // Fetch video, stream ticket and progress
  useEffect(() => {
    let cancelled = false;

    const fetchVideoAndProgress = async () => {
      setLoading(true);
      setError("");
      setVideo(null);
      setStreamUrl("");
      setEmbedUrl("");
      setAccessInfo(null);
      setRecommendedVideos([]);
      setSavedPosition(0);
      setProgressReady(false);
      setMetadataLoaded(false);
      setResumeMessage("");
      setSaveMessage("");
      setPlaybackSpeed("1");

      resumeApplied.current = false;
      lastSaveAt.current = 0;

      try {
        const token = localStorage.getItem("token");

        if (!token) {
          throw new Error("Please log in to watch videos.");
        }

        const response = await api.get(`/videos/${id}`);

        if (cancelled) return;

        const loadedVideo = response.data.video;
        const youtubeEmbedUrl = getYouTubeEmbedUrl(loadedVideo.video_url);
        setVideo(loadedVideo);

        // Recommendations
        try {
          const videosResponse = await api.get("/videos", {
            headers: {
              Authorization: `Bearer ${token}`
            }
          });

          if (cancelled) return;

          const allVideos = Array.isArray(videosResponse.data)
            ? videosResponse.data
            : Array.isArray(videosResponse.data?.videos)
              ? videosResponse.data.videos
              : [];

          const otherVideos = allVideos.filter(
            (item) => String(item.id) !== String(id)
          );

          // Prioritize videos from the same category, then show other categories.
          otherVideos.sort((a, b) => {
            const aSameCategory =
              String(a.category_id) === String(loadedVideo.category_id);
            const bSameCategory =
              String(b.category_id) === String(loadedVideo.category_id);

            return Number(bSameCategory) - Number(aSameCategory);
          });

          setRecommendedVideos(otherVideos);
        } catch (recommendationError) {
          console.error(
            "Recommended videos error:",
            recommendationError.response?.data || recommendationError
          );

          setRecommendedVideos([]);
        }

        // Stream authorization
        const ticketResponse = await api.get(
          `/videos/${id}/stream-ticket`,
          {
            headers: {
              Authorization: `Bearer ${token}`
            }
          }
        );

        if (cancelled) return;

        const streamToken = ticketResponse.data.streamToken;

        if (!streamToken) {
          throw new Error("Unable to authorize video playback.");
        }

        const protectedStreamUrl =
          `${api.defaults.baseURL}/videos/${id}/stream?token=${encodeURIComponent(streamToken)}`;

        if (youtubeEmbedUrl) {
          setEmbedUrl(youtubeEmbedUrl);
          setSavedPosition(0);
        } else {
          setStreamUrl(protectedStreamUrl);
        }

        // Watch progress is supported for locally hosted videos only.
        if (!youtubeEmbedUrl) {
        try {
          const progressResponse = await api.get(
            `/videos/${id}/progress`,
            {
              headers: {
                Authorization: `Bearer ${token}`
              }
            }
          );

          if (cancelled) return;

          const progress = progressResponse.data.progress;

          if (progress) {
            setSavedPosition(
              Number(progress.last_position_seconds) || 0
            );
          } else {
            setSavedPosition(
              Number(localStorage.getItem(progressKey)) || 0
            );
          }
        } catch (progressError) {
          console.error(
            "Progress loading error:",
            progressError.response?.data || progressError
          );

          setSavedPosition(
            Number(localStorage.getItem(progressKey)) || 0
          );
        }
        }
      } catch (err) {
        console.error("Video loading error:", err);

        if (!cancelled) {
          const responseData = err.response?.data;

          setError(
            responseData?.message ||
            err.message ||
            "Unable to load this video."
          );

          if (responseData?.upgradeRequired) {
            setAccessInfo(responseData);
          }
        }
      } finally {
        if (!cancelled) {
          setProgressReady(true);
          setLoading(false);
        }
      }
    };

    fetchVideoAndProgress();

    return () => {
      cancelled = true;
    };
  }, [id, progressKey]);

  // Resume playback
  useEffect(() => {
    const player = videoRef.current;

    if (
      !player ||
      !progressReady ||
      !metadataLoaded ||
      resumeApplied.current ||
      !Number.isFinite(player.duration)
    ) {
      return;
    }

    if (
      savedPosition > 0 &&
      savedPosition < player.duration - 2
    ) {
      player.currentTime = savedPosition;
      setResumeMessage(`Resuming from ${formatDuration(savedPosition)}`);
    }

    resumeApplied.current = true;
  }, [savedPosition, progressReady, metadataLoaded, video]);

  // Save watch progress
  const saveProgress = async (force = false) => {
    const player = videoRef.current;

    if (!player || !video || player.currentTime <= 0) return;

    const currentTime = player.currentTime;

    localStorage.setItem(progressKey, String(currentTime));

    const token = localStorage.getItem("token");

    if (!token || savingRef.current) return;

    if (!force && Date.now() - lastSaveAt.current < 5000) return;

    lastSaveAt.current = Date.now();
    savingRef.current = true;

    try {
      const response = await api.post(
        `/videos/${id}/progress`,
        { currentTime },
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      console.log("Progress saved:", response.data);
      setSaveMessage("Your watch progress is saved.");
    } catch (err) {
      console.error("Progress saving error:", err.response?.data || err);
      setSaveMessage("Unable to save progress to database.");
    } finally {
      savingRef.current = false;
    }
  };

  const handlePlaybackSpeed = (e) => {
    const speed = e.target.value;
    setPlaybackSpeed(speed);

    if (videoRef.current) {
      videoRef.current.playbackRate = Number(speed);
    }
  };

  // Render translation
  const renderTranslation = (comment) => {
    const translation = translations[comment.id];

    return (
      <div className="mt-2">
        <p className="whitespace-pre-wrap break-words text-sm leading-6 text-slate-300">
          {translation?.visible
            ? translation.text
            : comment.comment_text}
        </p>

        <button
          type="button"
          onClick={() => handleTranslate(comment.id)}
          disabled={Boolean(translationLoading[comment.id])}
          className="mt-2 text-xs font-semibold text-blue-400 hover:text-blue-300 disabled:opacity-50"
        >
          {translationLoading[comment.id]
            ? "Translating..."
            : translation?.visible
              ? "Show original"
              : "Translate"}
        </button>

        {translation?.visible && (
          <p className="mt-1 text-xs text-slate-500">
            Translated from {translation.originalLanguage} to {translation.targetLanguage}
          </p>
        )}
      </div>
    );
  };

  // Loading screen
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0f0f0f] text-white">
        <div className="text-center">
          <div className="mx-auto mb-4 h-12 w-12 animate-spin rounded-full border-4 border-slate-700 border-t-red-500" />
          <p className="text-lg font-medium">Loading your video...</p>
        </div>
      </div>
    );
  }

  // Error screen
  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0f0f0f] p-6">
        <div className="w-full max-w-lg rounded-2xl border border-slate-800 bg-[#181818] p-8 text-center shadow-xl">
          <div className="mb-4 text-5xl">
            {accessInfo?.upgradeRequired ? "🔒" : "⚠️"}
          </div>

          <h2 className="text-2xl font-bold text-white">
            {accessInfo?.upgradeRequired ? "Premium Video" : "Unable to Play Video"}
          </h2>

          <p className="mt-4 text-red-400">{error}</p>

          {accessInfo?.upgradeRequired && (
            <div className="mt-6 rounded-xl border border-amber-500/30 bg-amber-500/10 p-5 text-left">
              <p className="font-semibold text-amber-300">
                Subscription upgrade required
              </p>

              <p className="mt-3 text-sm text-slate-300">
                Current plan: {accessInfo.currentPlan}
              </p>

              <p className="mt-1 text-sm text-slate-300">
                Required plan: {accessInfo.requiredPlan}
              </p>

              <Link
                to="/plans"
                className="mt-4 inline-block rounded-lg bg-amber-500 px-5 py-2 font-semibold text-slate-950 hover:bg-amber-400"
              >
                View Subscription Plans
              </Link>
            </div>
          )}

          <Link
            to="/videos"
            className="mt-6 inline-block rounded-lg bg-red-600 px-5 py-3 font-semibold text-white hover:bg-red-700"
          >
            Back to Videos
          </Link>
        </div>
      </div>
    );
  }

  if (!video || (!streamUrl && !embedUrl)) return null;

  // Sort top-level comments
  const sortedComments = comments
    .filter((comment) => !comment.parent_id)
    .sort((a, b) => {
      if (sortBy === "newest") {
        return new Date(b.created_at) - new Date(a.created_at);
      }

      if (sortBy === "oldest") {
        return new Date(a.created_at) - new Date(b.created_at);
      }

      if (sortBy === "mostLiked") {
        return (Number(b.likes) || 0) - (Number(a.likes) || 0);
      }

      if (sortBy === "relevant") {
        const scoreA = (Number(a.likes) || 0) - (Number(a.dislikes) || 0);
        const scoreB = (Number(b.likes) || 0) - (Number(b.dislikes) || 0);

        return scoreB - scoreA ||
          new Date(b.created_at) - new Date(a.created_at);
      }

      return 0;
    });

  return (
    <div className="watch-page min-h-screen bg-[#0f0f0f] text-white">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0f0f0f]/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1500px] items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <Link
            to="/videos"
            className="flex items-center gap-2 text-sm font-medium text-slate-300 hover:text-white"
          >
            <span className="text-xl">←</span>
            Videos
          </Link>

          <Link to="/" className="flex items-center gap-2 text-2xl font-extrabold">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-600 text-lg">
              ▶
            </span>
            <span>Your<span className="text-red-500">Tube</span></span>
          </Link>

          <div className="relative flex items-center gap-2">
            <Link
              to="/watch-history"
              className="rounded-lg border border-white/10 px-3 py-2 text-sm text-slate-300 hover:border-red-500 hover:text-white"
            >
              Watch History
            </Link>
          </div>
        </div>
      </header>

      <main className="watch-layout mx-auto max-w-[1700px] px-4 py-6 sm:px-6 lg:px-8">
        <div className="watch-content-grid grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
          <section className="min-w-0">
            {/* Video player */}
            <div className="watch-player-frame overflow-hidden rounded-xl border border-white/10 bg-black shadow-2xl">
              {embedUrl ? (
                <iframe
                  key={video.id}
                  src={embedUrl}
                  title={video.title || "YouTube video"}
                  className="aspect-video max-h-[760px] w-full bg-black"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  referrerPolicy="strict-origin-when-cross-origin"
                  allowFullScreen
                />
              ) : (
                <video
                  ref={videoRef}
                  key={video.id}
                  src={streamUrl}
                  poster={video.thumbnail_url || undefined}
                  controls
                  playsInline
                  preload="metadata"
                  onLoadedMetadata={() => setMetadataLoaded(true)}
                  onTimeUpdate={() => saveProgress(false)}
                  onPause={() => saveProgress(true)}
                  onEnded={async () => {
                    await saveProgress(true);
                    localStorage.removeItem(progressKey);
                    setResumeMessage("You completed this video!");
                  }}
                  className="aspect-video max-h-[760px] w-full bg-black"
                >
                  Your browser does not support video playback.
                </video>
              )}
            </div>

            {embedUrl && (
              <p className="mt-3 rounded-lg border border-white/10 bg-[#181818] px-4 py-3 text-sm text-slate-400">
                This video is hosted on YouTube. Watch progress, resume and YourTube downloads are unavailable for embedded videos.
              </p>
            )}

            {(resumeMessage || saveMessage) && !embedUrl && (
              <div className="mt-4 flex flex-wrap gap-3">
                {resumeMessage && (
                  <p className="rounded-lg border border-green-500/20 bg-green-500/10 px-4 py-2 text-sm text-green-400">
                    ✓ {resumeMessage}
                  </p>
                )}

                {saveMessage && (
                  <p className="rounded-lg border border-blue-500/20 bg-blue-500/10 px-4 py-2 text-sm text-blue-400">
                    {saveMessage}
                  </p>
                )}
              </div>
            )}

            {/* Video information */}
            <div className="mt-5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-red-500/15 px-3 py-1 text-xs font-bold uppercase tracking-wide text-red-400">
                  {video.category_name || "Uncategorized"}
                </span>

                <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-slate-300">
                  {video.access_level || "Free"} Access
                </span>
              </div>

              <h1 className="mt-4 text-2xl font-bold leading-snug sm:text-3xl">
                {video.title}
              </h1>

              <div className="mt-4 flex flex-wrap items-center gap-3 text-sm text-slate-400">
                <span>◷ Duration: {formatDuration(video.duration_seconds)}</span>
                <span className="text-slate-600">•</span>
                <span>YourTube Video</span>
              </div>

              {video.channel_id && (
                <Link
                  to={`/channels/${video.channel_id}`}
                  className="mt-5 inline-flex items-center gap-3 rounded-xl border border-white/10 bg-[#181818] px-4 py-3 transition hover:border-red-500/50"
                >
                  {video.uploader_picture ? (
                    <img
                      src={
                        video.uploader_picture.startsWith("/uploads/")
                          ? `http://localhost:5001${video.uploader_picture}`
                          : video.uploader_picture
                      }
                      alt=""
                      className="h-11 w-11 rounded-full object-cover" decoding="async" loading="lazy" />
                  ) : (
                    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-red-600/20 text-lg font-bold text-red-400">
                      {(video.uploader_name || "C").charAt(0).toUpperCase()}
                    </span>
                  )}

                  <span>
                    <span className="block text-xs text-slate-400">
                      Video creator
                    </span>
                    <span className="block font-semibold text-white">
                      {video.uploader_name || "Creator"}
                    </span>
                    <span className="text-xs text-red-400">
                      View channel →
                    </span>
                  </span>
                </Link>
              )}

              <div className="mt-5 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => handleVideoReaction("like")}
                  disabled={videoReactionLoading}
                  aria-pressed={videoUserReaction === "like"}
                  className={`rounded-full px-5 py-3 text-sm font-semibold transition ${
                    videoUserReaction === "like"
                      ? "bg-green-500/20 text-green-400"
                      : "bg-white/10 text-slate-200 hover:bg-white/15"
                  } disabled:opacity-50`}
                >
                  👍 Like {videoReactionCounts.likes}
                </button>

                <button
                  type="button"
                  onClick={() => handleVideoReaction("dislike")}
                  disabled={videoReactionLoading}
                  aria-pressed={videoUserReaction === "dislike"}
                  className={`rounded-full px-5 py-3 text-sm font-semibold transition ${
                    videoUserReaction === "dislike"
                      ? "bg-red-500/20 text-red-400"
                      : "bg-white/10 text-slate-200 hover:bg-white/15"
                  } disabled:opacity-50`}
                >
                  👎 Dislike {videoReactionCounts.dislikes}
                </button>
              </div>

              {videoReactionError && (
                <p className="mt-3 text-sm text-red-400">
                  {videoReactionError}
                </p>
              )}
            </div>

            {/* Description */}
            <div className="mt-6 rounded-xl border border-white/10 bg-[#181818] p-5 sm:p-6">
              <h2 className="text-lg font-bold">About this video</h2>
              <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-slate-300">
                {video.description || "No description available for this video."}
              </p>
            </div>

            {/* Comments */}
            <section className="mt-8 rounded-xl border border-white/10 bg-[#181818] p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-xl font-bold">
                  Comments ({sortedComments.length})
                </h2>

                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  aria-label="Sort comments"
                  className="rounded-lg border border-white/10 bg-[#252525] px-4 py-2 text-sm text-white outline-none focus:border-red-500"
                >
                  <option value="newest">Newest first</option>
                  <option value="oldest">Oldest first</option>
                  <option value="mostLiked">Most liked</option>
                  <option value="relevant">Most relevant</option>
                </select>
              </div>

              {/* New comment */}
              <div className="mt-5">
                <div className="relative">
                  <textarea
                    ref={commentInputRef}
                    value={commentDraft}
                    onChange={(e) => handleMentionInput(e, "comment")}
                    onClick={(e) => {
                      mentionCursorRef.current.comment = e.target.selectionStart;
                    }}
                    onKeyUp={(e) => {
                      mentionCursorRef.current.comment = e.target.selectionStart;
                    }}
                    placeholder="Write a comment... Type @ to mention someone"
                    maxLength={5000}
                    rows={3}
                    className="w-full resize-y rounded-lg border border-white/10 bg-[#252525] p-4 text-sm text-white outline-none focus:border-red-500"
                  />
                  {renderMentionSuggestions("comment")}
                </div>

                <div className="mt-3 flex justify-end">
                  <button
                    type="button"
                    onClick={() => handleCommentSubmit()}
                    disabled={commentSubmitting || !commentDraft.trim() || !turnstileToken}
                    className="rounded-lg bg-red-600 px-5 py-2 font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {commentSubmitting ? "Posting..." : "Post Comment"}
                  </button>
                </div>
              </div>

              {/* CAPTCHA */}
              <div className="mt-4">
                {import.meta.env.VITE_TURNSTILE_SITE_KEY ? (
                  <Turnstile
                    ref={turnstileRef}
                    siteKey={import.meta.env.VITE_TURNSTILE_SITE_KEY}
                    onSuccess={(token) => {
                      setTurnstileToken(token);
                      setCommentError("");
                    }}
                    onExpire={() => {
                      setTurnstileToken("");
                      setCommentError("CAPTCHA expired. Please verify again.");
                    }}
                    onError={() => {
                      setTurnstileToken("");
                      setCommentError("CAPTCHA failed to load. Please refresh.");
                    }}
                  />
                ) : (
                  <p className="text-sm text-red-400">
                    CAPTCHA site key is missing. Check frontend/.env.
                  </p>
                )}
              </div>

              {commentError && (
                <p className="mt-3 text-sm text-red-400">{commentError}</p>
              )}

              {reportMessage && (
                <p className="mt-3 rounded-lg border border-blue-500/20 bg-blue-500/10 p-3 text-sm text-blue-300">
                  {reportMessage}
                </p>
              )}

              {/* Comment history modal */}
              {historyComment && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4">
                  <div className="max-h-[80vh] w-full max-w-xl overflow-y-auto rounded-xl border border-white/10 bg-[#202020] p-5 shadow-2xl">
                    <div className="flex items-center justify-between gap-3">
                      <h3 className="text-lg font-bold">
                        Comment edit history
                      </h3>

                      <button
                        type="button"
                        onClick={() => {
                          setHistoryComment(null);
                          setCommentHistory([]);
                          setHistoryError("");
                        }}
                        className="rounded-lg px-3 py-1 text-slate-300 hover:bg-white/10"
                      >
                        ✕
                      </button>
                    </div>

                    <div className="mt-4 rounded-lg bg-black/20 p-3">
                      <p className="text-xs text-slate-400">Current comment</p>
                      <p className="mt-2 whitespace-pre-wrap break-words text-sm">
                        {historyComment.comment_text}
                      </p>
                    </div>

                    {historyLoading ? (
                      <p className="mt-4 text-sm text-slate-400">
                        Loading history...
                      </p>
                    ) : historyError ? (
                      <p className="mt-4 text-sm text-red-400">
                        {historyError}
                      </p>
                    ) : commentHistory.length === 0 ? (
                      <p className="mt-4 text-sm text-slate-400">
                        No previous edits found.
                      </p>
                    ) : (
                      <div className="mt-4 space-y-3">
                        {commentHistory.map((item) => (
                          <div
                            key={item.id}
                            className="rounded-lg border border-white/10 bg-[#292929] p-4"
                          >
                            <p className="text-xs text-slate-400">
                              Previous version · {new Date(item.edited_at).toLocaleString()}
                            </p>

                            <p className="mt-2 whitespace-pre-wrap break-words text-sm text-slate-200">
                              {item.old_text}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Report form */}
              {reportingComment && (
                <div className="mt-5 rounded-xl border border-red-500/30 bg-[#202020] p-5">
                  <h3 className="text-lg font-bold">Report Comment</h3>

                  <p className="mt-2 text-sm text-slate-400">
                    Reporting comment by{" "}
                    <span className="font-semibold text-white">
                      {reportingComment.username || "User"}
                    </span>
                  </p>

                  <div className="mt-4">
                    <label className="mb-2 block text-sm font-medium text-slate-300">
                      Select reason
                    </label>

                    <select
                      value={reportReason}
                      onChange={(e) => setReportReason(e.target.value)}
                      className="w-full rounded-lg border border-white/10 bg-[#252525] px-4 py-3 text-sm text-white outline-none focus:border-red-500"
                    >
                      <option value="Spam">Spam</option>
                      <option value="Harassment">Harassment</option>
                      <option value="Hate speech">Hate speech</option>
                      <option value="Violence">Violence</option>
                      <option value="Sexual content">Sexual content</option>
                      <option value="Misinformation">Misinformation</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>

                  <div className="mt-4">
                    <label className="mb-2 block text-sm font-medium text-slate-300">
                      Additional details (optional)
                    </label>

                    <textarea
                      value={reportDetails}
                      onChange={(e) => setReportDetails(e.target.value)}
                      placeholder="Explain why you are reporting this comment..."
                      maxLength={1000}
                      rows={3}
                      className="w-full resize-y rounded-lg border border-white/10 bg-[#252525] p-3 text-sm text-white outline-none focus:border-red-500"
                    />

                    <p className="mt-1 text-right text-xs text-slate-500">
                      {reportDetails.length}/1000
                    </p>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={handleReportSubmit}
                      disabled={reportSubmitting}
                      className="rounded-lg bg-red-600 px-5 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                    >
                      {reportSubmitting ? "Submitting..." : "Submit Report"}
                    </button>

                    <button
                      type="button"
                      onClick={handleReportCancel}
                      disabled={reportSubmitting}
                      className="rounded-lg bg-white/10 px-5 py-2 text-sm font-semibold text-white hover:bg-white/20 disabled:opacity-50"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {/* Comments list */}
              <div className="mt-6 space-y-6">
                {commentsLoading ? (
                  <p className="text-sm text-slate-400">Loading comments...</p>
                ) : sortedComments.length === 0 ? (
                  <p className="text-sm text-slate-400">
                    No comments yet. Be the first to comment!
                  </p>
                ) : (
                  sortedComments.map((comment) => (
                    <div key={comment.id}>
                      {/* Main comment */}
                      <div className="flex gap-3">
                        {comment.profile_picture ? (
                          <img
                            src={comment.profile_picture}
                            alt={comment.username || "User"}
                            className="h-10 w-10 shrink-0 rounded-full object-cover" decoding="async" loading="lazy" />
                        ) : (
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-600 font-bold">
                            {comment.username?.charAt(0).toUpperCase() || "U"}
                          </div>
                        )}

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold">
                              {comment.username || "User"}
                            </span>

                            {comment.location && (
                              <span className="text-xs text-slate-500">
                                {comment.location}
                              </span>
                            )}

                            <span className="text-xs text-slate-500">
                              {new Date(comment.created_at).toLocaleString()}
                            </span>

                            {Boolean(comment.is_edited) && (
                              <span className="text-xs text-slate-500">
                                (edited)
                              </span>
                            )}
                          </div>

                          {editingCommentId === Number(comment.id) ? (
                            <div className="mt-3">
                              <textarea
                                value={editDraft}
                                onChange={(e) => setEditDraft(e.target.value)}
                                maxLength={5000}
                                rows={3}
                                autoFocus
                                className="w-full resize-y rounded-lg border border-red-500/50 bg-[#252525] p-3 text-sm text-white outline-none focus:border-red-500"
                              />

                              <div className="mt-2 flex flex-wrap gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleEditSave(comment.id)}
                                  disabled={editSaving || !editDraft.trim()}
                                  className="rounded-lg bg-green-600 px-4 py-2 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-50"
                                >
                                  {editSaving ? "Saving..." : "Save"}
                                </button>

                                <button
                                  type="button"
                                  onClick={handleEditCancel}
                                  disabled={editSaving}
                                  className="rounded-lg bg-white/10 px-4 py-2 text-sm text-white hover:bg-white/20 disabled:opacity-50"
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          ) : (
                            renderTranslation(comment)
                          )}

                          <div className="mt-3 flex flex-wrap items-center gap-3">
                            <button
                              type="button"
                              onClick={() => handleReaction(comment.id, "like")}
                              disabled={Boolean(reactionLoading[comment.id])}
                              className={`flex items-center gap-2 rounded-full px-3 py-1 text-sm ${
                                comment.user_reaction === "like"
                                  ? "bg-green-500/15 text-green-400"
                                  : "text-slate-400 hover:bg-white/10 hover:text-green-400"
                              }`}
                            >
                              👍 {comment.likes ?? 0}
                            </button>

                            <button
                              type="button"
                              onClick={() => handleReaction(comment.id, "dislike")}
                              disabled={Boolean(reactionLoading[comment.id])}
                              className={`flex items-center gap-2 rounded-full px-3 py-1 text-sm ${
                                comment.user_reaction === "dislike"
                                  ? "bg-red-500/15 text-red-400"
                                  : "text-slate-400 hover:bg-white/10 hover:text-red-400"
                              }`}
                            >
                              👎 {comment.dislikes ?? 0}
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setReplyTo(replyTo === comment.id ? null : comment.id);
                                setReplyDraft("");
                                setCommentError("");
                              }}
                              className="rounded-full px-3 py-1 text-sm font-semibold text-slate-400 hover:bg-white/10 hover:text-red-400"
                            >
                              Reply
                            </button>

                            <button
                              type="button"
                              onClick={() => handleViewCommentHistory(comment)}
                              className="rounded-full px-3 py-1 text-sm font-semibold text-slate-400 hover:bg-white/10 hover:text-blue-400"
                            >
                              History
                            </button>

                            {Number(comment.user_id) === currentUserId && canEditComment(comment) && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleEditStart(comment)}
                                  disabled={editSaving || deletingCommentId !== null}
                                  className="rounded-full px-3 py-1 text-sm font-semibold text-slate-400 hover:bg-white/10 hover:text-blue-400 disabled:opacity-50"
                                >
                                  Edit
                                </button>

                                <button
                                  type="button"
                                  onClick={() => handleDeleteComment(comment.id)}
                                  disabled={deletingCommentId !== null || editSaving}
                                  className="rounded-full px-3 py-1 text-sm font-semibold text-red-400 hover:bg-red-500/10 disabled:opacity-50"
                                >
                                  {deletingCommentId === Number(comment.id) ? "Deleting..." : "Delete"}
                                </button>
                              </>
                            )}

                            {Number(comment.user_id) !== currentUserId && (
                              <button
                                type="button"
                                onClick={() => handleReportStart(comment)}
                                className="rounded-full px-3 py-1 text-sm font-semibold text-slate-400 hover:bg-red-500/10 hover:text-red-400"
                              >
                                ⚑ Report
                              </button>
                            )}
                          </div>

                          {/* Reply input */}
                          {replyTo === comment.id && (
                            <div className="mt-4">
                              <div className="relative">
                                <textarea
                                  ref={replyInputRef}
                                  value={replyDraft}
                                  onChange={(e) => handleMentionInput(e, "reply")}
                                  onClick={(e) => {
                                    mentionCursorRef.current.reply = e.target.selectionStart;
                                  }}
                                  onKeyUp={(e) => {
                                    mentionCursorRef.current.reply = e.target.selectionStart;
                                  }}
                                  placeholder="Write a reply... Type @ to mention someone"
                                  rows={2}
                                  maxLength={5000}
                                  className="w-full rounded-lg border border-white/10 bg-[#252525] p-3 text-sm text-white outline-none focus:border-red-500"
                                />
                                {renderMentionSuggestions("reply")}
                              </div>

                              <div className="mt-2 flex gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleCommentSubmit(comment.id)}
                                  disabled={commentSubmitting || !replyDraft.trim() || !turnstileToken}
                                  className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                                >
                                  {commentSubmitting ? "Posting..." : "Reply"}
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    setReplyTo(null);
                                    setReplyDraft("");
                                  }}
                                  className="rounded-lg bg-white/10 px-4 py-2 text-sm"
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Replies */}
                      {comments
                        .filter(
                          (reply) => Number(reply.parent_id) === Number(comment.id)
                        )
                        .map((reply) => (
                          <div
                            key={reply.id}
                            className="ml-10 mt-4 flex gap-3 border-l border-white/10 pl-4"
                          >
                            {reply.profile_picture ? (
                              <img
                                src={reply.profile_picture}
                                alt={reply.username || "User"}
                                className="h-8 w-8 shrink-0 rounded-full object-cover" decoding="async" loading="lazy" />
                            ) : (
                              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-700 text-sm font-bold">
                                {reply.username?.charAt(0).toUpperCase() || "U"}
                              </div>
                            )}

                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-semibold">
                                  {reply.username || "User"}
                                </span>

                                {reply.location && (
                                  <span className="text-xs text-slate-500">
                                    {reply.location}
                                  </span>
                                )}

                                {Boolean(reply.is_edited) && (
                                  <span className="text-xs text-slate-500">
                                    (edited)
                                  </span>
                                )}
                              </div>

                              {editingCommentId === Number(reply.id) ? (
                                <div className="mt-2">
                                  <textarea
                                    value={editDraft}
                                    onChange={(e) => setEditDraft(e.target.value)}
                                    maxLength={5000}
                                    rows={2}
                                    autoFocus
                                    className="w-full resize-y rounded-lg border border-red-500/50 bg-[#252525] p-3 text-sm text-white outline-none focus:border-red-500"
                                  />

                                  <div className="mt-2 flex flex-wrap gap-2">
                                    <button
                                      type="button"
                                      onClick={() => handleEditSave(reply.id)}
                                      disabled={editSaving || !editDraft.trim()}
                                      className="rounded-lg bg-green-600 px-4 py-2 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-50"
                                    >
                                      {editSaving ? "Saving..." : "Save"}
                                    </button>

                                    <button
                                      type="button"
                                      onClick={handleEditCancel}
                                      disabled={editSaving}
                                      className="rounded-lg bg-white/10 px-4 py-2 text-sm text-white hover:bg-white/20 disabled:opacity-50"
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                renderTranslation(reply)
                              )}

                              <div className="mt-2 flex flex-wrap items-center gap-3">
                                <span className="text-xs text-slate-500">
                                  {new Date(reply.created_at).toLocaleString()}
                                </span>

                                <button
                                  type="button"
                                  onClick={() => handleViewCommentHistory(reply)}
                                  className="rounded-full px-2 py-1 text-xs font-semibold text-slate-400 hover:bg-white/10 hover:text-blue-400"
                                >
                                  History
                                </button>

                                {Number(reply.user_id) === currentUserId && canEditComment(reply) && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => handleEditStart(reply)}
                                      disabled={editSaving || deletingCommentId !== null}
                                      className="rounded-full px-2 py-1 text-xs font-semibold text-slate-400 hover:bg-white/10 hover:text-blue-400 disabled:opacity-50"
                                    >
                                      Edit
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() => handleDeleteComment(reply.id)}
                                      disabled={deletingCommentId !== null || editSaving}
                                      className="rounded-full px-2 py-1 text-xs font-semibold text-red-400 hover:bg-red-500/10 disabled:opacity-50"
                                    >
                                      {deletingCommentId === Number(reply.id) ? "Deleting..." : "Delete"}
                                    </button>
                                  </>
                                )}

                                {Number(reply.user_id) !== currentUserId && (
                                  <button
                                    type="button"
                                    onClick={() => handleReportStart(reply)}
                                    className="rounded-full px-2 py-1 text-xs font-semibold text-slate-400 hover:bg-red-500/10 hover:text-red-400"
                                  >
                                    ⚑ Report
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        ))}
                    </div>
                  ))
                )}
              </div>
            </section>

          </section>

          {/* Sidebar */}
          <aside className="watch-right-rail space-y-5">
                        {/* Recommended videos */}
                        <div className="watch-recommendations">
                          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                            <div>
                              <h2 className="text-lg font-bold">Up next</h2>
                              <p className="mt-1 text-sm text-slate-400">
                                Recommended for you
                              </p>
                            </div>

                            <Link
                              to="/videos"
                              className="text-sm font-semibold text-red-400 hover:text-red-300"
                            >
                              View All →
                            </Link>
                          </div>

                          {recommendedVideos.length === 0 ? (
                            <div className="rounded-xl border border-white/10 bg-[#181818] p-6 text-center">
                              <div className="mb-2 text-3xl">🎬</div>
                              <p className="text-sm text-slate-400">
                                No other videos available right now.
                              </p>
                            </div>
                          ) : (
                            <div className="grid grid-cols-1 gap-3">
                              {recommendedVideos.map((item) => (
                                <Link
                                  key={item.id}
                                  to={`/videos/${item.id}`}
                                  className="watch-recommendation-card group overflow-hidden rounded-xl border border-white/10 bg-[#181818] transition hover:border-red-500/60 hover:bg-[#222222]"
                                >
                                  <div className="relative aspect-video overflow-hidden bg-slate-800">
                                    {item.thumbnail_url ? (
                                      <img
                                        src={item.thumbnail_url}
                                        alt={item.title || "Video thumbnail"}
                                        loading="lazy"
                                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105" decoding="async" />
                                    ) : (
                                      <div className="flex h-full items-center justify-center text-4xl text-slate-500">
                                        ▶
                                      </div>
                                    )}

                                    <span className="absolute bottom-2 right-2 rounded bg-black/80 px-2 py-1 text-xs text-white">
                                      {formatDuration(item.duration_seconds)}
                                    </span>
                                  </div>

                                  <div className="p-3">
                                    <h3 className="line-clamp-2 font-semibold text-white group-hover:text-red-400">
                                      {item.title || "Untitled video"}
                                    </h3>

                                    <p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-400">
                                      {item.description || "Watch this video on YourTube."}
                                    </p>

                                    <div className="mt-2 flex flex-wrap gap-2">
                                      <span className="rounded-full bg-red-500/15 px-2 py-1 text-xs text-red-400">
                                        {item.category_name || "Video"}
                                      </span>

                                      <span className="rounded-full bg-white/10 px-2 py-1 text-xs text-slate-300">
                                        {item.access_level || "Free"}
                                      </span>
                                    </div>
                                  </div>
                                </Link>
                              ))}
                            </div>
                          )}
                        </div>

            <div className="rounded-xl border border-white/10 bg-[#181818] p-5">
              <div className="mb-4 flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-500/15 text-xl text-red-400">
                  ⚙
                </div>

                <div>
                  <h2 className="font-bold">Playback Settings</h2>
                  <p className="text-xs text-slate-400">
                    Customize your experience
                  </p>
                </div>
              </div>

              <label
                htmlFor="playback-speed"
                className="mb-2 block text-sm font-medium text-slate-300"
              >
                Playback speed
              </label>

              <select
                id="playback-speed"
                value={playbackSpeed}
                onChange={handlePlaybackSpeed}
                className="w-full rounded-lg border border-white/10 bg-[#252525] px-4 py-3 text-sm text-white outline-none focus:border-red-500"
              >
                <option value="0.5">0.5x</option>
                <option value="0.75">0.75x</option>
                <option value="1">1x (Normal)</option>
                <option value="1.25">1.25x</option>
                <option value="1.5">1.5x</option>
                <option value="1.75">1.75x</option>
                <option value="2">2x</option>
              </select>
            </div>

            <div className="rounded-xl border border-white/10 bg-[#181818] p-5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500/15 text-xl">
                  ◴
                </div>

                <div>
                  <h2 className="font-bold">Watch Progress</h2>
                  <p className="text-xs text-slate-400">
                    Automatic progress tracking
                  </p>
                </div>
              </div>

              <div className="mt-4 space-y-3 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Save status</span>
                  <span className="text-green-400">Enabled</span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Resume playback</span>
                  <span className="text-green-400">Enabled</span>
                </div>
              </div>

              <p className="mt-4 border-t border-white/10 pt-4 text-xs leading-5 text-slate-500">
                Your watch position is automatically saved so you can continue watching later.
              </p>
            </div>

            <div className="rounded-xl border border-white/10 bg-[#181818] p-5">
              <h2 className="font-bold">Explore YourTube</h2>

              <div className="mt-4 space-y-2">
                <Link
                  to="/videos"
                  className="block rounded-lg bg-white/5 px-4 py-3 text-sm text-slate-300 hover:bg-white/10 hover:text-white"
                >
                  ▶ Browse all videos
                </Link>

                <Link
                  to="/plans"
                  className="block rounded-lg bg-white/5 px-4 py-3 text-sm text-slate-300 hover:bg-white/10 hover:text-white"
                >
                  ✦ Explore subscription plans
                </Link>

                <Link
                  to="/watch-history"
                  className="block rounded-lg bg-white/5 px-4 py-3 text-sm text-slate-300 hover:bg-white/10 hover:text-white"
                >
                  ◷ View watch history
                </Link>
              </div>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}

export default VideoPlayer;
