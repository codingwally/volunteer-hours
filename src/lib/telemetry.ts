import type { ClientTelemetry } from '../types';
import { getManilaTimestampNow } from './time';

export interface ParsedDeviceInfo {
  deviceModel: string;
  osBrowser: string;
}

export function parseDeviceAndBrowser(userAgent: string): ParsedDeviceInfo {
  const ua = userAgent || '';

  // Detect OS
  let os = 'Unknown OS';
  const iosMatch = ua.match(/OS (\d+)[._](\d+)/i);
  const androidMatch = ua.match(/Android\s+([0-9.]+)/i);
  const macMatch = ua.match(/Mac OS X (\d+)[._](\d+)/i);

  if (/iPhone|iPad|iPod/i.test(ua)) {
    os = iosMatch ? `iOS ${iosMatch[1]}.${iosMatch[2]}` : 'iOS';
  } else if (androidMatch) {
    os = `Android ${androidMatch[1]}`;
  } else if (/Windows NT 10\.0/i.test(ua)) {
    os = 'Windows 10/11';
  } else if (/Windows NT/i.test(ua)) {
    os = 'Windows';
  } else if (macMatch) {
    os = `macOS ${macMatch[1]}.${macMatch[2]}`;
  } else if (/CrOS/i.test(ua)) {
    os = 'ChromeOS';
  } else if (/Linux/i.test(ua)) {
    os = 'Linux';
  }

  // Detect Browser
  let browser = 'Unknown Browser';
  if (/EdgA?|EdgiOS|Edg\//i.test(ua)) {
    browser = 'Edge';
  } else if (/SamsungBrowser/i.test(ua)) {
    browser = 'Samsung Internet';
  } else if (/OPR\/|Opera/i.test(ua)) {
    browser = 'Opera';
  } else if (/FBAN|FBAV/i.test(ua)) {
    browser = 'Facebook In-App';
  } else if (/Messenger/i.test(ua)) {
    browser = 'Messenger In-App';
  } else if (/CriOS|Chrome\//i.test(ua)) {
    browser = 'Chrome';
  } else if (/FxiOS|Firefox\//i.test(ua)) {
    browser = 'Firefox';
  } else if (/Safari\//i.test(ua)) {
    browser = 'Safari';
  }

  // Detect Cellphone / Gadget Model
  let deviceModel = 'Desktop Computer';

  if (/iPhone/i.test(ua)) {
    deviceModel = 'Apple iPhone';
  } else if (/iPad/i.test(ua)) {
    deviceModel = 'Apple iPad';
  } else if (/Android/i.test(ua)) {
    // Extract Android hardware model from UA parentheses e.g. "(Linux; Android 14; SM-S918B Build/...)"
    const modelMatch = ua.match(/Android\s+[0-9.]+;\s*([^;)]+?)(?:\s+Build\/|\))/i);
    const rawModel = modelMatch?.[1]?.trim();

    if (rawModel && rawModel.toUpperCase() !== 'K' && rawModel.toLowerCase() !== 'mobile') {
      if (/^SM-/i.test(rawModel)) {
        deviceModel = `Samsung Galaxy (${rawModel})`;
      } else if (/^(Redmi|POCO|Mi\s|22\d{2}|23\d{2}|24\d{2})/i.test(rawModel)) {
        deviceModel = `Xiaomi / ${rawModel}`;
      } else if (/^(CPH|OPPO)/i.test(rawModel)) {
        deviceModel = `OPPO (${rawModel})`;
      } else if (/^(V2\d{3}|vivo)/i.test(rawModel)) {
        deviceModel = `Vivo (${rawModel})`;
      } else if (/^(RMX|realme)/i.test(rawModel)) {
        deviceModel = `Realme (${rawModel})`;
      } else if (/^Pixel/i.test(rawModel)) {
        deviceModel = `Google ${rawModel}`;
      } else if (/^(TECNO|Infinix|itel)/i.test(rawModel)) {
        deviceModel = rawModel;
      } else if (/Huawei|ELS-|VOG-|JNY-/i.test(rawModel)) {
        deviceModel = `Huawei (${rawModel})`;
      } else {
        deviceModel = `Android (${rawModel})`;
      }
    } else if (/Mobile/i.test(ua)) {
      deviceModel = 'Android Smartphone';
    } else {
      deviceModel = 'Android Tablet';
    }
  } else if (/Macintosh/i.test(ua)) {
    deviceModel = 'Apple Mac';
  } else if (/Windows/i.test(ua)) {
    deviceModel = 'Windows PC';
  } else if (/CrOS/i.test(ua)) {
    deviceModel = 'Chromebook';
  }

  return {
    deviceModel,
    osBrowser: `${os} · ${browser}`,
  };
}

interface IpWhoIsResponse {
  success?: boolean;
  ip?: string;
  city?: string;
  region?: string;
  country?: string;
  connection?: {
    isp?: string;
    org?: string;
  };
}

/**
 * Captures Manila timestamp, parsed cellphone/gadget + OS/browser, and best-effort
 * IP/geolocation/ISP from https://ipwho.is/ with a strict 3-second timeout so
 * authentication and log submission are NEVER blocked by network issues.
 */
export async function captureClientTelemetry(timeoutMs = 3000): Promise<ClientTelemetry> {
  const nav = (globalThis as { navigator?: { userAgent?: string } }).navigator;
  const userAgent = nav?.userAgent ?? '';
  const { deviceModel, osBrowser } = parseDeviceAndBrowser(userAgent);
  const loggedAtManila = getManilaTimestampNow();

  let ipAddress: string | null = null;
  let location: string | null = null;
  let isp: string | null = null;

  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch('https://ipwho.is/', {
      method: 'GET',
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });

    if (response.ok) {
      const data = (await response.json()) as IpWhoIsResponse;
      if (data && data.success !== false) {
        ipAddress = data.ip?.trim() || null;
        const locParts = [data.city, data.region, data.country]
          .map((part) => part?.trim())
          .filter(Boolean);
        location = locParts.length > 0 ? locParts.join(', ') : null;
        isp = data.connection?.isp?.trim() || data.connection?.org?.trim() || null;
      }
    }
  } catch {
    // Graceful fallback: never block submission if ipwho.is times out or is unreachable
  } finally {
    globalThis.clearTimeout(timer);
  }

  return {
    logged_at_manila: loggedAtManila,
    ip_address: ipAddress,
    location,
    isp,
    device_model: deviceModel,
    os_browser: osBrowser,
    user_agent: userAgent,
  };
}
