"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { supabase } from "@/lib/supabase";
import WatchActions from "./WatchActions";

type VideoRow = {
  id: string;
  owner_id: string;
  title: string;
  description: string | null;
  category: string | null;
  video_url: string;
  thumbnail_url: string;
  views: number | string | null;
  created_at: string;
};

type ProfileRow = {
  id: string;
  [key: string]: unknown;
};

function getProfileName(profile: ProfileRow | undefined) {
  if (!profile) return "VTube channel";
  for (const key of ["username", "channel_name", "display_name", "name", "full_name"]) {
    const value = profile[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  const email = profile.email;
  if (typeof email === "string" && email.includes("@")) {
    return email.split("@")[0];
  }
  return "VTube channel";
}

function formatViews(views: number | string | null) {
  const count = Number(views || 0);
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1)}M views`;
  if (count >= 1_000) return `${(count / 1_000).toFixed(1)}K views`;
  return `${count} ${count === 1 ? "view" : "views"}`;
}

export default function WatchPage() {
  const params = useParams<{ id: string }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  const [video, setVideo] = useState<VideoRow | null>(null);
  const [channel, setChannel] = useState("VTube channel");
  const [recommendations, setRecommendations] = useState<VideoRow[]>([]);
  const [profiles, setProfiles] = useState<Record<string, ProfileRow>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  async function incrementViews(videoRow: VideoRow) {
    const nextViews = Number(videoRow.views || 0) + 1;
    setVideo((current) =>
      current ? { ...current, views: nextViews } : current
    );

    const { error: rpcError } = await supabase.rpc("increment_video_views", {
      video_id: videoRow.id,
    });

    if (rpcError) {
      const { data: currentRow, error: fetchError } = await supabase
        .from("videos")
        .select("views")
        .eq("id", videoRow.id)
        .maybeSingle();

      if (fetchError) {
        setError(fetchError.message);
        return;
      }

      const storedViews = Number(currentRow?.views || 0);
      const { error: updateError } = await supabase
        .from("videos")
        .update({ views: storedViews + 1 })
        .eq("id", videoRow.id);

      if (updateError) setError(updateError.message);
    }
  }

  useEffect(() => {
    let active = true;

    async function loadVideo() {
      setLoading(true);
      setError("");
      setVideo(null);

      const { data, error: videoError } = await supabase
        .from("videos")
        .select("*")
        .eq("id", id)
        .maybeSingle();

      if (!active) return;

      if (videoError) {
        setError(videoError.message);
        setLoading(false);
        return;
      }

      if (!data) {
        setError("Video not found.");
        setLoading(false);
        return;
      }

      const row = data as VideoRow;
      setVideo(row);

      const ownerIds = [row.owner_id];
      if (row.owner_id) {
        const { data: profileData, error: profileError } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", row.owner_id)
          .maybeSingle();

        if (!active) return;

        if (profileError) {
          setError(profileError.message);
        } else {
          setChannel(getProfileName(profileData ? (profileData as ProfileRow) : undefined));
        }
      }

      const { data: recommendationRows, error: recommendationsError } = await supabase
        .from("videos")
        .select("*")
        .neq("id", id)
        .order("created_at", { ascending: false })
        .limit(12);

      if (!active) return;

      if (recommendationsError) {
        setError(recommendationsError.message);
        setLoading(false);
        return;
      }

      const recommended = (recommendationRows || []) as VideoRow[];
      setRecommendations(recommended);
      for (const recommendation of recommended) {
        if (recommendation.owner_id) ownerIds.push(recommendation.owner_id);
      }

      const uniqueOwnerIds = Array.from(new Set(ownerIds));
      if (uniqueOwnerIds.length > 0) {
        const { data: profileRows, error: profilesError } = await supabase
          .from("profiles")
          .select("*")
          .in("id", uniqueOwnerIds);

        if (!active) return;

        if (profilesError) {
          setError(profilesError.message);
        } else {
          const profileMap: Record<string, ProfileRow> = {};
          for (const profile of (profileRows || []) as ProfileRow[]) {
            profileMap[profile.id] = profile;
          }
          setProfiles(profileMap);
        }
      }

      setLoading(false);
    }

    if (id) void loadVideo();
    else {
      setError("Video not found.");
      setLoading(false);
    }

    return () => {
      active = false;
    };
  }, [id]);

  return (
    <main className={`watch-shell${sidebarOpen ? " sidebar-layout-open" : ""}`}>
      <header className="topbar watch-topbar">
        <div className="topbar-left">
          <button
            className="menu-button"
            type="button"
            aria-label={sidebarOpen ? "Hide menu" : "Show menu"}
            aria-expanded={sidebarOpen}
            aria-controls="watch-sidebar"
            onClick={() => setSidebarOpen((open) => !open)}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
          <Link className="brand" href="/" aria-label="Go to VTube home">
            <span className="brand-logo">V</span>
            <span className="brand-name">VTube</span>
          </Link>
        </div>
        <div />
        <div className="topbar-actions">
          <Link className="upload-button" href="/upload" aria-label="Upload a video">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5M5 14v5h14v-5" />
            </svg>
            <span>Upload</span>
          </Link>
          <Link className="profile-button" href="/login" aria-label="Open login">
            <span className="profile-avatar">V</span>
          </Link>
        </div>
      </header>

      <aside
        id="watch-sidebar"
        className={`sidebar${sidebarOpen ? " sidebar-open" : ""}`}
        aria-hidden={!sidebarOpen}
      >
        <nav className="sidebar-nav" aria-label="Watch navigation">
          <Link className="sidebar-link active" href="/">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="m3 11 9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />
            </svg>
            <span>Home</span>
          </Link>
          <a className="sidebar-link" href="#recommendations">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" />
            </svg>
            <span>Recommended</span>
          </a>
        </nav>
      </aside>

      {sidebarOpen && (
        <button
          className="sidebar-backdrop"
          type="button"
          aria-label="Close menu"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {loading ? (
        <p className="videos-state watch-state" role="status">Loading video...</p>
      ) : error ? (
        <p className="auth-alert auth-alert-error watch-state" role="alert">{error}</p>
      ) : !video ? (
        <h1 className="watch-title watch-state">Video not found</h1>
      ) : (
        <div className="watch-layout">
          <article className="watch-main">
            <video
              className="watch-player"
              src={video.video_url}
              poster={video.thumbnail_url}
              controls
              playsInline
              aria-label={video.title}
              onPlay={() => void incrementViews(video)}
            />
            <h1 className="watch-title">{video.title}</h1>
            <p className="watch-meta">{formatViews(video.views)}</p>
            <WatchActions
              channel={channel}
              comments={[]}
              description={video.description || "No description provided."}
            />
          </article>

          <aside className="recommendations-panel" id="recommendations">
            <h2>Recommendation</h2>
            {recommendations.length === 0 ? (
              <p className="recommendations-empty">No other videos yet.</p>
            ) : (
              recommendations.map((item) => {
                const recommendationChannel =
                  getProfileName(profiles[item.owner_id]);
                return (
                  <Link
                    className="recommendation-card"
                    href={`/watch/${item.id}`}
                    key={item.id}
                  >
                    <div className="recommendation-thumbnail">
                      <img src={item.thumbnail_url} alt="" />
                    </div>
                    <div className="recommendation-copy">
                      <h3>{item.title}</h3>
                      <p>{recommendationChannel}</p>
                      <p>{formatViews(item.views)}</p>
                    </div>
                  </Link>
                );
              })
            )}
          </aside>
        </div>
      )}
    </main>
  );
}
