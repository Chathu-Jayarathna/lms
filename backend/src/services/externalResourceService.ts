import { URL } from 'url';
import { logger } from '../utils/logger.js';

export type ResourceProviderType =
  | 'INTERNAL_STORAGE'
  | 'YOUTUBE'
  | 'VIMEO'
  | 'HTML5_VIDEO'
  | 'EXTERNAL_WEB';

export interface ResourceVerificationResult {
  isValid: boolean;
  provider: ResourceProviderType;
  isEmbeddable: boolean;
  isPlayable: boolean;
  normalizedUrl: string;
  originalUrl: string;
  embedUrl?: string;
  videoId?: string;
  error?: string;
  isReachable?: boolean;
}

export class ExternalResourceService {
  // Private / internal IP ranges to prevent Server-Side Request Forgery (SSRF)
  private readonly FORBIDDEN_HOSTS = new Set([
    'localhost',
    '127.0.0.1',
    '::1',
    '0.0.0.0',
    '169.254.169.254', // AWS/GCP instance metadata endpoint
    'metadata.google.internal',
  ]);

  /**
   * Validates URL syntax, protocol safety, and blocks SSRF vectors.
   */
  public validateUrlSafety(inputUrl: string): { isValid: boolean; parsedUrl?: URL; error?: string } {
    if (!inputUrl || typeof inputUrl !== 'string') {
      return { isValid: false, error: 'URL must be a non-empty string.' };
    }

    const trimmed = inputUrl.trim();

    // Allow relative internal upload paths
    if (trimmed.startsWith('/api/v1/uploads/') || trimmed.startsWith('/uploads/')) {
      return { isValid: true };
    }

    // Protocol check
    if (/^(javascript|data|file|ftp|gopher|vbscript):/i.test(trimmed)) {
      return {
        isValid: false,
        error: 'Dangerous or prohibited protocol detected. Only HTTP and HTTPS URLs are permitted.',
      };
    }

    let parsed: URL;
    try {
      parsed = new URL(trimmed);
    } catch {
      return { isValid: false, error: 'Malformed URL format.' };
    }

    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return {
        isValid: false,
        error: `Unsupported protocol '${parsed.protocol}'. Only HTTP and HTTPS are permitted.`,
      };
    }

    const hostname = parsed.hostname.toLowerCase();

    // Check against forbidden loopback and metadata hosts
    if (this.FORBIDDEN_HOSTS.has(hostname)) {
      return {
        isValid: false,
        error: `Access to internal host '${hostname}' is prohibited (SSRF prevention).`,
      };
    }

    // Check private IPv4 subnets (10.x, 192.168.x, 172.16-31.x)
    if (/^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(hostname) ||
        /^192\.168\.\d{1,3}\.\d{1,3}$/.test(hostname) ||
        /^172\.(1[6-9]|2[0-9]|3[0-1])\.\d{1,3}\.\d{1,3}$/.test(hostname)) {
      return {
        isValid: false,
        error: 'Access to private RFC-1918 subnets is prohibited (SSRF prevention).',
      };
    }

    return { isValid: true, parsedUrl: parsed };
  }

  /**
   * Inspects and classifies video/web resources into known providers, embed URLs, and playback capabilities.
   */
  public parseAndClassifyResource(inputUrl: string): ResourceVerificationResult {
    const trimmed = inputUrl.trim();

    // 1. Internal stored file
    if (trimmed.startsWith('/api/v1/uploads/') || trimmed.startsWith('/uploads/')) {
      const isVideo = /\.(mp4|webm|mov)(\?.*)?$/i.test(trimmed);
      return {
        isValid: true,
        provider: 'INTERNAL_STORAGE',
        isEmbeddable: isVideo,
        isPlayable: isVideo,
        normalizedUrl: trimmed,
        originalUrl: inputUrl,
        embedUrl: trimmed,
      };
    }

    const safety = this.validateUrlSafety(trimmed);
    if (!safety.isValid || !safety.parsedUrl) {
      return {
        isValid: false,
        provider: 'EXTERNAL_WEB',
        isEmbeddable: false,
        isPlayable: false,
        normalizedUrl: trimmed,
        originalUrl: inputUrl,
        error: safety.error,
      };
    }

    const parsed = safety.parsedUrl;
    const hostname = parsed.hostname.toLowerCase();

    // 2. YouTube integration
    if (hostname === 'www.youtube.com' || hostname === 'youtube.com' || hostname === 'm.youtube.com') {
      let videoId: string | null = null;
      if (parsed.pathname === '/watch') {
        videoId = parsed.searchParams.get('v');
      } else if (parsed.pathname.startsWith('/embed/')) {
        videoId = parsed.pathname.replace('/embed/', '');
      } else if (parsed.pathname.startsWith('/v/')) {
        videoId = parsed.pathname.replace('/v/', '');
      }

      if (videoId && /^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
        return {
          isValid: true,
          provider: 'YOUTUBE',
          isEmbeddable: true,
          isPlayable: true,
          videoId,
          normalizedUrl: `https://www.youtube.com/watch?v=${videoId}`,
          embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}`,
          originalUrl: inputUrl,
        };
      }
    }

    if (hostname === 'youtu.be') {
      const videoId = parsed.pathname.slice(1).split('/')[0];
      if (videoId && /^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
        return {
          isValid: true,
          provider: 'YOUTUBE',
          isEmbeddable: true,
          isPlayable: true,
          videoId,
          normalizedUrl: `https://www.youtube.com/watch?v=${videoId}`,
          embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}`,
          originalUrl: inputUrl,
        };
      }
    }

    // 3. Vimeo integration
    if (hostname === 'vimeo.com' || hostname === 'www.vimeo.com' || hostname === 'player.vimeo.com') {
      let videoId: string | null = null;
      if (parsed.pathname.startsWith('/video/')) {
        const seg = parsed.pathname.replace('/video/', '').split('/')[0];
        videoId = seg || null;
      } else {
        const segments = parsed.pathname.split('/').filter(Boolean);
        const firstSegment = segments[0];
        if (firstSegment && /^\d+$/.test(firstSegment)) {
          videoId = firstSegment;
        }
      }

      if (videoId && /^\d+$/.test(videoId)) {
        return {
          isValid: true,
          provider: 'VIMEO',
          isEmbeddable: true,
          isPlayable: true,
          videoId,
          normalizedUrl: `https://vimeo.com/${videoId}`,
          embedUrl: `https://player.vimeo.com/video/${videoId}`,
          originalUrl: inputUrl,
        };
      }
    }

    // 4. HTML5 Direct Video Stream (.mp4, .webm)
    if (/\.(mp4|webm)(\?.*)?$/i.test(parsed.pathname)) {
      return {
        isValid: true,
        provider: 'HTML5_VIDEO',
        isEmbeddable: true,
        isPlayable: true,
        normalizedUrl: parsed.href,
        embedUrl: parsed.href,
        originalUrl: inputUrl,
      };
    }

    // 5. Generic External Web Link (not guaranteed playable without iframe restrictions)
    return {
      isValid: true,
      provider: 'EXTERNAL_WEB',
      isEmbeddable: false,
      isPlayable: false,
      normalizedUrl: parsed.href,
      originalUrl: inputUrl,
    };
  }

  /**
   * Performs an asynchronous HTTP reachability verification with strict timeouts.
   * Gracefully handles network isolation in test environments.
   */
  public async verifyReachability(url: string, timeoutMs = 4000): Promise<{ isReachable: boolean; statusCode?: number; error?: string }> {
    const safety = this.validateUrlSafety(url);
    if (!safety.isValid) {
      return { isReachable: false, error: safety.error };
    }

    // In relative paths or internal mock test environments, assume reachable
    if (url.startsWith('/')) {
      return { isReachable: true };
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const res = await fetch(url, {
        method: 'HEAD',
        signal: controller.signal,
        headers: { 'User-Agent': 'TGL-LMS-ResourceValidator/1.0' },
      });

      clearTimeout(timeout);
      return {
        isReachable: res.ok || res.status === 403 || res.status === 405, // 403/405 indicates host exists and responds
        statusCode: res.status,
      };
    } catch (err: any) {
      clearTimeout(timeout);
      logger.warn('External resource reachability check failed', { url, error: String(err) });
      return {
        isReachable: false,
        error: err.name === 'AbortError' ? 'Resource check timed out.' : (err.message || 'Unreachable network endpoint.'),
      };
    }
  }
}

export const externalResourceService = new ExternalResourceService();
