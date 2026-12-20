const CLOUDFLARE_DEV_TEST_SECRET = "1x0000000000000000000000000000000AA";
export const CLOUDFLARE_DEV_TEST_SITE_KEY = "1x00000000000000000000AA";

export async function verifyTurnstileToken(
  token: string,
  remoteIp?: string
): Promise<{ success: boolean; error?: string }> {
  const configuredSecret = process.env.TURNSTILE_SECRET_KEY?.trim();

  if (!configuredSecret) {
    if (process.env.NODE_ENV !== "production") {
      if (token === "dev-bypass-turnstile") {
        return { success: true };
      }
    } else {
      return {
        success: false,
        error: "Konfigurasi keamanan Turnstile di server belum lengkap.",
      };
    }
  }

  const secret = configuredSecret || CLOUDFLARE_DEV_TEST_SECRET;

  try {
    const formData = new URLSearchParams();
    formData.set("secret", secret);
    formData.set("response", token);
    if (remoteIp) {
      formData.set("remoteip", remoteIp);
    }

    const response = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: formData.toString(),
      }
    );

    if (!response.ok) {
      return {
        success: false,
        error: "Layanan verifikasi keamanan sedang sibuk. Coba lagi sebentar.",
      };
    }

    const result = (await response.json()) as { success?: boolean };
    if (!result.success) {
      return {
        success: false,
        error: "Verifikasi keamanan gagal atau kedaluwarsa. Muat ulang verifikasi.",
      };
    }

    return { success: true };
  } catch {
    if (process.env.NODE_ENV !== "production" && !configuredSecret) {
      return { success: true };
    }
    return {
      success: false,
      error: "Tidak dapat menghubungi layanan verifikasi keamanan.",
    };
  }
}

