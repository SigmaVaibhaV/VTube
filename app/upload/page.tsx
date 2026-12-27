"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { supabase } from "@/lib/supabase";

const VIDEO_BUCKET = "videos";
const MAX_VIDEO_SIZE = 50 * 1024 * 1024;
const MAX_THUMBNAIL_SIZE = 2 * 1024 * 1024;

function uniqueFileName(file: File) {
  const extension = file.name.split(".").pop()?.toLowerCase() || "bin";
  return `${crypto.randomUUID()}.${extension}`;
}

async function uploadWithProgress(
  path: string,
  file: File,
  accessToken: string,
  onProgress: (progress: number) => void
) {
  const baseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const apiKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!baseUrl || !apiKey) {
    throw new Error("Supabase is not configured.");
  }

  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${baseUrl}/storage/v1/object/${VIDEO_BUCKET}/${path}`);
    xhr.setRequestHeader("Authorization", `Bearer ${accessToken}`);
    xhr.setRequestHeader("apikey", apiKey);
    xhr.setRequestHeader("Content-Type", file.type);
    xhr.setRequestHeader("x-upsert", "false");

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve();
      } else {
        let message = "Upload failed.";
        if (xhr.responseText) {
          try {
            message = JSON.parse(xhr.responseText).message || message;
          } catch {
            message = "Upload failed.";
          }
        }
        reject(new Error(message || "Upload failed."));
      }
    };
    xhr.onerror = () => reject(new Error("Network error while uploading."));
    xhr.send(file);
  });
}

export default function UploadPage() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
  const [videoProgress, setVideoProgress] = useState(0);
  const [thumbnailProgress, setThumbnailProgress] = useState(0);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  function validateVideo(file: File) {
    const isMp4 =
      file.type === "video/mp4" ||
      file.name.toLowerCase().endsWith(".mp4");

    if (!isMp4) return "Please choose an MP4 video file.";
    if (file.size > MAX_VIDEO_SIZE) return "The MP4 file must be 50 MB or smaller.";
    return "";
  }

  function validateThumbnail(file: File) {
    if (!file.type.startsWith("image/")) {
      return "Please choose an image for the thumbnail.";
    }
    if (file.size > MAX_THUMBNAIL_SIZE) {
      return "The thumbnail must be 2 MB or smaller.";
    }
    return "";
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");

    if (!title.trim()) {
      setError("Title is required.");
      return;
    }
    if (!description.trim()) {
      setError("Description is required.");
      return;
    }
    if (!category) {
      setError("Category is required.");
      return;
    }
    if (!videoFile) {
      setError("Choose an MP4 video file.");
      return;
    }
    if (!thumbnailFile) {
      setError("Choose a thumbnail image.");
      return;
    }

    const videoError = validateVideo(videoFile);
    if (videoError) {
      setError(videoError);
      return;
    }
    const thumbnailError = validateThumbnail(thumbnailFile);
    if (thumbnailError) {
      setError(thumbnailError);
      return;
    }

    setLoading(true);
    setVideoProgress(0);
    setThumbnailProgress(0);

    let userId = "";
    let videoPath = "";
    let thumbnailPath = "";

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        setError("You must be logged in to upload.");
        setLoading(false);
        return;
      }

      userId = session.user.id;
      videoPath = `${userId}/${uniqueFileName(videoFile)}`;
      thumbnailPath = `${userId}/${uniqueFileName(thumbnailFile)}`;

      await uploadWithProgress(
        videoPath,
        videoFile,
        session.access_token,
        setVideoProgress
      );

      await uploadWithProgress(
        thumbnailPath,
        thumbnailFile,
        session.access_token,
        setThumbnailProgress
      );

      const videoUrl = supabase.storage
        .from(VIDEO_BUCKET)
        .getPublicUrl(videoPath).data.publicUrl;
      const thumbnailUrl = supabase.storage
        .from(VIDEO_BUCKET)
        .getPublicUrl(thumbnailPath).data.publicUrl;

      const { data: insertedVideo, error: insertError } = await supabase
        .from("videos")
        .insert({
          owner_id: userId,
          title: title.trim(),
          description: description.trim(),
          category,
          video_url: videoUrl,
          thumbnail_url: thumbnailUrl,
        })
        .select("id")
        .single();

      if (insertError) {
        await supabase.storage
          .from(VIDEO_BUCKET)
          .remove([videoPath, thumbnailPath]);
        setError(insertError.message);
        setLoading(false);
        return;
      }

      setMessage("Upload complete.");
      router.push(insertedVideo?.id ? `/watch/${insertedVideo.id}` : "/");
      router.refresh();
    } catch (uploadError) {
      if (videoPath || thumbnailPath) {
        await supabase.storage
          .from(VIDEO_BUCKET)
          .remove([videoPath, thumbnailPath].filter(Boolean));
      }
      setError(
        uploadError instanceof Error
          ? uploadError.message
          : "Something went wrong while uploading."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-page upload-page">
      <section className="auth-card upload-card" aria-labelledby="upload-title">
        <Link className="auth-brand" href="/" aria-label="VTube home">
          <span className="brand-logo">V</span>
          <span className="brand-name">VTube</span>
        </Link>

        <h1 id="upload-title">Upload a video</h1>
        <p className="auth-subtitle">Share a new video with the VTube community.</p>

        {error && <div className="auth-alert auth-alert-error" role="alert">{error}</div>}
        {message && <div className="auth-alert auth-alert-success" role="status">{message}</div>}

        <form className="auth-form upload-form" onSubmit={handleSubmit}>
          <label htmlFor="title">Title</label>
          <input
            id="title"
            name="title"
            type="text"
            maxLength={120}
            placeholder="Video title"
            value={title}
            onChange={(event) => {
              setTitle(event.target.value);
              setError("");
            }}
          />

          <label htmlFor="description">Description</label>
          <textarea
            id="description"
            name="description"
            rows={4}
            maxLength={2000}
            placeholder="Tell viewers about your video"
            value={description}
            onChange={(event) => {
              setDescription(event.target.value);
              setError("");
            }}
          />

          <label htmlFor="category">Category</label>
          <select
            id="category"
            name="category"
            value={category}
            onChange={(event) => {
              setCategory(event.target.value);
              setError("");
            }}
          >
            <option value="">Select a category</option>
            <option value="Education">Education</option>
            <option value="Entertainment">Entertainment</option>
            <option value="Gaming">Gaming</option>
            <option value="Lifestyle">Lifestyle</option>
            <option value="Music">Music</option>
            <option value="Technology">Technology</option>
            <option value="Travel">Travel</option>
            <option value="Sports">Sports</option>
            <option value="Other">Other</option>
          </select>

          <label htmlFor="video">MP4 file <span>Max 50 MB</span></label>
          <input
            id="video"
            name="video"
            type="file"
            accept="video/mp4,.mp4"
            onChange={(event) => {
              setVideoFile(event.target.files?.[0] || null);
              setVideoProgress(0);
              setError("");
            }}
          />
          {videoFile && (
            <div className="upload-progress" aria-label="Video upload progress">
              <div className="upload-progress-track">
                <div style={{ width: `${videoProgress}%` }} />
              </div>
              <span>{videoProgress}%</span>
            </div>
          )}

          <label htmlFor="thumbnail">Thumbnail <span>Max 2 MB</span></label>
          <input
            id="thumbnail"
            name="thumbnail"
            type="file"
            accept="image/*"
            onChange={(event) => {
              setThumbnailFile(event.target.files?.[0] || null);
              setThumbnailProgress(0);
              setError("");
            }}
          />
          {thumbnailFile && (
            <div className="upload-progress" aria-label="Thumbnail upload progress">
              <div className="upload-progress-track">
                <div style={{ width: `${thumbnailProgress}%` }} />
              </div>
              <span>{thumbnailProgress}%</span>
            </div>
          )}

          <button className="auth-submit" type="submit" disabled={loading}>
            {loading ? "Uploading..." : "Publish video"}
          </button>
        </form>
      </section>
    </main>
  );
}
