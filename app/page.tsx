 "use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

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

function profileName(profile: ProfileRow | undefined) {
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
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(count >= 10_000_000 ? 0 : 1)}M views`;
  if (count >= 1_000) return `${(count / 1_000).toFixed(count >= 10_000 ? 0 : 1)}K views`;
  return `${count} ${count === 1 ? "view" : "views"}`;
}

function formatDate(date: string) {
  const value = new Date(date);
  if (Number.isNaN(value.getTime())) return "";
  return value.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export default function Home() {
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);
  const [videos, setVideos] = useState<VideoRow[]>([]);
  const [profiles, setProfiles] = useState<Record<string, ProfileRow>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    void supabase.auth.getSession().then(({ data }) => {
      if (active) setLoggedIn(Boolean(data.session));
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setLoggedIn(Boolean(session));
    });

    async function loadVideos() {
      setLoading(true);
      setError("");

      const { data, error: videosError } = await supabase
        .from("videos")
        .select("*")
        .order("created_at", { ascending: false });

      if (!active) return;

      if (videosError) {
        setError(videosError.message);
        setVideos([]);
        setLoading(false);
        return;
      }

      const rows = (data || []) as VideoRow[];
      setVideos(rows);

      const ownerIds = Array.from(new Set(rows.map((video) => video.owner_id).filter(Boolean)));
      if (ownerIds.length > 0) {
        const { data: profileRows, error: profilesError } = await supabase
          .from("profiles")
          .select("*")
          .in("id", ownerIds);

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

    void loadVideos();

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  async function handleLogout() {
    const { error } = await supabase.auth.signOut();
    if (error) return;

    setProfileOpen(false);
    router.push("/signup");
    router.refresh();
  }

  return (
    <main className={`page-shell${sidebarOpen ? " sidebar-layout-open" : ""}`}>
      <header className="topbar">
        <div className="topbar-left">
          <button
            className="menu-button"
            type="button"
            aria-label={sidebarOpen ? "Hide menu" : "Show menu"}
            aria-expanded={sidebarOpen}
            aria-controls="main-sidebar"
            onClick={() => setSidebarOpen((open) => !open)}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>

          <a className="brand" href="/" aria-label="VTube home">
            <span className="brand-logo">V</span>
            <span className="brand-name">VTube</span>
          </a>
        </div>

        <form className="search-form" role="search">
          <label className="sr-only" htmlFor="site-search">
            Search
          </label>
          <input id="site-search" name="search" type="search" placeholder="Search" />
          <button className="search-button" type="submit" aria-label="Submit search">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="11" cy="11" r="6.5" />
              <path d="m16 16 4 4" />
            </svg>
          </button>
        </form>

        <div className="topbar-actions">
          <Link className="upload-button" href="/upload" aria-label="Upload a video">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5M5 14v5h14v-5" />
            </svg>
            <span>Upload</span>
          </Link>
          <div className="profile-menu">
            {loggedIn ? (
              <button
                className="profile-button"
                type="button"
                aria-label="Open profile menu"
                aria-expanded={profileOpen}
                onClick={() => setProfileOpen((open) => !open)}
              >
                <span className="profile-avatar">V</span>
              </button>
            ) : (
              <Link className="profile-button" href="/login" aria-label="Open login">
                <span className="profile-avatar">V</span>
              </Link>
            )}
            {loggedIn && profileOpen && (
              <button className="profile-logout" type="button" onClick={handleLogout}>
                Log out
              </button>
            )}
          </div>
        </div>
      </header>

      <aside
        id="main-sidebar"
        className={`sidebar${sidebarOpen ? " sidebar-open" : ""}`}
        aria-hidden={!sidebarOpen}
      >
        <nav className="sidebar-nav" aria-label="Main navigation">
          <a className="sidebar-link active" href="#" aria-current="page">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="m3 11 9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />
            </svg>
            <span>Home</span>
          </a>
          <a className="sidebar-link" href="#">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <rect x="3" y="5" width="18" height="14" rx="2" />
              <path d="m10 9 5 3-5 3z" />
            </svg>
            <span>Subscriptions</span>
          </a>
          <a className="sidebar-link" href="#">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
              <path d="M3 3v5h5M12 7v5l3 2" />
            </svg>
            <span>History</span>
          </a>
          <a className="sidebar-link" href="#">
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

      <section className="video-grid" aria-label="Recommended videos">
        {loading ? (
          <p className="videos-state" role="status">Loading videos...</p>
        ) : error ? (
          <p className="videos-state auth-alert auth-alert-error" role="alert">{error}</p>
        ) : videos.length === 0 ? (
          <p className="videos-state" role="status">No videos uploaded yet.</p>
        ) : (
          videos.map((video) => {
            const channel = profileName(profiles[video.owner_id]);
            return (
              <Link className="video-card" href={`/watch/${video.id}`} key={video.id}>
                <div className="video-thumbnail" aria-hidden="true">
                  <img src={video.thumbnail_url} alt="" />
                </div>
                <div className="video-details">
                  <div className="channel-avatar">{channel.charAt(0).toUpperCase() || "V"}</div>
                  <div className="video-copy">
                    <h2>{video.title}</h2>
                    <p>{channel}</p>
                    <p>{formatViews(video.views)} &middot; {formatDate(video.created_at)}</p>
                  </div>
                </div>
              </Link>
            );
          })
        )}
      </section>
    </main>
  );
}
