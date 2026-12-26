import { NextRequest, NextResponse } from "next/server";

/**
 * Converts a Google Sheets share/edit/pub URL into a direct CSV download URL.
 * Supports:
 * - https://docs.google.com/spreadsheets/d/{id}/edit?gid={gid}#gid={gid}
 * - https://docs.google.com/spreadsheets/d/{id}/export?format=csv&gid={gid}
 * - https://docs.google.com/spreadsheets/d/e/{pubId}/pub?output=csv
 */
function toGoogleSheetsCsvUrl(rawUrl: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return null;
  }

  if (parsed.hostname !== "docs.google.com") {
    return null;
  }

  if (!parsed.pathname.startsWith("/spreadsheets/")) {
    return null;
  }

  // Already a published CSV URL (/pub?output=csv)
  if (parsed.pathname.includes("/pub")) {
    parsed.searchParams.set("output", "csv");
    return parsed.toString();
  }

  // Standard spreadsheet ID URL: /spreadsheets/d/{id}/...
  const match = parsed.pathname.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (!match) {
    return null;
  }

  const sheetId = match[1];
  // Extract gid from query string or hash (#gid=...)
  let gid = parsed.searchParams.get("gid");
  if (!gid && parsed.hash) {
    const hashMatch = parsed.hash.match(/gid=(\d+)/);
    if (hashMatch) {
      gid = hashMatch[1];
    }
  }

  const exportUrl = new URL(
    `https://docs.google.com/spreadsheets/d/${sheetId}/export`,
  );
  exportUrl.searchParams.set("format", "csv");
  if (gid) {
    exportUrl.searchParams.set("gid", gid);
  }
  return exportUrl.toString();
}

export async function GET(request: NextRequest) {
  const rawUrl = request.nextUrl.searchParams.get("url");

  if (!rawUrl) {
    return NextResponse.json(
      { error: "Thiếu tham số url của Google Sheets." },
      { status: 400 },
    );
  }

  const csvUrl = toGoogleSheetsCsvUrl(rawUrl);
  if (!csvUrl) {
    return NextResponse.json(
      {
        error:
          "Đường dẫn không hợp lệ. Vui lòng dán link Google Sheets (docs.google.com/spreadsheets/...).",
      },
      { status: 400 },
    );
  }

  try {
    const response = await fetch(csvUrl, {
      headers: {
        Accept: "text/csv,text/plain;q=0.9,*/*;q=0.8",
      },
      cache: "no-store",
    });

    if (!response.ok) {
      return NextResponse.json(
        {
          error: `Không thể tải Google Sheets (HTTP ${response.status}). Hãy đảm bảo trang tính đã được chia sẻ công khai hoặc publish dạng CSV.`,
        },
        { status: response.status === 404 ? 404 : 502 },
      );
    }

    const csvText = await response.text();

    // Guard against Google login HTML page when sheet is private
    if (
      csvText.trim().startsWith("<!DOCTYPE html") ||
      csvText.trim().startsWith("<html")
    ) {
      return NextResponse.json(
        {
          error:
            "Trang tính đang ở chế độ riêng tư. Vui lòng bật quyền 'Bất kỳ ai có đường liên kết đều có thể xem' hoặc Publish to web (CSV).",
        },
        { status: 403 },
      );
    }

    return new NextResponse(csvText, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Lỗi kết nối tới Google Sheets.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

function isValidAppsScriptUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    return (
      parsed.protocol === "https:" &&
      parsed.hostname === "script.google.com" &&
      parsed.pathname.startsWith("/macros/s/")
    );
  } catch {
    return false;
  }
}

export async function POST(request: NextRequest) {
  let body: {
    webhookUrl?: string;
    word?: string;
    meaning?: string;
    status?: string;
    gid?: string;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json(
      { error: "Dữ liệu JSON không hợp lệ." },
      { status: 400 },
    );
  }

  const webhookUrl = body.webhookUrl?.trim() ?? "";
  const word = body.word?.trim() ?? "";
  const meaning = body.meaning?.trim() ?? "";
  const status = body.status ?? "";
  const gid = body.gid?.trim() ?? "";

  if (!isValidAppsScriptUrl(webhookUrl)) {
    return NextResponse.json(
      {
        error:
          "URL Apps Script không hợp lệ. Phải có dạng https://script.google.com/macros/s/.../exec",
      },
      { status: 400 },
    );
  }

  if (!word) {
    return NextResponse.json(
      { error: "Thiếu từ vựng cần cập nhật." },
      { status: 400 },
    );
  }

  try {
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ word, meaning, status, gid }),
      redirect: "follow",
      cache: "no-store",
    });

    const text = await response.text();
    let parsed: { ok?: boolean; error?: string; row?: number } | null = null;
    try {
      parsed = JSON.parse(text) as {
        ok?: boolean;
        error?: string;
        row?: number;
      };
    } catch {
      // Apps Script may return HTML if not deployed with "Anyone" access
    }

    if (!response.ok || !parsed) {
      return NextResponse.json(
        {
          error:
            "Apps Script không trả về JSON hợp lệ. Hãy kiểm tra đã Deploy dạng Web App với quyền 'Anyone' chưa.",
        },
        { status: 502 },
      );
    }

    if (!parsed.ok) {
      return NextResponse.json(
        { error: parsed.error ?? "Không tìm thấy từ trong Google Sheet." },
        { status: 404 },
      );
    }

    return NextResponse.json(parsed, { status: 200 });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Lỗi kết nối tới Google Apps Script.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
