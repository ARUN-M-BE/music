import {
  MusicTrack,
  Artist,
  Album,
  MusicUser,
  MusicStats,
  CreateSongInput,
  CreateArtistInput,
  CreateAlbumInput,
  FilterOptions,
  UnifiedSong,
  UnifiedArtist,
  UnifiedAlbum,
  UserPlaylist,
} from "@/types/music";
import { apiFetch } from "@/lib/api/client";

const BULK_CHUNK_SIZE = 100;

export interface BulkImportResult {
  count: number;
  errors?: unknown[];
}

class MusicService {
  // High Performance In-Memory Cache (30s TTL)
  private songsCache: { data: MusicTrack[]; timestamp: number } | null = null;
  private albumsCache: { data: Album[]; timestamp: number } | null = null;
  private artistsCache: { data: Artist[]; timestamp: number } | null = null;
  private CACHE_TTL_MS = 30000;

  invalidateCache() {
    this.songsCache = null;
    this.albumsCache = null;
    this.artistsCache = null;
  }

  // ================= SONGS =================
  async getSongs(options?: FilterOptions): Promise<MusicTrack[]> {
    const hasFilters =
      !!options?.search ||
      (options?.category && options.category !== "all") ||
      (options?.language && options.language !== "all") ||
      (options?.sortBy && options.sortBy !== "newest");

    if (!hasFilters && this.songsCache && Date.now() - this.songsCache.timestamp < this.CACHE_TTL_MS) {
      return this.songsCache.data;
    }

    try {
      const params = new URLSearchParams();
      if (options?.search) params.set("search", options.search);
      if (options?.category && options.category !== "all") params.set("category", options.category);
      if (options?.language && options.language !== "all") params.set("language", options.language);
      if (options?.sortBy) params.set("sortBy", options.sortBy);

      const query = params.toString();
      const data = await apiFetch<{ songs?: MusicTrack[]; data?: MusicTrack[] }>(
        `/api/songs${query ? `?${query}` : ""}`
      );
      const list = data?.songs || data?.data || [];

      if (!hasFilters) {
        this.songsCache = { data: list, timestamp: Date.now() };
      }

      return list;
    } catch (err) {
      console.error("MusicService.getSongs error:", err);
      return this.songsCache?.data || [];
    }
  }

  async getSongById(id: string): Promise<MusicTrack | null> {
    try {
      const data = await apiFetch<{ song?: MusicTrack; data?: MusicTrack }>(
        `/api/songs/${encodeURIComponent(id)}`
      );
      return data?.song || data?.data || null;
    } catch (err) {
      console.error("MusicService.getSongById error:", err);
      return null;
    }
  }

  async saveSong(input: CreateSongInput): Promise<MusicTrack> {
    this.invalidateCache();
    const data = await apiFetch<{ song: MusicTrack }>("/api/songs", {
      method: "POST",
      body: JSON.stringify(input),
    });
    return data.song;
  }

  async updateSong(id: string, input: Partial<CreateSongInput>): Promise<MusicTrack> {
    this.invalidateCache();
    const data = await apiFetch<{ song: MusicTrack }>(`/api/songs/${encodeURIComponent(id)}`, {
      method: "PUT",
      body: JSON.stringify(input),
    });
    return data.song;
  }

  async deleteSong(id: string, fileId?: string, songId?: string): Promise<boolean> {
    this.invalidateCache();
    if (fileId) await this.deleteMedia(fileId).catch(console.warn);
    if (songId) await this.deleteMedia(songId).catch(console.warn);

    try {
      await apiFetch(`/api/songs/${encodeURIComponent(id)}`, { method: "DELETE" });
      return true;
    } catch {
      return false;
    }
  }

  // ================= ALBUMS =================
  async getAlbums(): Promise<Album[]> {
    if (this.albumsCache && Date.now() - this.albumsCache.timestamp < this.CACHE_TTL_MS) {
      return this.albumsCache.data;
    }

    try {
      const data = await apiFetch<{ albums?: Album[]; data?: Album[] }>("/api/albums");
      const list = data?.albums || data?.data || [];
      this.albumsCache = { data: list, timestamp: Date.now() };
      return list;
    } catch (err) {
      console.error("MusicService.getAlbums error:", err);
      return this.albumsCache?.data || [];
    }
  }

  async saveAlbum(input: CreateAlbumInput): Promise<Album> {
    this.invalidateCache();
    const data = await apiFetch<{ album: Album }>("/api/albums", {
      method: "POST",
      body: JSON.stringify(input),
    });
    return data.album;
  }

  async updateAlbum(id: string, input: Partial<CreateAlbumInput>): Promise<Album> {
    this.invalidateCache();
    const data = await apiFetch<{ album: Album }>(`/api/albums/${encodeURIComponent(id)}`, {
      method: "PUT",
      body: JSON.stringify(input),
    });
    return data.album;
  }

  async deleteAlbum(id: string, fileId?: string): Promise<boolean> {
    this.invalidateCache();
    if (fileId) await this.deleteMedia(fileId).catch(console.warn);
    try {
      await apiFetch(`/api/albums/${encodeURIComponent(id)}`, { method: "DELETE" });
      return true;
    } catch {
      return false;
    }
  }

  // ================= ARTISTS =================
  async getArtists(): Promise<Artist[]> {
    if (this.artistsCache && Date.now() - this.artistsCache.timestamp < this.CACHE_TTL_MS) {
      return this.artistsCache.data;
    }

    try {
      const data = await apiFetch<{ artists?: Artist[]; data?: Artist[] }>("/api/artists");
      const list = data?.artists || data?.data || [];
      this.artistsCache = { data: list, timestamp: Date.now() };
      return list;
    } catch (err) {
      console.error("MusicService.getArtists error:", err);
      return this.artistsCache?.data || [];
    }
  }

  async saveArtist(input: CreateArtistInput): Promise<Artist> {
    this.invalidateCache();
    const data = await apiFetch<{ artist: Artist }>("/api/artists", {
      method: "POST",
      body: JSON.stringify(input),
    });
    return data.artist;
  }

  async updateArtist(id: string, input: Partial<CreateArtistInput>): Promise<Artist> {
    this.invalidateCache();
    const data = await apiFetch<{ artist: Artist }>(`/api/artists/${encodeURIComponent(id)}`, {
      method: "PUT",
      body: JSON.stringify(input),
    });
    return data.artist;
  }

  async deleteArtist(id: string, fileId?: string): Promise<boolean> {
    this.invalidateCache();
    if (fileId) await this.deleteMedia(fileId).catch(console.warn);
    try {
      await apiFetch(`/api/artists/${encodeURIComponent(id)}`, { method: "DELETE" });
      return true;
    } catch {
      return false;
    }
  }

  // ================= USERS & RBAC =================
  async getUsers(): Promise<MusicUser[]> {
    try {
      const data = await apiFetch<{ users?: MusicUser[]; data?: MusicUser[] }>("/api/users");
      return data?.users || data?.data || [];
    } catch (err) {
      console.error("MusicService.getUsers error:", err);
      return [];
    }
  }

  async updateUserRole(userId: string, role: "admin" | "member" | "superadmin"): Promise<boolean> {
    await apiFetch(`/api/users/${encodeURIComponent(userId)}/role`, {
      method: "PUT",
      body: JSON.stringify({ role }),
    });
    return true;
  }

  async updateUserStatus(userId: string, status: "approved" | "pending"): Promise<boolean> {
    await apiFetch(`/api/users/${encodeURIComponent(userId)}/status`, {
      method: "PUT",
      body: JSON.stringify({ status }),
    });
    return true;
  }

  async deleteUser(userId: string): Promise<boolean> {
    await apiFetch(`/api/users/${encodeURIComponent(userId)}`, {
      method: "DELETE",
    });
    return true;
  }

  // ================= FAVORITES PERSISTENCE =================
  async getUserFavorites(): Promise<string[]> {
    try {
      const data = await apiFetch<{ favorites?: string[] }>("/api/users/favorites");
      return data?.favorites || [];
    } catch {
      return [];
    }
  }

  async toggleUserFavorite(songId: string): Promise<string[]> {
    const data = await apiFetch<{ favorites?: string[] }>("/api/users/favorites", {
      method: "POST",
      body: JSON.stringify({ songId }),
    });
    return data?.favorites || [];
  }

  // ================= MEDIA UPLOADS =================
  async uploadMedia(
    file: File,
    onProgress?: (percent: number) => void
  ): Promise<{ url: string; fileId: string }> {
    const formData = new FormData();
    formData.append("file", file);

    if (onProgress) {
      onProgress(30);
      setTimeout(() => onProgress(65), 300);
      setTimeout(() => onProgress(90), 600);
    }

    const data = await apiFetch<{ songURL?: string; imageURL?: string; url?: string; fileId?: string }>(
      "/api/media/upload",
      {
        method: "POST",
        body: formData,
        timeoutMs: 60_000,
      }
    );

    if (onProgress) onProgress(100);

    return {
      url: data.songURL || data.imageURL || data.url || "",
      fileId: data.fileId || `file_${Date.now()}`,
    };
  }

  async deleteMedia(fileId: string): Promise<boolean> {
    if (!fileId) return false;
    try {
      await apiFetch(`/api/media/delete/${encodeURIComponent(fileId)}`, {
        method: "DELETE",
      });
      return true;
    } catch {
      return false;
    }
  }

  // ================= BULK IMPORT (CHUNKED <= 100) =================
  private async bulkImportChunked<T>(
    endpoint: string,
    payloadKey: "songs" | "artists" | "albums",
    items: T[],
    onProgress?: (doneBatches: number, totalBatches: number) => void
  ): Promise<BulkImportResult> {
    this.invalidateCache();
    if (items.length === 0) return { count: 0, errors: [] };

    const totalBatches = Math.ceil(items.length / BULK_CHUNK_SIZE);
    let totalCount = 0;
    const allErrors: unknown[] = [];

    for (let i = 0; i < totalBatches; i++) {
      const chunk = items.slice(i * BULK_CHUNK_SIZE, (i + 1) * BULK_CHUNK_SIZE);
      const data = await apiFetch<{ count?: number; errors?: unknown[] }>(endpoint, {
        method: "POST",
        body: JSON.stringify({ [payloadKey]: chunk }),
        timeoutMs: 30_000,
      });
      totalCount += data?.count || 0;
      if (Array.isArray(data?.errors) && data.errors.length > 0) {
        allErrors.push(...data.errors);
      }
      onProgress?.(i + 1, totalBatches);
    }

    return { count: totalCount, errors: allErrors };
  }

  async bulkImportSongs(
    songs: Record<string, unknown>[],
    onProgress?: (doneBatches: number, totalBatches: number) => void
  ): Promise<BulkImportResult> {
    return this.bulkImportChunked("/api/songs/bulk", "songs", songs, onProgress);
  }

  async bulkImportArtists(
    artists: Record<string, unknown>[],
    onProgress?: (doneBatches: number, totalBatches: number) => void
  ): Promise<BulkImportResult> {
    return this.bulkImportChunked("/api/artists/bulk", "artists", artists, onProgress);
  }

  async bulkImportAlbums(
    albums: Record<string, unknown>[],
    onProgress?: (doneBatches: number, totalBatches: number) => void
  ): Promise<BulkImportResult> {
    return this.bulkImportChunked("/api/albums/bulk", "albums", albums, onProgress);
  }

  // ================= UNIFIED STREAMING & DISCOVERY =================
  async searchAggregatedMusic(query: string, language?: string, limit = 30): Promise<UnifiedSong[]> {
    if (!query.trim()) return [];
    try {
      const params = new URLSearchParams({ q: query, limit: limit.toString() });
      if (language && language !== "all") params.set("language", language);
      const data = await apiFetch<{ songs?: UnifiedSong[] }>(
        `/api/music/search?${params.toString()}`
      );
      return data?.songs || [];
    } catch (err) {
      console.error("MusicService.searchAggregatedMusic error:", err);
      return [];
    }
  }

  async getTrendingMusic(language?: string): Promise<UnifiedSong[]> {
    try {
      const params = new URLSearchParams();
      if (language && language !== "all") params.set("language", language);
      const query = params.toString();
      const data = await apiFetch<{ songs?: UnifiedSong[] }>(
        `/api/music/trending${query ? `?${query}` : ""}`
      );
      return data?.songs || [];
    } catch (err) {
      console.error("MusicService.getTrendingMusic error:", err);
      return [];
    }
  }

  async getArtistProfile(idOrName: string): Promise<{ artist: UnifiedArtist; songs: UnifiedSong[] } | null> {
    try {
      const data = await apiFetch<{ artist: UnifiedArtist; songs?: UnifiedSong[] }>(
        `/api/music/artist/${encodeURIComponent(idOrName)}`
      );
      if (!data?.artist) return null;
      return { artist: data.artist, songs: data.songs || [] };
    } catch (err) {
      console.error("MusicService.getArtistProfile error:", err);
      return null;
    }
  }

  async getAlbumDetails(idOrTitle: string): Promise<{ album: UnifiedAlbum; songs: UnifiedSong[] } | null> {
    try {
      const data = await apiFetch<{ album: UnifiedAlbum; songs?: UnifiedSong[] }>(
        `/api/music/album/${encodeURIComponent(idOrTitle)}`
      );
      if (!data?.album) return null;
      return { album: data.album, songs: data.songs || [] };
    } catch (err) {
      console.error("MusicService.getAlbumDetails error:", err);
      return null;
    }
  }

  // ================= PLAYLISTS =================
  async getUserPlaylists(userId?: string): Promise<UserPlaylist[]> {
    try {
      const params = new URLSearchParams();
      if (userId) params.set("userId", userId);
      const query = params.toString();
      const data = await apiFetch<{ playlists?: UserPlaylist[] }>(
        `/api/music/playlists${query ? `?${query}` : ""}`
      );
      return data?.playlists || [];
    } catch (err) {
      console.error("MusicService.getUserPlaylists error:", err);
      return [];
    }
  }

  async createPlaylist(data: {
    name: string;
    description?: string;
    coverImage?: string;
    userId?: string;
    songs?: UnifiedSong[];
  }): Promise<UserPlaylist | null> {
    try {
      const json = await apiFetch<{ playlist?: UserPlaylist }>("/api/music/playlists", {
        method: "POST",
        body: JSON.stringify(data),
      });
      return json?.playlist || null;
    } catch (err) {
      console.error("MusicService.createPlaylist error:", err);
      return null;
    }
  }

  async updatePlaylist(id: string, updates: Partial<UserPlaylist>): Promise<UserPlaylist | null> {
    try {
      const json = await apiFetch<{ playlist?: UserPlaylist }>("/api/music/playlists", {
        method: "PUT",
        body: JSON.stringify({ id, ...updates }),
      });
      return json?.playlist || null;
    } catch (err) {
      console.error("MusicService.updatePlaylist error:", err);
      return null;
    }
  }

  async deletePlaylist(id: string): Promise<boolean> {
    try {
      await apiFetch(`/api/music/playlists?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      return true;
    } catch {
      return false;
    }
  }

  // ================= OVERVIEW METRICS =================
  async getMetrics(): Promise<MusicStats> {
    const [songs, albums, artists, users] = await Promise.all([
      this.getSongs(),
      this.getAlbums(),
      this.getArtists(),
      this.getUsers(),
    ]);

    const totalPlays = songs.reduce((sum, s) => sum + (s.playsCount || 0), 0);

    return {
      totalSongs: songs.length,
      totalAlbums: albums.length,
      totalArtists: artists.length,
      totalUsers: users.length,
      totalPlays,
    };
  }
}

export const musicService = new MusicService();
